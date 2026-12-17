import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

// Basis-Pfad: lokal '/'. Für den GitHub-Pages-Preview-Deploy setzt die CI
// VITE_BASE (z. B. '/halt-die-linie/'), weil Pages unter einem Repo-Subpfad liegt.
const base = process.env.VITE_BASE ?? "/";

export default defineConfig({
  base,
  server: {
    host: "0.0.0.0",
    port: 5173,
  },
  // Babylon.js ist groß; die bekannte Größenwarnung füllt sonst jedes Build-Log.
  build: {
    chunkSizeWarningLimit: 8000,
    // Zweite Seite: die Zentrale (HL-30) unter /zentrale/. Teilt keinen Code
    // mit dem Spiel, das Spiel-Bundle bleibt gleich.
    rollupOptions: {
      input: {
        index: fileURLToPath(new URL("index.html", import.meta.url)),
        zentrale: fileURLToPath(
          new URL("zentrale/index.html", import.meta.url),
        ),
      },
    },
  },
  preview: {
    host: "0.0.0.0",
    port: 4173,
  },
});
