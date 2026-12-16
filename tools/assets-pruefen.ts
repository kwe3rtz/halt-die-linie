// `npm run assets:pruefen`: prüft jedes Modell gegen die Grenzen aus HL-07
// (design.md §13): ≤ 4.000 Dreiecke, eine Textur, alle sechs Animationen,
// und jede Datei steht in CREDITS.md.
import { readdirSync, readFileSync } from "node:fs";
import { pruefeGlb } from "./glb";
import { ZOMBIE_ANIMATIONEN } from "../src/render/zombie-animation";

export const MAX_DREIECKE = 4000;

export function maengel(
  datei: string,
  bytes: Uint8Array,
  credits: string,
): string[] {
  const b = pruefeGlb(bytes);
  const out: string[] = [];
  if (b.dreiecke > MAX_DREIECKE)
    out.push(`${datei}: ${b.dreiecke} Dreiecke (> ${MAX_DREIECKE})`);
  if (b.texturen !== 1) out.push(`${datei}: ${b.texturen} Texturen (soll 1)`);
  for (const a of ZOMBIE_ANIMATIONEN) {
    if (!b.animationen.includes(a))
      out.push(`${datei}: Animation „${a}“ fehlt`);
  }
  const name = datei.split("/").pop() ?? datei;
  if (!credits.includes(name)) out.push(`${datei}: fehlt in CREDITS.md`);
  return out;
}

export function pruefeOrdner(ordner: string, credits: string): string[] {
  return readdirSync(ordner)
    .filter((f) => f.endsWith(".glb"))
    .flatMap((f) =>
      maengel(
        `${ordner}/${f}`,
        new Uint8Array(readFileSync(`${ordner}/${f}`)),
        credits,
      ),
    );
}

if (process.argv[1]?.endsWith("assets-pruefen.ts")) {
  const fehler = pruefeOrdner(
    "public/assets/zombies",
    readFileSync("CREDITS.md", "utf8"),
  );
  for (const f of fehler) console.error(f);
  console.log(
    fehler.length ? `${fehler.length} Mängel` : "Alle Modelle in Ordnung.",
  );
  process.exit(fehler.length ? 1 : 0);
}
