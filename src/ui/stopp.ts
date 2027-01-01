import { zeigeFundtext } from "./fundbilder";
// Stopp-Bildschirm (HL-08, design.md §4/§14): Nach „Die Welle bricht“ hält
// der Einsatz an. Die Tafel zeigt Sold, Atempause, die nächste Etappe und den
// Rekord; der Spieler kehrt in den Unterstand zurück oder rückt vor. Reines
// DOM im Stil des Pause-Menüs; Lock und Loop verdrahtet `app.ts`.
// HL-10: Ist die nächste Etappe laut Rechenmodell nicht zu halten, warnt eine
// gelbe Zeile „⚠ empfohlen: …“ (design.md §11, §14).
// HL-16: „Umrüsten“ – gefundene Ausrüstung aus dem Brotbeutel anlegen (§9),
// mit ihrer Wirkung im Verhältnis zu einer gekauften (§10).
import { BROTBEUTEL_PLAETZE, FUND_NAMEN } from "../data/funde";
import { FEEDBACK_KNOPF, type FeedbackZugang } from "./feedback";
import { gegnerDefs } from "../data/gegner";
import { REFERENZ_KOENNEN } from "../data/rechenmodell";
import type { UpgradeId } from "../data/upgrades";
import {
  bewerteEtappe,
  etappenSoldModell,
  fundText,
  gegnerMischung,
  upgradeDef,
  type Kampfwerte,
  type SimState,
  wertsachenSold,
  zustandsFaktor,
} from "../sim";

/** Nach „Die Welle bricht“ so lange das Banner, dann der Stopp-Bildschirm. */
export const STOPP_VERZOEGERUNG_MS = 2000;
/** Nach dem Tod so lange das „Gefallen“-Overlay, dann der Bildschirm. */
export const GEFALLEN_VERZOEGERUNG_MS = 1500;

export interface StoppTexte {
  titel: string;
  sold: string;
  gesamt: string;
  /** HL-79d: „Linie gehalten: 3 von 4 · +12 Sold“; leer ohne Segmente. */
  linie: string;
  lp: string;
  /** „Funde: Taschenuhr · P08 (55 %) · Brotbeutel 2/4“ (HL-15). */
  funde: string;
  /** „Wertsachen: +7 Sold beim Heimkehren“; leer ohne Wertsachen. */
  wertsachen: string;
  naechste: string;
  rekord: string;
  /** „⚠ empfohlen: …“ oder „⚠ Etappe n: kaum zu halten“; leer = kein Hinweis. */
  warnung: string;
  /** HL-16: „Getragen: P08 (50 %) · wirkt zu 75 % einer gekauften“; leer ohne Funde am Mann. */
  getragen: string;
  /** HL-16: Ausrüstungs-Funde im Brotbeutel, die sich anlegen lassen. */
  umruesten: { index: number; text: string }[];
}

/** „wirkt zu 75 % einer gekauften“ (Helm: „eines gekauften“). */
export function wirkungText(art: string, zustand: number): string {
  const anteil = Math.round(zustandsFaktor(zustand) * 100);
  return `wirkt zu ${anteil} % ${art === "stahlhelm" ? "eines gekauften" : "einer gekauften"}`;
}

/** Ein Bildschirm über dem Spiel (Stopp, Gefallen). */
export interface Bildschirm<T> {
  zeigen(daten: T): void;
  verbergen(): void;
  offen(): boolean;
  dispose(): void;
}

/** „Rekord: Etappe n“ mit der tiefsten gehaltenen Etappe; 0 → „Rekord: –“. */
export function rekordText(rekord: number, gehalten: number): string {
  const r = Math.max(rekord, gehalten);
  return r > 0 ? `Rekord: Etappe ${r}` : "Rekord: –";
}

