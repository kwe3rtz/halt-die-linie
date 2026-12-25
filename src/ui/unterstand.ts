// Unterstand (HL-09, design.md §14): Startbildschirm und Ziel jeder Heimkehr.
// Zeigt Sold, Rekord und die Hinweise vom Start (Abbruch, defekter oder
// flüchtiger Spielstand). HL-10: die drei Upgrade-Stränge mit Stufe, Preis und
// Kaufknopf. HL-11: die Ausrüstungsspalte mit den vier Plätzen (§9), darunter
// Gewicht und Tempo-Faktor (§7); Langwaffe ablegen/mitnehmen und Stahlhelm
// absetzen/aufsetzen. HL-12: P08 ablegen/mitnehmen und Dolch bzw. Spaten
// nehmen, sobald Pistole bzw. Grabendolch gekauft sind. HL-16: das Lager
// (12 Plätze) mit Anlegen, Instand setzen und Verkaufen; getragene Funde
// zeigen Zustand und Wirkung und lassen sich ablegen. Optik wie Stopp/Gefallen, aber fast deckend und eine
// z-Ebene unter dem Pause-Menü, das „Einstellungen“ öffnet. Gekauft und
// umgerüstet wird im Spielablauf, die Tafel zeigt nur Texte und Knöpfe.
import { FUND_NAMEN, INSTAND_MAX, LAGER_PLAETZE } from "../data/funde";
import { stahlhelm, type Hand, type Platz } from "../data/mann";
import {
  enfeldMk3,
  karabinerM98,
  NEUE_KURZNAMEN,
  webbleyMk6,
} from "../data/neue-waffen";
import { UPGRADES, type Strang, type UpgradeId } from "../data/upgrades";
import {
  grabendolch,
  faeuste,
  grabenspaten,
  langgewehrM98,
  pistoleP08,
} from "../data/waffen";
import {
  freigeschaltet,
  fundKaufpreis,
  gewicht,
  instandKosten,
  kopfDef,
  langwaffeDef,
  naechsterPreis,
  nahkampfDef,
  nebenwaffeDef,
  tempoMitHand,
  verkaufErloes,
  zustandsFaktor,
  type AusruestungsRef,
  type Fortschritt,
  type LagerEintrag,
} from "../sim";
import type { StartHinweis } from "../spielablauf";
import { ensureBildschirmStyle, rekordText, type Bildschirm } from "./stopp";
import { upgradeWirkung, zahl } from "./upgradetext";

export interface UpgradeZeile {
  id: UpgradeId;
  strang: "Waffe" | "Stellung" | "Mann";
  ast: "Schütze" | "Grabenkämpfer" | null;
  name: string;
  /** HL-64: „M98: 50 → 56 Schuss je Minute, …“ (`upgradeWirkung`). */
  wirkung: string;
  /** „Stufe 1/3“ */
  stufe: string;
  /** „120 Sold“, „voll“ oder „kommt bald“ */
  knopf: string;
  /** im Spiel, nicht voll und genug Sold */
  kaufbar: boolean;
}

/** Ein Ausrüstungsplatz (HL-11): `Titel · Inhalt · Knopf`. */
export interface AusruestungsZeile {
  platz: Platz;
  titel: "Langwaffe" | "Nebenwaffe" | "Nahkampf" | "Kopf";
  /** „Langgewehr M98 · 4,1 kg“ oder „–“ */
  inhalt: string;
  /**
   * Zweiter Knopf (HL-43): bei Lang- und Nebenwaffe „Enfeld nehmen“ usw., die
   * nächste freigeschaltete Waffe reihum (HL-71). Nahkampf: „ablegen“ für Spaten oder Dolch
   * (dann boxt man mit den Fäusten), bei den Fäusten „Dolch nehmen“, wenn
   * gekauft. Fehlt oder `null` = keiner.
   */
  zweiterKnopf?: { text: string; ziel: string | null } | null;
  /**
   * „ablegen“/„mitnehmen“ (Langwaffe; Nebenwaffe nur mit gekaufter P08),
   * „Dolch nehmen“/„Spaten nehmen“ (Nahkampf, nur mit gekauftem Dolch),
   * „absetzen“/„aufsetzen“ (Kopf, nur gekauft), sonst `null`. `ziel` ist
   * die Id für den Platz, `null` leert ihn.
   */
  knopf: { text: string; ziel: string | null } | null;
}

