import { ICON_TON, SCHRIFT } from "./stil";
import { zeigeFundtext } from "./fundbilder";
import {
  STANDARD_EINSTELLUNGEN,
  type Einstellungen,
} from "../data/einstellungen";
import { zeichneFadenkreuz } from "./fadenkreuz";
import { verletzungsStufe } from "../data/verletzung";
// Minimales HUD: reines DOM + CSS über dem Canvas (kein Babylon-GUI), getrennt
// vom F3-Debug-Overlay. Bekommt den Sim-State pro Frame übergeben (`update`),
// pollt nichts selbst. Sichtbar auch bei aktivem Pointer-Lock. HL-11:
// Ausdauer-Balken unter den LP. HL-12: Hände-Zeile („1 Langgewehr M98 ·
// 2 Pistole P08 · 3 Grabenspaten“, die Hand hervorgehoben) über der Munition;
// ohne Schusswaffe in der Hand keine Munitionsanzeige. Der Depot-Hinweis steht
// für sich, damit er auch mit dem Nahkampf in der Hand erscheint.
import type { Hand } from "../data/mann";
import { BROTBEUTEL_PLAETZE, FUNDSTELLEN_NAMEN } from "../data/funde";
import { alleSchusswaffen, waffenName } from "../data/waffen";
import { waffenbild } from "./waffenbild";
import type { TastenText } from "../input/steuerung";
import type { SimEreignis, SimState } from "../sim";
import type { ReserveEinheit } from "../sim/weapon";

type HandEintrag = {
  taste: "1" | "2" | "3";
  /** Def-Id, für das Waffenbild (HL-83). */
  id: string;
  name: string;
  aktiv: boolean;
};

/** Vor welchem Segment steht der Spieler (HL-83)? `null`: zwischen zweien. */
export function segmentVor(
  linien: readonly { a: { x: number }; b: { x: number } }[],
  x: number,
): number | null {
  const i = linien.findIndex(
    ({ a, b }) => x >= Math.min(a.x, b.x) && x <= Math.max(a.x, b.x),
  );
  return i < 0 ? null : i;
}

/** Feste Taste je Hand (HL-12): die Ziffer bleibt, auch wenn ein Platz leer ist. */
const TASTE: Readonly<Record<Hand, HandEintrag["taste"]>> = {
  langwaffe: "1",
  nebenwaffe: "2",
  nahkampf: "3",
};

/** Die belegten Hände fürs HUD, in der Reihenfolge der Sim (Lang → Neben → Nahkampf). */
export function haendeZeile(
  p: Pick<SimState["player"], "hand" | "haende">,
): HandEintrag[] {
  return p.haende.map((h) => ({
    taste: TASTE[h.hand],
    id: h.defId,
    name: waffenName(h.defId),
    aktiv: h.hand === p.hand,
  }));
}

/** Zeile der Leuchtraketen (HL-14): „G · Leuchtrakete 1/2“, brennend mit „(brennt)“. */
export function leuchtText(
  uebrig: number,
  jeEtappe: number,
  brennt: boolean,
): string {
  return `G · Leuchtrakete ${uebrig}/${jeEtappe}${brennt ? " (brennt)" : ""}`;
}

/** Was die HUD über die Sperre im Graben wissen muss (#138). */
export interface SperreAnzeige {
  verfuegbar: boolean;
  steht: { hp: number; maxHp: number } | null;
  /** Beim Halten von B: Fortschritt 0..1 und ob der Platz passt. */
  bau: { anteil: number; ok: boolean } | null;
}

/**
 * Zeile der Sperre (#138): „B · Sperre (halten)“, beim Bauen der Fortschritt,
 * danach ihr Zustand. `null`: keine Zeile (Etappe 1 oder schon verbraucht).
 */
export function sperreText(s: SperreAnzeige): string | null {
  if (s.bau) {
    return s.bau.ok
      ? `B · Sperre bauen … ${Math.round(s.bau.anteil * 100)} %`
      : "B · Hier passt keine Sperre";
  }
  if (s.steht) {
    return `Sperre ${Math.ceil(s.steht.hp)}/${s.steht.maxHp}`;
  }
  return s.verfuegbar ? "B · Sperre (halten)" : null;
}

/** Was die HUD über das Artilleriefeuer wissen muss (#137). */
export interface ArtillerieAnzeige {
  inReichweite: boolean;
  verfuegbar: boolean;
  preis: number;
  laeuft: boolean;
  bisEinschlag: number;
}

/**
 * Hinweis am Feldtelefon (#137): anrufen, zu wenig Sold oder schon
 * angefordert. `null`: nicht am Telefon.
 */
export function telefonText(a: ArtillerieAnzeige, sold: number): string | null {
  if (!a.inReichweite) return null;
  if (!a.verfuegbar) return "Feldtelefon · Artillerie schon angefordert";
  if (sold < a.preis) {
    return `Feldtelefon · Artillerie ${a.preis} Sold (du hast ${sold})`;
  }
  return `E · Artillerie anfordern (${a.preis} Sold)`;
}

/** Zeile, solange die Granaten unterwegs sind (#137); sonst `null`. */
export function artillerieZeile(a: ArtillerieAnzeige): string | null {
  if (!a.laeuft) return null;
  return a.bisEinschlag > 0.5
    ? `Artillerie im Anflug … ${Math.ceil(a.bisEinschlag)} s`
    : "Artillerie schlägt ein";
}

/**
 * Munitionsanzeige (HL-28): Kugeln im Magazin · Kugeln gesamt · Magazine in der
 * Reserve, z. B. `3 · 43 · 8 Magazine`. Einzeln ladende Waffen zählen nur
 * Schuss: `1 · 21`.
 */
export function munitionText(
  imLauf: number,
  gesamt: number,
  packungen: number,
  einheit: ReserveEinheit,
): string {
  if (einheit === "schuss") return `${imLauf} · ${gesamt}`;
  const name =
    einheit === "streifen"
      ? "Streifen"
      : packungen === 1
        ? "Magazin"
        : "Magazine";
  return `${imLauf} · ${gesamt} · ${packungen} ${name}`;
}

