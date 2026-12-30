import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { defineConfig } from "vite";

// Basis-Pfad: lokal '/'. Für den GitHub-Pages-Preview-Deploy setzt die CI
// VITE_BASE (z. B. '/halt-die-linie/'), weil Pages unter einem Repo-Subpfad liegt.
const base = process.env.VITE_BASE ?? "/";

// #141: Build-Kennung statt bloßer Paketversion 0.0.0. Kein Netzaufruf.
// Eine feste Version (HL-80) nennt ihre Nummer: GITHUB_SHA wäre dort der Stand
// von `main` beim Start des Workflows, nicht der gebaute.
function spielversion(): string {
  if (process.env.VITE_FESTE_VERSION) return process.env.VITE_FESTE_VERSION;
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA;
  try {
    return execFileSync("git", ["rev-parse", "--short=12", "HEAD"], {
      cwd: fileURLToPath(new URL(".", import.meta.url)),
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "lokaler Build";
  }
}

export default defineConfig({
  define: { __HDL_SPIELVERSION__: JSON.stringify(spielversion()) },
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
