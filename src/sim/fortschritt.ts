// Fortschritt (HL-09): was über Einsätze hinweg bleibt – Sold, Rekord,
// Ausrüstung, Einstellungen und ein ggf. laufender Einsatz. Reine Buchungen
// und Migration; Speichern/Laden (localStorage) liegt außerhalb von `sim`.
import {
  GRENZEN,
  STANDARD_EINSTELLUNGEN,
  type Einstellungen,
} from "../data/einstellungen";
import {
  FREI_DURCH,
  PLATZ_DEFS,
  PLATZ_IDS,
  type KopfDef,
  type Platz,
  type PlatzDefs,
} from "../data/mann";
import type { NahkampfDef, WeaponDef } from "../data/schema";
import { UPGRADES, type UpgradeId } from "../data/upgrades";
import { grabenspaten, standardWaffe } from "../data/waffen";
import { rekordNach, type EinsatzStand } from "./einsatz";
import { BROTBEUTEL_PLAETZE } from "../data/funde";
import { wertsachenSold, type Fund } from "./funde";
import { todesGutschrift } from "./wirtschaft";

export const FORMAT_VERSION = 2;

/** Gekauft (immer 100 %, §9) oder ein Fund aus dem Lager (HL-16). */
export type AusruestungsRef =
  { art: "gekauft"; id: string } | { art: "fund"; lagerIndex: number };

/** Die vier Plätze (§9); jeder darf leer sein. */
export interface Ausruestung {
  langwaffe: AusruestungsRef | null;
  nebenwaffe: AusruestungsRef | null;
  nahkampf: AusruestungsRef | null;
  kopf: AusruestungsRef | null;
}

/** HL-16 */
export type LagerEintrag = never;

export interface Fortschritt {
  formatVersion: number;
  sold: number;
  rekord: number;
  upgrades: Partial<Record<UpgradeId, number>>;
  ausruestung: Ausruestung;
  lager: LagerEintrag[];
  einstellungen: Einstellungen;
  laufenderEinsatz: EinsatzStand | null;
}

/** Startausrüstung: M98 und Grabenspaten, Nebenwaffe und Kopf leer. */
export function startAusruestung(): Ausruestung {
  return {
    langwaffe: { art: "gekauft", id: standardWaffe.id },
    nebenwaffe: null,
    nahkampf: { art: "gekauft", id: grabenspaten.id },
    kopf: null,
  };
}

export function neuerFortschritt(): Fortschritt {
  return {
    formatVersion: FORMAT_VERSION,
    sold: 0,
    rekord: 0,
    upgrades: {},
    ausruestung: startAusruestung(),
    lager: [],
    einstellungen: { ...STANDARD_EINSTELLUNGEN },
    laufenderEinsatz: null,
  };
}

/**
 * Heimkehr: Einsatz-Sold und die Wertsachen aus dem Brotbeutel (HL-15) werden
 * Sold, Rekord anheben, kein laufender Einsatz. Gefundene Ausrüstung geht ab
 * HL-16 ins Lager; bis dahin bleibt sie draußen.
 */
export function verbucheHeimkehr(
  f: Fortschritt,
  stand: EinsatzStand,
): Fortschritt {
  return {
    ...f,
    sold:
      f.sold +
      Math.max(0, stand.einsatzSold) +
      wertsachenSold(stand.brotbeutel),
    rekord: rekordNach(f.rekord, stand),
    laufenderEinsatz: null,
  };
}

/**
 * Abbruch (Tod, Tab zu, Neustart): nur der halbe Einsatz-Sold zählt, Funde
 * gehen verloren. Ohne laufenden Einsatz → dieselbe Referenz (idempotent).
 */
export function verbucheAbbruch(f: Fortschritt): Fortschritt {
  const lauf = f.laufenderEinsatz;
  if (lauf === null) {
    return f;
  }
  return verbucheHeimkehr(f, {
    ...lauf,
    einsatzSold: todesGutschrift(lauf.einsatzSold),
    brotbeutel: [],
  });
}

export function mitLaufendemEinsatz(
  f: Fortschritt,
  stand: EinsatzStand,
): Fortschritt {
  return {
    ...f,
    laufenderEinsatz: {
      ...stand,
      brotbeutel: stand.brotbeutel.map((x) => ({ ...x })),
    },
  };
}

export function mitEinstellungen(
  f: Fortschritt,
  e: Einstellungen,
): Fortschritt {
  return { ...f, einstellungen: e };
}

function istObjekt(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}

function ganzeZahl(x: unknown, standard: number, min: number): number {
  if (typeof x !== "number" || !Number.isFinite(x)) {
    return standard;
  }
  return Math.max(min, Math.floor(x));
}