/** Hinweis an der Munitionskiste (HL-53). */
export function kistenText(
  stand: SimState["player"]["munitionskiste"],
  depot: string,
): string {
  switch (stand) {
    case "leer":
      return "Leer bis zur nächsten Welle";
    case "reserveVoll":
      return "Munition ist schon voll";
    case "bereit":
      return `E · Munition auffüllen (Depot ${depot})`;
  }
}

export interface HudData {
  hp: number;
  maxHp: number;
  tot: boolean;
  /** Seit HL-05 immer 0 (kein Respawn); bleibt für die Schnittstelle. */
  respawnRest: number;
  /** Schusswaffe in der Hand; `null` (Nahkampf in der Hand): Munitions-Panel verborgen. */
  weapon: {
    imLauf: number;
    reservePackungen: number;
    /** Kugeln gesamt (HL-28): im Magazin plus Reserve. */
    kugelnGesamt: number;
    einheit: ReserveEinheit;
    reloading: boolean;
  } | null;
  /** Ausdauer (HL-11): Balken unter den LP; erschöpft = gedimmt. Fehlt: kein Balken. */
  ausdauer?: { anteil: number; erschoepft: boolean };
  /** Schleicht gerade (HL-25): kleiner Hinweis unter der Ausdauer. */
  schleicht?: boolean;
  /** Zielen über Kimme und Korn (HL-39), 0..1. Ab der Hälfte kein Fadenkreuz. */
  zielen?: number;
  /** HL-44: Streukreis in Bildschirm-Pixeln; das Fadenkreuz öffnet sich so weit. */
  streuPx?: number;
  /** Sperre im Graben (#138). Fehlt: keine Zeile. */
  sperre?: SperreAnzeige;
  /** Artilleriefeuer (#137). Fehlt: kein Telefon-Hinweis, keine Zeile. */
  artillerie?: ArtillerieAnzeige;
  /** Leuchtraketen (HL-14). Fehlt oder `jeEtappe` 0: keine Zeile. */
  leuchtraketen?: { uebrig: number; jeEtappe: number; brennt: boolean };
  /** Belegte Hände (HL-12, `haendeZeile`). Fehlt/leer: keine Zeile. */
  haende?: readonly HandEintrag[];
  wave: SimState["wave"];
  /** Sold des Einsatzes (HL-08, design.md §14). */
  sold: number;
  /** Einsatz (HL-08); Phase `stopp` hält das Banner sichtbar. Optional. */
  einsatz?: SimState["einsatz"];
  /**
   * Sim-Ereignisse aller Ticks des aktuellen Frames (HL-03) — Signal für die
   * Trefferbestätigung. Der Loop liefert je Frame eine frische Liste.
   */
  ereignisse: readonly SimEreignis[];
  /** Munitionsdepot in Reichweite (AP5-02): Linien-Id oder null. Optional. */
  depotInReichweite?: string | null;
  /** Stand der Munitionskiste (HL-53); ohne Angabe bereit. */
  munitionskiste?: SimState["player"]["munitionskiste"];
  /** Aufhebbares Magazin in Reichweite (HL-28). Fehlt/null: kein Hinweis. */
  magazinInReichweite?: SimState["player"]["magazinInReichweite"];
  /** Brüstungs-Segmente West → Ost (HL-06). Fehlt/leer: kein Panel. */
  bruestung?: SimState["bruestung"];
  /** Segment, vor dem der Spieler steht (HL-83), West → Ost ab 0. */
  standort?: number | null;
  /** Flicken am Segment (HL-06). Fehlt/null: kein Hinweis. */
  flicken?: SimState["player"]["flicken"];
  /** Plündern (HL-15): Fundstelle in Reichweite; geht vor dem Flicken. */
  pluendern?: SimState["player"]["pluendern"];
  /** Belegte Plätze im Brotbeutel (HL-15). Fehlt: keine Zeile. */
  brotbeutel?: number;
  /** Hinweis beim ersten Einsatz (HL-63). Fehlt/null: keiner. */
  hinweis?: readonly TastenText[] | null;
}

/**
 * Blutflecken am Rand (HL-83): ab Stufe, Bild (`blut-1` bis `blut-3`), Lage. Die
 * hohe Stufe sitzt weiter innen, die Mitte bleibt durch die Maske frei.
 */
const BLUT: readonly (readonly [1 | 2 | 3, 1 | 2 | 3, string])[] = [
  [1, 3, "width:34vw;left:-15vw;top:-17vw;transform:rotate(20deg)"],
  [1, 2, "width:36vw;right:-13vw;bottom:-15vw;transform:rotate(-30deg)"],
  [1, 1, "width:40vw;right:-8vw;top:-10vw"],
  [2, 3, "width:42vw;right:-19vw;top:-20vw;transform:rotate(130deg)"],
  [2, 2, "width:40vw;left:-14vw;bottom:-17vw;transform:rotate(70deg)"],
  [2, 1, "width:46vw;left:-6vw;top:4vw;transform:rotate(160deg)"],
  [3, 3, "width:46vw;left:-24vw;top:8vw;transform:rotate(-75deg)"],
  [3, 3, "width:44vw;right:-23vw;top:16vw;transform:rotate(215deg)"],
  [3, 2, "width:50vw;left:22vw;bottom:-34vw;transform:rotate(15deg)"],
  [3, 2, "width:46vw;left:30vw;top:-33vw;transform:rotate(190deg)"],
];

/** Wie lange „… eingesteckt“ nach einem Fund steht (HL-15). */
const FUND_MELDUNG_MS = 2000;

// Sichtbare Dauer der Trefferbestätigung.
const HITMARKER_MS = 120;

export interface Hud {
  einstellen(e: Einstellungen): void;
  lpZahlZeigen(sichtbar: boolean): void;
  update(data: HudData): void;
  dispose(): void;
}

const STYLE_ID = "hdl-hud-style";