/** Gegner-Klassen, die mit `etappe` neu dazukommen (Anzeigenamen). */
function neueKlassen(etappe: number): string[] {
  const vorher = new Set(gegnerMischung(etappe - 1).map((m) => m.defId));
  return gegnerMischung(etappe)
    .filter((m) => !vorher.has(m.defId))
    .map((m) => gegnerDefs.find((d) => d.id === m.defId)?.name ?? m.defId);
}

const ROEMISCH = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX"];

/** „Spitzgeschoss II“, „Brüstung III“; Upgrades mit einer Stufe ohne Ziffer. */
export function upgradeKurzname(id: UpgradeId, stufe: number): string {
  const def = upgradeDef(id);
  if (def.preise.length <= 1) {
    return def.kurz;
  }
  return `${def.kurz} ${ROEMISCH[stufe] ?? String(stufe)}`;
}

/** Hinweis für die nächste Etappe nach dem Rechenmodell (§11, §16.2). */
function warnungFuer(etappe: number, k: Kampfwerte): string {
  const b = bewerteEtappe(k, etappe, REFERENZ_KOENNEN);
  if (b.haltbar) {
    return "";
  }
  if (b.empfehlung === null) {
    return `⚠ Etappe ${etappe}: kaum zu halten`;
  }
  return `⚠ empfohlen: ${upgradeKurzname(b.empfehlung, k.stufen[b.empfehlung] + 1)}`;
}

/** „Funde: Taschenuhr · P08 (55 %) · Brotbeutel 2/4“, leer: „Brotbeutel 0/4“. */
export function fundeZeile(
  brotbeutel: SimState["einsatz"]["brotbeutel"],
): string {
  const belegung = `Brotbeutel ${brotbeutel.length}/${BROTBEUTEL_PLAETZE}`;
  if (brotbeutel.length === 0) {
    return `Funde: keine · ${belegung}`;
  }
  return `Funde: ${brotbeutel.map(fundText).join(" · ")} · ${belegung}`;
}

/**
 * HL-79d: die Linie als kleines Urteil statt einer Zahlenzeile: Balken je
 * Segment (▰ gehalten, ▱ durchbrochen), ein Satz dazu und der Sold.
 */
export function linieText(l: {
  gehalten: number;
  gesamt: number;
  sold: number;
}): string {
  if (l.gesamt <= 0) {
    return "";
  }
  const balken = "▰".repeat(l.gehalten) + "▱".repeat(l.gesamt - l.gehalten);
  const anteil = l.gehalten / l.gesamt;
  const urteil =
    anteil >= 1
      ? "Keine Lücke, die Linie stand"
      : anteil >= 0.75
        ? "Fast makellos, nur eine Stelle gab nach"
        : anteil >= 0.5
          ? "Die Linie hat gewackelt"
          : anteil > 0
            ? "Die Linie war durchlöchert"
            : "Die Linie ist überall gebrochen";
  return `${balken}  ${urteil} · ${l.gehalten} von ${l.gesamt} · +${l.sold} Sold`;
}

export function stoppTexte(
  e: SimState["einsatz"],
  rekord: number,
  k: Kampfwerte,
): StoppTexte {
  const naechste = e.etappe + 1;
  const neu = neueKlassen(naechste);
  const teile = [`Nächste: Etappe ${naechste}`];
  if (neu.length > 0) {
    teile.push(`neu: ${neu.join(", ")}`);
  }
  teile.push(`~${etappenSoldModell(naechste)} Sold`);
  const lp = e.atempause
    ? `LP ${Math.ceil(e.atempause.vorher)} → ${Math.ceil(e.atempause.nachher)} (Atempause)`
    : "";
  return {
    titel: `Etappe ${e.etappe} gehalten`,
    sold: `Sold dieser Etappe +${e.etappenSold}`,
    gesamt: `Einsatz gesamt ${e.einsatzSold}`,
    linie: e.linie ? linieText(e.linie) : "",
    lp,
    funde: fundeZeile(e.brotbeutel),
    wertsachen:
      wertsachenSold(e.brotbeutel) > 0
        ? `Wertsachen: +${wertsachenSold(e.brotbeutel)} Sold beim Heimkehren`
        : "",
    naechste: teile.join(" · "),
    rekord: rekordText(rekord, e.gehalten),
    warnung: warnungFuer(naechste, k),
    getragen: getragenText(k),
    umruesten: e.brotbeutel.flatMap((f, index) =>
      f.zustand === null
        ? []
        : [
            {
              index,
              text: `${fundText(f)} · ${wirkungText(f.art, f.zustand)}`,
            },
          ],
    ),
  };
}