/** HL-16: ein Fund im Lager. */
export interface LagerZeile {
  index: number;
  /** „P08 (50 %) · wirkt zu 75 %“ */
  text: string;
  /** „instand 6 Sold“; `null` ab 90 %. `moeglich`: genug Sold. */
  instand: { text: string; moeglich: boolean } | null;
  /** „verkaufen +5“ */
  verkauf: string;
}

export interface UnterstandTexte {
  titel: string;
  kopf: string;
  ausruestung: AusruestungsZeile[];
  /** „Lager 3/12“ */
  lagerTitel: string;
  lager: LagerZeile[];
  /** „Gewicht 5,5 kg · Tempo 0,94“ */
  gewicht: string;
  hinweise: string[];
  upgrades: UpgradeZeile[];
}

const STRANG_NAME: Record<Strang, UpgradeZeile["strang"]> = {
  waffe: "Waffe",
  stellung: "Stellung",
  mann: "Mann",
};

const AST_NAME = {
  schuetze: "Schütze",
  grabenkaempfer: "Grabenkämpfer",
} as const;

/** Die Upgrade-Zeilen in der Reihenfolge der Daten (§11). */
export function upgradeZeilen(f: Readonly<Fortschritt>): UpgradeZeile[] {
  return UPGRADES.map((def) => {
    const stufe = f.upgrades[def.id] ?? 0;
    const preis = naechsterPreis(f, def.id);
    const knopf = !def.imSpiel
      ? "kommt bald"
      : preis === null
        ? "voll"
        : `${preis} Sold`;
    return {
      id: def.id,
      strang: STRANG_NAME[def.strang],
      ast: def.ast === undefined ? null : AST_NAME[def.ast],
      name: def.name,
      wirkung: upgradeWirkung(f, def.id),
      stufe: `Stufe ${stufe}/${def.preise.length}`,
      knopf,
      kaufbar: def.imSpiel && preis !== null && f.sold >= preis,
    };
  });
}

const kg = (x: number): string => `${zahl(x, 1)} kg`;

const prozent = (x: number): string => `${Math.round(x * 100)} %`;

/** „Langgewehr M98 · 4,1 kg“, Fund: „P08 (50 %, wirkt zu 75 %) · 1,0 kg“. */
function inhalt(
  def: { name: string; gewichtKg: number } | null,
  ref: AusruestungsRef | null = null,
): string {
  if (def === null) {
    return "–";
  }
  if (ref !== null && ref.art === "fund") {
    const z = ref.fund.zustand;
    return `${FUND_NAMEN[ref.fund.art]} (${prozent(z)}, wirkt zu ${prozent(zustandsFaktor(z))}) · ${kg(def.gewichtKg)}`;
  }
  return `${def.name} · ${kg(def.gewichtKg)}`;
}

/** Fund ablegen geht nur mit freiem Lagerplatz; sonst kein Knopf. */
const ablegen = (
  f: Readonly<Fortschritt>,
): { text: string; ziel: null } | null =>
  f.lager.length < LAGER_PLAETZE ? { text: "ablegen", ziel: null } : null;

/** Die Lager-Zeilen (HL-16) in der Reihenfolge des Lagers. */
export function lagerZeilen(f: Readonly<Fortschritt>): LagerZeile[] {
  return f.lager.map((e: LagerEintrag, index) => {
    const preis = fundKaufpreis(e.art);
    const kosten = instandKosten(preis, e.zustand);
    return {
      index,
      text: `${FUND_NAMEN[e.art]} (${prozent(e.zustand)}) · wirkt zu ${prozent(zustandsFaktor(e.zustand))}`,
      instand:
        e.zustand >= INSTAND_MAX
          ? null
          : { text: `instand ${kosten} Sold`, moeglich: f.sold >= kosten },
      verkauf: `verkaufen +${verkaufErloes(preis, e.zustand)}`,
    };
  });
}

/** Die vier Plätze in fester Reihenfolge (§9). */
type Knopf = { text: string; ziel: string | null };

