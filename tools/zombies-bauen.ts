// `npm run assets:zombies`: erzeugt public/assets/zombies/*.glb (HL-07).
import { mkdirSync, writeFileSync } from "node:fs";
import { pngAusRgba } from "./glb";
import { baueZombie, farbTafelPixel, ZOMBIE_ARTEN } from "./zombie-modelle";

const ZIEL = "public/assets/zombies";
mkdirSync(ZIEL, { recursive: true });
const { breite, hoehe, rgba } = farbTafelPixel();
const png = pngAusRgba(breite, hoehe, rgba);
for (const art of ZOMBIE_ARTEN) {
  const glb = baueZombie(art, png);
  writeFileSync(`${ZIEL}/${art}.glb`, glb);
  console.log(`${ZIEL}/${art}.glb  ${(glb.byteLength / 1024).toFixed(1)} KB`);
}