// z-index knapp unter dem Debug-Overlay (2147483647), damit F3 obendrauf liegt.
const CSS = `
.hdl-hud {
  position: fixed;
  inset: 0;
  z-index: 2147483646;
  pointer-events: none;
  user-select: none;
  font: 13px/1.4 ${SCHRIFT};
  color: var(--hud,#e6ece0);
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.7);
}
/* HL-83: Kästen nur noch für kurze Hinweise; die Daueranzeigen stehen frei im Bild. */
.hdl-hud__panel {
  position: absolute;
  padding: 5px 10px;
  background: rgba(20, 17, 12, 0.62);
  border-radius: 2px;
}
.hdl-hud__wave, .hdl-hud__hp, .hdl-hud__ammo, .hdl-hud__haende, .hdl-hud__bruestung {
  padding: 0;
  background: none;
  text-shadow: 0 0 3px #000, 0 1px 2px #000, 0 0 8px rgba(0, 0, 0, 0.8);
}

/* Unten links: Sold und Brotbeutel, darüber Ausdauer und was gerade läuft. */
.hdl-hud__hp { left: 18px; bottom: 16px; width: 150px; font-size: 12px; }
.hdl-hud__lp-zahl { font-variant-numeric: tabular-nums; margin-bottom: 4px; }
.hdl-hud__lp-zahl[hidden] { display: none; }
.hdl-hud__beutel { margin-top: 6px; opacity: 0.85; white-space: nowrap; }

/* Verletzung (HL-83): Spritzer kommen mit jeder Stufe dazu und kriechen zur
   Mitte, dahinter wird der Rand dunkelrot. Die Maske hält die Mitte frei. */
.hdl-hud__verletzung {
  position: absolute;
  inset: 0;
  overflow: hidden;
  opacity: 0;
  pointer-events: none;
  mask-image: radial-gradient(ellipse 72% 72% at center, transparent 0 46%, #000 86%);
  transition: opacity 450ms ease-out;
}
.hdl-hud__verletzung::before {
  content: "";
  position: absolute;
  inset: 0;
  background:
    radial-gradient(ellipse 66% 68% at center, transparent 52%, rgba(74, 4, 4, 0.6) 82%, rgba(24, 0, 0, 0.95) 100%);
}
.hdl-hud__verletzung > i {
  position: absolute;
  aspect-ratio: 1;
  opacity: 0;
  background: url("assets/decals/blut-3.webp") center / contain no-repeat;
  filter: saturate(1.5) brightness(0.55);
  transition: opacity 300ms ease-out;
}
.hdl-hud__verletzung > i[data-art="2"] { background-image: url("assets/decals/blut-2.webp"); }
.hdl-hud__verletzung > i[data-art="1"] { background-image: url("assets/decals/blut-1.webp"); }
.hdl-hud__verletzung[data-stufe="1"] { opacity: 0.55; }
.hdl-hud__verletzung[data-stufe="2"] { opacity: 0.85; }
.hdl-hud__verletzung[data-stufe="3"] {
  opacity: 1;
  mask-image: radial-gradient(ellipse 72% 72% at center, transparent 0 34%, #000 74%);
}
.hdl-hud__verletzung[data-stufe="3"]::before {
  background: radial-gradient(ellipse 62% 64% at center, transparent 42%, rgba(84, 2, 2, 0.72) 74%, rgba(14, 0, 0, 0.98) 100%);
}
.hdl-hud__verletzung[data-stufe="1"] > i[data-ab="1"],
.hdl-hud__verletzung[data-stufe="2"] > i:not([data-ab="3"]),
.hdl-hud__verletzung[data-stufe="3"] > i { opacity: 1; }
/* Jeder Treffer: der Rand schlägt kurz rot aus, auch bei voller Gesundheit. */
.hdl-hud__schlag {
  position: absolute;
  inset: 0;
  opacity: 0;
  background: radial-gradient(ellipse 70% 70% at center, transparent 45%, rgba(150, 10, 6, 0.75) 100%);
}
.hdl-hud__schlag--an { animation: hdl-treffer 420ms ease-out; }
@keyframes hdl-treffer { 0% { opacity: 1; } 100% { opacity: 0; } }
@keyframes hdl-puls { 0%, 45%, 100% { opacity: 1; } 12% { opacity: 0.72; } 24% { opacity: 1; } 34% { opacity: 0.82; } }
@media (prefers-reduced-motion: no-preference) {
  .hdl-hud__verletzung[data-stufe="3"]::before { animation: hdl-puls 1.1s ease-in-out infinite; }
}
@media (prefers-reduced-motion: reduce) {
  .hdl-hud__verletzung, .hdl-hud__verletzung > i { transition: none; }
  .hdl-hud__schlag--an { animation: none; }
}

/* Oben: eine Zeile Lage, darunter die Linie. */
.hdl-hud__oben {
  position: absolute;
  left: 50%;
  top: 10px;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
}
.hdl-hud__wave, .hdl-hud__bruestung { position: relative; }
.hdl-hud__wave { display: flex; align-items: baseline; gap: 12px; white-space: nowrap; }
.hdl-hud__wave-titel { opacity: 0.85; }
/* Wellen als Kreidestriche: vergangene blass, die laufende rot und größer. */
.hdl-hud__striche { display: flex; align-items: center; gap: 7px; height: 22px; }
.hdl-hud__striche[hidden] { display: none; }
.hdl-hud__striche > i {
  width: 3px;
  height: 17px;
  border-radius: 2px;
  background: #e8e0c8;
  box-shadow: 0 0 3px #000;
  transform: rotate(7deg);
}
.hdl-hud__striche > i:nth-child(even) { transform: rotate(3deg) translateY(1px); }
.hdl-hud__striche > i[data-art="vorbei"] { opacity: 0.55; }
.hdl-hud__striche > i[data-art="jetzt"] { width: 4px; height: 22px; background: #e2452f; }
.hdl-hud__striche > i[data-art="kommt"] { opacity: 0.18; }
/* HL-63: hängt unter Welle und Linie – weg vom Fadenkreuz und von den E-Hinweisen unten. */
.hdl-hud__hinweis {
  position: static;
  margin-top: 4px;
  display: flex;
  gap: 16px;
  width: max-content;
  background: rgba(16, 18, 15, 0.78);
  font-size: 14px;
}
.hdl-hud__hinweis[hidden] { display: none; }
.hdl-hud__hinweis b { margin-right: 6px; color: #e6c66a; }
.hdl-hud__row { display: flex; justify-content: space-between; gap: 12px; }
.hdl-hud__ausdauer { height: 3px; margin-top: 4px; transition: opacity 400ms ease-out; }
.hdl-hud__ausdauer > span { background: #c9d6a8; }
/* Volle Ausdauer braucht keinen Balken. */
.hdl-hud__ausdauer--voll { opacity: 0; }
.hdl-hud__ausdauer--leer > span { background: #8a8f80; }
.hdl-hud__ausdauer--leer { opacity: 0.5; }
.hdl-hud__raketen { margin-top: 4px; font-size: 11px; opacity: 0.85; }
.hdl-hud__schleichen { margin-top: 4px; font-size: 11px; opacity: 0.75; letter-spacing: 0.05em; }
/* Unten rechts gestapelt: Depot-Hinweis, Waffenbilder, Munition (unten). */
.hdl-hud__unten-rechts {
  position: absolute;
  right: 18px;
  bottom: 14px;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
}
.hdl-hud__unten-rechts > .hdl-hud__panel { position: static; }
.hdl-hud__unten-rechts > [hidden] { display: none; }
.hdl-hud__haende { display: flex; align-items: flex-end; gap: 14px; font-size: 11px; }
.hdl-hud__hand { display: grid; grid-template-columns: auto auto; align-items: end; column-gap: 4px; opacity: 0.5; }
.hdl-hud__hand > img { width: 58px; height: 20px; object-fit: contain; filter: ${ICON_TON} drop-shadow(0 0 2px #000); }
.hdl-hud__hand-name { display: none; }
.hdl-hud__hand--aktiv { opacity: 1; font-weight: 600; }
.hdl-hud__hand--aktiv > img { width: 110px; height: 38px; }
.hdl-hud__hand--aktiv > .hdl-hud__hand-name { display: block; grid-column: 1 / -1; text-align: right; white-space: nowrap; }
.hdl-hud__ammo { text-align: right; }
.hdl-hud__ammo-count { font-size: 13px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.hdl-hud__ammo-count > b { font-size: 27px; line-height: 1; }
.hdl-hud__ammo-count--leer > b { color: #ff8a6a; }
.hdl-hud__bruch { margin-top: 4px; color: #ff8d6b; font-weight: bold; letter-spacing: 0.08em; text-align: center; }
.hdl-hud__bruch[hidden] { display: none; }
@media (max-width: 760px) {
  .hdl-hud__segment { width: 46px !important; }
  .hdl-hud__hand:not(.hdl-hud__hand--aktiv) > img { width: 40px; }
  .hdl-hud__hinweis { max-width: 74vw; flex-wrap: wrap; justify-content: center; }
}
.hdl-hud__reload { color: #e6c66a; font-size: 12px; }
.hdl-hud__depot { color: #b8dc8c; font-size: 12px; font-weight: 600; }
.hdl-hud__wave-rest { font-size: 17px; font-variant-numeric: tabular-nums; }
/* Die Linie (HL-83), West → Ost wie im Graben: je Segment eine Reihe
   Sandsäcke, die mit dem Schaden verschwinden. Heil hält sie sich zurück. */
.hdl-hud__bruestung-titel { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.hdl-hud__linie { display: flex; gap: 7px; }
.hdl-hud__segment { position: relative; width: 62px; color: #cdbf93; opacity: 0.6; transition: opacity 250ms; }
@keyframes hdl-schlag { from {box-shadow:0 0 0 2px #ffc268; filter:brightness(1.9);} to {box-shadow:none; filter:none;} }
.hdl-hud__segment--schlag { opacity: 1; }
.hdl-hud__segment--schlag > .hdl-hud__bar { animation: hdl-schlag 340ms ease-out 2; }
.hdl-hud__segment[hidden] { display: none; }
.hdl-hud__segment > .hdl-hud__bar { height: 12px; margin: 0; border-radius: 0; background: rgba(0, 0, 0, 0.45); }
.hdl-hud__segment > .hdl-hud__bar > span {
  background-color: currentColor;
  mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12.4' height='12'%3E%3Crect x='.6' y='.6' width='11.2' height='4.9' rx='2.3'/%3E%3Crect x='-5.6' y='6.5' width='11.2' height='4.9' rx='2.3'/%3E%3Crect x='6.8' y='6.5' width='11.2' height='4.9' rx='2.3'/%3E%3C/svg%3E") repeat-x;
}
.hdl-hud__segment[data-lage="angeschlagen"] { opacity: 1; color: #e9b04a; }
.hdl-hud__segment[data-lage="kritisch"] { opacity: 1; color: #ff7a4d; }
.hdl-hud__segment--offen { opacity: 1; color: #ff5a3c; }
.hdl-hud__segment--offen > .hdl-hud__bar { background: rgba(150, 24, 14, 0.75); box-shadow: 0 0 9px rgba(255, 60, 30, 0.7); }
.hdl-hud__segment-nr { display: block; font-size: 10px; line-height: 1.2; text-align: center; }
.hdl-hud__segment-status { position: absolute; inset: 0 0 auto; font-size: 11px; line-height: 12px; font-weight: 700; text-align: center; color: #fff; }
/* Hier stehst du. */
.hdl-hud__segment--hier { opacity: 1; }
.hdl-hud__segment--hier > .hdl-hud__segment-nr { color: #fff; font-weight: 700; }
.hdl-hud__segment--hier > .hdl-hud__segment-nr::before { content: "▲ "; }
.hdl-hud__flicken { left: 50%; bottom: 64px; transform: translateX(-50%); min-width: 200px; text-align: center; }
/* Kein Rückwärts-Gleiten, wenn eine Lage liegt und der Fortschritt auf 0 springt. */
.hdl-hud__flicken > .hdl-hud__bar > span { background: #b9ad7e; transition: none; }
.hdl-hud__flicken--druck { color: #ff8a6a; }
.hdl-hud__fund { left: 50%; bottom: 112px; transform: translateX(-50%); color: #e6c66a; font-weight: 600; }
.hdl-hud__banner {
  position: absolute;
  left: 50%;
  top: 28%;
  transform: translateX(-50%);
  text-align: center;
}
.hdl-hud__banner-titel { font-size: 38px; letter-spacing: 0.06em; color: #e6c66a; }
.hdl-hud__banner-sub { font-size: 15px; opacity: 0.9; }
.hdl-hud__bar {
  height: 7px;
  margin-top: 5px;
  background: rgba(0, 0, 0, 0.4);
  border-radius: 2px;
  overflow: hidden;
}
.hdl-hud__bar > span { display: block; height: 100%; width: 0; }
.hdl-hud__death {
  position: absolute;
  inset: 0;
  display: none;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: rgba(8, 6, 6, 0.35);
}
.hdl-hud__death--on { display: flex; }
.hdl-hud__crosshair {
  position: absolute;
  left: 50%;
  top: 50%;
  filter: drop-shadow(0 0 1px #000);
  transform: translate(-50%, -50%);
}
.hdl-hud__crosshair--hidden { display: none; }
.hdl-hud__hit {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 28px;
  height: 28px;
  transform: translate(-50%, -50%) rotate(45deg);
  opacity: 0;
}
.hdl-hud__hit > span {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 2px;
  height: 8px;
  margin: -4px 0 0 -1px;
  background: #e9efe1;
  box-shadow: 0 0 1px rgba(0, 0, 0, 0.9);
}
.hdl-hud__hit > span:nth-child(1) { transform: translateY(-9px); }
.hdl-hud__hit > span:nth-child(2) { transform: translateY(9px); }
.hdl-hud__hit > span:nth-child(3) { transform: rotate(90deg) translateY(-9px); }
.hdl-hud__hit > span:nth-child(4) { transform: rotate(90deg) translateY(9px); }
.hdl-hud__hit--on { opacity: 1; }
.hdl-hud__hit--kill > span { background: #ff6a4d; width: 3px; height: 10px; margin: -5px 0 0 -1.5px; }
.hdl-hud__hit--kopf { width: 38px; height: 38px; }
.hdl-hud__hit--kopf > span { background: #ff8a6a; width: 3px; height: 11px; margin: -5.5px 0 0 -1.5px; }
.hdl-hud__hit--kopf > span:nth-child(1) { transform: translateY(-13px); }
.hdl-hud__hit--kopf > span:nth-child(2) { transform: translateY(13px); }
.hdl-hud__hit--kopf > span:nth-child(3) { transform: rotate(90deg) translateY(-13px); }
.hdl-hud__hit--kopf > span:nth-child(4) { transform: rotate(90deg) translateY(13px); }
@media (prefers-reduced-motion: no-preference) {
  .hdl-hud__hit { transition: opacity 90ms linear; }
}
.hdl-hud__death-title { font-size: 30px; letter-spacing: 0.08em; }
@media (prefers-reduced-motion: no-preference) {
  .hdl-hud__bar > span { transition: width 120ms linear; }
}
`;

