import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { unplugin as stylex } from "@stylexjs/unplugin";
import { viteSingleFile } from "vite-plugin-singlefile";
export default defineConfig({
  optimizeDeps:{exclude:["@lenso/ui","@lenso/tokens","@lenso/glass"],include:["use-sync-external-store/shim","use-sync-external-store/shim/with-selector"]},
  plugins:[stylex.vite({dev:false,runtimeInjection:false,useCSSLayers:false,lightningcssOptions:{exclude:4},unstable_moduleResolution:{type:"commonJS",rootDir:import.meta.dirname}}),react(),viteSingleFile()],
  build:{target:"es2022",assetsInlineLimit:100000000,cssCodeSplit:false}
});
