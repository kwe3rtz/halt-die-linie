import { zeigeFundtext } from "./fundbilder";
// Unterstand (HL-09, design.md §14): Startbildschirm und Ziel jeder Heimkehr.
// Zeigt Sold, Rekord und die Hinweise vom Start (Abbruch, defekter oder
// flüchtiger Spielstand). HL-10: die drei Upgrade-Stränge mit Stufe, Preis und
// Kaufknopf. HL-11: die Ausrüstungsspalte mit den vier Plätzen (§9), darunter
// Gewicht und Tempo-Faktor (§7); Langwaffe ablegen/mitnehmen und Stahlhelm
// absetzen/aufsetzen. HL-12: P08 ablegen/mitnehmen und Dolch bzw. Spaten
// nehmen, sobald Pistole bzw. Grabendolch gekauft sind. HL-16: das Lager
// (12 Plätze) mit Anlegen, Instand setzen und Verkaufen; getragene Funde
// zeigen Zustand und Wirkung und lassen sich ablegen. HL-69: gestaltet als
// Papiere von 1916 (`unterstand-stil.ts`, `unterstand-optik.ts`), fast deckend
// und eine z-Ebene unter dem Pause-Menü, das „Einstellungen“ öffnet. Gekauft und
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
  grabenkeule,
  grabenspaten,
  langgewehrM98,
  nahkampfwaffen,
  pistoleP08,
  scharfspaten,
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
import { createSammlung, sammlungTexte, type SammlungTexte } from "./sammlung";
import { ensureBildschirmStyle, rekordText, type Bildschirm } from "./stopp";
import {
  createPerkListe,
  perkTexte,
  type OnPerk,
  type PerkTexte,
} from "./perkliste";
import type { UnterstandOptik } from "./unterstand-optik";
import { UNTERSTAND_CSS } from "./unterstand-stil";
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
   * „Dolch nehmen“, „Keule nehmen“ … (Nahkampf: die nächste gekaufte Waffe),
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
  /** HL-73: Perk-Plätze und Perks (`perkliste.ts`). */
  perks: PerkTexte;
  hinweise: string[];
  /** HL-74: Knopf und Seite „Sammlung“ (`sammlung.ts`). */
  sammlung: SammlungTexte;
  upgrades: UpgradeZeile[];
}

/** Texte und (HL-69) was die Tafel dazu zeichnet; ohne `optik` nur die Texte. */
export type UnterstandDaten = UnterstandTexte & { optik?: UnterstandOptik };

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

/** Knopftexte zum Anlegen, in der Reihenfolge von `nahkampfwaffen`. */
const NAHKAMPF_NEHMEN: Readonly<Record<string, string>> = {
  [grabenspaten.id]: "Spaten nehmen",
  [grabendolch.id]: "Dolch nehmen",
  [grabenkeule.id]: "Keule nehmen",
  [scharfspaten.id]: "Scharfen Spaten nehmen",
};

/**
 * Knöpfe der Nahkampf-Zeile (HL-12, HL-16, HL-43). Der erste Knopf nimmt die
 * nächste freigeschaltete Waffe, reihum (HL-72); mit nur Spaten und Dolch
 * wechselt er also zwischen beiden.
 */