function ensureStyle(doc: Document): void {
  if (doc.getElementById(STYLE_ID)) {
    return;
  }
  const style = doc.createElement("style");
  style.id = STYLE_ID;
  style.textContent = CSS;
  doc.head.appendChild(style);
}

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}

export function createHud(parent: HTMLElement = document.body): Hud {
  const doc = parent.ownerDocument;
  ensureStyle(doc);

  const el = (tag: string, cls = ""): HTMLElement => {
    const node = doc.createElement(tag);
    if (cls) {
      node.className = cls;
    }
    return node;
  };

  const root = el("div", "hdl-hud");
  root.setAttribute("aria-hidden", "true");

  // LP
  const hpPanel = el("div", "hdl-hud__panel hdl-hud__hp");
  const verletzung = el("div", "hdl-hud__verletzung");
  verletzung.dataset.stufe = "0";
  for (const [ab, art, stil] of BLUT) {
    const fleck = el("i");
    fleck.dataset.ab = String(ab);
    fleck.dataset.art = String(art);
    fleck.style.cssText = stil;
    verletzung.append(fleck);
  }
  const schlag = el("div", "hdl-hud__schlag");
  schlag.addEventListener("animationend", () =>
    schlag.classList.remove("hdl-hud__schlag--an"),
  );
  let hpVorher = 0;
  const hpRow = el("div", "hdl-hud__row hdl-hud__lp-zahl");
  hpRow.hidden = true;
  const hpLabel = el("span");
  hpLabel.textContent = "LP";
  const hpText = el("span");
  hpRow.append(hpLabel, hpText);
  // Ausdauer (HL-11): bleibt als Balken sichtbar.
  const ausdauerBar = el("div", "hdl-hud__bar hdl-hud__ausdauer");
  ausdauerBar.hidden = true;
  const ausdauerFill = el("span");
  ausdauerBar.append(ausdauerFill);
  // Schleichen (HL-25): Hinweis, solange C gehalten wird.
  const schleichHinweis = el("div", "hdl-hud__schleichen");
  schleichHinweis.textContent = "schleicht";
  schleichHinweis.hidden = true;
  const raketenZeile = el("div", "hdl-hud__raketen");
  raketenZeile.hidden = true;
  // #138: Zeile der Sperre, im Stil der Leuchtraketen.
  const sperrenZeile = el("div", "hdl-hud__raketen");
  sperrenZeile.hidden = true;
  // #137: Zeile, solange die Artillerie unterwegs ist.
  const artillerieZeileEl = el("div", "hdl-hud__raketen");
  artillerieZeileEl.hidden = true;
  // HL-83: Sold und Brotbeutel ändern sich selten, also klein in die Ecke.
  const beutelZeile = el("div", "hdl-hud__beutel");
  const soldText = el("span");
  const brotbeutelText = el("span");
  brotbeutelText.hidden = true;
  beutelZeile.append(soldText, brotbeutelText);
  hpPanel.append(
    schleichHinweis,
    raketenZeile,
    sperrenZeile,
    artillerieZeileEl,
    beutelZeile,
    hpRow,
    ausdauerBar,
  );

  // Munition
  const ammoPanel = el("div", "hdl-hud__panel hdl-hud__ammo");
  const ammoCount = el("div", "hdl-hud__ammo-count");
  const ammoReload = el("div", "hdl-hud__reload");
  ammoReload.textContent = "Nachladen…";
  ammoReload.hidden = true;
  const ammoImLauf = el("b");
  const ammoRest = el("span");
  ammoCount.append(ammoImLauf, ammoRest);
  ammoPanel.append(ammoReload, ammoCount);

  // Hände-Zeile (HL-12) direkt über der Munition; Einträge je Update neu
  // (höchstens drei).
  const haendePanel = el("div", "hdl-hud__panel hdl-hud__haende");
  haendePanel.hidden = true;
  let haendeSchluessel = "";

  // Depot-Hinweis (AP5-02) als eigenes Element: auch mit Nahkampf in der Hand.
  const depotHinweis = el("div", "hdl-hud__panel hdl-hud__depot");
  depotHinweis.hidden = true;

  const untenRechts = el("div", "hdl-hud__unten-rechts");
  untenRechts.append(depotHinweis, haendePanel, ammoPanel);

  // Welle + Sold
  const wavePanel = el("div", "hdl-hud__panel hdl-hud__wave");
  const waveText = el("div", "hdl-hud__wave-titel");
  const restText = el("div", "hdl-hud__wave-rest");
  const hinweisPanel = el("div", "hdl-hud__panel hdl-hud__hinweis");
  hinweisPanel.hidden = true;
  let hinweisJetzt: HudData["hinweis"] = null;
  const striche = el("div", "hdl-hud__striche");
  striche.setAttribute("role", "img");
  striche.hidden = true;
  wavePanel.append(waveText, striche, restText);

  // Fund-Meldung (HL-15): „Taschenuhr eingesteckt“, kurz über dem Hinweis.
  const fundMeldung = el("div", "hdl-hud__panel hdl-hud__fund");
  fundMeldung.hidden = true;
  let fundTimer: ReturnType<typeof setTimeout> | undefined;

  // Brüstung (HL-06): vier Balken West → Ost (Nische 1–4).
  const bruestungPanel = el("div", "hdl-hud__panel hdl-hud__bruestung");
  bruestungPanel.hidden = true;
  const bruestungTitel = el("div", "hdl-hud__bruestung-titel");
  bruestungTitel.textContent = "Brüstung";
  const bruch = el("div", "hdl-hud__bruch");
  bruch.hidden = true;
  const linie = el("div", "hdl-hud__linie");
  bruestungPanel.append(bruestungTitel, linie, bruch);
  const oben = el("div", "hdl-hud__oben");
  oben.append(wavePanel, bruestungPanel, hinweisPanel);
  const segmentZeilen: {
    zeile: HTMLElement;
    fuellung: HTMLElement;
    status: HTMLElement;
  }[] = [];

  // Flicken-Hinweis unten mittig: Text + Fortschritt der angefangenen Lage.
  const flickenPanel = el("div", "hdl-hud__panel hdl-hud__flicken");
  flickenPanel.hidden = true;
  const flickenText = el("div");
  const flickenBar = el("div", "hdl-hud__bar");
  const flickenFuellung = el("span");
  flickenBar.append(flickenFuellung);
  flickenPanel.append(flickenText, flickenBar);

  // Banner „Die Welle bricht“: bleibt stehen, bis der Einsatz den Stopp verlässt.
  const banner = el("div", "hdl-hud__banner");
  banner.hidden = true;
  const bannerTitel = el("div", "hdl-hud__banner-titel");
  bannerTitel.textContent = "Die Welle bricht";
  const bannerSub = el("div", "hdl-hud__banner-sub");
  banner.append(bannerTitel, bannerSub);

  // Fadenkreuz + Trefferbestätigung (exakte Bildmitte)
  const crosshair = el("div", "hdl-hud__crosshair");
  // HL-44: zuletzt gezeichnete Öffnung (HUD-Pixel, gerundet) und Einstellungen.
  let aktuell = STANDARD_EINSTELLUNGEN;
  let offen = 0;
  const einstellen = (e: Einstellungen) => {
    aktuell = e;
    root.style.setProperty("--hud", e.hudFarbe);
    zeichneFadenkreuz(crosshair, e, offen);
  };
  const oeffne = (streuPx: number) => {
    // Der HUD ist um `skalierung` gezoomt: Bildschirm-Pixel umrechnen.
    const px = Math.round(streuPx / (aktuell.skalierung / 100));
    if (px !== offen) {
      offen = px;
      zeichneFadenkreuz(crosshair, aktuell, offen);
    }
  };
  einstellen(STANDARD_EINSTELLUNGEN);
  const hit = el("div", "hdl-hud__hit");
  hit.append(el("span"), el("span"), el("span"), el("span"));

  // Tod-Overlay
  const death = el("div", "hdl-hud__death");
  const deathTitle = el("div", "hdl-hud__death-title");
  deathTitle.textContent = "Gefallen";
  // Kein Respawn (HL-05); wie es weitergeht, zeigt der Gefallen-Bildschirm (HL-08).
  death.append(deathTitle);

  root.append(
    verletzung,
    schlag,
    hpPanel,
    untenRechts,
    oben,
    flickenPanel,
    fundMeldung,
    banner,
    crosshair,
    hit,
    death,
  );
  parent.appendChild(root);

  let hitTimer: ReturnType<typeof setTimeout> | undefined;

  const zeigeHitmarker = (toedlich: boolean, kopf: boolean): void => {
    if (hitTimer !== undefined) {
      clearTimeout(hitTimer);
    }
    hit.classList.add("hdl-hud__hit--on");
    hit.classList.toggle("hdl-hud__hit--kill", toedlich);
    hit.classList.toggle("hdl-hud__hit--kopf", kopf);
    hitTimer = setTimeout(() => {
      hit.classList.remove("hdl-hud__hit--on");
    }, HITMARKER_MS);
  };

  const zeigeBruestung = (
    segmente: NonNullable<HudData["bruestung"]>,
    standort: number | null,
  ): void => {
    bruestungPanel.hidden = segmente.length === 0;
    const offen = segmente.flatMap((sg, i) => (sg.offen ? [i + 1] : []));
    const warnung = offen.length ? "EINGENOMMEN: " + offen.join(", ") : "";
    if (bruch.textContent !== warnung) bruch.textContent = warnung;
    bruch.hidden = offen.length === 0;
    // Zeilen einmalig anlegen (bzw. nachziehen, falls sich die Zahl ändert).
    while (segmentZeilen.length < segmente.length) {
      const zeile = el("div", "hdl-hud__segment");
      const nr = el("span", "hdl-hud__segment-nr");
      nr.textContent = String(segmentZeilen.length + 1);
      const bar = el("div", "hdl-hud__bar");
      const fuellung = el("span");
      bar.append(fuellung);
      const status = el("span", "hdl-hud__segment-status");
      zeile.append(bar, nr, status);
      linie.append(zeile);
      segmentZeilen.push({ zeile, fuellung, status });
    }
    segmentZeilen.forEach((z, i) => {
      const sg = segmente[i];
      z.zeile.hidden = sg === undefined;
      if (!sg) {
        return;
      }
      const anteil = sg.maxHp > 0 ? clamp01(sg.hp / sg.maxHp) : 0;
      z.fuellung.style.width = `${anteil * 100}%`;
      z.zeile.classList.toggle("hdl-hud__segment--offen", sg.offen);
      z.zeile.classList.toggle("hdl-hud__segment--hier", i === standort);
      const lage =
        anteil > 0.6 ? "heil" : anteil > 0.3 ? "angeschlagen" : "kritisch";
      if (z.zeile.dataset.lage !== lage) z.zeile.dataset.lage = lage;
      z.status.textContent = sg.offen ? "offen" : "";
    });
  };

  const zeigeHaende = (haende: readonly HandEintrag[]): void => {
    haendePanel.hidden = haende.length === 0;
    // Nur bei Änderung neu bauen (das HUD läuft je Frame).
    const schluessel = haende
      .map((h) => `${h.taste}:${h.id}:${h.aktiv ? 1 : 0}`)
      .join("|");
    if (schluessel === haendeSchluessel) {
      return;
    }
    haendeSchluessel = schluessel;
    haendePanel.replaceChildren(
      ...haende.map((h) => {
        const n = el(
          "span",
          h.aktiv ? "hdl-hud__hand hdl-hud__hand--aktiv" : "hdl-hud__hand",
        );
        const taste = el("span");
        taste.textContent = `${h.taste} `;
        const bild = doc.createElement("img");
        bild.src = waffenbild(h.id);
        bild.alt = "";
        const name = el("span", "hdl-hud__hand-name");
        name.textContent = h.name;
        n.append(taste, bild, name);
        return n;
      }),
    );
  };

  const zeigeHinweis = (hinweis: NonNullable<HudData["hinweis"]> | null) => {
    if (hinweis === hinweisJetzt) return;
    hinweisJetzt = hinweis;
    hinweisPanel.hidden = hinweis === null;
    hinweisPanel.replaceChildren(
      ...(hinweis ?? []).map((h) => {
        const teil = el("span");
        const taste = el("b");
        taste.textContent = h.taste;
        teil.append(taste, h.text);
        return teil;
      }),
    );
  };

  const zeigeFlicken = (
    flicken: HudData["flicken"],
    pluendern: HudData["pluendern"],
  ): void => {
    const p = pluendern ?? null;
    // Voller Brotbeutel am Segment: der Flicken-Hinweis geht vor.
    if (p !== null && !(p.voll && (flicken ?? null) !== null)) {
      flickenPanel.hidden = false;
      flickenPanel.classList.toggle("hdl-hud__flicken--druck", p.voll);
      flickenText.textContent = p.voll
        ? "Brotbeutel voll – der Fund bleibt liegen"
        : `E halten · ${FUNDSTELLEN_NAMEN[p.art]} plündern`;
      flickenBar.hidden = p.voll;
      flickenFuellung.style.width = `${clamp01(p.anteil) * 100}%`;
      return;
    }
    const f = flicken ?? null;
    flickenPanel.hidden = f === null;
    if (f === null) {
      return;
    }
    flickenPanel.classList.toggle("hdl-hud__flicken--druck", f.unterDruck);
    flickenText.textContent = f.unterDruck
      ? "Unter Druck – erst die Toten abwehren"
      : "E halten · Brüstung flicken";
    flickenBar.hidden = f.unterDruck;
    flickenFuellung.style.width = `${clamp01(f.anteil) * 100}%`;
  };

  return {
    einstellen,
    lpZahlZeigen: (sichtbar) => {
      hpRow.hidden = !sichtbar;
    },
    update: (data) => {
      const stufe = String(verletzungsStufe(data.hp));
      if (verletzung.dataset.stufe !== stufe) verletzung.dataset.stufe = stufe;
      if (data.hp < hpVorher - 0.5 && !data.tot) {
        schlag.classList.remove("hdl-hud__schlag--an");
        void schlag.offsetWidth; // Animation neu starten
        schlag.classList.add("hdl-hud__schlag--an");
      }
      hpVorher = data.hp;
      const lpText = `${Math.ceil(data.hp)} / ${data.maxHp}`;
      if (hpText.textContent !== lpText) hpText.textContent = lpText;

      const a = data.ausdauer;
      ausdauerBar.hidden = a === undefined;
      if (a !== undefined) {
        ausdauerFill.style.width = `${clamp01(a.anteil) * 100}%`;
        ausdauerBar.classList.toggle("hdl-hud__ausdauer--leer", a.erschoepft);
        ausdauerBar.classList.toggle("hdl-hud__ausdauer--voll", a.anteil >= 1);
      }
      schleichHinweis.hidden = data.schleicht !== true;
      const r = data.leuchtraketen;
      raketenZeile.hidden = r === undefined || r.jeEtappe <= 0;
      if (r !== undefined && r.jeEtappe > 0) {
        raketenZeile.textContent = leuchtText(r.uebrig, r.jeEtappe, r.brennt);
      }
      const sperreZeile = data.sperre ? sperreText(data.sperre) : null;
      sperrenZeile.hidden = sperreZeile === null;
      if (sperreZeile !== null) sperrenZeile.textContent = sperreZeile;
      const artZeile = data.artillerie
        ? artillerieZeile(data.artillerie)
        : null;
      artillerieZeileEl.hidden = artZeile === null;
      if (artZeile !== null) artillerieZeileEl.textContent = artZeile;

      const waffe = data.weapon;
      ammoPanel.hidden = waffe === null;
      if (waffe !== null) {
        const text = munitionText(
          waffe.imLauf,
          waffe.kugelnGesamt,
          waffe.reservePackungen,
          waffe.einheit,
        );
        const imLauf = String(waffe.imLauf);
        if (ammoCount.textContent !== text) {
          ammoImLauf.textContent = imLauf;
          ammoRest.textContent = text.slice(imLauf.length);
        }
        ammoCount.classList.toggle(
          "hdl-hud__ammo-count--leer",
          waffe.imLauf === 0,
        );
        ammoReload.hidden = !waffe.reloading;
      }
      zeigeHaende(data.haende ?? []);
      const depot = data.depotInReichweite ?? null;
      const magazin = data.magazinInReichweite ?? null;
      const telefon = data.artillerie
        ? telefonText(data.artillerie, data.sold)
        : null;
      depotHinweis.hidden =
        depot === null && magazin === null && telefon === null;
      if (magazin !== null) {
        depotHinweis.textContent =
          alleSchusswaffen.find((w) => w.id === magazin.waffe)?.nachladeArt ===
          "einzeln"
            ? "E · Patrone aufheben"
            : `E · Magazin aufheben (${magazin.kugeln} Schuss)`;
      } else if (depot !== null) {
        depotHinweis.textContent = kistenText(
          data.munitionskiste ?? "bereit",
          depot,
        );
      } else if (telefon !== null) {
        depotHinweis.textContent = telefon;
      }

      zeigeBruestung(data.bruestung ?? [], data.standort ?? null);
      for (const e of data.ereignisse) {
        if (e.art !== "segmentSchlag") continue;
        const i = data.bruestung?.findIndex((s) => s.id === e.segment) ?? -1;
        const zeile = segmentZeilen[i]?.zeile;
        if (!zeile || zeile.classList.contains("hdl-hud__segment--schlag"))
          continue;
        zeile.classList.add("hdl-hud__segment--schlag");
        zeile.addEventListener(
          "animationend",
          () => zeile.classList.remove("hdl-hud__segment--schlag"),
          { once: true },
        );
      }
      zeigeFlicken(data.flicken, data.pluendern);
      zeigeHinweis(data.hinweis ?? null);

      const w = data.wave;
      // Wie viele Tote noch kommen, bleibt ungesagt (Rückmeldung #312): Man
      // sieht nur, in welcher Welle man steckt, als Kreidestriche.
      if (data.einsatz?.phase === "uebergang") {
        // Im Übergang gilt der alte Wellen-Stand noch (er wird erst beim
        // Wechsel neu angelegt) – also das Ziel und die Restzeit zeigen.
        waveText.textContent = `Vorrücken · Etappe ${data.einsatz.etappe + 1}`;
        restText.hidden = false;
        restText.textContent = `noch ${Math.ceil(data.einsatz.uebergangRest)} s`;
      } else {
        waveText.textContent =
          w.phase === "aufbau"
            ? `Etappe ${w.etappe} · gleich geht's los`
            : `Etappe ${w.etappe}`;
        // Nachzügler (HL-08) halten die Etappe offen: sagen, dass es sie gibt.
        restText.hidden = w.nachzuegler === 0;
        restText.textContent = w.nachzuegler > 0 ? "Nachzügler im Graben" : "";
      }
      const zeigeStriche =
        data.einsatz?.phase !== "uebergang" && w.phase !== "aufbau";
      striche.hidden = !zeigeStriche;
      const stand = `${w.welle}/${w.wellenAnzahl}`;
      if (zeigeStriche && striche.dataset.stand !== stand) {
        striche.dataset.stand = stand;
        striche.setAttribute(
          "aria-label",
          `Welle ${w.welle} von ${w.wellenAnzahl}`,
        );
        striche.replaceChildren(
          ...Array.from({ length: w.wellenAnzahl }, (_, i) => {
            const strich = el("i");
            strich.dataset.art =
              i + 1 < w.welle
                ? "vorbei"
                : i + 1 === w.welle
                  ? "jetzt"
                  : "kommt";
            return strich;
          }),
        );
      }
      soldText.textContent = `Sold ${data.sold}`;
      brotbeutelText.hidden = data.brotbeutel === undefined;
      brotbeutelText.textContent = ` · Brotbeutel ${data.brotbeutel ?? 0}/${BROTBEUTEL_PLAETZE}`;
      for (const e of data.ereignisse) {
        if (e.art === "fund") {
          zeigeFundtext(fundMeldung, `${e.name} eingesteckt`);
          fundMeldung.hidden = false;
          if (fundTimer !== undefined) clearTimeout(fundTimer);
          fundTimer = setTimeout(() => {
            fundMeldung.hidden = true;
            fundTimer = undefined;
          }, FUND_MELDUNG_MS);
        }
      }

      const bricht =
        data.ereignisse.some((e) => e.art === "welleBricht") ||
        data.einsatz?.phase === "stopp";
      banner.hidden = !bricht;
      if (bricht) {
        bannerSub.textContent = `Etappe ${w.etappe} gehalten`;
      }

      death.classList.toggle("hdl-hud__death--on", data.tot);
      // Fadenkreuz verschwindet im Tod (nichts zu zielen) und beim Zielen über
      // Kimme und Korn (HL-39); die Trefferbestätigung bleibt.
      crosshair.classList.toggle(
        "hdl-hud__crosshair--hidden",
        data.tot || (data.zielen ?? 0) >= 0.5,
      );
      oeffne(data.streuPx ?? 0);

      // Trefferbestätigung: nur bei Gegner-Treffern; die Frame-Liste ist je
      // Frame neu, ein Ereignis wird also genau einmal gesehen.
      let treffer = false;
      let kill = false;
      let kopf = false;
      for (const e of data.ereignisse) {
        if (e.art === "treffer") {
          treffer = true;
          kopf ||= e.kopf;
        } else if (e.art === "kill") {
          kill = true;
          kopf ||= e.kopf;
        }
      }
      if (treffer || kill) {
        zeigeHitmarker(kill, kopf);
      }
    },
    dispose: () => {
      if (hitTimer !== undefined) {
        clearTimeout(hitTimer);
      }
      if (fundTimer !== undefined) {
        clearTimeout(fundTimer);
      }
      root.remove();
    },
  };
}
