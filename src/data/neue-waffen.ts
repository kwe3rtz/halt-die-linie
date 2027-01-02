// HL-71: die neuen Waffen für Version 1 (WAFFEN.md „v1-Arsenal“, Werte sind
// Setzungen, design.md §8). Jede ist eine Alternative im selben Platz, kein
// stärkerer Ersatz: Das Rechenmodell sieht sie ungefähr gleichauf mit M98 bzw.
// P08 (`src/sim/neue-waffen.test.ts`). Eingetragen in `waffen.ts` und `mann.ts`.
import type { WeaponDef } from "./schema";

/**
 * Enfeld-Kurzgewehr Mk III (Schütze): 10 Schuss aus zwei Ladestreifen und ein
 * schnellerer Verschluss, dafür weniger Schaden und ein langes Nachladen.
 * Wer zu früh nachlädt, verliert auch hier den Rest (§8, bis zu 9 Patronen).
 */
export const enfeldMk3: WeaponDef = {
  id: "enfeld-mk3",
  name: "Enfeld-Kurzgewehr Mk III",
  category: "repetiergewehr",
  feuerModus: "repetierer",
  basisSchaden: 74,
  durchschlag: 90,
  durchschlagZiele: 2,
  kadenz: 58,
  magazin: 10,
  reserve: 50,
  nachladeArt: "ladestreifen",
  handling: {
    reichweiteOptimal: 50,
    muendungsV: 390,
    schadenAbfallMin: 0.75,
    reichweiteMax: 130,
    streuung: 0.034,
    rueckstoss: 0.45, // ALT/UNGENUTZT – maßgeblich ist gefuehl.rueckstoss
  },
  nation: "albion",
  wandwaffe: false,
  feelTags: ["schnelles-feuer", "praezise", "lange-reichweite"],
  gefuehl: {
    rueckstoss: {
      rad: 0.042,
      dauerMs: 200,
      seit: 0.35,
      streuung: 0.25,
      klettern: 0.004,
      kletternAbklingMs: 550,
    },
  },
  gewichtKg: 4,
};

/**
 * Karabiner M98 (handlich): leichter, schneller gezogen und in der Hand kaum
 * hinderlich, dafür weniger Schaden, Reichweite und Genauigkeit als das M98.
 */
export const karabinerM98: WeaponDef = {
  id: "karabiner-m98",
  name: "Karabiner M98",
  category: "karabiner",
  feuerModus: "repetierer",
  basisSchaden: 80,
  durchschlag: 80,
  durchschlagZiele: 2,
  kadenz: 54,
  magazin: 5,
  reserve: 45,
  nachladeArt: "ladestreifen",
  handling: {
    reichweiteOptimal: 35,
    muendungsV: 340,
    schadenAbfallMin: 0.65,
    reichweiteMax: 100,
    streuung: 0.042,
    rueckstoss: 0.6, // ALT/UNGENUTZT – maßgeblich ist gefuehl.rueckstoss
  },
  nation: "neutral",
  wandwaffe: false,
  feelTags: ["handlich", "hoher-rueckstoss"],
  // Kurzer Lauf, volle Patrone: stößt schärfer als das lange Gewehr.
  gefuehl: {
    rueckstoss: {
      rad: 0.058,
      dauerMs: 210,
      seit: 0.4,
      streuung: 0.3,
      klettern: 0.005,
      kletternAbklingMs: 600,
    },
    muendung: 1.2,
  },
  gewichtKg: 3.6,
  handTempo: 0.98,
  ziehenS: 0.4,
};

/**
 * Webbley-Revolver Mk VI (Grabenkämpfer): schwere, langsame Schüsse. Die
 * Patronen kommen einzeln in die Trommel – das dauert, ist aber jederzeit
 * unterbrechbar und verliert nichts (WAFFEN.md „Revolver“).
 */
export const webbleyMk6: WeaponDef = {
  id: "webbley-mk6",
  name: "Webbley-Revolver Mk VI",
  category: "pistole",
  feuerModus: "halbauto",
  basisSchaden: 58,
  // Wie die P08 höchstens durch einen Arm (Kopf ist 40 dick, §8 [M]).
  durchschlag: 38,
  durchschlagZiele: 2,
  kadenz: 130,
  magazin: 6,
  reserve: 36,
  nachladeArt: "einzeln",
  nachladeS: 0.5,
  handling: {
    reichweiteOptimal: 18,
    muendungsV: 150,
    schadenAbfallMin: 0.5,
    reichweiteMax: 55,
    streuung: 0.055,
    rueckstoss: 0.7, // ALT/UNGENUTZT – maßgeblich ist gefuehl.rueckstoss
  },
  nation: "albion",
  wandwaffe: false,
  feelTags: ["hoher-schaden", "langsam", "kurze-reichweite"],
  gefuehl: {
    rueckstoss: {
      rad: 0.036,
      dauerMs: 210,
      seit: 0.4,
      streuung: 0.3,
      klettern: 0.005,
      kletternAbklingMs: 450,
    },
    muendung: 0.8,
  },
  gewichtKg: 1.1,
};

/**
 * Grabenflinte M97 (HL-93, WAFFEN.md „Sturmtruppler-Arsenal“): zerlegt im
 * Graben alles, taugt auf Distanz nichts. Neun Schrote zu je 16: Auf 3 m fällt
 * ein Schlurfer mit einem Schuss, auf 20 m kommen nur noch einzelne, matte
 * Schrote an. Blei ist weich – Panzerung hält es gut aus (`durchschlag`).
 */
export const grabenflinteM97: WeaponDef = {
  id: "grabenflinte-m97",
  name: "Grabenflinte M97",
  category: "grabenflinte",
  feuerModus: "pump",
  basisSchaden: 16,
  durchschlag: 40,
  durchschlagZiele: 1,
  kadenz: 60,
  magazin: 5,
  reserve: 25,
  nachladeArt: "einzeln",
  nachladeS: 0.6,
  schrote: { zahl: 9, kegelRad: 0.055 },
  abbruchVerliertPatrone: true,
  handling: {
    reichweiteOptimal: 4,
    muendungsV: 200,
    schadenAbfallMin: 0.15,
    reichweiteMax: 24,
    streuung: 0.05,
    rueckstoss: 0.9, // ALT/UNGENUTZT – maßgeblich ist gefuehl.rueckstoss
  },
  nation: "neutral",
  wandwaffe: false,
  feelTags: ["hoher-schaden", "kurze-reichweite", "hoher-rueckstoss"],
  gefuehl: {
    rueckstoss: {
      rad: 0.075,
      dauerMs: 280,
      seit: 0.35,
      streuung: 0.3,
      klettern: 0.006,
      kletternAbklingMs: 600,
    },
    muendung: 1.3,
  },
  gewichtKg: 3.3,
};

/** Kurznamen für enge Zeilen im Unterstand („Enfeld nehmen“). */
export const NEUE_KURZNAMEN: Readonly<Record<string, string>> = {
  [enfeldMk3.id]: "Enfeld",
  [karabinerM98.id]: "Karabiner",
  [webbleyMk6.id]: "Webbley",
  [grabenflinteM97.id]: "Flinte",
};
