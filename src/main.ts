// Einstiegspunkt: holt den Canvas und startet die App (Verdrahtung in
// `app.ts`, HL-09).
import { starteApp } from "./app";

const canvas = document.getElementById("gameCanvas");

if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error("Canvas element not found.");
}

starteApp(canvas).catch((fehler: unknown) => {
  // Sonst bliebe nur ein schwarzer Bildschirm ohne Hinweis in der Konsole.
  console.error("Halt die Linie konnte nicht starten:", fehler);
});
