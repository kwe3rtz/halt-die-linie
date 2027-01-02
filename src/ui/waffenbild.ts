// HL-83: Bild einer Waffe, gerechnet aus ihrem 3D-Modell
// (`tools/waffenbilder.ts`), damit man sie im HUD erkennt.
import { nahkampfwaffen, alleSchusswaffen, faeuste } from "../data/waffen";

const MIT_BILD: ReadonlySet<string> = new Set([
  "langgewehr-m98",
  "enfeld-mk3",
  "karabiner-m98",
  "grabenflinte-m97",
  "pistole-p08",
  "webbley-mk6",
  ...nahkampfwaffen.map((w) => w.id),
  faeuste.id,
]);
const LANG = "langgewehr-m98";
const KURZ = "pistole-p08";

/** Adresse des Bilds; Testwaffen ohne eigenes Bild zeigen ihre Bauart. */
export function waffenbild(id: string): string {
  const def = alleSchusswaffen.find((w) => w.id === id);
  const bild = MIT_BILD.has(id) ? id : def && def.gewichtKg < 2 ? KURZ : LANG;
  return `assets/icons/waffen/${bild}.png`;
}
