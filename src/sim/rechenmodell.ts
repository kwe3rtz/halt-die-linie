// Rechenmodell (design.md §16.2, Weg A): Druck einer Etappe gegen die
// Tötungsleistung der Ausrüstung. Rechnet auf denselben `Kampfwerten` wie die
// Sim, mit Erwartungswerten – rein und deterministisch, kein Rng.
// Nutzer: Stopp-Hinweis („⚠ empfohlen: …“), Korridor-Test, `npm run modell`.
import {
  ANMARSCH_FIX_S,
  GRABEN_ANTEIL,
  GRABEN_AUSDAUER_BONUS,
  HALTEZEIT_GEWICHT,
  HALTEZEIT_S,
  KNAPP_SCHWELLE,
  LICHT_BONUS,
  MAX_EINSAETZE,
  MODELL_SCHROT_ANTEIL,
  MODELL_SCHUSS,
  NACHLADE_VERLUST_ANTEIL,
  NAHKAMPF_RISIKO,
  NAHKAMPF_TREFFER,
  REFERENZ_REIHENFOLGE,
  SCHUETZE_NEBEN_ANTEIL,
  TODESRISIKO_KNAPP,
  UNTERSTAND_S,
  type ModellSchuss,
} from "../data/rechenmodell";
import { gegnerDefs } from "../data/gegner";
import { KOPFTREFFER_FAKTOR } from "../data/treffer";
import { UPGRADES, type UpgradeId } from "../data/upgrades";
import { SPAWN_ABSTAND_S } from "../data/wirtschaft";
import { langgewehrM98 } from "../data/waffen";
import { neuerFortschritt } from "./fortschritt";
import {
  kampfwerte,
  ruesteGekauftesAus,
  traegtGekauftes,
  upgradeDef,
  vollausbau,
  type Kampfwerte,
  type NahkampfWerte,
  type SchussWerte,
} from "./upgrades";
import { panzerFaktor } from "./panzerung";
import { gegnerAnzahl, gegnerMischung, hpFaktor } from "./wave";
import { erwarteterEinsatzSold, etappenSoldModell } from "./wirtschaft";

export type Spielweise = "schuetze" | "grabenkaempfer";

/** Bis zu dieser Etappe sucht das Modell (Schutz vor Endlosschleifen). */
const ETAPPE_OBERGRENZE = 500;

// ---------------------------------------------------------------------------
// Gegner der Etappe
// ---------------------------------------------------------------------------

interface GegnerAnteilHp {
  anteil: number;
  /** HP mit Etappen-Faktor (exakt, für Durchschnitt und Druck). */
  hp: number;
}

function mischungMitHp(etappe: number): GegnerAnteilHp[] {
  const mischung = gegnerMischung(etappe);
  const summe = mischung.reduce((s, m) => s + m.gewicht, 0);
  // Panzerung (HL-27b) macht die Toten im Mittel zäher.
  const faktor = hpFaktor(etappe) * panzerFaktor(etappe);
  return mischung.map((m) => {
    const def = gegnerDefs.find((g) => g.id === m.defId);
    if (def === undefined) {
      throw new Error(`Unbekannter Gegner in der Mischung: ${m.defId}`);
    }
    return { anteil: m.gewicht / summe, hp: def.hp * faktor };
  });
}

function hpProKill(mix: readonly GegnerAnteilHp[]): number {
  return mix.reduce((s, g) => s + g.anteil * g.hp, 0);
}

/** Gegner-HP der ganzen Etappe: `G(n) × Ø-HP × HP-Faktor(n)`. */
function etappeHp(etappe: number): number {
  return gegnerAnzahl(etappe) * hpProKill(mischungMitHp(etappe));
}

// ---------------------------------------------------------------------------
// Treffer bis zum Kill
// ---------------------------------------------------------------------------

/** Je Waffe (Schaden, Kopf) die erwarteten Treffer für 0…n Rest-HP. */
const TREFFER_CACHE = new Map<string, number[]>();

/**
 * Erwartete Treffer bis zum Kill (Kopfanteil, Überschuss verfällt), über
 * ganzzahlige Rest-HP gerechnet und je Waffe gemerkt.
 */
