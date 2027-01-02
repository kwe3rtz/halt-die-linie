import { zeigeFundtext } from "./fundbilder";
// Unterstand (HL-09, design.md §14): Startbildschirm und Ziel jeder Heimkehr.
// HL-87: links steht immer, was man trägt (§9), mit Gewicht und Tempo je Hand
// (§7) und der Post; rechts drei Reiter: Waffen (`waffenwand.ts`), Ausbau
// (Upgrades §11 und Perks, HL-73) und das Lager (HL-16). Alles passt ohne
// Rollen auf den Bildschirm, Sold und „In den Graben“ bleiben stehen. Stil:
// `unterstand-stil.ts`. Gekauft und umgerüstet wird im Spielablauf, die Tafel
// zeigt nur Texte und Knöpfe.
import { FUND_NAMEN, INSTAND_MAX, LAGER_PLAETZE } from "../data/funde";
import {
  FREI_DURCH,
  FUND_AUSRUESTUNG,
  type Hand,
  type Platz,
} from "../data/mann";
import { NEUE_KURZNAMEN } from "../data/neue-waffen";
import { UPGRADES, type Strang, type UpgradeId } from "../data/upgrades";
import { faeuste } from "../data/waffen";
import {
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
import {
  ausruestungsBild,
  createWaffenwand,
  PLATZ_NAME,
  waffenKarten,
  type WaffenKarte,
} from "./waffenwand";

export interface UpgradeZeile {
  id: UpgradeId;
  strang: "Waffe" | "Stellung" | "Mann";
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
  /** HL-87: Bild des Getragenen; `null`: Platz leer. */
  bild: string | null;
  /** „ablegen“ leert den Platz; `null`: nichts abzulegen oder Lager voll. */
  knopf: { text: string; ziel: null } | null;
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
  bild: string;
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
  /** Ausbau; Waffen und Helm hängen an der Waffenwand (HL-87). */
  upgrades: UpgradeZeile[];
  waffen: WaffenKarte[];
}

/** Texte und (HL-69) was die Tafel dazu zeichnet; ohne `optik` nur die Texte. */
export type UnterstandDaten = UnterstandTexte & { optik?: UnterstandOptik };

const STRANG_NAME: Record<Strang, UpgradeZeile["strang"]> = {
  waffe: "Waffe",
  stellung: "Stellung",
  mann: "Mann",
};

/** Was man an der Waffenwand kauft, steht nicht noch einmal unter „Ausbau“. */
const AN_DER_WAND: ReadonlySet<UpgradeId> = new Set(
  Object.values(FREI_DURCH).filter((id) => id !== null),
);

/** Die Upgrade-Zeilen in der Reihenfolge der Daten (§11), ohne Waffen. */
export function upgradeZeilen(f: Readonly<Fortschritt>): UpgradeZeile[] {
  return UPGRADES.filter((def) => !AN_DER_WAND.has(def.id)).map((def) => {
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
      bild: ausruestungsBild(FUND_AUSRUESTUNG[e.art].id),
    };
  });
}

/** Die vier Plätze in fester Reihenfolge (§9); gewählt wird an der Waffenwand. */
export function ausruestungsZeilen(
  f: Readonly<Fortschritt>,
): AusruestungsZeile[] {
  const a = f.ausruestung;
  const nah = nahkampfDef(a);
  const defs = {
    langwaffe: langwaffeDef(a),
    nebenwaffe: nebenwaffeDef(a),
    nahkampf: nah,
    kopf: kopfDef(a),
  };
  return (["langwaffe", "nebenwaffe", "nahkampf", "kopf"] as const).map(
    (platz) => {
      const ref = a[platz];
      const def = defs[platz];
      return {
        platz,
        titel: PLATZ_NAME[platz],
        inhalt: inhalt(def, ref),
        // Leerer Nahkampf-Platz = Fäuste (HL-43): nichts abzulegen.
        bild: def === null ? null : ausruestungsBild(def.id),
        knopf:
          ref === null || (platz === "nahkampf" && nah.id === faeuste.id)
            ? null
            : ref.art === "fund"
              ? ablegen(f)
              : { text: "ablegen", ziel: null },
      };
    },
  );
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
    waffen: waffenKarten(f),
  };
}