/** Getragene Funde (HL-16) mit Wirkung; leer, wenn keiner getragen wird. */
function getragenText(k: Kampfwerte): string {
  const a = k.ausruestung;
  const teile = [a.langwaffe, a.nebenwaffe, a.nahkampf, a.kopf].flatMap((r) =>
    r !== null && r.art === "fund"
      ? [
          `${fundText({ art: r.fund.art, name: FUND_NAMEN[r.fund.art], zustand: r.fund.zustand, wertSold: null })} · ${wirkungText(r.fund.art, r.fund.zustand)}`,
        ]
      : [],
  );
  return teile.length === 0 ? "" : `Getragen: ${teile.join(" · ")}`;
}

const STYLE_ID = "hdl-bildschirm-style";

// Wie das Pause-Menü (`einstellungen.ts`), aber die ganze Fläche nimmt Klicks
// an: Ein Klick neben die Tafel soll nicht über den Canvas die Maus fangen.
const CSS = `
.hdl-bildschirm {
  position: fixed;
  inset: 0;
  z-index: 2147483646;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: auto;
  background: rgba(8, 9, 8, 0.45);
  font: 13px/1.4 ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  color: #e6ece0;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.7);
}
.hdl-bildschirm[hidden] { display: none; }
.hdl-bildschirm__panel {
  pointer-events: auto;
  width: min(380px, calc(100vw - 32px));
  box-sizing: border-box;
  padding: 16px 18px 14px;
  background: rgba(16, 18, 15, 0.86);
  border: 1px solid rgba(216, 226, 208, 0.14);
  border-radius: 4px;
}
.hdl-bildschirm__titel { margin: 0 0 12px; font-size: 22px; font-weight: 600; letter-spacing: 0.08em; }
.hdl-bildschirm--gefallen .hdl-bildschirm__titel { color: #ff8a6a; }
.hdl-bildschirm__zeile { margin-bottom: 6px; font-size: 14px; font-variant-numeric: tabular-nums; }
.hdl-bildschirm__zeile--gross { font-size: 17px; color: #e6c66a; }
.hdl-bildschirm__zeile--leise { opacity: 0.75; }
.hdl-bildschirm__zeile--warnung { color: #e6c66a; font-weight: 600; }
.hdl-bildschirm__zeile:empty { display: none; }
.hdl-bildschirm__knoepfe { display: flex; gap: 10px; margin-top: 14px; }
.hdl-bildschirm__knopf {
  flex: 1;
  pointer-events: auto;
  padding: 8px 6px;
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  color: #e6ece0;
  background: rgba(216, 226, 208, 0.12);
  border: 1px solid rgba(216, 226, 208, 0.25);
  border-radius: 3px;
  cursor: pointer;
}
.hdl-bildschirm__knopf:hover { background: rgba(216, 226, 208, 0.2); }
.hdl-bildschirm__knopf--haupt { color: var(--kontrast,#10120f); background: var(--akzent,#b8dc8c); border-color: var(--akzent,#b8dc8c); }
.hdl-bildschirm__knopf--haupt:hover { filter: brightness(1.15); }
.hdl-bildschirm__knopf:focus-visible { outline: 2px solid #e6ece0; outline-offset: 2px; }
.hdl-bildschirm__knopf--klein { flex: none; padding: 3px 8px; font-size: 12px; }
.hdl-bildschirm__knopf:disabled { cursor: default; opacity: 0.45; }
.hdl-bildschirm__umruesten { margin-top: 8px; }
.hdl-bildschirm__umruesten:empty { display: none; }
.hdl-bildschirm__fund {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 4px;
  font-size: 13px;
}
`;