function nahkampfKnoepfe(
  fund: boolean,
  nahId: string,
  frei: readonly string[],
  fundAblegen: Knopf | null,
): { knopf: Knopf | null; zweiterKnopf: Knopf | null } {
  if (fund) {
    return { knopf: fundAblegen, zweiterKnopf: null };
  }
  const nimm = (id: string | undefined): Knopf | null =>
    id === undefined
      ? null
      : { text: NAHKAMPF_NEHMEN[id] ?? "nehmen", ziel: id };
  if (nahId === faeuste.id) {
    return { knopf: nimm(frei[0]), zweiterKnopf: nimm(frei[1]) };
  }
  const weg: Knopf = { text: "ablegen", ziel: null };
  if (frei.length < 2) {
    return { knopf: weg, zweiterKnopf: null };
  }
  return {
    knopf: nimm(frei[(frei.indexOf(nahId) + 1) % frei.length]),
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
      // Gekauftes lässt sich immer ablegen (→ Fäuste), von den Fäusten
      // führen „Spaten nehmen“ und die erste gekaufte Waffe zurück.
      ...nahkampfKnoepfe(
        a.nahkampf?.art === "fund",
        nah.id,
        nahkampfwaffen.map((w) => w.id).filter((id) => freigeschaltet(f, id)),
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
  grabenkeule: "Keule",
  scharfspaten: "Spaten",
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
        ...(h.neueStuecke === undefined
          ? []
          : [`Neu in der Sammlung: ${h.neueStuecke.join(", ")}`]),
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
    perks: perkTexte(f),
    hinweise: hinweise.map(hinweisText),
    sammlung: sammlungTexte(f.sammlung),
    upgrades: upgradeZeilen(f),
  };
}

const STYLE_ID = "hdl-unterstand-style";

function ensureStyle(doc: Document): void {
  ensureBildschirmStyle(doc);
  if (doc.getElementById(STYLE_ID)) {
    return;
  }
  const style = doc.createElement("style");
  style.id = STYLE_ID;
  style.textContent = UNTERSTAND_CSS;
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
    /** HL-73: Perk kaufen, anlegen oder ablegen. */
    onPerk?: OnPerk;
  },
): Bildschirm<UnterstandDaten> {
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
  const textEl = <K extends keyof HTMLElementTagNameMap>(
    tag: K,
    cls: string,
    text: string,
  ): HTMLElementTagNameMap[K] => {
    const node = el(tag, cls);
    node.textContent = text;
    return node;
  };
  /** Reiner Schmuck: für die Vorlesehilfe unsichtbar. */
  const schmuck = (cls: string): HTMLSpanElement => {
    const node = el("span", cls);
    node.setAttribute("aria-hidden", "true");
    return node;
  };

  const root = el("div", "hdl-bildschirm hdl-bildschirm--unterstand");
  root.hidden = true;
  const panel = el("div", "hdl-bildschirm__panel");
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Unterstand");

  const kopfZeile = el("div", "hdl-unterstand__kopf");
  const titel = el("h2", "hdl-bildschirm__titel");
  const poststempel = schmuck("hdl-unterstand__poststempel");
  poststempel.append(
    textEl("span", "hdl-unterstand__poststempel-ort", "Feldpost"),
    textEl("span", "hdl-unterstand__poststempel-jahr", "1916"),
  );
  const kopf = el("div", "hdl-unterstand__sold");
  kopfZeile.append(titel, poststempel, kopf);

  /** „Sold 340 · Rekord: Etappe 6“: je Teil eine Karte, der Text bleibt ganz. */
  const zeigeKopf = (text: string): void => {
    kopf.replaceChildren(
      ...text.split(" · ").flatMap((teil, i) => {
        const karte = textEl("span", "hdl-unterstand__kopfkarte", teil);
        if (i === 0) {
          return [karte];
        }
        karte.classList.add("hdl-unterstand__kopfkarte--rekord");
        return [textEl("span", "hdl-unterstand__kopf-trenner", " · "), karte];
      }),
    );
  };

  const abschnitt = el("h3", "hdl-unterstand__abschnitt");
  abschnitt.textContent = "Ausrüstung";
  const plaetze = el("div", "hdl-unterstand__plaetze");
  const gewichtZeile = el("div", "hdl-unterstand__gewicht");
  const hinweise = el("div", "hdl-unterstand__hinweise");
  const lagerTitel = el("h3", "hdl-unterstand__abschnitt");
  const faecher = schmuck("hdl-unterstand__faecher");
  const lagerListe = el("div", "hdl-unterstand__lager");
  const perks = createPerkListe(doc, aktionen.onPerk);
  const links = el("div", "hdl-unterstand__links");
  const ausruestungsBlatt = el("section", "hdl-unterstand__blatt");
  ausruestungsBlatt.append(abschnitt, plaetze, gewichtZeile, perks.element);
  links.append(ausruestungsBlatt, hinweise);
  const lagerBlatt = el(
    "section",
    "hdl-unterstand__blatt hdl-unterstand__lagerblatt",
  );
  lagerBlatt.append(lagerTitel, faecher, lagerListe);

  /** Lager neu bauen (HL-16); ein Klick sperrt alle Lager-Knöpfe bis zum nächsten `zeigen`. */
  const baueLager = (
    liste: readonly LagerZeile[],
    optik: UnterstandOptik | undefined,
  ): void => {
    faecher.replaceChildren(
      ...Array.from({ length: optik?.lagerPlaetze ?? 0 }, (_, i) =>
        el(
          "span",
          i < liste.length
            ? "hdl-unterstand__fach hdl-unterstand__fach--belegt"
            : "hdl-unterstand__fach",
        ),
      ),
    );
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
        ? [textEl("div", "hdl-unterstand__lager-leer", "leer")]
        : liste.map((z, i) => {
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
            const zustand = optik?.lager[i];
            if (zustand === undefined) {
              zeile.append(text, leiste);
              return zeile;
            }
            const balken = schmuck("hdl-unterstand__zustand");
            const fuellung = el("span", "hdl-unterstand__zustand-fuellung");
            fuellung.style.width = `${zustand.prozent}%`;
            fuellung.dataset.note = zustand.note;
            balken.append(fuellung);
            zeile.append(text, balken, leiste);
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
        const texte = el("div", "hdl-unterstand__platz-text");
        texte.append(t, i);
        zeile.append(schmuck("hdl-unterstand__bild"), texte);
        platzZeilen.set(z.platz, eintrag);
        return zeile;
      }),
    );
  };

  const upgradeTitel = el("h3", "hdl-unterstand__abschnitt");
  upgradeTitel.textContent = "Upgrades";
  const upgradeListe = el("div", "hdl-unterstand__upgrades");
  const rechts = el("section", "hdl-unterstand__blatt hdl-unterstand__rechts");
  rechts.append(upgradeTitel, upgradeListe);
  const spalten = el("div", "hdl-unterstand__spalten");
  spalten.append(links, rechts, lagerBlatt);

  // Je Upgrade eine feste Zeile; gebaut beim ersten `zeigen`, danach nur
  // aktualisiert, damit ein gesperrter Knopf derselbe bleibt.
  const zeilen = new Map<
    UpgradeId,
    {
      zeile: HTMLElement;
      wirkung: HTMLElement;
      stufe: HTMLElement;
      marken: HTMLElement;
      knopf: HTMLButtonElement;
    }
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
      const marken = schmuck("hdl-unterstand__marken");
      const stand = el("span", "hdl-unterstand__upgrade-stand");
      stand.append(marken, stufe);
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
      zeile.append(name, stand, kauf, wirkung);
      kinder.push(zeile);
      zeilen.set(z.id, { zeile, wirkung, stufe, marken, knopf: kauf });
    }
    upgradeListe.replaceChildren(...kinder);
  };

  const leiste = el("div", "hdl-bildschirm__knoepfe");
  const knopf = (text: string, haupt: boolean, onKlick: () => void) => {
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
    return k;
  };
  knopf("Einstellungen", false, () => aktionen.onEinstellungen());
  // HL-74: eigene Seite über der Tafel; solange sie offen ist, ruht diese.
  let sammlungDaten: SammlungTexte | null = null;
  const sammlungKnopf = knopf("Sammlung", false, () => {
    if (sammlungDaten !== null) {
      root.inert = true;
      sammlung.zeigen(sammlungDaten);
    }
  });
  knopf("In den Graben", true, () => aktionen.onInDenGraben());

  panel.append(kopfZeile, spalten, leiste);
  root.append(panel);
  parent.appendChild(root);
  const sammlung = createSammlung(parent, {
    onZurueck: () => {
      root.inert = false;
      sammlungKnopf.focus();
    },
  });

  return {
    zeigen: (t) => {
      sammlungDaten = t.sammlung;
      sammlungKnopf.textContent = t.sammlung.knopf;
      titel.textContent = t.titel;
      zeigeKopf(t.kopf);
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
        if (t.optik !== undefined) {
          p.zeile.dataset.herkunft = t.optik.plaetze[z.platz];
        }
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
      perks.zeigen(t.perks);
      lagerTitel.textContent = t.lagerTitel;
      baueLager(t.lager, t.optik);
      hinweise.replaceChildren(
        ...t.hinweise.map((text, i) => {
          const zeile = el("div", "hdl-unterstand__hinweis");
          const art = t.optik?.hinweise[i];
          if (art !== undefined) {
            zeile.dataset.art = art;
            zeile.append(textEl("span", "hdl-unterstand__hinweis-art", art));
          }
          const inhalt = el("div", "hdl-unterstand__hinweis-text");
          zeigeFundtext(inhalt, text);
          zeile.append(inhalt);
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
        const optik = t.optik?.upgrades[z.id];
        if (optik !== undefined) {
          zeile.zeile.dataset.status = optik.status;
          zeile.marken.replaceChildren(
            ...Array.from({ length: optik.stufen }, (_, i) =>
              el(
                "span",
                i < optik.stufe
                  ? "hdl-unterstand__marke hdl-unterstand__marke--voll"
                  : "hdl-unterstand__marke",
              ),
            ),
          );
        }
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
      sammlung.verbergen();
      root.inert = false;
      root.hidden = true;
    },
    offen: () => !root.hidden,
    dispose: () => {
      sammlung.dispose();
      root.remove();
    },
  };
}