/** Knöpfe der Nahkampf-Zeile (HL-12, HL-16, HL-43). */
function nahkampfKnoepfe(
  fund: boolean,
  nahId: string,
  dolchGekauft: boolean,
  fundAblegen: Knopf | null,
): { knopf: Knopf | null; zweiterKnopf: Knopf | null } {
  const spaten: Knopf = { text: "Spaten nehmen", ziel: grabenspaten.id };
  const dolch: Knopf = { text: "Dolch nehmen", ziel: grabendolch.id };
  if (fund) {
    return { knopf: fundAblegen, zweiterKnopf: null };
  }
  if (nahId === faeuste.id) {
    return { knopf: spaten, zweiterKnopf: dolchGekauft ? dolch : null };
  }
  const weg: Knopf = { text: "ablegen", ziel: null };
  if (!dolchGekauft) {
    return { knopf: weg, zweiterKnopf: null };
  }
  return {
    knopf: nahId === grabendolch.id ? spaten : dolch,
    zweiterKnopf: weg,
  };
}

/** Was man im Unterstand zur Wahl hat, in der Reihenfolge des Knopfs (HL-71). */
const WAHL: Readonly<Record<"langwaffe" | "nebenwaffe", readonly string[]>> = {
  langwaffe: [langgewehrM98.id, enfeldMk3.id, karabinerM98.id],
  nebenwaffe: [pistoleP08.id, webbleyMk6.id],
};

/**
 * Knöpfe für Lang- und Nebenwaffe (HL-71): „ablegen“/„mitnehmen“ wie bisher,
 * dazu die nächste freigeschaltete Waffe. Bei leerem Platz nimmt „mitnehmen“
 * die erste freigeschaltete.
 */
function wahlKnoepfe(
  f: Readonly<Fortschritt>,
  platz: "langwaffe" | "nebenwaffe",
  jetzt: string | null,
): Pick<AusruestungsZeile, "knopf" | "zweiterKnopf"> {
  const frei = WAHL[platz].filter((id) => freigeschaltet(f, id));
  const erste = frei[0];
  // Leer: „mitnehmen“ nimmt die erste, der zweite Knopf die nächste.
  const ab = jetzt === null ? 0 : frei.indexOf(jetzt);
  const naechste = frei[(ab + 1) % frei.length];
  const knopf: Knopf | null =
    jetzt !== null
      ? { text: "ablegen", ziel: null }
      : erste === undefined
        ? null
        : { text: "mitnehmen", ziel: erste };
  if (naechste === undefined || naechste === (jetzt ?? erste)) {
    return { knopf };
  }
  const name = KURZNAME[naechste] ?? naechste;
  return {
    knopf,
    zweiterKnopf: { text: `${name} nehmen`, ziel: naechste },
  };
}

export function ausruestungsZeilen(
  f: Readonly<Fortschritt>,
): AusruestungsZeile[] {
  const a = f.ausruestung;
  const lang = langwaffeDef(a);
  const helm = kopfDef(a);
  const helmGekauft = freigeschaltet(f, stahlhelm.id);
  const neben = nebenwaffeDef(a);
  const nah = nahkampfDef(a);
  return [
    {
      platz: "langwaffe",
      titel: "Langwaffe",
      inhalt: inhalt(lang),
      ...wahlKnoepfe(f, "langwaffe", lang?.id ?? null),
    },
    {
      platz: "nebenwaffe",
      titel: "Nebenwaffe",
      inhalt: inhalt(neben, a.nebenwaffe),
      ...(a.nebenwaffe?.art === "fund"
        ? { knopf: ablegen(f) }
        : wahlKnoepfe(f, "nebenwaffe", neben?.id ?? null)),
    },
    {
      platz: "nahkampf",
      titel: "Nahkampf",
      inhalt: inhalt(nah, a.nahkampf),
      // Leer gilt als Fäuste (`nahkampfDef`, HL-43); ein Fund wird abgelegt.
      // Spaten und Dolch lassen sich immer ablegen (→ Fäuste), von den
      // Fäusten führen „Spaten nehmen“ und (gekauft) „Dolch nehmen“ zurück.
      ...nahkampfKnoepfe(
        a.nahkampf?.art === "fund",
        nah.id,
        freigeschaltet(f, grabendolch.id),
        ablegen(f),
      ),
    },
    {
      platz: "kopf",
      titel: "Kopf",
      inhalt: inhalt(helm, a.kopf),
      knopf:
        a.kopf?.art === "fund"
          ? ablegen(f)
          : helm !== null
            ? { text: "absetzen", ziel: null }
            : helmGekauft
              ? { text: "aufsetzen", ziel: stahlhelm.id }
              : null,
    },
  ];
}

