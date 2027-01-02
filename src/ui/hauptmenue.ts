// Look und Spielstand-Zeile des Hauptmenüs (HL-92): das gemalte Bild von Codex (#96) füllt den Bildschirm und
// verdeckt das Spiel dahinter. Leuchtrakete und Nebel bewegen sich leicht.
// Aufbau und Seiten des Menüs stehen in `einstellungen.ts`.
import { SAMMELSTUECKE } from "../data/sammlung";
import type { Fortschritt } from "../sim";
import { hatGespielt } from "../platform/hinweise";

/** „Rekord: Etappe 3 · 650 Sold · Sammlung 4/12“; leer ohne Spielstand. */
export function standText(f: Readonly<Fortschritt>): string {
  if (!hatGespielt(f)) return "";
  return [
    ...(f.rekord > 0 ? [`Rekord: Etappe ${f.rekord}`] : []),
    `${f.sold} Sold`,
    `Sammlung ${f.sammlung.length}/${SAMMELSTUECKE.length}`,
  ].join(" · ");
}

/** Größe des Bilds 16:9, deckt den Bildschirm wie `background-size: cover`. */
const BILD_B = "max(100cqw, 177.78cqh)";

export const HAUPTMENUE_CSS = `
.hdl-menue--haupt { container-type: size; overflow: hidden; background: #0c0c0c; }
.hdl-menue__bild { display: none; }
.hdl-menue--haupt .hdl-menue__bild {
  display: block; position: absolute; right: 0; bottom: 0;
  width: ${BILD_B}; aspect-ratio: 16 / 9; pointer-events: none;
  background: url("assets/hintergruende/hauptmenue.webp") 0 0 / 100% 100%;
  animation: hdl-haupt-atem 40s ease-in-out infinite alternate;
  transform-origin: 80% 40%;
}
/* Schein der Leuchtrakete: liegt genau über der gemalten Flamme. */
.hdl-menue__bild::before {
  content: ""; position: absolute; left: 86.8%; top: 18.5%; width: 46%; aspect-ratio: 1;
  transform: translate(-50%, -50%); mix-blend-mode: screen;
  background: radial-gradient(circle, rgba(255, 208, 128, 0.5), rgba(255, 170, 80, 0.16) 28%, transparent 66%);
  animation: hdl-haupt-flackern 5.3s linear infinite;
}
/* Nebelschwaden über dem Niemandsland. */
.hdl-menue__bild::after {
  content: ""; position: absolute; left: -30%; top: 30%; width: 160%; height: 30%;
  background:
    radial-gradient(ellipse 22% 42% at 22% 55%, rgba(176, 170, 150, 0.17), transparent),
    radial-gradient(ellipse 28% 34% at 52% 42%, rgba(176, 170, 150, 0.13), transparent),
    radial-gradient(ellipse 20% 46% at 80% 58%, rgba(196, 176, 136, 0.16), transparent);
  animation: hdl-haupt-nebel 46s ease-in-out infinite alternate;
}
@keyframes hdl-haupt-atem { to { transform: scale(1.035); } }
@keyframes hdl-haupt-nebel { from { transform: translateX(-7%); } to { transform: translateX(9%); } }
@keyframes hdl-haupt-flackern {
  0%, 100% { opacity: 0.75; } 9% { opacity: 0.95; } 14% { opacity: 0.7; } 31% { opacity: 1; }
  38% { opacity: 0.82; } 57% { opacity: 0.94; } 63% { opacity: 0.66; } 81% { opacity: 0.9; }
}
.hdl-menue--haupt .hdl-menue__panel { position: relative; }

/* Startseite: kein Kasten, die Schrift steht links im Dunkel des Bilds. */
.hdl-menue--start { justify-content: flex-start; }
.hdl-menue--start .hdl-menue__panel {
  width: min(820px, 92%); max-height: 100%; margin-left: clamp(16px, 7cqw, 120px); padding: 16px 0;
  background: none; border: 0; box-shadow: none;
}
.hdl-menue--start .hdl-menue__titel {
  margin: 0; font-size: clamp(28px, 5.2cqw, 68px); line-height: 1; font-weight: 700;
  letter-spacing: 0.02em; text-transform: uppercase; white-space: nowrap; color: #e8dcc0;
  text-shadow: 0 3px 0 #0009, 0 0 34px #000;
}
.hdl-haupt__unter { margin: 12px 0 clamp(20px, 6cqh, 56px); padding-top: 11px; border-top: 2px solid #8f2f22; width: fit-content; font-size: 15px; color: #cbb98f; }
.hdl-haupt__liste { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; }
.hdl-menue--start .hdl-haupt__liste .hdl-menue__knopf {
  width: auto; margin: 0 0 0 -17px; padding: 7px 16px 7px 14px; font-size: 20px; font-weight: 700; text-align: left;
  color: #d8caa4; background: none; border-left: 3px solid transparent; border-radius: 0; text-shadow: 0 1px 4px #000;
}
.hdl-menue--start .hdl-haupt__liste .hdl-menue__knopf:is(:hover, :focus-visible) {
  filter: none; outline: none; color: #fff6df; border-left-color: #d8caa4;
  background: linear-gradient(90deg, rgba(216, 202, 164, 0.2), transparent);
}
.hdl-menue--start .hdl-haupt__liste .hdl-haupt__spielen {
  margin: 0 0 10px; padding: 12px 38px; font-size: 24px; letter-spacing: 0.06em; text-transform: uppercase;
  color: var(--kontrast, #10120f); background: var(--akzent, #b8dc8c); border-left: 0; text-shadow: none; border-radius: 2px;
}
.hdl-menue--start .hdl-haupt__liste .hdl-haupt__spielen:is(:hover, :focus-visible) {
  color: var(--kontrast, #10120f); background: var(--akzent, #b8dc8c); filter: brightness(1.12); outline: 2px solid #e8dcc0; outline-offset: 3px;
}
.hdl-haupt__stand { margin-top: clamp(18px, 5cqh, 44px); font-size: 14px; color: #cbb98f; }
.hdl-haupt__stand:empty { display: none; }
.hdl-menue--start .hdl-menue__tasten { margin-top: 14px; text-align: left; font-size: 12px; opacity: 0.7; }
.hdl-haupt__neu { margin: 0 0 12px; padding-left: 20px; }
.hdl-haupt__neu li { margin-bottom: 7px; }
@container (max-width: 700px) { .hdl-menue__bild { opacity: 0.5; } }
@media (prefers-reduced-motion: reduce) {
  .hdl-menue--haupt .hdl-menue__bild, .hdl-menue__bild::before, .hdl-menue__bild::after { animation: none; }
}
`;
