// VEON demo base: technical setup only. Visual design comes from design/concept.md of each client.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "astro/config";

/** One static page: asset addresses become relative, so the same build opens from a site root,
 *  from a GitHub Pages subfolder (`--base /repo/`) and straight from the disk (file://). */
function relativeAssets() {
  let base = "/";
  return {
    name: "relative-assets",
    hooks: {
      "astro:config:done": ({ config }) => { base = config.base.replace(/\/?$/, "/"); },
      "astro:build:done": ({ dir }) => {
        const root = fileURLToPath(dir);
        const from = `${base}_astro/`;
        for (const file of fs.readdirSync(root, { recursive: true }).map(String)) {
          if (!/\.(html|css)$/.test(file)) continue;
          const full = path.join(root, file);
          const to = file.endsWith(".css") ? "./" : "./_astro/";
          fs.writeFileSync(full, fs.readFileSync(full, "utf8").replaceAll(from, to));
        }
      },
    },
  };
}

export default defineConfig({
  integrations: [relativeAssets()],
  build: { inlineStylesheets: "auto" },
  compressHTML: true,
  devToolbar: { enabled: false },
  // Page scripts are small and go inline: module files are blocked by browsers on file://.
  vite: { build: { assetsInlineLimit: (file) => (/\.(js|ts)$/.test(file) ? true : undefined) } },
});