/** Kurznamen für die Tempo-Zeile (HL-41); sonst der volle Name. */
const KURZNAME: Readonly<Record<string, string>> = {
  "langgewehr-m98": "M98",
  "sturm-mp-18": "MP 18",
  "tankgewehr-m1918": "M1918",
  "pistole-p08": "P08",
  ...NEUE_KURZNAMEN,
  grabenspaten: "Spaten",
  grabendolch: "Dolch",
};

type TempoDef = { id: string; name: string; handTempo?: number };

/**
 * „Gewicht 5,5 kg · Tempo mit Spaten 1,01 / M98 0,86“ (HL-41): das Tempo je
 * Hand für alles, was mitgeht, Reihenfolge Nahkampf → Neben → Lang. Exakt
 * gerechnet, hier gerundet.
 */
export function gewichtText(f: Readonly<Fortschritt>): string {
  const a = f.ausruestung;
  const g = gewicht(a);
  const haende: [Hand, TempoDef | null][] = [
    ["nahkampf", nahkampfDef(a)],
    ["nebenwaffe", nebenwaffeDef(a)],
    ["langwaffe", langwaffeDef(a)],
  ];
  const tempo = haende
    .filter((h): h is [Hand, TempoDef] => h[1] !== null)
    .map(
      ([hand, def]) =>
        `${KURZNAME[def.id] ?? def.name} ${zahl(tempoMitHand(g, hand, def), 2)}`,
    )
    .join(" / ");
  return `Gewicht ${kg(g)} · Tempo mit ${tempo}`;
}

export function hinweisText(h: StartHinweis): string {
  switch (h.art) {
    case "abbruch":
      return `Der letzte Einsatz wurde abgebrochen und zählt als gefallen (Etappe ${h.etappe}): ${h.gutschrift} Sold gutgeschrieben, Funde verloren.`;
    case "heimkehr": {
      const teile = [`Heimgekehrt: +${h.einsatzSold} Sold aus dem Einsatz`];
      if (h.einzelwerte.length > 0) {
        teile.push(
          `+${h.wertsachen} Sold aus ${h.einzelwerte.length === 1 ? "einer Wertsache" : `${h.einzelwerte.length} Wertsachen`}`,
        );
      }
      let text = `${teile.join(", ")}.`;
      if (h.ausruestung > 0 && h.verkauft === 0) {
        text += ` Gefundene Ausrüstung (${h.ausruestung}) liegt jetzt im Lager.`;
      } else if (h.ausruestung > 0) {
        text += ` Gefundene Ausrüstung (${h.ausruestung}) kam heim; das Lager war voll, ${h.verkauft === 1 ? "ein Fund wurde" : `${h.verkauft} Funde wurden`} für ${h.verkauftSold} Sold verkauft.`;
      }
      return [
        text,
        ...h.einzelwerte.map((w) => w.name + " · " + w.sold + " Sold"),
      ].join("\n");
    }
    case "defekt":
      return "Der Spielstand war beschädigt. Du beginnst neu, der alte Stand ist im Browser gesichert.";
    case "fluechtig":
      return "Dieser Browser lässt kein Speichern zu. Der Fortschritt hält nur bis zum Schließen.";
  }
}

export function unterstandTexte(
  f: Readonly<Fortschritt>,
  hinweise: readonly StartHinweis[],
): UnterstandTexte {
  return {
    titel: "Unterstand",
    kopf: `Sold ${f.sold} · ${rekordText(f.rekord, 0)}`,
    ausruestung: ausruestungsZeilen(f),
    lagerTitel: `Lager ${f.lager.length}/${LAGER_PLAETZE}`,
    lager: lagerZeilen(f),
    gewicht: gewichtText(f),
    hinweise: hinweise.map(hinweisText),
    upgrades: upgradeZeilen(f),
  };
}

const STYLE_ID = "hdl-unterstand-style";