/** Dateinamen der Upgrade-Icons, wo sie nicht wie die Id heißen. */
const UPGRADE_BILD: Readonly<Record<string, string>> = {
  leuchtraketen: "leuchtrakete",
};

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
    /** HL-92: zurück ins Hauptmenü. Fehlt: kein Knopf. */
    onHauptmenue?(): void;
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
  const links = el("section", "hdl-unterstand__links");
  links.append(abschnitt, plaetze, gewichtZeile, hinweise);

  const lagerListe = el("div", "hdl-unterstand__lager");
  const perks = createPerkListe(doc, aktionen.onPerk);
  const wand = createWaffenwand(doc, {
    onKaufen: (id) => aktionen.onKaufen(id),
    onUmruesten: (platz, id) => aktionen.onUmruesten(platz, id),
  });
  const upgradeListe = el("div", "hdl-unterstand__ausbau");

  // Reiter (HL-87): der gewählte bleibt über Käufe und Einsätze hinweg offen.
  const reiterLeiste = el("div", "hdl-unterstand__reiter");
  reiterLeiste.setAttribute("role", "tablist");
  const rechts = el("div", "hdl-unterstand__rechts");
  rechts.append(reiterLeiste);
  const reiter = (
    [
      ["waffen", wand.element],
      ["ausbau", upgradeListe],
      ["lager", lagerListe],
    ] as const
  ).map(([id, inhalt]) => {
    const knopf = el("button", "hdl-unterstand__reiterknopf");
    knopf.type = "button";
    knopf.id = `hdl-reiter-${id}`;
    knopf.setAttribute("role", "tab");
    const seite = el("div", "hdl-unterstand__seite");
    seite.dataset.seite = id;
    seite.setAttribute("role", "tabpanel");
    seite.setAttribute("aria-labelledby", knopf.id);
    seite.append(inhalt);
    knopf.addEventListener("click", () => waehleReiter(id));
    reiterLeiste.append(knopf);
    rechts.append(seite);
    return { id, knopf, seite };
  });
  function waehleReiter(id: (typeof reiter)[number]["id"]): void {
    for (const r of reiter) {
      const an = r.id === id;
      r.knopf.setAttribute("aria-selected", String(an));
      r.seite.hidden = !an;
    }
  }
  waehleReiter("waffen");
  /** Name und was dort wartet: bezahlbare Käufe bzw. belegte Lagerplätze. */
  const beschrifte = (t: UnterstandTexte): void => {
    const kaufbar = (n: number): string => (n > 0 ? ` · ${n} kaufbar` : "");
    const texte = {
      waffen: `Waffen${kaufbar(t.waffen.filter((w) => w.status === "kaufbar").length)}`,
      ausbau: `Ausbau${kaufbar(
        t.upgrades.filter((u) => u.kaufbar).length +
          t.perks.zeilen.filter((p) => p.knopf.aktion === "kaufen").length,
      )}`,
      lager: t.lagerTitel,
    };
    for (const r of reiter) r.knopf.textContent = texte[r.id];
  };

  /** Lager neu bauen (HL-16); ein Klick sperrt alle Lager-Knöpfe bis zum nächsten `zeigen`. */
  const baueLager = (
    liste: readonly LagerZeile[],
    optik: UnterstandOptik | undefined,
  ): void => {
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
    const belegt = liste.map((z, i) => {
      const fach = el(
        "div",
        "hdl-unterstand__fach hdl-unterstand__fach--belegt",
      );
      const text = textEl("span", "hdl-unterstand__lager-text", z.text);
      const knopfzeile = el("span", "hdl-unterstand__lager-knoepfe");
      knopfzeile.append(lagerKnopf("anlegen", true, "anlegen", z));
      if (z.instand !== null) {
        knopfzeile.append(
          lagerKnopf(z.instand.text, z.instand.moeglich, "instand", z),
        );
      }
      knopfzeile.append(lagerKnopf(z.verkauf, true, "verkaufen", z));
      const bild = el("img", "hdl-unterstand__bild");
      bild.src = z.bild;
      bild.alt = "";
      fach.append(bild, text);
      const zustand = optik?.lager[i];
      if (zustand !== undefined) {
        const balken = schmuck("hdl-unterstand__zustand");
        const fuellung = el("span", "hdl-unterstand__zustand-fuellung");
        fuellung.style.width = `${zustand.prozent}%`;
        fuellung.dataset.note = zustand.note;
        balken.append(fuellung);
        fach.append(balken);
      }
      fach.append(knopfzeile);
      return fach;
    });
    const leer = Array.from(
      { length: Math.max(0, LAGER_PLAETZE - liste.length) },
      () => textEl("div", "hdl-unterstand__fach", "leer"),
    );
    lagerListe.replaceChildren(...belegt, ...leer);
  };

  // Je Platz eine feste Zeile: Der Knopf bleibt derselbe, damit der
  // Klick-Schutz bis zum nächsten `zeigen` hält.
  const platzZeilen = new Map<
    Platz,
    {
      zeile: HTMLElement;
      bild: HTMLImageElement;
      inhalt: HTMLElement;
      knopf: HTMLButtonElement;
    }
  >();
  const bauePlaetze = (liste: readonly AusruestungsZeile[]): void => {
    for (const { platz, titel: name } of liste) {
      const zeile = el("div", "hdl-unterstand__platz");
      zeile.dataset.platz = platz;
      const bild = el("img", "hdl-unterstand__bild");
      bild.alt = "";
      const inhalt = el("span", "hdl-unterstand__platz-inhalt");
      const knopf = el("button", "hdl-unterstand__kauf");
      knopf.type = "button";
      knopf.addEventListener("click", (ev) => {
        // Sperren vor dem Aufruf; der zweite Klick eines Doppelklicks zählt
        // nicht, frei erst beim nächsten `zeigen`.
        if (knopf.disabled || ev.detail > 1) return;
        knopf.disabled = true;
        aktionen.onUmruesten(platz, null);
      });
      knopf.addEventListener("keydown", (ev) => {
        if (ev.repeat) ev.preventDefault();
      });
      zeile.append(
        textEl("span", "hdl-unterstand__platz-titel", name),
        bild,
        inhalt,
      );
      plaetze.append(zeile);
      platzZeilen.set(platz, { zeile, bild, inhalt, knopf });
    }
  };

  const spalten = el("div", "hdl-unterstand__spalten");
  spalten.append(links, rechts);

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
    // Je Strang ein Blatt; die Perks gehören zum Mann.
    const blaetter = new Map<string, HTMLElement>();
    for (const z of liste) {
      let blatt = blaetter.get(z.strang);
      if (blatt === undefined) {
        blatt = el("section", "hdl-unterstand__blatt");
        blatt.append(textEl("h4", "hdl-unterstand__strang", z.strang));
        blaetter.set(z.strang, blatt);
      }
      const zeile = el("div", "hdl-unterstand__upgrade");
      const bild = el("img", "hdl-unterstand__upgrade-bild");
      bild.src = `assets/icons/${UPGRADE_BILD[z.id] ?? z.id}.webp`;
      bild.alt = "";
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
      zeile.append(bild, name, stand, kauf, wirkung);
      blatt.append(zeile);
      zeilen.set(z.id, { zeile, wirkung, stufe, marken, knopf: kauf });
    }
    blaetter.get("Mann")?.append(perks.element);
    upgradeListe.replaceChildren(...blaetter.values());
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
  if (aktionen.onHauptmenue) {
    knopf("Hauptmenü", false, () => aktionen.onHauptmenue?.());
  }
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
      if (platzZeilen.size === 0) bauePlaetze(t.ausruestung);
      for (const z of t.ausruestung) {
        const p = platzZeilen.get(z.platz);
        if (p === undefined) continue;
        p.inhalt.textContent = z.inhalt;
        p.bild.hidden = z.bild === null;
        if (z.bild !== null) p.bild.src = z.bild;
        if (t.optik !== undefined) {
          p.zeile.dataset.herkunft = t.optik.plaetze[z.platz];
        }
        p.knopf.disabled = false;
        if (z.knopf === null) {
          p.knopf.remove();
        } else {
          p.knopf.textContent = z.knopf.text;
          p.knopf.setAttribute("aria-label", `${z.titel}: ${z.knopf.text}`);
          p.zeile.append(p.knopf);
        }
      }
      wand.zeigen(t.waffen);
      beschrifte(t);
      gewichtZeile.textContent = t.gewicht;
      perks.zeigen(t.perks);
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
        .map((z) => `${z.id}:${z.strang}:${z.name}`)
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