/** Nur bekannte Ids mit ganzzahligen Stufen ≥ 0, geklemmt auf die Maximalstufe. */
function bereinigeUpgrades(roh: unknown): Fortschritt["upgrades"] {
  const aus: Fortschritt["upgrades"] = {};
  if (!istObjekt(roh)) {
    return aus;
  }
  for (const def of UPGRADES) {
    const stufe = roh[def.id];
    if (typeof stufe === "number" && Number.isInteger(stufe) && stufe >= 0) {
      aus[def.id] = Math.min(stufe, def.preise.length);
    }
  }
  return aus;
}

/** v1: ungültig oder `null` → M98 (wie bisher). */
function bereinigeLangwaffeV1(roh: unknown): AusruestungsRef {
  if (
    istObjekt(roh) &&
    roh.art === "gekauft" &&
    typeof roh.id === "string" &&
    PLATZ_IDS.langwaffe.includes(roh.id)
  ) {
    return { art: "gekauft", id: roh.id };
  }
  return { art: "gekauft", id: standardWaffe.id };
}

/**
 * v2: ein Platz bleibt nur belegt, wenn die Id dorthin gehört und
 * freigeschaltet ist. Fund-Verweise werden geleert, solange es kein Lager gibt
 * (HL-16). Sonst leer.
 */
function bereinigePlatz(
  roh: unknown,
  platz: Platz,
  f: Pick<Fortschritt, "upgrades">,
): AusruestungsRef | null {
  if (
    istObjekt(roh) &&
    roh.art === "gekauft" &&
    typeof roh.id === "string" &&
    PLATZ_IDS[platz].includes(roh.id) &&
    freigeschaltet(f, roh.id)
  ) {
    return { art: "gekauft", id: roh.id };
  }
  return null;
}

function bereinigeAusruestung(
  roh: Record<string, unknown>,
  version: 1 | 2,
  f: Pick<Fortschritt, "upgrades">,
): Ausruestung {
  if (version === 1) {
    return {
      ...startAusruestung(),
      langwaffe: bereinigeLangwaffeV1(roh.langwaffe),
    };
  }
  const nahkampf =
    roh.nahkampf === null
      ? null
      : (bereinigePlatz(roh.nahkampf, "nahkampf", f) ?? {
          art: "gekauft" as const,
          id: grabenspaten.id,
        });
  return {
    langwaffe: bereinigePlatz(roh.langwaffe, "langwaffe", f),
    nebenwaffe: bereinigePlatz(roh.nebenwaffe, "nebenwaffe", f),
    nahkampf,
    kopf: bereinigePlatz(roh.kopf, "kopf", f),
  };
}

const FUND_ARTEN: readonly Fund["art"][] = [
  "wertsache",
  "pistole",
  "grabendolch",
  "stahlhelm",
];

/** Gültige Funde aus dem gespeicherten Brotbeutel; Fehlendes/Ungültiges fällt weg. */
function bereinigeBrotbeutel(roh: unknown): Fund[] {
  if (!Array.isArray(roh)) {
    return [];
  }
  const aus: Fund[] = [];
  for (const x of roh) {
    if (
      !istObjekt(x) ||
      typeof x.art !== "string" ||
      !FUND_ARTEN.includes(x.art as Fund["art"])
    ) {
      continue;
    }
    const art = x.art as Fund["art"];
    const name = typeof x.name === "string" ? x.name : art;
    if (art === "wertsache") {
      aus.push({
        art,
        name,
        zustand: null,
        wertSold: ganzeZahl(x.wertSold, 0, 0),
      });
    } else {
      const z =
        typeof x.zustand === "number" && Number.isFinite(x.zustand)
          ? Math.min(1, Math.max(0, x.zustand))
          : 0;
      aus.push({ art, name, zustand: z, wertSold: null });
    }
  }
  return aus.slice(0, BROTBEUTEL_PLAETZE);
}

/** `null` bleibt `null`; alles andere Ungültige wird zum 0-Stand (Abbruch ohne Gutschrift). */
function bereinigeEinsatz(roh: unknown): EinsatzStand | null {
  if (roh === null) {
    return null;
  }
  const o = istObjekt(roh) ? roh : {};
  return {
    etappe: ganzeZahl(o.etappe, 1, 1),
    einsatzSold: ganzeZahl(o.einsatzSold, 0, 0),
    gehalten: ganzeZahl(o.gehalten, 0, 0),
    brotbeutel: bereinigeBrotbeutel(o.brotbeutel),
  };
}

/**
 * Rohdaten (z. B. aus JSON) → gültiger Fortschritt (Format 1 oder 2, Ergebnis
 * immer `FORMAT_VERSION`). `null`, wenn ein Feld
 * fehlt oder den falschen Typ hat (alle acht Felder, `sold`/`rekord` Zahlen
 * ≥ 0). Großzügig nur innen: Einstellungen geklemmt, Upgrades/Langwaffe/
 * laufender Einsatz bereinigt.
 */