// Ergänzt den gemeinsamen Bildschirm-Stil (`stopp.ts`).
const CSS = `
.hdl-bildschirm.hdl-bildschirm--unterstand {
  z-index: 2147483645;
  background: rgba(8, 9, 8, 0.92);
}
/* Das HUD (z 2147483646) läge sonst samt Fadenkreuz über der Tafel. */
body:has(.hdl-bildschirm--unterstand:not([hidden])) .hdl-hud { display: none; }
.hdl-bildschirm--unterstand .hdl-bildschirm__panel {
  width: min(860px, calc(100% - 32px));
  max-height: calc(100% - 32px);
  overflow-y: auto;
}
.hdl-unterstand__spalten {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.7fr);
  gap: 18px;
}
@media (max-width: 640px) {
  .hdl-unterstand__spalten { grid-template-columns: minmax(0, 1fr); }
}
.hdl-unterstand__strang {
  margin: 7px 0 1px;
  font-size: 13px;
  font-weight: 600;
  color: #e6c66a;
}
.hdl-unterstand__strang:first-of-type { margin-top: 0; }
.hdl-unterstand__ast {
  margin: 2px 0 0;
  font-size: 11px;
  opacity: 0.6;
}
.hdl-unterstand__upgrade {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto 80px;
  align-items: center;
  gap: 0 8px;
  padding: 2px 0;
  line-height: 1.25;
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}
/* HL-64: die Wirkung unter Name und Stufe, der Knopf daneben über beide. */
.hdl-unterstand__upgrade-wirkung {
  grid-column: 1 / 3;
  grid-row: 2;
  font-size: 12px;
  color: #b9c4ae;
}
.hdl-unterstand__upgrade .hdl-unterstand__kauf { grid-column: 3; grid-row: 1 / 3; }
.hdl-unterstand__upgrade-stufe { opacity: 0.7; font-size: 12px; }
.hdl-unterstand__kauf {
  padding: 4px 6px;
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  color: #e6ece0;
  background: rgba(216, 226, 208, 0.12);
  border: 1px solid rgba(216, 226, 208, 0.25);
  border-radius: 3px;
  cursor: pointer;
}
.hdl-unterstand__kauf:hover:not(:disabled) { background: rgba(216, 226, 208, 0.22); }
.hdl-unterstand__kauf:disabled { cursor: default; opacity: 0.45; }
.hdl-unterstand__kauf:focus-visible { outline: 2px solid #e6ece0; outline-offset: 2px; }
.hdl-unterstand__kopf {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px 16px;
  margin-bottom: 14px;
}
.hdl-unterstand__kopf .hdl-bildschirm__titel { margin: 0; }
.hdl-unterstand__abschnitt {
  margin: 0 0 6px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  opacity: 0.6;
}
.hdl-unterstand__platz {
  display: grid;
  grid-template-columns: 84px minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
  min-height: 26px;
  padding: 2px 0;
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}
/* Zweiter Knopf (HL-43, HL-71): unter dem ersten, rechtsbündig. */
.hdl-unterstand__platz > button + button {
  grid-column: 2 / -1;
  justify-self: end;
}
.hdl-unterstand__platz-titel { opacity: 0.7; font-size: 12px; }
.hdl-unterstand__gewicht {
  margin-top: 6px;
  padding-top: 6px;
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  border-top: 1px solid rgba(216, 226, 208, 0.14);
}
.hdl-unterstand__lager-titel { margin-top: 14px; }
.hdl-unterstand__lager-zeile {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 3px;
  padding: 4px 0;
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  border-bottom: 1px solid rgba(216, 226, 208, 0.08);
}
.hdl-unterstand__lager-knoepfe { display: flex; flex-wrap: wrap; gap: 6px; }
.hdl-unterstand__lager-leer { font-size: 12px; opacity: 0.6; }
.hdl-unterstand__hinweise { margin-top: 12px; }
.hdl-unterstand__hinweise:empty { display: none; }
.hdl-unterstand__hinweis {
  white-space: pre-line;
  margin-bottom: 6px;
  padding: 6px 8px;
  font-size: 12px;
  color: #e6c66a;
  background: rgba(230, 198, 106, 0.08);
  border-left: 2px solid rgba(230, 198, 106, 0.6);
}
`;

function ensureStyle(doc: Document): void {
  ensureBildschirmStyle(doc);
  if (doc.getElementById(STYLE_ID)) {
    return;
  }
  const style = doc.createElement("style");
  style.id = STYLE_ID;
  style.textContent = CSS;
  doc.head.appendChild(style);
}

