// Lager (HL-16, design.md §9, §10): gefundene Ausrüstung daheim. Anlegen,
// ablegen, instand setzen, verkaufen; am Stopp aus dem Brotbeutel umrüsten.
// Rein: jede Buchung liefert einen neuen Stand, ungültig → dieselbe Referenz
// bzw. `null`.
import { INSTAND_MAX, LAGER_PLAETZE } from "../data/funde";
import { FUND_AUSRUESTUNG, type Platz } from "../data/mann";
import {
  alsFund,
  alsLagerEintrag,
  fundKaufpreis,
  instandKosten,
  verkaufErloes,
  type Fund,
  type LagerEintrag,
} from "./funde";
import {
  ruesteUm,
  type Ausruestung,
  type AusruestungsRef,
  type Fortschritt,
} from "./fortschritt";

export {
  einlagern,
  fundKaufpreis,
  instandKosten,
  verkaufErloes,
  zustandsFaktor,
} from "./funde";
export type { LagerEintrag } from "./funde";

/** Instand setzen auf 90 % (§10). Sold wird nie negativ. */
export function setzeInstand(
  f: Fortschritt,
  index: number,
):
  | { ok: true; f: Fortschritt }
  | { ok: false; grund: "unbekannt" | "maximal" | "zu_wenig_sold" } {
  const e = f.lager[index];
  if (e === undefined) {
    return { ok: false, grund: "unbekannt" };
  }
  if (e.zustand >= INSTAND_MAX) {
    return { ok: false, grund: "maximal" };
  }
  const kosten = instandKosten(fundKaufpreis(e.art), e.zustand);
  if (f.sold < kosten) {
    return { ok: false, grund: "zu_wenig_sold" };
  }
  return {
    ok: true,
    f: {
      ...f,
      sold: f.sold - kosten,
      lager: f.lager.map((x, i) =>
        i === index ? { ...x, zustand: INSTAND_MAX } : x,
      ),
    },
  };
}

/** Verkaufen (§10): Eintrag weg, Erlös dazu. Unbekannt → dieselbe Referenz. */
export function verkaufe(f: Fortschritt, index: number): Fortschritt {
  const e = f.lager[index];
  if (e === undefined) {
    return f;
  }
  return {
    ...f,
    sold: f.sold + verkaufErloes(fundKaufpreis(e.art), e.zustand),
    lager: f.lager.filter((_, i) => i !== index),
  };
}

/**
 * Im Unterstand: Fund aus dem Lager in seinen Platz legen. Ein dort getragener
 * Fund tauscht mit ihm den Platz im Lager; Gekauftes wird einfach abgelegt.
 */
export function legeAusLagerAn(f: Fortschritt, index: number): Fortschritt {
  const e = f.lager[index];
  if (e === undefined) {
    return f;
  }
  const platz = FUND_AUSRUESTUNG[e.art].platz;
  const jetzt = f.ausruestung[platz];
  const lager = f.lager.filter((_, i) => i !== index);
  if (jetzt !== null && jetzt.art === "fund") {
    lager.splice(index, 0, { ...jetzt.fund });
  }
  const ref: AusruestungsRef = { art: "fund", fund: { ...e } };
  return { ...f, lager, ausruestung: { ...f.ausruestung, [platz]: ref } };
}

/** Im Unterstand: Platz leeren; ein Fund kommt ins Lager (voll → dieselbe Referenz). */
export function legeAb(f: Fortschritt, platz: Platz): Fortschritt {
  return ruesteUm(f, platz, null);
}

/**
 * Am Stopp (§9): Ausrüstungs-Fund `index` aus dem Brotbeutel anlegen. Ein dort
 * getragener Fund kommt an seine Stelle in den Brotbeutel, Gekauftes bleibt
 * daheim im Lager. Wertsache oder unbekannt → `null`.
 */
export function legeAusBeutelAn(
  a: Ausruestung,
  brotbeutel: readonly Fund[],
  index: number,
): { ausruestung: Ausruestung; brotbeutel: Fund[] } | null {
  const f = brotbeutel[index];
  const e: LagerEintrag | null = f === undefined ? null : alsLagerEintrag(f);
  if (e === null) {
    return null;
  }
  const platz = FUND_AUSRUESTUNG[e.art].platz;
  const jetzt = a[platz];
  const beutel = brotbeutel.map((x) => ({ ...x }));
  if (jetzt !== null && jetzt.art === "fund") {
    beutel[index] = alsFund(jetzt.fund);
  } else {
    beutel.splice(index, 1);
  }
  return {
    ausruestung: { ...a, [platz]: { art: "fund", fund: e } },
    brotbeutel: beutel,
  };
}

/** Passt noch etwas ins Lager? */
export function lagerFrei(f: Pick<Fortschritt, "lager">): number {
  return Math.max(0, LAGER_PLAETZE - f.lager.length);
}