export function migriere(roh: unknown): Fortschritt | null {
  if (!istObjekt(roh)) {
    return null;
  }
  const version = roh.formatVersion;
  if (version !== 1 && version !== 2) {
    return null;
  }
  const { sold, rekord } = roh;
  const gueltigeZahl = (x: unknown): x is number =>
    typeof x === "number" && Number.isFinite(x) && x >= 0;
  if (!gueltigeZahl(sold) || !gueltigeZahl(rekord)) {
    return null;
  }
  if (
    !istObjekt(roh.upgrades) ||
    !istObjekt(roh.ausruestung) ||
    !Array.isArray(roh.lager) ||
    !istObjekt(roh.einstellungen) ||
    !("laufenderEinsatz" in roh)
  ) {
    return null;
  }
  const upgrades = bereinigeUpgrades(roh.upgrades);
  return {
    formatVersion: FORMAT_VERSION,
    sold: Math.floor(sold),
    rekord: Math.floor(rekord),
    upgrades,
    ausruestung: bereinigeAusruestung(roh.ausruestung, version, { upgrades }),
    lager: [],
    einstellungen: normalisiereEinstellungen(roh.einstellungen),
    laufenderEinsatz: bereinigeEinsatz(roh.laufenderEinsatz),
  };
}

type ZahlFeld = keyof typeof GRENZEN;

function zahl(roh: unknown, feld: ZahlFeld): number {
  if (typeof roh !== "number" || !Number.isFinite(roh)) {
    return STANDARD_EINSTELLUNGEN[feld];
  }
  const g = GRENZEN[feld];
  return Math.max(g.min, Math.min(g.max, roh));
}

/** Fehlend → Standard, Zahl außerhalb → geklemmt, falscher Typ → Standard. */
export function normalisiereEinstellungen(roh: unknown): Einstellungen {
  const o: Record<string, unknown> =
    typeof roh === "object" && roh !== null
      ? (roh as Record<string, unknown>)
      : {};
  return {
    empfindlichkeit: zahl(o.empfindlichkeit, "empfindlichkeit"),
    yUmkehren:
      typeof o.yUmkehren === "boolean"
        ? o.yUmkehren
        : STANDARD_EINSTELLUNGEN.yUmkehren,
    lautstaerke: zahl(o.lautstaerke, "lautstaerke"),
    sichtfeldGrad: zahl(o.sichtfeldGrad, "sichtfeldGrad"),
  };
}

/** Id eines gekauften Verweises, sonst `null` (leer oder Fund bis HL-16). */
function gekaufteId(ref: AusruestungsRef | null): string | null {
  return ref !== null && ref.art === "gekauft" ? ref.id : null;
}

/** Die gekaufte Def im Platz (aus `PLATZ_DEFS`); leer, Fund oder unbekannt → `null`. */
function gekaufteDef<P extends Platz>(
  a: Ausruestung,
  platz: P,
): PlatzDefs[P][number] | null {
  const id = gekaufteId(a[platz]);
  const defs: readonly PlatzDefs[P][number][] = PLATZ_DEFS[platz];
  return defs.find((d) => d.id === id) ?? null;
}

/**
 * Leer/Fund/unbekannt → `null` (ohne Langwaffe, kein Rückfall auf die
 * Standardwaffe; Gewicht und Sim sehen dasselbe).
 */
export function langwaffeDef(a: Ausruestung): WeaponDef | null {
  return gekaufteDef(a, "langwaffe");
}

/** Leer/Fund/unbekannt → `null`. */
export function nebenwaffeDef(a: Ausruestung): WeaponDef | null {
  return gekaufteDef(a, "nebenwaffe");
}

/** Leer/Fund/unbekannt → Grabenspaten (Nahkampf ist immer dabei, §8). */
export function nahkampfDef(a: Ausruestung): NahkampfDef {
  return gekaufteDef(a, "nahkampf") ?? grabenspaten;
}

/** Leer/Fund/unbekannt → `null`. */
export function kopfDef(a: Ausruestung): KopfDef | null {
  return gekaufteDef(a, "kopf");
}

/** Ab Start frei oder das zugehörige Upgrade mit Stufe ≥ 1; unbekannt → nein. */
export function freigeschaltet(
  f: Pick<Fortschritt, "upgrades">,
  id: string,
): boolean {
  const upgrade = Object.hasOwn(FREI_DURCH, id) ? FREI_DURCH[id] : undefined;
  if (upgrade === undefined) {
    return false;
  }
  return upgrade === null || (f.upgrades[upgrade] ?? 0) >= 1;
}

/**
 * Umrüsten im Unterstand: `id` in den Platz legen, `null` leert ihn. Falscher
 * Platz, unbekannte oder nicht freigeschaltete Id → dieselbe Referenz.
 */
export function ruesteUm(
  f: Fortschritt,
  platz: Platz,
  id: string | null,
): Fortschritt {
  if (
    id !== null &&
    (!PLATZ_IDS[platz].includes(id) || !freigeschaltet(f, id))
  ) {
    return f;
  }
  const ref: AusruestungsRef | null =
    id === null ? null : { art: "gekauft", id };
  return { ...f, ausruestung: { ...f.ausruestung, [platz]: ref } };
}
