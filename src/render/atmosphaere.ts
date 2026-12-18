import { LICHTSTIMMUNGEN, type Lichtstimmung } from "../data/sektor";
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
