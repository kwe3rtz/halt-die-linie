// Ausdauer (HL-11, design.md §7): Sprint kostet Ausdauer, Gehen und Stehen
// füllen sie wieder. Leer → erschöpft, Sprint gesperrt bis `SPRINT_WIEDER_AB`.
// Zahlen aus `src/data/mann.ts`; reine, in-place fortgeschriebene Logik.
import {
  ERHOLUNG_S,
  SPRINT_DAUER_S,
  SPRINT_WIEDER_AB,
  VERBRAUCH_FREI_KG,
  VERBRAUCH_JE_KG,
} from "../data/mann";

/** Takt der Ausdauer: volle Sprintdauer, Erholung von leer, Verbrauchsfaktor. */
export interface AusdauerWerte {
  sprintS: number;
  erholungS: number;
  verbrauchFaktor: number;
}

/** `anteil` 0…1; `erschoepft` ab leer, bis der Anteil `SPRINT_WIEDER_AB` erreicht. */
export interface AusdauerState {
  anteil: number;
  erschoepft: boolean;
}

/**
 * Werte für ein Gewicht und die Faktoren aus `kampfwerte` (Ausdauer-Upgrade).
 * Über `VERBRAUCH_FREI_KG` kostet jedes kg `VERBRAUCH_JE_KG` mehr Verbrauch.
 */
export function ausdauerWerte(
  gewichtKg: number,
  sprintFaktor = 1,
  erholungFaktor = 1,
): AusdauerWerte {
  return {
    sprintS: SPRINT_DAUER_S * sprintFaktor,
    erholungS: ERHOLUNG_S * erholungFaktor,
    verbrauchFaktor:
      1 + VERBRAUCH_JE_KG * Math.max(0, gewichtKg - VERBRAUCH_FREI_KG),
  };
}

/** Volle Ausdauer (jeder Einsatz beginnt so). */
export function createAusdauer(): AusdauerState {
  return { anteil: 1, erschoepft: false };
}

/**
 * Ein Tick. Mutiert `s`; liefert, ob in diesem Tick gesprintet wird.
 * `willSprinten` = Sprinttaste und Bewegung. Gesprintet wird nur mit Ausdauer
 * übrig und nicht erschöpft; sonst erholt sich die Ausdauer (auch beim Gehen).
 * `zusatz` (HL-46) = Ausdauer je Sekunde für Luftanhalten oder Zoom: Solange
 * sie anliegt (und nicht gesprintet wird), gibt es keine Erholung, sondern
 * Verbrauch; bei leer ist man erschöpft wie nach dem Sprint.
 */
export function advanceAusdauer(
  s: AusdauerState,
  w: AusdauerWerte,
  willSprinten: boolean,
  dt: number,
  zusatz = 0,
): boolean {
  if (s.erschoepft && s.anteil >= SPRINT_WIEDER_AB) {
    s.erschoepft = false;
  }
  const sprintet = willSprinten && !s.erschoepft && s.anteil > 0;
  if (sprintet) {
    s.anteil = Math.max(0, s.anteil - (w.verbrauchFaktor / w.sprintS) * dt);
    if (s.anteil <= 0) {
      s.erschoepft = true;
    }
  } else if (zusatz > 0) {
    s.anteil = Math.max(0, s.anteil - zusatz * dt);
    if (s.anteil <= 0) {
      s.erschoepft = true;
    }
  } else {
    s.anteil = Math.min(1, s.anteil + dt / w.erholungS);
  }
  return sprintet;
}