function trefferBisKill(
  hp: number,
  schaden: number,
  kopf: number,
  kopfFaktor: number,
): number {
  const ziel = Math.max(0, Math.ceil(hp - 1e-9));
  const schluessel = `${schaden}|${kopf}|${kopfFaktor}`;
  let f = TREFFER_CACHE.get(schluessel);
  if (f === undefined) {
    f = [0];
    TREFFER_CACHE.set(schluessel, f);
  }
  const kopfSchaden = schaden * kopfFaktor;
  for (let r = f.length; r <= ziel; r++) {
    const nachKopf = f[Math.max(0, r - kopfSchaden)] ?? 0;
    const nachKoerper = f[Math.max(0, r - schaden)] ?? 0;
    f.push(1 + kopf * nachKopf + (1 - kopf) * nachKoerper);
  }
  return f[ziel] ?? 0;
}

// ---------------------------------------------------------------------------
// Leistung
// ---------------------------------------------------------------------------

function modellSchuss(id: string): ModellSchuss {
  return MODELL_SCHUSS[id] ?? (MODELL_SCHUSS[langgewehrM98.id] as ModellSchuss);
}

/**
 * Schuss/s inkl. Nachladen. Je Zyklus gehen `verlustAnteil` des Magazins
 * beim Nachladen verloren (Hardcore-Nachladen, HL-21).
 */
export function schussProS(
  def: { magazin: number; kadenz: number },
  nachladeS: number,
  verlustAnteil: number,
): number {
  const schussJeZyklus = def.magazin * (1 - verlustAnteil);
  const zyklus = schussJeZyklus / (def.kadenz / 60) + nachladeS;
  return schussJeZyklus / zyklus;
}

/** Kills/s einer Schusswaffe gegen die Mischung (Schuss/s inkl. Nachladen). */
function killsProSSchuss(
  w: SchussWerte,
  mix: readonly GegnerAnteilHp[],
): number {
  const { def } = w;
  const m = modellSchuss(def.id);
  const schaden = def.schrote
    ? Math.round(def.basisSchaden * def.schrote.zahl * MODELL_SCHROT_ANTEIL)
    : def.basisSchaden;
  const schussRate = schussProS(def, w.nachladeS, NACHLADE_VERLUST_ANTEIL);
  return mix.reduce(
    (s, g) =>
      s +
      (g.anteil * schussRate * m.treffer) /
        trefferBisKill(g.hp, schaden, m.kopf, KOPFTREFFER_FAKTOR),
    0,
  );
}

/** Kills/s im Nahkampf gegen die Mischung (mit Risiko-Abschlag). */
function killsProSNahkampf(
  w: NahkampfWerte,
  mix: readonly GegnerAnteilHp[],
): number {
  const schlagProS = 1 / w.def.intervall;
  const risiko = NAHKAMPF_RISIKO[w.risikoArt];
  return mix.reduce(
    (s, g) =>
      s +
      (g.anteil * schlagProS * NAHKAMPF_TREFFER * risiko) /
        trefferBisKill(g.hp, w.def.schaden, 0, 1),
    0,
  );
}

/**
 * Tötungsleistung in HP/s gegen die Mischung der Etappe. Schütze braucht eine
 * Langwaffe, Grabenkämpfer die P08; es zählt die bessere Spielweise.
 */
export function leistung(
  k: Kampfwerte,
  etappe: number,
  koennen: number,
): { hpProS: number; spielweise: Spielweise } {
  const mix = mischungMitHp(etappe);
  const nah = killsProSNahkampf(k.nahkampf, mix);
  const neben = k.nebenwaffe === null ? 0 : killsProSSchuss(k.nebenwaffe, mix);

  const schuetze =
    k.langwaffe === null
      ? 0
      : killsProSSchuss(k.langwaffe, mix) +
        SCHUETZE_NEBEN_ANTEIL * Math.max(neben, nah);
  const graben =
    k.nebenwaffe === null
      ? 0
      : (GRABEN_ANTEIL * neben + GRABEN_ANTEIL * nah) *
        (1 + GRABEN_AUSDAUER_BONUS * k.stufen.ausdauer);

  const spielweise: Spielweise =
    schuetze >= graben ? "schuetze" : "grabenkaempfer";
  const killsProS = Math.max(schuetze, graben);
  const licht = 1 + LICHT_BONUS * k.stufen.leuchtraketen;
  return { hpProS: killsProS * hpProKill(mix) * licht * koennen, spielweise };
}

