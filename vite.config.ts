import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    VitePWA({
      strategies: "generateSW",
      injectRegister: false,
      devOptions: { enabled: false },
      includeManifestIcons: false,
      manifest: {
        name: "Kiroo: My Cozy Pets",
        short_name: "Kiroo",
        lang: "ru",
        display: "standalone",
        orientation: "landscape",
        theme_color: "#ede3d6",
        background_color: "#fff8eb",
        icons: [
          {
            src: "pwa-192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "pwa-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any",
          },
        ],
      },
      workbox: {
        skipWaiting: false,
        clientsClaim: true,
        importScripts: ["update-gate.js"],
        // Плагин добавляет manifest отдельно. Иконки входят в маску PNG.
        globPatterns: ["**/*.{html,js,css,webp,png,mp3}"],
        // В public/assets имена графики и звуков не содержат хеша.
        dontCacheBustURLsMatching: /^assets\/[^/]+-[\w-]{8}\.(js|css)$/,
        cleanupOutdatedCaches: true,
      },
      integration: {
        beforeBuildServiceWorker({ workbox }) {
          // При частичной публикации даже ответ 200 может содержать файл старой сборки.
          const directory = workbox.globDirectory;
          if (!directory) throw new Error("Не задан каталог сборки Workbox");
          workbox.manifestTransforms = [
            async (entries) => ({
              manifest: entries.map((entry) => {
                const bytes = readFileSync(join(directory, entry.url));
                const hash = createHash("sha256")
                  .update(bytes)
                  .digest("base64");
                return { ...entry, integrity: `sha256-${hash}` };
              }),
            }),
          ];
        },
      },
    }),
  ],
});