/** Gemeinsamer Stil der Bildschirme (Stopp, Gefallen, Unterstand). */
export function ensureBildschirmStyle(doc: Document): void {
  if (doc.getElementById(STYLE_ID)) {
    return;
  }
  const style = doc.createElement("style");
  style.id = STYLE_ID;
  style.textContent = CSS;
  doc.head.appendChild(style);
}

/** Zeile der Tafel: `gross` hebt hervor, `leise` dämpft, `warnung` gelb (leer verborgen). */
export type ZeilenArt = "normal" | "gross" | "leise" | "warnung";

/**
 * Baut einen Bildschirm mit Titel, Textzeilen und Knöpfen (links → rechts,
 * der letzte ist der Hauptknopf). Gemeinsam für Stopp und Gefallen.
 */
export function baueBildschirm<T extends object>(
  parent: HTMLElement,
  aufbau: {
    name: string;
    modifier?: string;
    zeilen: readonly { feld: Exclude<keyof T, "titel">; art?: ZeilenArt }[];
    knoepfe: readonly { text: string; onKlick(): void }[];
    feedback?: FeedbackZugang;
    /** HL-16: eigener Teil vor den Knöpfen, bei jedem `zeigen` gefüllt. */
    zusatz?: (doc: Document) => {
      node: HTMLElement;
      zeigen(daten: T): void;
    };
  },
): Bildschirm<T & { titel: string }> {
  const doc = parent.ownerDocument;
  ensureBildschirmStyle(doc);

  const root = doc.createElement("div");
  root.className = aufbau.modifier
    ? `hdl-bildschirm ${aufbau.modifier}`
    : "hdl-bildschirm";
  root.hidden = true;
  const panel = doc.createElement("div");
  panel.className = "hdl-bildschirm__panel";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", aufbau.name);
  const titel = doc.createElement("h2");
  titel.className = "hdl-bildschirm__titel";
  panel.append(titel);

  const zeilen = aufbau.zeilen.map((z) => {
    const node = doc.createElement("div");
    const art = z.art ?? "normal";
    node.className =
      art === "normal"
        ? "hdl-bildschirm__zeile"
        : `hdl-bildschirm__zeile hdl-bildschirm__zeile--${art}`;
    panel.append(node);
    return { feld: z.feld, node };
  });

  const zusatz = aufbau.zusatz?.(doc) ?? null;
  if (zusatz !== null) {
    panel.append(zusatz.node);
  }

  const leiste = doc.createElement("div");
  leiste.className = "hdl-bildschirm__knoepfe";
  aufbau.knoepfe.forEach((k, i) => {
    const knopf = doc.createElement("button");
    knopf.type = "button";
    knopf.className =
      i === aufbau.knoepfe.length - 1
        ? "hdl-bildschirm__knopf hdl-bildschirm__knopf--haupt"
        : "hdl-bildschirm__knopf";
    knopf.textContent = k.text;
    knopf.addEventListener("click", () => {
      k.onKlick();
    });
    leiste.append(knopf);
  });
  if (aufbau.feedback) {
    const feedbackKnopf = doc.createElement("button");
    feedbackKnopf.type = "button";
    feedbackKnopf.className = "hdl-bildschirm__knopf";
    feedbackKnopf.textContent = FEEDBACK_KNOPF;
    feedbackKnopf.addEventListener("click", () => {
      if (!root.hidden) aufbau.feedback?.zeigen(feedbackKnopf);
    });
    const feedbackLeiste = doc.createElement("div");
    feedbackLeiste.className = "hdl-bildschirm__knoepfe";
    feedbackLeiste.append(feedbackKnopf);
    panel.append(feedbackLeiste);
  }
  panel.append(leiste);
  root.append(panel);
  parent.appendChild(root);

  return {
    zeigen: (daten) => {
      titel.textContent = daten.titel;
      for (const z of zeilen) {
        const text = String(daten[z.feld]);
        if (z.feld === "funde" || z.feld === "verloren")
          zeigeFundtext(z.node, text);
        else z.node.textContent = text;
      }
      zusatz?.zeigen(daten);
      root.hidden = false;
      // Bewusst kein Autofokus (HL-08): Wer beim Erscheinen gerade springt,
      // löste sonst mit der Leertaste sofort den Hauptknopf aus.
    },
    verbergen: () => {
      aufbau.feedback?.verbergen(root);
      // Fokus raus, sonst trifft die Leertaste den verborgenen Knopf.
      const aktiv = doc.activeElement;
      if (aktiv instanceof HTMLElement && root.contains(aktiv)) {
        aktiv.blur();
      }
      root.hidden = true;
    },
    offen: () => !root.hidden,
    dispose: () => {
      aufbau.feedback?.verbergen(root);
      root.remove();
    },
  };
}