// ---------------------------------------------------------------------------
// Druck, Dauer, Bewertung
// ---------------------------------------------------------------------------

/** Haltezeit der Stellung in s (Brüstung, Draht, Helm, Ausdauer). */
function haltezeitS(k: Kampfwerte): number {
  let zuschlag = 0;
  for (const def of UPGRADES) {
    zuschlag += (HALTEZEIT_GEWICHT[def.id] ?? 0) * k.stufen[def.id];
  }
  return HALTEZEIT_S * (1 + zuschlag);
}

/** Druck `D(n)` = Gegner-HP der Etappe / Haltezeit, HP/s. */
export function druck(k: Kampfwerte, etappe: number): number {
  return etappeHp(etappe) / haltezeitS(k);
}

function ld(k: Kampfwerte, etappe: number, koennen: number): number {
  return leistung(k, etappe, koennen).hpProS / druck(k, etappe);
}

/** Dauer `T(n)` = Anmarsch + max(Spawn-Takt, Gegner-HP / Leistung), s. */
export function dauerS(k: Kampfwerte, etappe: number, koennen: number): number {
  const { hpProS } = leistung(k, etappe, koennen);
  const kampf = hpProS > 0 ? etappeHp(etappe) / hpProS : Infinity;
  return (
    ANMARSCH_FIX_S + Math.max(gegnerAnzahl(etappe) * SPAWN_ABSTAND_S, kampf)
  );
}

/**
 * Kampfwerte nach dem Kauf der nächsten Stufe (ohne Preisprüfung); das
 * Gekaufte kommt wie beim Kauf in seinen Platz, wenn der frei ist.
 */
function mitStufeMehr(k: Kampfwerte, id: UpgradeId): Kampfwerte {
  return kampfwerte(
    {
      upgrades: { ...k.stufen, [id]: k.stufen[id] + 1 },
      perks: { gekauft: k.perks, angelegt: k.perks },
    },
    ruesteGekauftesAus(k.ausruestung, id),
  );
}

/**
 * Ist die Etappe haltbar (L/D ≥ 1), knapp (1 ≤ L/D < 1,2)? Wenn nicht haltbar:
 * das `imSpiel`-Upgrade mit dem größten L/D-Zuwachs je Sold der nächsten
 * Stufe (Gleichstand: Reihenfolge in `UPGRADES`; ohne Zuwachs keins).
 */
export function bewerteEtappe(
  k: Kampfwerte,
  etappe: number,
  koennen: number,
): {
  ld: number;
  haltbar: boolean;
  knapp: boolean;
  empfehlung: UpgradeId | null;
} {
  const wert = ld(k, etappe, koennen);
  const haltbar = wert >= 1;
  const knapp = haltbar && wert < KNAPP_SCHWELLE;
  let empfehlung: UpgradeId | null = null;
  if (!haltbar) {
    let bester = 0;
    for (const def of UPGRADES) {
      const preis = def.preise[k.stufen[def.id]];
      if (!def.imSpiel || preis === undefined) continue;
      const zuwachs =
        (ld(mitStufeMehr(k, def.id), etappe, koennen) - wert) / preis;
      if (zuwachs > bester) {
        bester = zuwachs;
        empfehlung = def.id;
      }
    }
  }
  return { ld: wert, haltbar, knapp, empfehlung };
}

/** Tiefste Etappe, bis zu der jede Etappe haltbar ist (0 = nicht einmal Etappe 1). */
export function tiefsteHaltbareEtappe(k: Kampfwerte, koennen: number): number {
  let n = 0;
  while (n < ETAPPE_OBERGRENZE && ld(k, n + 1, koennen) >= 1) {
    n++;
  }
  return n;
}

// ---------------------------------------------------------------------------
// Referenzspieler (§16.2)
// ---------------------------------------------------------------------------

