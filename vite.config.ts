import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    VitePWA({
      strategies: "generateSW",
      registerType: "autoUpdate",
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
        // Плагин добавляет manifest отдельно. Иконки входят в маску PNG.
        globPatterns: ["**/*.{html,js,css,webp,png,mp3}"],
        // В public/assets имена графики и звуков не содержат хеша.
        dontCacheBustURLsMatching: /^assets\/[^/]+-[\w-]{8}\.(js|css)$/,
        cleanupOutdatedCaches: true,
      },
    }),
  ],
});
