// Funde, Fundstellen und Brotbeutel (HL-15, design.md §5, §9, §10): Je Etappe
// liegen drei Fundstellen im Abschnitt. E 1 s halten legt den Fund in den
// Brotbeutel (4 Plätze). Wertsachen werden beim Heimkehren zu Sold, wer fällt,
// verliert alles.
//
// Rein/in-place, kein Babylon, Zeit nur als `dt`, Zufall nur aus dem
// übergebenen `Rng` (goldene Regel).
import {
  BROCKEN_FUND_CHANCE,
  BROTBEUTEL_PLAETZE,
  FUND_ANTEILE,
  FUND_NAMEN,
  FUND_ZUSTAND,
  FUNDSTELLEN_ARTEN,
  PLUENDERN_HOEHE_M,
  PLUENDERN_REICHWEITE_M,
  PLUENDERN_S,
  WERTSACHE_ANTEIL,
  WERTSACHEN_NAMEN,
  type FundArt,
  type FundstellenArt,
} from "../data/funde";
import type { Vec3 } from "./math";
import type { Rng } from "./rng";
import { etappenGrundsold } from "./wirtschaft";

export type { FundArt, FundstellenArt } from "../data/funde";

export interface Fund {
  art: FundArt;
  /** Anzeigename („Taschenuhr“, „P08“). */
  name: string;
  /** Zustand 0..1 bei Ausrüstung, `null` bei Wertsachen. */
  zustand: number | null;
  /** Sold beim Heimkehren, nur bei Wertsachen; sonst `null`. */
  wertSold: number | null;
}

export interface Fundstelle {
  id: string;
  art: FundstellenArt;
  pos: Vec3;
  /** `null`: schon geplündert. */
  fund: Fund | null;
  /** Wie lange E hier schon gehalten wird (s). */
  zeit: number;
}

/** Was der Brotbeutel und die Fundstellen im Einsatz brauchen. */
export interface FundeStand {
  brotbeutel: Fund[];
  fundstellen: Fundstelle[];
}

/** Plündern im HUD: die Fundstelle in Reichweite. */
export interface PluenderStatus {
  stelle: string;
  art: FundstellenArt;
  /** Fortschritt 0..1. */
  anteil: number;
  /** Brotbeutel voll: der Fund bleibt liegen. */
  voll: boolean;
}

/**
 * Würfelt einen Fund (§10): Wertsache 60 %, P08 15 %, Grabendolch 10 %,
 * Stahlhelm 15 %. Zustand 30–70 %, Wert 5–10 % von S(etappe), gerundet.
 * Züge: Art, dann Wert und Name bzw. Zustand.
 */
export function wuerfleFund(rng: Rng, etappe: number): Fund {
  const summe = FUND_ANTEILE.reduce((s, a) => s + a.anteil, 0);
  let wurf = rng.next() * summe;
  let art: FundArt = FUND_ANTEILE[FUND_ANTEILE.length - 1]!.art;
  for (const a of FUND_ANTEILE) {
    if (wurf < a.anteil) {
      art = a.art;
      break;
    }
    wurf -= a.anteil;
  }
  if (art === "wertsache") {
    const anteil = rng.range(WERTSACHE_ANTEIL.min, WERTSACHE_ANTEIL.max);
    const wertSold = Math.round(etappenGrundsold(etappe) * anteil);
    const name = WERTSACHEN_NAMEN[rng.int(0, WERTSACHEN_NAMEN.length - 1)]!;
    return { art, name, zustand: null, wertSold };
  }
  const zustand = rng.range(FUND_ZUSTAND.min, FUND_ZUSTAND.max);
  return { art, name: FUND_NAMEN[art], zustand, wertSold: null };
}

/**
 * Belegt die gewürfelten Plätze des Abschnitts mit Fundstellen der Etappe:
 * je Platz Aussehen und Fund. Ids `f<nummer>-<i>`.
 */
export function legeFundstellen(
  plaetze: readonly Vec3[],
  etappe: number,
  nummer: number,
  rng: Rng,
): Fundstelle[] {
  return plaetze.map((p, i) => ({
    id: `f${nummer}-${i}`,
    art: FUNDSTELLEN_ARTEN[rng.int(0, FUNDSTELLEN_ARTEN.length - 1)]!,
    pos: { x: p.x, y: p.y, z: p.z },
    fund: wuerfleFund(rng, etappe),
    zeit: 0,
  }));
}

