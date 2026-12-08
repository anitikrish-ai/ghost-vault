import * as stylex from "@stylexjs/stylex";
import { Button as LensoButton, GlassButton as LensoGlassButton, type ButtonRootProps, type GlassButtonRootProps } from "@lenso/ui";

/** Apple-style capsule controls: fully rounded, concentric with the 20px card corners. */
const s = stylex.create({ r: { borderRadius: 999 } });

export function Button({ xstyle, ...props }: ButtonRootProps) {
  return <LensoButton {...props} xstyle={[s.r, xstyle] as never} />;
}

/** Liquid-glass capsule button (real refraction in Chromium, frosted fallback elsewhere). */
export function GlassButton(props: GlassButtonRootProps) {
  return <LensoGlassButton {...props} />;
}
