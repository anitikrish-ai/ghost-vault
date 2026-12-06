import{S as e,a as t,c as n,i as r,l as i,n as a,s as o,u as s}from"./index-BJtUkH5T.js";var c=`#version 300 es
out vec2 st;
void main() {
  vec2 corner = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  st = vec2(corner.x + 1.0, 1.0 - corner.y) * 0.5;
  gl_Position = vec4(corner, 0.0, 1.0);
}`,l=`#version 300 es
precision highp float;
uniform sampler2D under;
uniform vec2 size;
uniform float radius;
uniform float turn;
uniform float depth;
uniform float bend;
uniform float split;
uniform float zoom;
uniform float soft;
uniform float finest;
uniform vec2 origin;
uniform vec2 span;
uniform vec3 tone;
uniform bool rim;
in vec2 st;
out vec4 colour;
${s(`glsl`)}
// A coarse level read once shows its texels as blocks. Nine readings a texel
// apart, weighted as a Gaussian, one level finer, are as soft and smooth.
vec4 media(vec2 point, float level) {
  vec2 uv = (origin + point) / span;
  if (level < 0.5) return textureLod(under, uv, level);
  float finer = max(level - 1.0, 0.0);
  vec2 step_ = exp2(finer) / vec2(textureSize(under, 0));
  vec4 sum = textureLod(under, uv, finer) * 4.0;
  sum += (textureLod(under, uv + vec2(step_.x, 0.0), finer) + textureLod(under, uv - vec2(step_.x, 0.0), finer) +
          textureLod(under, uv + vec2(0.0, step_.y), finer) + textureLod(under, uv - vec2(0.0, step_.y), finer)) * 2.0;
  sum += textureLod(under, uv + step_, finer) + textureLod(under, uv - step_, finer) +
         textureLod(under, uv + vec2(step_.x, -step_.y), finer) + textureLod(under, uv + vec2(-step_.x, step_.y), finer);
  return sum / 16.0;
}

void main() {
  vec2 point = st * size;
  vec2 from = point - size * 0.5;
  vec2 corner = abs(from) - size * 0.5 + radius;
  float edge = length(max(corner, 0.0)) + min(max(corner.x, corner.y), 0.0) - radius;

  // The way in from the rim, turned smoothly round each corner.
  vec2 round = abs(from) - size * 0.5 + turn;
  vec2 out_ = round.x > 0.0 && round.y > 0.0
    ? sign(from) * normalize(round)
    : round.x > round.y ? vec2(sign(from.x), 0.0) : vec2(0.0, sign(from.y));

  float x = clamp(-edge / max(depth, 0.001), 0.0, 1.0);
  float pull = bend * (1.0 - sqrt((2.0 - x) * x));
  vec2 base = size * 0.5 + from / zoom - out_ * pull;
  vec2 spread = out_ * pull * split;
  // What's bent is also squeezed, so it's read a little softer.
  float level = max(0.0, finest + soft);

  vec4 shown;
  if (rim) {
    // The live DOM remains visible at the center. Sample each channel along
    // the bevel as in Glisse's drawn lens, using the cached scene mip chain.
    vec4 red = textureLod(under, (origin + base - spread) / span, level);
    vec4 green = textureLod(under, (origin + base - 0.5 * spread) / span, level);
    vec4 blue = textureLod(under, (origin + base) / span, level);
    shown = vec4(red.r, green.g, blue.b, (red.a + green.a + blue.a) / 3.0);
  } else if (dot(spread, spread) < 0.04) {
    shown = media(base, level);
  } else {
    // Read as softly as the readings are apart, so the colours run into each other and don't band.
    float wide = max(level, finest + log2(max(length(spread) / 3.0, 1.0)));
    vec4 a = media(base + spread, wide);
    vec4 b = media(base + spread * 0.6667, wide);
    vec4 c = media(base + spread * 0.3333, wide);
    vec4 d = media(base, wide);
    vec4 e = media(base - spread * 0.3333, wide);
    vec4 f = media(base - spread * 0.6667, wide);
    vec4 g = media(base - spread, wide);
    shown = vec4(
      (a.r + b.r * 0.6667 + c.r * 0.3333) * 0.5,
      (b.g * 0.3333 + c.g * 0.6667 + d.g + e.g * 0.6667 + f.g * 0.3333) / 3.0,
      (e.b * 0.3333 + f.b * 0.6667 + g.b) * 0.5,
      (a.a + b.a + c.a + d.a + e.a + f.a + g.a) / 7.0
    );
  }

  colour = vec4(calibratedTone(shown.rgb / max(shown.a, 0.00001), tone.x, tone.y, tone.z) * shown.a, shown.a);
}`;function u(e){let t=[],n=0,r=0;for(let i=0;i<e.length;i++)e[i]===`(`?n++:e[i]===`)`?n--:e[i]===`,`&&!n&&(t.push(e.slice(r,i).trim()),r=i+1);return t.push(e.slice(r).trim()),t}var d={top:0,right:90,bottom:180,left:270};function f(e,t,n){let r=/^linear-gradient\((.*)\)$/s.exec(t)?.[1];if(!r)return null;let i=u(r),a=180,o=i[0];if(/^-?[\d.]+deg$/.test(o))a=parseFloat(o),i.shift();else if(o.startsWith(`to `)){let[e,t]=o.slice(3).split(` `);if(t===void 0)a=d[e]??180;else{let r=e===`left`||t===`left`?-1:1,i=e===`top`||t===`top`?1:-1;a=Math.atan2(r*n.height,i*n.width)*180/Math.PI}i.shift()}let s=a*Math.PI/180,c=Math.sin(s),l=-Math.cos(s),f=(Math.abs(n.width*c)+Math.abs(n.height*l))/2,p=n.x+n.width/2,m=n.y+n.height/2,h=e.createLinearGradient(p-c*f,m-l*f,p+c*f,m+l*f),g=i.map(e=>{let t=/^(.*?)\s+(-?[\d.]+)(%|px)$/.exec(e);return t?{colour:t[1],at:t[3]===`%`?parseFloat(t[2])/100:parseFloat(t[2])/(2*f)}:{colour:e,at:NaN}});if(g.length<2)return null;Number.isNaN(g[0].at)&&(g[0].at=0),Number.isNaN(g.at(-1).at)&&(g.at(-1).at=1);for(let e=1;e<g.length;e++){if(!Number.isNaN(g[e].at))continue;let t=e;for(;Number.isNaN(g[t].at);)t++;for(let n=e;n<t;n++)g[n].at=g[e-1].at+(g[t].at-g[e-1].at)*(n-e+1)/(t-e+1)}try{let e=0;for(let t of g)h.addColorStop(e=Math.min(1,Math.max(t.at,e,0)),t.colour)}catch{return null}return h}function p(e,t,n){if(!t.data.trim())return;e.font=`${n.fontStyle} ${n.fontWeight} ${n.fontSize} ${n.fontFamily}`,e.fillStyle=n.webkitTextFillColor||n.color,e.letterSpacing=n.letterSpacing===`normal`?`0px`:n.letterSpacing;let r=e.measureText(`x`),i=document.createRange();for(let n of t.data.matchAll(/\S+/gu)){let a=n.index;i.setStart(t,a),i.setEnd(t,a+n[0].length);let o=i.getClientRects();if(o.length!==1)return!1;let s=o[0],c=s.y+(s.height+r.fontBoundingBoxAscent-r.fontBoundingBoxDescent)/2;e.fillText(n[0],s.x,c)}return!0}function m(e,t,n){let r=t.box(e),i=document.createElement(`canvas`);i.width=Math.ceil(r.width*n),i.height=Math.ceil(r.height*n);let a=i.getContext(`2d`);if(!a)return;let o=a;o.setTransform(n,0,0,n,-r.x*n,-r.y*n);let s=0;function c(e){if(++s>256||!(e instanceof HTMLElement)||!/^(DIV|SPAN|SECTION|ARTICLE|MAIN|P|H[1-6]|B|STRONG|EM|I|SMALL|LABEL|A|IMG)$/.test(e.tagName)||e.shadowRoot)return!1;let n=t.style(e);if(n.display===`none`)return!0;if(n.boxShadow!==`none`||n.textShadow!==`none`||n.opacity!==`1`||n.transform!==`none`||n.rotate!==`none`||n.scale!==`none`||n.filter!==`none`||n.backdropFilter!==`none`||n.mixBlendMode!==`normal`||n.clipPath!==`none`||n.maskImage!==`none`||n.zIndex!==`auto`||n.textTransform!==`none`||n.textDecorationLine!==`none`||n.direction!==`ltr`||n.writingMode!==`horizontal-tb`||[n.borderTopWidth,n.borderBottomWidth,n.borderLeftWidth,n.borderRightWidth].some(e=>parseFloat(e)>0)||![`none`,`normal`].includes(getComputedStyle(e,`::before`).content)||![`none`,`normal`].includes(getComputedStyle(e,`::after`).content))return!1;let r=t.box(e);if(n.visibility===`visible`&&r.width&&r.height){o.fillStyle=n.backgroundColor,o.beginPath();let t=[n.borderTopLeftRadius,n.borderTopRightRadius,n.borderBottomRightRadius,n.borderBottomLeftRadius];if(!t.every(e=>/^\d+(?:\.\d+)?px$/.test(e)))return!1;if(o.roundRect(r.x,r.y,r.width,r.height,t.map(parseFloat)),o.fill(),n.backgroundImage!==`none`){let e=f(o,n.backgroundImage,r);if(!e||![`auto`,`auto auto`,`100% 100%`].includes(n.backgroundSize))return!1;o.fillStyle=e,o.fill()}if(e instanceof HTMLImageElement){if(!e.complete||!e.naturalWidth||!h(n))return!1;let t=g(e,n,r);o.save(),o.clip(),o.drawImage(e,t.x,t.y,t.width,t.height),o.restore()}}if(e.childNodes.length&&(n.overflowX!==`visible`||n.overflowY!==`visible`))return!1;for(let t of e.childNodes)if(t instanceof Element&&!c(t)||t instanceof Text&&n.visibility===`visible`&&p(o,t,n)===!1)return!1;return!0}if(c(e))return i}function h(e){return[e.paddingLeft,e.paddingTop,e.paddingRight,e.paddingBottom,e.borderLeftWidth,e.borderRightWidth,e.borderTopWidth,e.borderBottomWidth].every(e=>parseFloat(e)===0)&&e.objectPosition.split(` `).every(e=>/^-?[\d.]+(?:%|px)$/.test(e))&&e.opacity===`1`&&e.filter===`none`&&e.mixBlendMode===`normal`&&e.maskImage===`none`&&e.clipPath===`none`}function g(e,t,n){let r=[e.naturalWidth,e.naturalHeight],i=t.objectFit;if(i===`fill`||!i)return n;let a=n.width/r[0],o=n.height/r[1],s=i===`cover`?Math.max(a,o):i===`contain`?Math.min(a,o):1;if(i===`none`||i===`scale-down`){let t=e.offsetWidth?n.width/e.offsetWidth:1;s=i===`none`?t:Math.min(t,a,o)}let c=r[0]*s,l=r[1]*s,[u=`50%`,d=`50%`]=t.objectPosition.split(` `),f=(e,t,n)=>e.endsWith(`%`)?t*parseFloat(e)/100:(parseFloat(e)||0)*n;return new DOMRect(n.x+f(u,n.width-c,e.offsetWidth?n.width/e.offsetWidth:1),n.y+f(d,n.height-l,e.offsetHeight?n.height/e.offsetHeight:1),c,l)}function _(){let e=document.createElement(`canvas`),t=e.getContext(`webgl2`,{alpha:!0,antialias:!1,depth:!1,stencil:!1});if(!t)return;let n=t.createProgram();for(let[e,r]of[[t.VERTEX_SHADER,c],[t.FRAGMENT_SHADER,l]]){let i=t.createShader(e);t.shaderSource(i,r),t.compileShader(i),t.attachShader(n,i),t.deleteShader(i)}if(t.linkProgram(n),!t.getProgramParameter(n,t.LINK_STATUS)){t.deleteProgram(n);return}t.useProgram(n),t.pixelStorei(t.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!0);let r=e=>t.getUniformLocation(n,e),i={size:r(`size`),origin:r(`origin`),span:r(`span`),radius:r(`radius`),turn:r(`turn`),depth:r(`depth`),bend:r(`bend`),split:r(`split`),zoom:r(`zoom`),soft:r(`soft`),finest:r(`finest`),tone:r(`tone`),rim:r(`rim`)},a=new Set;return e.addEventListener(`webglcontextlost`,()=>{v=void 0;for(let e of[...a])e()}),{canvas:e,gl:t,uniforms:i,failed:a,maximum:t.getParameter(t.MAX_TEXTURE_SIZE)}}var v,y=new WeakMap;function b(e,t,n){let r=y.get(t);return r?(r.push(n),()=>{}):(r=[n],y.set(t,r),()=>{y.delete(t);let n=0;for(;n<r.length;){let t=n,i=0,a=0;for(;t<r.length;){let n=r[t],o=Math.max(a,n.height);if(i&&(i+n.width>e.maximum||(i+n.width)*o>8388608))break;i+=n.width,a=o,t++}(e.canvas.width<i||e.canvas.height<a)&&(e.canvas.width=i,e.canvas.height=a);let o=0;for(let i=n;i<t;i++){let t=r[i];e.gl.viewport(o,0,t.width,t.height),t.draw(),o+=t.width}o=0;for(let e=n;e<t;e++){let t=r[e];t.present(o),o+=t.width}n=t}})}var x=new WeakMap;function S(e,t){let n=t.currentSrc||t.src;if(e.decode?.url!==n){let r={url:n,state:`pending`};e.decode=r;let i=t=>{if(e.decode===r){r.state=t;for(let t of e.listeners)t()}};t.decode().then(()=>i(`ready`),()=>i(`failed`))}return e.decode.state}function C(e,t,n,r,i){if(t.batch?.deref()===i)return!0;let a=n instanceof HTMLImageElement,o=i.box(n),s=Math.min(devicePixelRatio,3),c=a?n.currentSrc:`${o.width}|${o.height}|${s}`;if(!t.revision||t.key!==c||!a&&(r.styles||r.content||r.texts?.size||r.animated.size)){let r=a?n.naturalWidth:Math.ceil(o.width*s),l=a?n.naturalHeight:Math.ceil(o.height*s);if(!r||!l||r>e.maximum||l>e.maximum||r*l>8388608||a&&!n.complete)return!1;let u=a?n:m(n,i,s);if(!u)return!1;let d=e.gl;if(d.bindTexture(d.TEXTURE_2D,t.texture),d.texImage2D(d.TEXTURE_2D,0,d.RGBA,d.RGBA,d.UNSIGNED_BYTE,u),d.getError()!==d.NO_ERROR){if(!a)return!1;let e=document.createElement(`canvas`);e.width=r,e.height=l;let t=e.getContext(`2d`);if(!t)return!1;t.drawImage(n,0,0,r,l),d.texImage2D(d.TEXTURE_2D,0,d.RGBA,d.RGBA,d.UNSIGNED_BYTE,e)}if(d.generateMipmap(d.TEXTURE_2D),d.getError()!==d.NO_ERROR)return!1;t.width=r,t.height=l,t.key=c,t.revision++}return t.batch=new WeakRef(i),!0}function w(e,t){return e.left<=t.left+1&&e.top<=t.top+1&&e.right>=t.right-1&&e.bottom>=t.bottom-1}function T(s,c,l){let u=v??=_(),d=document.createElement(`canvas`),f=d.getContext(`2d`);if(!u||!f)return l();let{gl:p,uniforms:m}=u,y=c instanceof HTMLImageElement,T=x.get(c);if(!T){let e=p.createTexture();if(!e)return l();p.bindTexture(p.TEXTURE_2D,e),p.texParameteri(p.TEXTURE_2D,p.TEXTURE_MIN_FILTER,p.LINEAR_MIPMAP_LINEAR),p.texParameteri(p.TEXTURE_2D,p.TEXTURE_MAG_FILTER,p.LINEAR),p.texParameteri(p.TEXTURE_2D,p.TEXTURE_WRAP_S,p.CLAMP_TO_EDGE),p.texParameteri(p.TEXTURE_2D,p.TEXTURE_WRAP_T,p.CLAMP_TO_EDGE),T={texture:e,listeners:new Set,width:0,height:0,revision:0,key:``},x.set(c,T)}let E=T;d.setAttribute(`inert`,``),d.setAttribute(`aria-hidden`,`true`),d.setAttribute(`data-glass-renderer`,y?`texture-image`:`texture-rim`),d.className=e(i.textureOutput).className??``;let D=``,O=``,k=!1,A,j=()=>{d.remove(),s.removeAttribute(`data-copy`),O=``},M=()=>{k||(F(),A=l())},N=a({element:s,source:c,layer:d,prepare(){},read(e,n){let i=n.box(s),a=n.style(s),l=r(s,a,n.size(s)),_=o(c,n);if(!l||!w(_,i)||s.matches(`[data-lenso-glass-opaque],[data-lenso-glass-fused],[data-lenso-fusion-moving]`))return j;let v=l.shape;if(!v.appleMode)return M;let x=n.box(c);if(y&&(!c.complete||!c.currentSrc))return j;if(y&&(!c.naturalWidth||!h(n.style(c))))return M;if(y){let e=S(E,c);if(e===`pending`)return j;if(e===`failed`)return M;x=g(c,n.style(c),x)}if(!w(x,i))return j;try{if(!C(u,E,c,e,n))return M}catch{return M}let T=Math.min(devicePixelRatio,2),A=Math.round(i.width*T),N=Math.round(i.height*T);if(!A||!N)return j;if(Math.max(A,N)>u.maximum||A*N>8388608)return M;let P=Math.min(i.width/l.width,i.height/l.height)*T,F=v.bezel??0,I=parseFloat(a.getPropertyValue(`--lg-blur`))||0,L=v.materialProfile===`clear`?1:v.materialClarity,R=a.getPropertyValue(`--lenso-glass-face-opacity`).trim()||`1`,z=(i.x-x.x)*T,B=(i.y-x.y)*T,V=[E.revision,z,B,A,N,x.width,x.height,P,l.radius,F,v.bend,v.level,v.zoom,v.dispersion,v.materialSize,L,v.appleMode,I,R].join(`|`);return V===O?()=>{!k&&d.parentNode!==s&&s.prepend(d)}:b(u,n,{width:A,height:N,draw(){p.bindTexture(p.TEXTURE_2D,E.texture),p.uniform2f(m.size,A,N),p.uniform2f(m.origin,z,B),p.uniform2f(m.span,x.width*T,x.height*T),p.uniform1f(m.radius,l.radius*P),p.uniform1f(m.turn,Math.min(Math.max(l.radius,F),Math.min(l.width,l.height)/2)*P),p.uniform1f(m.depth,F*P),p.uniform1f(m.bend,.5*(v.bend??2)*F*P*v.level),p.uniform1f(m.split,.2*v.dispersion),p.uniform1f(m.zoom,v.zoom),p.uniform1f(m.soft,Math.log2(Math.max(1,2.5*I*P))),p.uniform1f(m.finest,Math.log2(Math.max(E.width/(x.width*T),E.height/(x.height*T)))),p.uniform1i(m.rim,Number(!y)),p.uniform3f(m.tone,v.materialSize,L,Number(v.appleMode===`dark`)),p.drawArrays(p.TRIANGLES,0,3)},present(e){if(k)return;d.parentNode!==s&&s.prepend(d),d.width!==A&&(d.width=A),d.height!==N&&(d.height=N),f.globalCompositeOperation=`copy`,f.drawImage(u.canvas,e,u.canvas.height-N,A,N,0,0,A,N);let n=[l.width,l.height,l.radius,F].join(`|`);!y&&D!==n&&(D=n,d.style.maskImage=t(l.width,l.height,l.radius,F)),d.style.opacity!==R&&(d.style.opacity=R),s.getAttribute(`data-copy`)!==(y?`image`:`rim`)&&s.setAttribute(`data-copy`,y?`image`:`rim`),O=V}})}});E.listeners.add(N.invalidate);let P=n(s,e=>{d.hidden=!e,N.visible(e)});u.failed.add(M);function F(){k||(k=!0,P(),N.stop(),u.failed.delete(M),j(),E.listeners.delete(N.invalidate),E.listeners.size||(p.deleteTexture(E.texture),x.delete(c)))}return()=>{F(),A?.()}}export{T as attachMarkedTexture};