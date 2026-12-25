// Fortschritt (HL-09): was über Einsätze hinweg bleibt – Sold, Rekord,
// Ausrüstung, Einstellungen und ein ggf. laufender Einsatz. Reine Buchungen
// und Migration; Speichern/Laden (localStorage) liegt außerhalb von `sim`.
import {
  FORMEN,
  GRENZEN,
  STANDARD_EINSTELLUNGEN,
  ZIEL_MODI,
  type Einstellungen,
} from "../data/einstellungen";
import {
  FREI_DURCH,
  FUND_AUSRUESTUNG,
  PLATZ_DEFS,
  PLATZ_IDS,
  type KopfDef,
  type Platz,
  type PlatzDefs,
} from "../data/mann";
import type { NahkampfDef, WeaponDef } from "../data/schema";
import { UPGRADES, type UpgradeId } from "../data/upgrades";
import { faeuste, grabenspaten, standardWaffe } from "../data/waffen";
import { rekordNach, type EinsatzStand } from "./einsatz";
import { BROTBEUTEL_PLAETZE, LAGER_PLAETZE } from "../data/funde";
import { sammelstueck, type SammelstueckId } from "../data/sammlung";
import {
  einlagern,
  wertsachenSold,
  type Fund,
  type LagerEintrag,
} from "./funde";
import { bereinigePerks, keinePerks, type PerkStand } from "./perks";
import { bereinigeSammlung, ergaenzeSammlung } from "./sammlung";
import { todesGutschrift } from "./wirtschaft";

export const FORMAT_VERSION = 2;

export type { LagerEintrag } from "./funde";

/**
 * Gekauft (immer 100 %, §9) oder ein getragener Fund (HL-16). Ein getragener
 * Fund liegt nicht im Lager und belegt dort keinen Platz (Setzung HL-16).
 */
export type AusruestungsRef =
  { art: "gekauft"; id: string } | { art: "fund"; fund: LagerEintrag };

/** Die vier Plätze (§9); jeder darf leer sein. */
export interface Ausruestung {
  langwaffe: AusruestungsRef | null;
  nebenwaffe: AusruestungsRef | null;
  nahkampf: AusruestungsRef | null;
  kopf: AusruestungsRef | null;
}

export interface Fortschritt {
  formatVersion: number;
  sold: number;
  rekord: number;
  upgrades: Partial<Record<UpgradeId, number>>;
  /**
   * HL-73. Kam ohne neue `FORMAT_VERSION` dazu: `migriere` ergänzt das
   * fehlende Feld, und ältere Fassungen des Spiels lesen den Stand weiter.
   */
  perks: PerkStand;
  ausruestung: Ausruestung;
  lager: LagerEintrag[];
  /** HL-74: heimgebrachte Sammelstücke, jedes einmal; bleibt für immer. */
  sammlung: readonly SammelstueckId[];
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
    perks: keinePerks(),
    ausruestung: startAusruestung(),
    lager: [],
    sammlung: [],
    einstellungen: { ...STANDARD_EINSTELLUNGEN },
    laufenderEinsatz: null,
  };
}

/**
 * Heimkehr: Einsatz-Sold und die Wertsachen aus dem Brotbeutel (HL-15) werden
 * Sold, Rekord anheben, kein laufender Einsatz. Gefundene Ausrüstung kommt ins
 * Lager (HL-16); passt sie nicht mehr hinein, wird sie sofort verkauft
 * (`einlagern`). Getragene Funde bleiben angelegt. Sammelstücke kommen
 * zusätzlich zum Sold in die Sammlung (HL-74).
 */
export function verbucheHeimkehr(
  f: Fortschritt,
  stand: EinsatzStand,
): Fortschritt {
  const { lager, verkauft } = einlagern(f.lager, stand.brotbeutel);
  return {
    ...f,
    sold:
      f.sold +
      Math.max(0, stand.einsatzSold) +
      wertsachenSold(stand.brotbeutel) +
      verkauft.reduce((s, v) => s + v.erloes, 0),
    rekord: rekordNach(f.rekord, stand),
    lager,
    sammlung: ergaenzeSammlung(f.sammlung, stand.brotbeutel),
    laufenderEinsatz: null,
  };
}

/**
 * Getragene Funde abnehmen (Tod, §9); Gekauftes bleibt. Ist das Gegenstück
 * des Funds gekauft, liegt es wieder im Platz (Setzung HL-16), sonst leer.
 */