/**
 * HL-16: „Umrüsten“ – je anlegbarem Fund eine Zeile mit Knopf „Anlegen“.
 * Ein Klick sperrt alle Knöpfe bis zum nächsten `zeigen`.
 */
function umruestTeil(
  doc: Document,
  onAnlegen: ((index: number) => void) | undefined,
): { node: HTMLElement; zeigen(t: StoppTexte): void } {
  const node = doc.createElement("div");
  node.className = "hdl-bildschirm__umruesten";
  return {
    node,
    zeigen: (t) => {
      const liste = onAnlegen === undefined ? [] : t.umruesten;
      if (liste.length === 0) {
        node.replaceChildren();
        return;
      }
      const titel = doc.createElement("div");
      titel.className = "hdl-bildschirm__zeile hdl-bildschirm__zeile--leise";
      titel.textContent = "Umrüsten";
      const knoepfe: HTMLButtonElement[] = [];
      const zeilen = liste.map((u) => {
        const zeile = doc.createElement("div");
        zeile.className = "hdl-bildschirm__fund";
        const text = doc.createElement("span");
        text.textContent = u.text;
        const k = doc.createElement("button");
        k.type = "button";
        k.className = "hdl-bildschirm__knopf hdl-bildschirm__knopf--klein";
        k.textContent = "Anlegen";
        k.setAttribute("aria-label", `${u.text}: anlegen`);
        k.addEventListener("click", (ev) => {
          if (k.disabled || ev.detail > 1) {
            return;
          }
          for (const x of knoepfe) x.disabled = true;
          onAnlegen?.(u.index);
        });
        knoepfe.push(k);
        zeile.append(text, k);
        return zeile;
      });
      node.replaceChildren(titel, ...zeilen);
    },
  };
}

export function createStoppBildschirm(
  parent: HTMLElement,
  aktionen: {
    onVorruecken(): void;
    onHeimkehren(): void;
    /** HL-16: Fund `index` aus dem Brotbeutel anlegen. */
    onAnlegen?(index: number): void;
    feedback?: FeedbackZugang;
  },
): Bildschirm<StoppTexte> {
  return baueBildschirm<StoppTexte>(parent, {
    name: "Stopp",
    ...(aktionen.feedback ? { feedback: aktionen.feedback } : {}),
    zusatz: (doc) => umruestTeil(doc, aktionen.onAnlegen),
    zeilen: [
      { feld: "sold", art: "gross" },
      { feld: "linie" },
      { feld: "gesamt" },
      { feld: "lp" },
      { feld: "funde" },
      { feld: "wertsachen", art: "leise" },
      { feld: "getragen", art: "leise" },
      { feld: "naechste" },
      { feld: "warnung", art: "warnung" },
      { feld: "rekord", art: "leise" },
    ],
    knoepfe: [
      { text: "Zurück in den Unterstand", onKlick: aktionen.onHeimkehren },
      { text: "Vorrücken", onKlick: aktionen.onVorruecken },
    ],
  });
}
