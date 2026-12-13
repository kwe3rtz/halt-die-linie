// Unterstand (HL-09, design.md §14): Startbildschirm und Ziel jeder Heimkehr.
// Zeigt Sold, Rekord und die Ausrüstung (vorerst nur die Langwaffe) sowie die
// Hinweise vom Start (Abbruch, defekter oder flüchtiger Spielstand). Upgrades
// und Lager kommen mit HL-10 und HL-16. Optik wie Stopp/Gefallen, aber fast
// deckend und eine z-Ebene unter dem Pause-Menü, das „Einstellungen“ öffnet.
import { langwaffeDef, type Fortschritt } from "../sim";
import type { StartHinweis } from "../spielablauf";
import { ensureBildschirmStyle, rekordText, type Bildschirm } from "./stopp";

export interface UnterstandTexte {
  titel: string;
  kopf: string;
  langwaffe: string;
  hinweise: string[];
}

export function hinweisText(h: StartHinweis): string {
  switch (h.art) {
    case "abbruch":
      return `Der letzte Einsatz wurde abgebrochen und zählt als gefallen (Etappe ${h.etappe}): ${h.gutschrift} Sold gutgeschrieben, Funde verloren.`;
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
    langwaffe: `Langwaffe: ${langwaffeDef(f.ausruestung).name}`,
    hinweise: hinweise.map(hinweisText),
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
.hdl-bildschirm--unterstand .hdl-bildschirm__panel { width: min(460px, calc(100vw - 32px)); }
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
.hdl-unterstand__hinweise { margin-top: 12px; }
.hdl-unterstand__hinweise:empty { display: none; }
.hdl-unterstand__hinweis {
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
  aktionen: { onInDenGraben(): void; onEinstellungen(): void },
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
  const langwaffe = el("div", "hdl-bildschirm__zeile");
  const hinweise = el("div", "hdl-unterstand__hinweise");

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

  panel.append(kopfZeile, abschnitt, langwaffe, hinweise, leiste);
  root.append(panel);
  parent.appendChild(root);

  return {
    zeigen: (t) => {
      titel.textContent = t.titel;
      kopf.textContent = t.kopf;
      langwaffe.textContent = t.langwaffe;
      hinweise.replaceChildren(
        ...t.hinweise.map((text) => {
          const zeile = el("div", "hdl-unterstand__hinweis");
          zeile.textContent = text;
          return zeile;
        }),
      );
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