export function ohneFunde(
  a: Ausruestung,
  f: Pick<Fortschritt, "upgrades">,
): Ausruestung {
  const weg = (r: AusruestungsRef | null): AusruestungsRef | null => {
    if (r === null || r.art !== "fund") {
      return r;
    }
    const id = FUND_AUSRUESTUNG[r.fund.art].id;
    return freigeschaltet(f, id) ? { art: "gekauft", id } : null;
  };
  return {
    langwaffe: weg(a.langwaffe),
    nebenwaffe: weg(a.nebenwaffe),
    nahkampf: weg(a.nahkampf),
    kopf: weg(a.kopf),
  };
}

/**
 * Tod (HL-16): wie die Heimkehr mit dem Stand nach der Verlustregel, ohne
 * Brotbeutel, und getragene Funde sind weg. Gekauftes und das Lager bleiben.
 */
export function verbucheTod(f: Fortschritt, stand: EinsatzStand): Fortschritt {
  return verbucheHeimkehr(
    { ...f, ausruestung: ohneFunde(f.ausruestung, f) },
    { ...stand, brotbeutel: [] },
  );
}

/**
 * Abbruch (Tod, Tab zu, Neustart): nur der halbe Einsatz-Sold zählt, Funde
 * gehen verloren, auch getragene (HL-16). Ohne laufenden Einsatz → dieselbe Referenz (idempotent).
 */
