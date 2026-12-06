# Deploying Ghost Vault

This folder is a static site. Upload it as is.

- **Netlify:** drag this folder onto https://app.netlify.com/drop, or set publish directory to this folder. `_headers` is applied automatically.
- **Cloudflare Pages:** create a project with direct upload and choose this folder. `_headers` is applied automatically.
- **Vercel:** run `npx vercel deploy --prod` inside this folder. `vercel.json` is applied automatically.
- **Any static host:** serve `index.html` at the root over HTTPS (required for the Web Crypto API) and copy the headers from `_headers`.

No build step, environment variables or secrets are needed.
