// Fortschritt (HL-09): was über Einsätze hinweg bleibt – Sold, Rekord,
// Ausrüstung, Einstellungen und ein ggf. laufender Einsatz. Reine Buchungen
// und Migration; Speichern/Laden (localStorage) liegt außerhalb von `sim`.
import {
  GRENZEN,
  STANDARD_EINSTELLUNGEN,
  type Einstellungen,
} from "../data/einstellungen";
import type { WeaponDef } from "../data/schema";
import { UPGRADES, type UpgradeId } from "../data/upgrades";
import { schusswaffen, standardWaffe } from "../data/waffen";
import { rekordNach, type EinsatzStand } from "./einsatz";
import { todesGutschrift } from "./wirtschaft";

export const FORMAT_VERSION = 1;

/** HL-16: | { art: "fund"; lagerIndex: number } */
export type AusruestungsRef = { art: "gekauft"; id: string };

/** HL-11: nebenwaffe, nahkampf, kopf */
export interface Ausruestung {
  langwaffe: AusruestungsRef | null;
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

export function neuerFortschritt(): Fortschritt {
  return {
    formatVersion: FORMAT_VERSION,
    sold: 0,
    rekord: 0,
    upgrades: {},
    ausruestung: { langwaffe: { art: "gekauft", id: standardWaffe.id } },
    lager: [],
    einstellungen: { ...STANDARD_EINSTELLUNGEN },
    laufenderEinsatz: null,
  };
}

/** Heimkehr: Einsatz-Sold ins Lager, Rekord anheben, kein laufender Einsatz. */
export function verbucheHeimkehr(
  f: Fortschritt,
  stand: EinsatzStand,
): Fortschritt {
  return {
    ...f,
    sold: f.sold + Math.max(0, stand.einsatzSold),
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
  });
}

export function mitLaufendemEinsatz(
  f: Fortschritt,
  stand: EinsatzStand,
): Fortschritt {
  return { ...f, laufenderEinsatz: { ...stand } };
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

function bereinigeLangwaffe(roh: unknown): AusruestungsRef {
  if (
    istObjekt(roh) &&
    roh.art === "gekauft" &&
    typeof roh.id === "string" &&
    schusswaffen.some((w) => w.id === roh.id)
  ) {
    return { art: "gekauft", id: roh.id };
  }
  return { art: "gekauft", id: standardWaffe.id };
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
  };
}

/**
 * Rohdaten (z. B. aus JSON) → gültiger Fortschritt. `null`, wenn ein Feld
 * fehlt oder den falschen Typ hat (alle acht Felder, `sold`/`rekord` Zahlen
 * ≥ 0). Großzügig nur innen: Einstellungen geklemmt, Upgrades/Langwaffe/
 * laufender Einsatz bereinigt.
 */
export function migriere(roh: unknown): Fortschritt | null {
  if (!istObjekt(roh) || roh.formatVersion !== FORMAT_VERSION) {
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
  return {
    formatVersion: FORMAT_VERSION,
    sold: Math.floor(sold),
    rekord: Math.floor(rekord),
    upgrades: bereinigeUpgrades(roh.upgrades),
    ausruestung: { langwaffe: bereinigeLangwaffe(roh.ausruestung.langwaffe) },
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

/** Null/unbekannt → Standardwaffe (Langgewehr M98). */
export function langwaffeDef(a: Ausruestung): WeaponDef {
  const ref = a.langwaffe;
  if (ref === null) {
    return standardWaffe;
  }
  return schusswaffen.find((w) => w.id === ref.id) ?? standardWaffe;
}
