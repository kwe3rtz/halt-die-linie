// Quelltext von `src/data/trefferkoerper.ts` (HL-33): die Trefferkörper der
// Toten, abgeleitet aus den Modellmaßen und Posen in `zombie-modelle.ts`.
import {
  TREFFER_HALTUNGEN,
  type TrefferKapsel,
} from "../src/data/trefferkoerper-typen";
import {
  HALTUNG_POSE,
  trefferKoerperAusModell,
  ZOMBIE_ARTEN,
} from "./zombie-modelle";

export function trefferKoerperQuelltext(): string {
  const kapsel = (k: TrefferKapsel): string =>
    `{ g: "${k.g}", a: [${k.a.join(", ")}], b: [${k.b.join(", ")}], r: ${k.r} },`;
  const zeilen: string[] = [
    "// ERZEUGT von `npm run assets:trefferkoerper` (tools/trefferkoerper-bauen.ts)",
    "// aus den Modellmaßen der Toten (HL-33). Nicht von Hand ändern.",
    'import type { TrefferKoerperTabelle } from "./trefferkoerper-typen";',
    "",
    "export const TREFFER_KOERPER: TrefferKoerperTabelle = {",
  ];
  for (const art of ZOMBIE_ARTEN) {
    zeilen.push(`  ${art}: {`);
    for (const h of TREFFER_HALTUNGEN) {
      const { anim, t } = HALTUNG_POSE[h];
      zeilen.push(`    ${h}: [`);
      for (const k of trefferKoerperAusModell(art, anim, t)) {
        zeilen.push(`      ${kapsel(k)}`);
      }
      zeilen.push("    ],");
    }
    zeilen.push("  },");
  }
  zeilen.push("};", "");
  return zeilen.join("\n");
}