/**
 * Referenzspieler mit Erwartungswerten: rückt vor, solange die nächste Etappe
 * bequem haltbar ist (L/D ≥ 1,2); eine knappe Etappe wagt er, fällt dort mit
 * 25 % und kehrt danach um. Im Unterstand kauft er in fester Reihenfolge, was
 * die Kasse hergibt. `etappenBisAllesGekauft` ist ein Erwartungswert.
 */
export function simuliereReferenzspieler(koennen: number): {
  etappenBisAllesGekauft: number;
  minuten: number;
  einsaetze: number;
  rekord: number;
} {
  const ausruestung = neuerFortschritt().ausruestung;
  const upgrades: Partial<Record<UpgradeId, number>> = {};
  let k = kampfwerte({ upgrades }, ausruestung);
  let kasse = 0;
  let etappen = 0;
  let zeitS = 0;
  let einsaetze = 0;
  let rekord = 0;
  let i = 0;

  const naechsterPreis = (): number => {
    const id = REFERENZ_REIHENFOLGE[i];
    if (id === undefined) return Infinity;
    return upgradeDef(id).preise[upgrades[id] ?? 0] ?? Infinity;
  };

  while (i < REFERENZ_REIHENFOLGE.length && einsaetze < MAX_EINSAETZE) {
    einsaetze++;
    let n = 0;
    let summe = 0;
    let p = 1; // Wahrscheinlichkeit, noch am Leben zu sein
    while (n < ETAPPE_OBERGRENZE) {
      const q = ld(k, n + 1, koennen);
      if (q < 1 && n > 0) break;
      n++;
      zeitS += dauerS(k, n, koennen) * p;
      etappen += p;
      if (q < KNAPP_SCHWELLE) p *= 1 - TODESRISIKO_KNAPP;
      summe += etappenSoldModell(n);
      rekord = Math.max(rekord, n);
      if (q < KNAPP_SCHWELLE) break; // nach einer knappen Etappe kehrt er um
    }
    kasse += erwarteterEinsatzSold(summe, p);
    zeitS += UNTERSTAND_S;

    let gekauft = false;
    while (kasse >= naechsterPreis()) {
      const id = REFERENZ_REIHENFOLGE[i] as UpgradeId;
      kasse -= naechsterPreis();
      upgrades[id] = (upgrades[id] ?? 0) + 1;
      i++;
      gekauft = true;
    }
    if (gekauft) {
      // Er trägt, was er kauft.
      k = kampfwerte({ upgrades }, traegtGekauftes(upgrades, ausruestung));
    }
  }

  return {
    etappenBisAllesGekauft: etappen,
    minuten: zeitS / 60,
    einsaetze,
    rekord,
  };
}

// ---------------------------------------------------------------------------
// Tabelle (§16.3)
// ---------------------------------------------------------------------------

export interface EtappenZeile {
  etappe: number;
  gegner: number;
  hpFaktor: number;
  sold: number;
  start: { ld: number; dauerS: number | null };
  voll: { ld: number; spielweise: Spielweise; dauerS: number | null };
}

/** Etappen 1 … `bis` mit Startausrüstung und Vollausbau; Dauer `null`, wenn nicht haltbar. */
export function etappenTabelle(koennen: number, bis: number): EtappenZeile[] {
  const ausruestung = neuerFortschritt().ausruestung;
  const start = kampfwerte({ upgrades: {} }, ausruestung);
  const alles = vollausbau();
  const voll = kampfwerte(
    { upgrades: alles },
    traegtGekauftes(alles, ausruestung),
  );
  const zeilen: EtappenZeile[] = [];
  for (let n = 1; n <= bis; n++) {
    const ldStart = ld(start, n, koennen);
    const ldVoll = ld(voll, n, koennen);
    zeilen.push({
      etappe: n,
      gegner: gegnerAnzahl(n),
      hpFaktor: hpFaktor(n),
      sold: etappenSoldModell(n),
      start: {
        ld: ldStart,
        dauerS: ldStart >= 1 ? dauerS(start, n, koennen) : null,
      },
      voll: {
        ld: ldVoll,
        spielweise: leistung(voll, n, koennen).spielweise,
        dauerS: ldVoll >= 1 ? dauerS(voll, n, koennen) : null,
      },
    });
  }
  return zeilen;
}
