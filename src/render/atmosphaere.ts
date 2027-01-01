import { FIXED_DT } from "../loop";
import type { SimState } from "../sim";
import {
  KRISENNEBEL,
  LICHTSTIMMUNGEN,
  type Lichtstimmung,
} from "../data/sektor";
import { NACHT, nebelEndeFuer } from "./nachtlicht";

// Der Abschnittswurf enthält bereits die vom Etappen-Seed bestimmte Stimmung.
// Ein linearer Nebelpass, kein zusätzliches Licht und keine Partikel.
export function atmosphaere(id: Lichtstimmung["id"]) {
  const l = LICHTSTIMMUNGEN.find((l) => l.id === id) ?? LICHTSTIMMUNGEN[0]!;
  return {
    himmel: NACHT.himmelIntensitaet * Math.max(0.9, l.himmel),
    mond: NACHT.mondIntensitaet * Math.max(0.9, l.mond),
    ende: Math.max(NACHT.nebelStart + 16, nebelEndeFuer(l)),
    farbe: l.nebelfarbe,
  };
}

// Sim-Zeit statt Wanduhr: In der Spielpause bleibt die Nebelfront stehen.
export function krisennebel() {
  let seit: number | undefined;
  return (
    tick: number,
    welle: Pick<SimState["wave"], "phase" | "welle">,
    rakete: boolean,
    normalEnde: number,
  ) => {
    const stille = welle.welle === 3 && welle.phase === "pause";
    const krise = welle.welle === 4 && welle.phase === "welle";
    if (!stille || seit === undefined || tick < seit)
      seit = stille ? tick : undefined;
    const anteil = krise
      ? 1
      : seit === undefined
        ? 0
        : Math.min(1, ((tick - seit) * FIXED_DT) / KRISENNEBEL.aufzugS);
    const sicht = rakete
      ? KRISENNEBEL.raketeM
      : Math.min(24, KRISENNEBEL.sichtM);
    return {
      start: NACHT.nebelStart + (sicht - NACHT.nebelStart) * anteil,
      ende: normalEnde + (sicht + KRISENNEBEL.uebergangM - normalEnde) * anteil,
    };
  };
}