export function createUnterstand(
  parent: HTMLElement,
  aktionen: {
    onInDenGraben(): void;
    onEinstellungen(): void;
    onKaufen(id: UpgradeId): void;
    onUmruesten(platz: Platz, id: string | null): void;
    /** HL-16: Lager-Eintrag `index` anlegen, instand setzen oder verkaufen. */
    onLager?(aktion: "anlegen" | "instand" | "verkaufen", index: number): void;
  },
): Bildschirm<UnterstandTexte> {
  const doc = parent.ownerDocument;
  ensureStyle(doc);

  const el = <K extends keyof HTMLElementTagNameMap>(
    tag: K,
    cls: string,
  ): HTMLElementTagNameMap[K] => {
    const node = doc.createElement(tag);
    node.className = cls;
    return node;
  };

  const root = el("div", "hdl-bildschirm hdl-bildschirm--unterstand");
  root.hidden = true;
  const panel = el("div", "hdl-bildschirm__panel");
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Unterstand");

  const kopfZeile = el("div", "hdl-unterstand__kopf");
  const titel = el("h2", "hdl-bildschirm__titel");
  const kopf = el(
    "div",
    "hdl-bildschirm__zeile hdl-bildschirm__zeile--gross hdl-unterstand__sold",
  );
  kopfZeile.append(titel, kopf);

  const abschnitt = el("h3", "hdl-unterstand__abschnitt");
  abschnitt.textContent = "Ausrüstung";
  const plaetze = el("div", "hdl-unterstand__plaetze");
  const gewichtZeile = el("div", "hdl-unterstand__gewicht");
  const hinweise = el("div", "hdl-unterstand__hinweise");
  const lagerTitel = el(
    "h3",
    "hdl-unterstand__abschnitt hdl-unterstand__lager-titel",
  );
  const lagerListe = el("div", "hdl-unterstand__lager");
  const links = el("div", "hdl-unterstand__links");
  links.append(
    abschnitt,
    plaetze,
    gewichtZeile,
    lagerTitel,
    lagerListe,
    hinweise,
  );

  /** Lager neu bauen (HL-16); ein Klick sperrt alle Lager-Knöpfe bis zum nächsten `zeigen`. */
  const baueLager = (liste: readonly LagerZeile[]): void => {
    const knoepfe: HTMLButtonElement[] = [];
    const lagerKnopf = (
      text: string,
      aktiv: boolean,
      aktion: "anlegen" | "instand" | "verkaufen",
      z: LagerZeile,
    ): HTMLButtonElement => {
      const k = el("button", "hdl-unterstand__kauf");
      k.type = "button";
      k.textContent = text;
      k.disabled = !aktiv || aktionen.onLager === undefined;
      k.setAttribute("aria-label", `${z.text}: ${text}`);
      k.addEventListener("click", (ev) => {
        if (k.disabled || ev.detail > 1) {
          return;
        }
        for (const x of knoepfe) x.disabled = true;
        aktionen.onLager?.(aktion, z.index);
      });
      k.addEventListener("keydown", (ev) => {
        if (ev.repeat) {
          ev.preventDefault();
        }
      });
      knoepfe.push(k);
      return k;
    };
    lagerListe.replaceChildren(
      ...(liste.length === 0
        ? [
            Object.assign(el("div", "hdl-unterstand__lager-leer"), {
              textContent: "leer",
            }),
          ]
        : liste.map((z) => {
            const zeile = el("div", "hdl-unterstand__lager-zeile");
            const text = el("span", "hdl-unterstand__lager-text");
            text.textContent = z.text;
            const leiste = el("span", "hdl-unterstand__lager-knoepfe");
            leiste.append(lagerKnopf("anlegen", true, "anlegen", z));
            if (z.instand !== null) {
              leiste.append(
                lagerKnopf(z.instand.text, z.instand.moeglich, "instand", z),
              );
            }
            leiste.append(lagerKnopf(z.verkauf, true, "verkaufen", z));
            zeile.append(text, leiste);
            return zeile;
          })),
    );
  };

  // Je Platz eine feste Zeile (wie die Upgrades): Der Knopf bleibt derselbe,
  // damit der Klick-Schutz bis zum nächsten `zeigen` hält.
  const platzZeilen = new Map<
    Platz,
    {
      zeile: HTMLElement;
      titel: HTMLElement;
      inhalt: HTMLElement;
      knopf: HTMLButtonElement;
      ziel: string | null;
      /** HL-43: zweiter Knopf (nur Nahkampf). */
      knopf2: HTMLButtonElement;
      ziel2: string | null;
    }
  >();
  let platzFolge = "";
  const bauePlaetze = (liste: readonly AusruestungsZeile[]): void => {
    platzZeilen.clear();
    plaetze.replaceChildren(
      ...liste.map((z) => {
        const zeile = el("div", "hdl-unterstand__platz");
        zeile.dataset.platz = z.platz;
        const t = el("span", "hdl-unterstand__platz-titel");
        const i = el("span", "hdl-unterstand__platz-inhalt");
        const k = el("button", "hdl-unterstand__kauf");
        k.type = "button";
        const k2 = el("button", "hdl-unterstand__kauf");
        k2.type = "button";
        const eintrag = {
          zeile,
          titel: t,
          inhalt: i,
          knopf: k,
          ziel: null as string | null,
          knopf2: k2,
          ziel2: null as string | null,
        };
        const platz = z.platz;
        const verdrahte = (knopf: HTMLButtonElement, zweiter: boolean) => {
          knopf.addEventListener("click", (ev) => {
            // Klick-Schutz wie beim Kaufen: sperren vor dem Aufruf, der
            // zweite Klick eines Doppelklicks zählt nicht, frei erst beim
            // nächsten `zeigen`. Beide Knöpfe der Zeile sperren zusammen.
            if (knopf.disabled || ev.detail > 1) {
              return;
            }
            k.disabled = true;
            k2.disabled = true;
            aktionen.onUmruesten(platz, zweiter ? eintrag.ziel2 : eintrag.ziel);
          });
          knopf.addEventListener("keydown", (ev) => {
            if (ev.repeat) {
              ev.preventDefault();
            }
          });
        };
        verdrahte(k, false);
        verdrahte(k2, true);
        zeile.append(t, i);
        platzZeilen.set(z.platz, eintrag);
        return zeile;
      }),
    );
  };

  const upgradeTitel = el("h3", "hdl-unterstand__abschnitt");
  upgradeTitel.textContent = "Upgrades";
  const upgradeListe = el("div", "hdl-unterstand__upgrades");
  const rechts = el("div", "hdl-unterstand__rechts");
  rechts.append(upgradeTitel, upgradeListe);
  const spalten = el("div", "hdl-unterstand__spalten");
  spalten.append(links, rechts);

  // Je Upgrade eine feste Zeile; gebaut beim ersten `zeigen`, danach nur
  // aktualisiert, damit ein gesperrter Knopf derselbe bleibt.
  const zeilen = new Map<
    UpgradeId,
    { wirkung: HTMLElement; stufe: HTMLElement; knopf: HTMLButtonElement }
  >();
  let gliederung = "";
  const baueUpgrades = (liste: readonly UpgradeZeile[]): void => {
    zeilen.clear();
    const kinder: HTMLElement[] = [];
    let strang: string | null = null;
    let ast: string | null = null;
    for (const z of liste) {
      if (z.strang !== strang) {
        strang = z.strang;
        ast = null;
        const h = el("h4", "hdl-unterstand__strang");
        h.textContent = z.strang;
        kinder.push(h);
      }
      if (z.ast !== ast) {
        ast = z.ast;
        if (z.ast !== null) {
          const a = el("div", "hdl-unterstand__ast");
          a.textContent = z.ast;
          kinder.push(a);
        }
      }
      const zeile = el("div", "hdl-unterstand__upgrade");
      const name = el("span", "hdl-unterstand__upgrade-name");
      name.textContent = z.name;
      const wirkung = el("span", "hdl-unterstand__upgrade-wirkung");
      wirkung.id = `hdl-wirkung-${z.id}`;
      const stufe = el("span", "hdl-unterstand__upgrade-stufe");
      const kauf = el("button", "hdl-unterstand__kauf");
      kauf.type = "button";
      kauf.dataset.upgrade = z.id;
      kauf.setAttribute("aria-describedby", wirkung.id);
      const id = z.id;
      kauf.addEventListener("click", (ev) => {
        // Ein Klick = höchstens ein Kauf: sperren vor dem Aufruf, frei gibt
        // nur das nächste `zeigen` (Doppelklick, Review Focus 1). Die App
        // zeigt gleich nach dem Kauf neu an; der zweite Klick eines
        // Doppelklicks (`detail` 2) kauft deshalb ausdrücklich nicht.
        if (kauf.disabled || ev.detail > 1) {
          return;
        }
        kauf.disabled = true;
        aktionen.onKaufen(id);
      });
      // Gehaltene Eingabe-/Leertaste löst je Wiederholung einen Klick aus –
      // das würde den Sold ungewollt leeren. Nur der erste Druck kauft.
      kauf.addEventListener("keydown", (ev) => {
        if (ev.repeat) {
          ev.preventDefault();
        }
      });
      zeile.append(name, stufe, kauf, wirkung);
      kinder.push(zeile);
      zeilen.set(z.id, { wirkung, stufe, knopf: kauf });
    }
    upgradeListe.replaceChildren(...kinder);
  };

  const leiste = el("div", "hdl-bildschirm__knoepfe");
  const knopf = (text: string, haupt: boolean, onKlick: () => void): void => {
    const k = el(
      "button",
      haupt
        ? "hdl-bildschirm__knopf hdl-bildschirm__knopf--haupt"
        : "hdl-bildschirm__knopf",
    );
    k.type = "button";
    k.textContent = text;
    k.addEventListener("click", () => {
      onKlick();
    });
    leiste.append(k);
  };
  knopf("Einstellungen", false, () => aktionen.onEinstellungen());
  knopf("In den Graben", true, () => aktionen.onInDenGraben());

  panel.append(kopfZeile, spalten, leiste);
  root.append(panel);
  parent.appendChild(root);

  return {
    zeigen: (t) => {
      titel.textContent = t.titel;
      kopf.textContent = t.kopf;
      const folge = t.ausruestung.map((z) => z.platz).join("|");
      if (folge !== platzFolge) {
        platzFolge = folge;
        bauePlaetze(t.ausruestung);
      }
      for (const z of t.ausruestung) {
        const p = platzZeilen.get(z.platz);
        if (p === undefined) {
          continue;
        }
        p.titel.textContent = z.titel;
        p.inhalt.textContent = z.inhalt;
        p.ziel = z.knopf?.ziel ?? null;
        p.ziel2 = z.zweiterKnopf?.ziel ?? null;
        for (const [knopf, daten] of [
          [p.knopf, z.knopf],
          [p.knopf2, z.zweiterKnopf ?? null],
        ] as const) {
          knopf.disabled = false;
          if (daten === null) {
            knopf.remove();
          } else {
            knopf.textContent = daten.text;
            knopf.setAttribute("aria-label", `${z.titel}: ${daten.text}`);
            // Reihenfolge in der Zeile: erster, dann zweiter Knopf.
            p.zeile.append(knopf);
          }
        }
      }
      gewichtZeile.textContent = t.gewicht;
      lagerTitel.textContent = t.lagerTitel;
      baueLager(t.lager);
      hinweise.replaceChildren(
        ...t.hinweise.map((text) => {
          const zeile = el("div", "hdl-unterstand__hinweis");
          zeile.textContent = text;
          return zeile;
        }),
      );
      const neu = t.upgrades
        .map((z) => `${z.id}:${z.strang}:${z.ast ?? ""}:${z.name}`)
        .join("|");
      if (neu !== gliederung) {
        gliederung = neu;
        baueUpgrades(t.upgrades);
      }
      for (const z of t.upgrades) {
        const zeile = zeilen.get(z.id);
        if (zeile === undefined) {
          continue;
        }
        zeile.wirkung.textContent = z.wirkung;
        zeile.stufe.textContent = z.stufe;
        zeile.knopf.textContent = z.knopf;
        zeile.knopf.disabled = !z.kaufbar;
        zeile.knopf.setAttribute("aria-label", `${z.name}: ${z.knopf}`);
      }
      root.hidden = false;
      // Kein Autofokus wie bei Stopp/Gefallen (HL-08).
    },
    verbergen: () => {
      // Fokus raus, sonst trifft die Leertaste den verborgenen Knopf.
      const aktiv = doc.activeElement;
      if (aktiv instanceof HTMLElement && root.contains(aktiv)) {
        aktiv.blur();
      }
      root.hidden = true;
    },
    offen: () => !root.hidden,
    dispose: () => {
      root.remove();
    },
  };
}
