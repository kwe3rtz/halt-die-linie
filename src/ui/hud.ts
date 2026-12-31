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
import { waffenName } from "../data/waffen";
import type { TastenText } from "../input/steuerung";
import type { SimEreignis, SimState } from "../sim";
import type { ReserveEinheit } from "../sim/weapon";

type HandEintrag = { taste: "1" | "2" | "3"; name: string; aktiv: boolean };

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
  /** Flicken am Segment (HL-06). Fehlt/null: kein Hinweis. */
  flicken?: SimState["player"]["flicken"];
  /** Plündern (HL-15): Fundstelle in Reichweite; geht vor dem Flicken. */
  pluendern?: SimState["player"]["pluendern"];
  /** Belegte Plätze im Brotbeutel (HL-15). Fehlt: keine Zeile. */
  brotbeutel?: number;
  /** Hinweis beim ersten Einsatz (HL-63). Fehlt/null: keiner. */
  hinweis?: readonly TastenText[] | null;
}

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
  font: 13px/1.4 "Courier New", Courier, monospace;
  color: var(--hud,#e6ece0);
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.7);
}
.hdl-hud__panel {
  position: absolute;
  padding: 7px 10px;
  background: linear-gradient(110deg, rgba(91,72,48,0.28), transparent 55%), rgba(25,21,15,0.83);
  border: 1px solid rgba(191,169,121,0.54);
  border-radius: 2px;
  box-shadow: inset 0 0 0 2px rgba(10,9,7,0.28);
}
.hdl-hud__hp { left: 14px; bottom: 14px; width: 190px; }
.hdl-hud__lp-zahl { font-variant-numeric: tabular-nums; margin-bottom: 4px; }
.hdl-hud__ausdauer-text { display: block; font-size: 11px; color: #e2d4b0; }
.hdl-hud__ausdauer-text[hidden], .hdl-hud__lp-zahl[hidden] { display: none; }
/* Nur ein statisches Randbild, bei Stufenwechsel ändert sich die Deckkraft.
   Die elliptische Maske lässt die Mitte auch bei 1 LP vollständig frei. */
.hdl-hud__verletzung {
  position: absolute;
  inset: 0;
  opacity: 0;
  pointer-events: none;
  background:
    url("assets/decals/blut-1.webp") left -6vw top -12vh / 39vw auto no-repeat,
    url("assets/decals/blut-2.webp") right -8vw bottom -11vh / 42vw auto no-repeat,
    url("assets/decals/schlamm-1.webp") left -9vw bottom -8vh / 32vw auto no-repeat,
    url("assets/decals/schlamm-2.webp") right -9vw top -9vh / 31vw auto no-repeat,
    radial-gradient(ellipse at center, transparent 48%, rgba(52,12,8,0.95) 100%);
  mask-image: radial-gradient(ellipse at center, transparent 0 52%, #000 92%);
  transition: opacity 450ms ease-out;
}
.hdl-hud__verletzung[data-stufe="1"] { opacity: 0.30; }
.hdl-hud__verletzung[data-stufe="2"] { opacity: 0.63; }
.hdl-hud__verletzung[data-stufe="3"] { opacity: 1; }
@media (prefers-reduced-motion: reduce) { .hdl-hud__verletzung { transition: none; } }

.hdl-hud__ammo { text-align: right; min-width: 96px; }
.hdl-hud__wave { left: 50%; top: 12px; transform: translateX(-50%); text-align: center; min-width: 180px; }
/* HL-63: hängt unter der Wellen-Tafel – weg vom Fadenkreuz und von den E-Hinweisen unten. */
.hdl-hud__hinweis {
  left: 50%;
  top: calc(100% + 8px);
  transform: translateX(-50%);
  display: flex;
  gap: 16px;
  width: max-content;
  background: rgba(16, 18, 15, 0.78);
  font-size: 14px;
}
.hdl-hud__hinweis[hidden] { display: none; }
.hdl-hud__hinweis b { margin-right: 6px; color: #e6c66a; }
.hdl-hud__row { display: flex; justify-content: space-between; gap: 12px; }
.hdl-hud__ausdauer { height: 4px; margin-top: 4px; }
.hdl-hud__ausdauer > span { background: #c9d6a8; }
.hdl-hud__ausdauer--leer > span { background: #8a8f80; }
.hdl-hud__ausdauer--leer { opacity: 0.5; }
.hdl-hud__raketen { margin-top: 4px; font-size: 11px; opacity: 0.85; }
.hdl-hud__schleichen { margin-top: 4px; font-size: 11px; opacity: 0.75; letter-spacing: 0.05em; }
/* Unten rechts gestapelt: Depot-Hinweis, Hände-Zeile, Munition (unten). */
.hdl-hud__unten-rechts {
  position: absolute;
  right: 14px;
  bottom: 14px;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
}
.hdl-hud__unten-rechts > .hdl-hud__panel { position: static; }
.hdl-hud__unten-rechts > [hidden] { display: none; }
.hdl-hud__haende { display: flex; flex-wrap: wrap; gap: 6px; font-size: 12px; max-width: 470px; }
.hdl-hud__hand { opacity: 0.7; padding: 3px 5px; border: 1px solid #6b5b40; }
.hdl-hud__hand::before { content: ""; display: block; width: 30px; height: 12px; background: currentColor; margin: 0 auto 4px; }
.hdl-hud__hand[data-platz="1"]::before { clip-path: polygon(0 61%,28% 42%,65% 42%,65% 31%,100% 31%,100% 44%,64% 57%,48% 57%,42% 86%,33% 86%,34% 64%,0 96%); }
.hdl-hud__hand[data-platz="2"]::before { clip-path: polygon(0 18%,92% 18%,92% 48%,50% 48%,41% 96%,17% 96%,22% 43%,0 43%); }
.hdl-hud__hand[data-waffe="revolver"]::before { clip-path: polygon(0 26%,31% 26%,36% 14%,64% 14%,64% 24%,100% 24%,100% 40%,64% 40%,61% 57%,48% 57%,39% 96%,17% 96%,25% 52%,0 45%); }
.hdl-hud__hand[data-platz="3"]::before { clip-path: polygon(5% 47%,69% 47%,75% 8%,94% 8%,100% 47%,94% 92%,75% 92%,69% 57%,5% 57%); }
.hdl-hud__hand--aktiv { opacity: 1; color: #e6c66a; font-weight: 600; background: #4a3b22; border-color: #b7a16d; }
.hdl-hud__ammo-count { font-size: 20px; font-variant-numeric: tabular-nums; }
.hdl-hud__ammo-titel { font-size: 11px; text-transform: uppercase; letter-spacing: 0.1em; color: #d3bd8b; }
.hdl-hud__bruch { margin-top: 6px; padding: 4px; color: #ffba97; border: 1px solid #a5513d; background: #491e17; font-weight: bold; text-align: center; }
.hdl-hud__bruch[hidden] { display: none; }
@media (max-width: 760px) {
  .hdl-hud__bruestung { width: 105px !important; }
  .hdl-hud__wave { min-width: 140px !important; }
  .hdl-hud__hp { width: 125px; }
  .hdl-hud__haende { max-width: 47vw; }
  .hdl-hud__hinweis { max-width: 74vw; flex-wrap: wrap; justify-content: center; }
  .hdl-hud__ammo-count { font-size: 16px; }
}
.hdl-hud__reload { color: #e6c66a; font-size: 12px; }
.hdl-hud__depot { color: #b8dc8c; font-size: 12px; font-weight: 600; }
.hdl-hud__wave-rest { font-size: 18px; font-variant-numeric: tabular-nums; }
.hdl-hud__bruestung { left: 14px; top: 12px; width: 170px; }
.hdl-hud__segment { display: flex; align-items: center; gap: 6px; margin-top: 3px; font-size: 12px; }
@keyframes hdl-schlag { from {box-shadow:0 0 0 2px #ffc268; filter:brightness(1.9);} to {box-shadow:none; filter:none;} }
.hdl-hud__segment--schlag > .hdl-hud__bar { animation: hdl-schlag 340ms ease-out 2; }
.hdl-hud__segment[hidden] { display: none; }
.hdl-hud__segment > .hdl-hud__bar { flex: 1; margin-top: 0; }
.hdl-hud__segment > .hdl-hud__bar > span { background: #b9ad7e; }
.hdl-hud__segment-nr { width: 10px; opacity: 0.8; font-variant-numeric: tabular-nums; }
.hdl-hud__segment-status { width: 34px; text-align: right; color: #ff6a4d; font-weight: 600; }
.hdl-hud__segment--offen > .hdl-hud__bar { background: rgba(160, 40, 30, 0.55); }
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
  const hpRow = el("div", "hdl-hud__row hdl-hud__lp-zahl");
  hpRow.hidden = true;
  const hpLabel = el("span");
  hpLabel.textContent = "LP";
  const hpText = el("span");
  hpRow.append(hpLabel, hpText);
  // Ausdauer (HL-11): bleibt als Balken sichtbar.
  const ausdauerText = el("span", "hdl-hud__ausdauer-text");
  ausdauerText.textContent = "Ausdauer";
  ausdauerText.hidden = true;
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
  hpPanel.append(
    hpRow,
    ausdauerText,
    ausdauerBar,
    schleichHinweis,
    raketenZeile,
    sperrenZeile,
    artillerieZeileEl,
  );

  // Munition
  const ammoPanel = el("div", "hdl-hud__panel hdl-hud__ammo");
  const ammoCount = el("div", "hdl-hud__ammo-count");
  const ammoReload = el("div", "hdl-hud__reload");
  ammoReload.textContent = "Nachladen…";
  ammoReload.hidden = true;
  const ammoTitel = el("div", "hdl-hud__ammo-titel");
  ammoTitel.textContent = "Munition";
  ammoPanel.append(ammoTitel, ammoCount, ammoReload);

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
  const soldText = el("div");
  const brotbeutelText = el("div");
  brotbeutelText.hidden = true;
  const hinweisPanel = el("div", "hdl-hud__panel hdl-hud__hinweis");
  hinweisPanel.hidden = true;
  let hinweisJetzt: HudData["hinweis"] = null;
  wavePanel.append(waveText, restText, soldText, brotbeutelText, hinweisPanel);

  // Fund-Meldung (HL-15): „Taschenuhr eingesteckt“, kurz über dem Hinweis.
  const fundMeldung = el("div", "hdl-hud__panel hdl-hud__fund");
  fundMeldung.hidden = true;
  let fundTimer: ReturnType<typeof setTimeout> | undefined;

  // Brüstung (HL-06): vier Balken West → Ost (Nische 1–4).
  const bruestungPanel = el("div", "hdl-hud__panel hdl-hud__bruestung");
  bruestungPanel.hidden = true;
  const bruestungTitel = el("div");
  bruestungTitel.textContent = "Brüstung";
  const bruch = el("div", "hdl-hud__bruch");
  bruch.hidden = true;
  bruestungPanel.append(bruestungTitel, bruch);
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
    hpPanel,
    untenRechts,
    wavePanel,
    bruestungPanel,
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
      zeile.append(nr, bar, status);
      bruestungPanel.append(zeile);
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
      z.status.textContent = sg.offen ? "offen" : "";
    });
  };

  const zeigeHaende = (haende: readonly HandEintrag[]): void => {
    haendePanel.hidden = haende.length === 0;
    // Nur bei Änderung neu bauen (das HUD läuft je Frame).
    const schluessel = haende
      .map((h) => `${h.taste}:${h.name}:${h.aktiv ? 1 : 0}`)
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
        n.dataset.platz = h.taste;
        if (h.name.includes("Webbley")) n.dataset.waffe = "revolver";
        n.textContent = `${h.taste} ${h.name}`;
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
      const lpText = `${Math.ceil(data.hp)} / ${data.maxHp}`;
      if (hpText.textContent !== lpText) hpText.textContent = lpText;

      const a = data.ausdauer;
      ausdauerBar.hidden = a === undefined;
      ausdauerText.hidden = a === undefined;
      if (a !== undefined) {
        ausdauerFill.style.width = `${clamp01(a.anteil) * 100}%`;
        ausdauerBar.classList.toggle("hdl-hud__ausdauer--leer", a.erschoepft);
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
        ammoCount.textContent = munitionText(
          waffe.imLauf,
          waffe.kugelnGesamt,
          waffe.reservePackungen,
          waffe.einheit,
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
        depotHinweis.textContent = `E · Magazin aufheben (${magazin.kugeln} Schuss)`;
      } else if (depot !== null) {
        depotHinweis.textContent = kistenText(
          data.munitionskiste ?? "bereit",
          depot,
        );
      } else if (telefon !== null) {
        depotHinweis.textContent = telefon;
      }

      zeigeBruestung(data.bruestung ?? []);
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
      // Lebende Nachzügler (HL-08) zählen nicht in `verbleibend`, halten die
      // Welle aber offen – also daneben nennen.
      const nachzuegler =
        w.nachzuegler > 0 ? `${w.nachzuegler} Nachzügler` : "";
      const mitNachzueglern = (text: string): string =>
        [text, nachzuegler].filter((t) => t !== "").join(" · ");
      if (data.einsatz?.phase === "uebergang") {
        // Im Übergang gilt der alte Wellen-Stand noch (er wird erst beim
        // Wechsel neu angelegt) – also das Ziel und die Restzeit zeigen.
        waveText.textContent = `Vorrücken · Etappe ${data.einsatz.etappe + 1}`;
        restText.hidden = false;
        restText.textContent = mitNachzueglern(
          `noch ${Math.ceil(data.einsatz.uebergangRest)} s`,
        );
      } else {
        waveText.textContent =
          w.phase === "aufbau"
            ? `Etappe ${w.etappe} · gleich geht's los`
            : `Etappe ${w.etappe} · Welle ${w.welle}/${w.wellenAnzahl}`;
        const ohneRest = w.phase === "aufbau" || w.phase === "gebrochen";
        restText.hidden = ohneRest && nachzuegler === "";
        restText.textContent = mitNachzueglern(
          ohneRest ? "" : `noch ${w.verbleibend}`,
        );
      }
      soldText.textContent = `Sold ${data.sold}`;
      brotbeutelText.hidden = data.brotbeutel === undefined;
      brotbeutelText.textContent = `Brotbeutel ${data.brotbeutel ?? 0}/${BROTBEUTEL_PLAETZE}`;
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