export function verbucheAbbruch(f: Fortschritt): Fortschritt {
  const lauf = f.laufenderEinsatz;
  if (lauf === null) {
    return f;
  }
  return verbucheTod(f, {
    ...lauf,
    einsatzSold: todesGutschrift(lauf.einsatzSold),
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

/** Gültiger Lager-Eintrag (bekannte Art, Zustand geklemmt) oder `null`. */
function bereinigeEintrag(roh: unknown): LagerEintrag | null {
  if (
    !istObjekt(roh) ||
    typeof roh.art !== "string" ||
    !Object.hasOwn(FUND_AUSRUESTUNG, roh.art)
  ) {
    return null;
  }
  if (typeof roh.zustand !== "number" || !Number.isFinite(roh.zustand)) {
    return null;
  }
  const z = Math.min(1, Math.max(0, roh.zustand));
  return { art: roh.art as LagerEintrag["art"], zustand: z };
}

function bereinigeLager(roh: unknown): LagerEintrag[] {
  if (!Array.isArray(roh)) {
    return [];
  }
  const aus: LagerEintrag[] = [];
  for (const x of roh) {
    const e = bereinigeEintrag(x);
    if (e !== null) {
      aus.push(e);
    }
  }
  return aus.slice(0, LAGER_PLAETZE);
}

/**
 * v2: ein Platz bleibt nur belegt, wenn die Id dorthin gehört und
 * freigeschaltet ist, oder wenn ein gültiger Fund in seinem Platz liegt
 * (HL-16). Sonst leer.
 */
function bereinigePlatz(
  roh: unknown,
  platz: Platz,
  f: Pick<Fortschritt, "upgrades">,
): AusruestungsRef | null {
  if (istObjekt(roh) && roh.art === "fund") {
    const e = bereinigeEintrag(roh.fund);
    return e !== null && FUND_AUSRUESTUNG[e.art].platz === platz
      ? { art: "fund", fund: e }
      : null;
  }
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

/** Was im Brotbeutel liegen darf; Munition geht gleich in die Reserve (HL-53). */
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
      const stueck = sammelstueck(x.sammelstueck);
      aus.push({
        art,
        name,
        zustand: null,
        wertSold: ganzeZahl(x.wertSold, 0, 0),
        ...(stueck === undefined ? {} : { sammelstueck: stueck.id }),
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
 * fehlt oder den falschen Typ hat (alle Felder außer `perks` und `sammlung`,
 * `sold`/`rekord` Zahlen ≥ 0). `perks` (HL-73) und `sammlung` (HL-74) dürfen
 * fehlen, ältere Stände laden mit leeren Werten. Großzügig nur innen:
 * Einstellungen geklemmt, Upgrades/Langwaffe/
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
    perks: bereinigePerks(roh.perks, Math.floor(rekord)),
    ausruestung: bereinigeAusruestung(roh.ausruestung, version, { upgrades }),
    lager: bereinigeLager(roh.lager),
    sammlung: bereinigeSammlung(roh.sammlung),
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
  const standard = STANDARD_EINSTELLUNGEN;
  const farbe = (feld: "farbe" | "akzent" | "hudFarbe") => {
    const wert = o[feld];
    return typeof wert === "string" && /^#[0-9a-f]{6}$/i.test(wert)
      ? wert
      : standard[feld];
  };
  // Alte Regler behalten die bisherige Begrenzung. Neue Werte müssen auf dem Raster liegen.
  const regler = (feld: "groesse" | "dicke" | "abstand" | "skalierung") => {
    const wert = zahl(o[feld], feld);
    const g = GRENZEN[feld];
    return wert === o[feld] && (wert - g.min) % g.schritt === 0
      ? wert
      : standard[feld];
  };
  return {
    form: FORMEN.find((f) => f === o.form) ?? standard.form,
    groesse: regler("groesse"),
    dicke: regler("dicke"),
    abstand: regler("abstand"),
    skalierung: regler("skalierung"),
    punkt: typeof o.punkt === "boolean" ? o.punkt : standard.punkt,
    farbe: farbe("farbe"),
    akzent: farbe("akzent"),
    hudFarbe: farbe("hudFarbe"),
    empfindlichkeit: zahl(o.empfindlichkeit, "empfindlichkeit"),
    yUmkehren:
      typeof o.yUmkehren === "boolean"
        ? o.yUmkehren
        : STANDARD_EINSTELLUNGEN.yUmkehren,
    lautstaerke: zahl(o.lautstaerke, "lautstaerke"),
    sichtfeldGrad: zahl(o.sichtfeldGrad, "sichtfeldGrad"),
    zielen: ZIEL_MODI.find((m) => m === o.zielen) ?? standard.zielen,
  };
}

/** Id im Platz: gekauft oder die Def des Funds (HL-16); leer → `null`. */
function refId(ref: AusruestungsRef | null): string | null {
  if (ref === null) {
    return null;
  }
  return ref.art === "gekauft" ? ref.id : FUND_AUSRUESTUNG[ref.fund.art].id;
}

/** Zustand im Platz: Fund → sein Zustand, Gekauftes und leer → 1 (§9). */
export function platzZustand(a: Ausruestung, platz: Platz): number {
  const r = a[platz];
  return r !== null && r.art === "fund" ? r.fund.zustand : 1;
}

/** Liegt im Platz ein Fund? */
export function istFund(a: Ausruestung, platz: Platz): boolean {
  return a[platz]?.art === "fund";
}

/** Die Def im Platz (aus `PLATZ_DEFS`), auch für Funde; leer oder unbekannt → `null`. */
function gekaufteDef<P extends Platz>(
  a: Ausruestung,
  platz: P,
): PlatzDefs[P][number] | null {
  const id = refId(a[platz]);
  const defs: readonly PlatzDefs[P][number][] = PLATZ_DEFS[platz];
  return defs.find((d) => d.id === id) ?? null;
}

/**
 * Leer/unbekannt → `null` (ohne Langwaffe, kein Rückfall auf die
 * Standardwaffe; Gewicht und Sim sehen dasselbe).
 */
export function langwaffeDef(a: Ausruestung): WeaponDef | null {
  return gekaufteDef(a, "langwaffe");
}

/** Leer/unbekannt → `null`. */
export function nebenwaffeDef(a: Ausruestung): WeaponDef | null {
  return gekaufteDef(a, "nebenwaffe");
}

/** Leer/unbekannt → Fäuste (HL-43): Taste 3 hat immer etwas. */
export function nahkampfDef(a: Ausruestung): NahkampfDef {
  return gekaufteDef(a, "nahkampf") ?? faeuste;
}

/** Leer/unbekannt → `null`. */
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
 * Umrüsten im Unterstand: `id` in den Platz legen, `null` leert ihn. Ein
 * getragener Fund geht zurück ins Lager (HL-16). Falscher Platz, unbekannte
 * oder nicht freigeschaltete Id oder volles Lager → dieselbe Referenz.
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
  const jetzt = f.ausruestung[platz];
  let lager = f.lager;
  if (jetzt !== null && jetzt.art === "fund") {
    if (lager.length >= LAGER_PLAETZE) {
      return f;
    }
    lager = [...lager, { ...jetzt.fund }];
  }
  const ref: AusruestungsRef | null =
    id === null ? null : { art: "gekauft", id };
  return { ...f, lager, ausruestung: { ...f.ausruestung, [platz]: ref } };
}
