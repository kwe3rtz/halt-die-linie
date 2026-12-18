// Einstiegspunkt: holt den Canvas und startet die App (Verdrahtung in
// `app.ts`, HL-09).
import { starteApp } from "./app";
import {
  istTouchGeraet,
  zeigeStartfehler,
  zeigeTouchHinweis,
} from "./ui/starthinweis";

const canvas = document.getElementById("gameCanvas");

if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error("Canvas element not found.");
}

if (istTouchGeraet(window)) {
  zeigeTouchHinweis(document);
}

starteApp(canvas).catch((fehler: unknown) => {
  // Sonst bliebe nur ein schwarzer Bildschirm: Meldung sichtbar und in der Konsole.
  console.error("Halt die Linie konnte nicht starten:", fehler);
  zeigeStartfehler(document, fehler);
});
