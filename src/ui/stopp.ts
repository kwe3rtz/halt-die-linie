// Stopp-Bildschirm (HL-08, design.md §4/§14): Nach „Die Welle bricht“ hält
// der Einsatz an. Die Tafel zeigt Sold, Atempause, die nächste Etappe und den
// Rekord; der Spieler kehrt in den Unterstand zurück oder rückt vor. Reines
// DOM im Stil des Pause-Menüs; Lock und Loop verdrahtet `app.ts`.
// HL-10: Ist die nächste Etappe laut Rechenmodell nicht zu halten, warnt eine
// gelbe Zeile „⚠ empfohlen: …“ (design.md §11, §14).
import { BROTBEUTEL_PLAETZE } from "../data/funde";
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
} from "../sim";

/** Nach „Die Welle bricht“ so lange das Banner, dann der Stopp-Bildschirm. */
export const STOPP_VERZOEGERUNG_MS = 2000;
/** Nach dem Tod so lange das „Gefallen“-Overlay, dann der Bildschirm. */
export const GEFALLEN_VERZOEGERUNG_MS = 1500;

export interface StoppTexte {
  titel: string;
  sold: string;
  gesamt: string;
  lp: string;
  /** „Funde: Taschenuhr · P08 (55 %) · Brotbeutel 2/4“ (HL-15). */
  funde: string;
  /** „Wertsachen: +7 Sold beim Heimkehren“; leer ohne Wertsachen. */
  wertsachen: string;
  naechste: string;
  rekord: string;
  /** „⚠ empfohlen: …“ oder „⚠ Etappe n: kaum zu halten“; leer = kein Hinweis. */
  warnung: string;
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
    lp,
    funde: fundeZeile(e.brotbeutel),
    wertsachen:
      wertsachenSold(e.brotbeutel) > 0
        ? `Wertsachen: +${wertsachenSold(e.brotbeutel)} Sold beim Heimkehren`
        : "",
    naechste: teile.join(" · "),
    rekord: rekordText(rekord, e.gehalten),
    warnung: warnungFuer(naechste, k),
  };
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
.hdl-bildschirm__knopf--haupt { color: #10120f; background: #b8dc8c; border-color: #b8dc8c; }
.hdl-bildschirm__knopf--haupt:hover { background: #c9e8a3; }
.hdl-bildschirm__knopf:focus-visible { outline: 2px solid #e6ece0; outline-offset: 2px; }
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
  panel.append(leiste);
  root.append(panel);
  parent.appendChild(root);

  return {
    zeigen: (daten) => {
      titel.textContent = daten.titel;
      for (const z of zeilen) {
        z.node.textContent = String(daten[z.feld]);
      }
      root.hidden = false;
      // Bewusst kein Autofokus (HL-08): Wer beim Erscheinen gerade springt,
      // löste sonst mit der Leertaste sofort den Hauptknopf aus.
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

export function createStoppBildschirm(
  parent: HTMLElement,
  aktionen: { onVorruecken(): void; onHeimkehren(): void },
): Bildschirm<StoppTexte> {
  return baueBildschirm<StoppTexte>(parent, {
    name: "Stopp",
    zeilen: [
      { feld: "sold", art: "gross" },
      { feld: "gesamt" },
      { feld: "lp" },
      { feld: "funde" },
      { feld: "wertsachen", art: "leise" },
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