/** Ein gefallener Brocken lässt mit 5 % etwas fallen (§10); sonst `null`. */
export function brockenFund(rng: Rng, etappe: number): Fund | null {
  return rng.next() < BROCKEN_FUND_CHANCE ? wuerfleFund(rng, etappe) : null;
}

/** Die nächste gefüllte Fundstelle in Reichweite des Spielers, sonst `null`. */
export function fundstelleInReichweite(
  stellen: readonly Fundstelle[],
  spieler: Vec3,
): Fundstelle | null {
  let best: Fundstelle | null = null;
  let bestAbstand = Infinity;
  for (const s of stellen) {
    if (s.fund === null) continue;
    const d = Math.hypot(s.pos.x - spieler.x, s.pos.z - spieler.z);
    if (
      d <= PLUENDERN_REICHWEITE_M &&
      Math.abs(s.pos.y - spieler.y) <= PLUENDERN_HOEHE_M &&
      d < bestAbstand
    ) {
      best = s;
      bestAbstand = d;
    }
  }
  return best;
}

/**
 * Plündert die Fundstelle `stelleId` für `dt` Sekunden (E gehalten). Mutiert
 * `e`. Voller Brotbeutel → `brotbeutel_voll`, der Fund bleibt liegen und der
 * Fortschritt steht auf 0 (Review Focus 5). Nach `PLUENDERN_S` wandert der Fund
 * in den Brotbeutel → `fertig`. Leere oder unbekannte Stelle → `fertig` ohne
 * Änderung.
 */
export function pluendere(
  e: FundeStand,
  stelleId: string,
  dt: number,
): "laeuft" | "fertig" | "brotbeutel_voll" {
  const s = e.fundstellen.find((x) => x.id === stelleId);
  if (!s || s.fund === null) {
    return "fertig";
  }
  if (e.brotbeutel.length >= BROTBEUTEL_PLAETZE) {
    s.zeit = 0;
    return "brotbeutel_voll";
  }
  s.zeit += dt;
  if (s.zeit + 1e-9 < PLUENDERN_S) {
    return "laeuft";
  }
  e.brotbeutel.push(s.fund);
  s.fund = null;
  s.zeit = 0;
  return "fertig";
}

/**
 * Ein Tick Plündern: Stelle in Reichweite suchen, bei gehaltenem E plündern;
 * jede andere Stelle verliert ihren angefangenen Fortschritt. Liefert den
 * HUD-Stand und ggf. den eben eingesteckten Fund.
 */
export function pluenderSchritt(
  e: FundeStand,
  spieler: Vec3,
  gehalten: boolean,
  dt: number,
): {
  status: PluenderStatus | null;
  gefunden: { fund: Fund; pos: Vec3 } | null;
} {
  const stelle = fundstelleInReichweite(e.fundstellen, spieler);
  for (const s of e.fundstellen) {
    if (s !== stelle || !gehalten) {
      s.zeit = 0;
    }
  }
  if (stelle === null) {
    return { status: null, gefunden: null };
  }
  const fund = stelle.fund;
  let ergebnis: ReturnType<typeof pluendere> | null = null;
  if (gehalten) {
    ergebnis = pluendere(e, stelle.id, dt);
  }
  if (ergebnis === "fertig" && fund !== null) {
    return { status: null, gefunden: { fund, pos: { ...stelle.pos } } };
  }
  return {
    status: {
      stelle: stelle.id,
      art: stelle.art,
      anteil: Math.min(1, stelle.zeit / PLUENDERN_S),
      voll: e.brotbeutel.length >= BROTBEUTEL_PLAETZE,
    },
    gefunden: null,
  };
}

/** Sold aller Wertsachen im Brotbeutel. */
export function wertsachenSold(brotbeutel: readonly Fund[]): number {
  return brotbeutel.reduce((s, f) => s + (f.wertSold ?? 0), 0);
}

/** „Taschenuhr“, „P08 (55 %)“ */
export function fundText(f: Fund): string {
  return f.zustand === null
    ? f.name
    : `${f.name} (${Math.round(f.zustand * 100)} %)`;
}
