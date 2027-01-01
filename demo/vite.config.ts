import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

/** Builds the demo on iamsadeq.dev/orb: `app.html` is a window of Orb, and the
    page loads `desk.js`, which the windows share. */
export default defineConfig({
  root: "demo",
  base: "/orb/demo/",
  plugins: [react()],
  build: {
    target: "es2022",
    outDir: "../dist-demo",
    emptyOutDir: true,
    assetsInlineLimit: 0,
    rolldownOptions: {
      input: { app: "demo/app.html", desk: "demo/desk.ts" },
      preserveEntrySignatures: "strict",
      output: {
        entryFileNames: ({ name }) => (name === "desk" ? "desk.js" : "assets/[name]-[hash].js"),
      },
    },
  },
});
