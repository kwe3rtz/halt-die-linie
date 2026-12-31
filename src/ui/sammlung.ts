import { sammelbild } from "./fundbilder";
// Seite „Sammlung“ im Unterstand (HL-74, design.md §10): alle Sammelstücke,
// gefundene mit Name und Beschreibung, die übrigen als „Unbekannt“ mit
// Fundort. Eigene Tafel über dem Unterstand; der öffnet sie per Knopf.
import type { FundstellenArt } from "../data/funde";
import { SAMMELSTUECKE, type SammelstueckId } from "../data/sammlung";
import { ensureBildschirmStyle, type Bildschirm } from "./stopp";

export interface SammelstueckZeile {
  id: SammelstueckId;
  gefunden: boolean;
  /** Ersatz bei Ladefehler, „?“ bei unbekannten. */
  zeichen: string;
  name: string;
  text: string;
  /** „Fundort: Tornister“ */
  fundort: string;
}

export interface SammlungTexte {
  /** Aufschrift des Knopfs im Unterstand: „Sammlung 3/12“. */
  knopf: string;
  /** „3 von 12 gefunden“ */
  stand: string;
  stuecke: SammelstueckZeile[];
}

const FUNDORT_NAME: Readonly<Record<FundstellenArt, string>> = {
  leiche: "Gefallener",
  kiste: "Kiste",
  tornister: "Tornister",
};

export function sammlungTexte(
  sammlung: readonly SammelstueckId[],
): SammlungTexte {
  const stuecke = SAMMELSTUECKE.map((s): SammelstueckZeile => {
    const gefunden = sammlung.includes(s.id);
    return {
      id: s.id,
      gefunden,
      zeichen: gefunden ? s.zeichen : "?",
      name: gefunden ? s.name : "Unbekannt",
      text: gefunden ? s.text : "Noch nicht gefunden.",
      fundort: `Fundort: ${FUNDORT_NAME[s.fundort]}`,
    };
  });
  const anzahl = stuecke.filter((s) => s.gefunden).length;
  return {
    knopf: `Sammlung ${anzahl}/${stuecke.length}`,
    stand: `${anzahl} von ${stuecke.length} gefunden`,
    stuecke,
  };
}

const STYLE_ID = "hdl-sammlung-style";

// Ergänzt den gemeinsamen Bildschirm-Stil (`stopp.ts`).
const CSS = `
.hdl-bildschirm.hdl-bildschirm--sammlung { background: rgba(8, 9, 8, 0.92); }
.hdl-bildschirm--sammlung .hdl-bildschirm__panel {
  width: min(860px, calc(100% - 32px));
  max-height: calc(100% - 32px);
  overflow-y: auto;
}
.hdl-sammlung__liste {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.hdl-sammlung__stueck {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr);
  gap: 10px;
  padding: 8px;
  border: 1px solid rgba(216, 226, 208, 0.14);
  border-radius: 3px;
}
.hdl-sammlung__stueck--unbekannt { opacity: 0.6; border-style: dashed; }
.hdl-sammlung__zeichen {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  box-sizing: border-box;
  font-size: 17px;
  font-weight: 600;
  color: #e6c66a;
  border: 1px solid rgba(230, 198, 106, 0.6);
  border-radius: 50%;
}
.hdl-sammlung__zeichen:has(img) { border: none; }
.hdl-sammlung__stueck--unbekannt .hdl-sammlung__zeichen { color: inherit; border-color: currentColor; }
.hdl-sammlung__name { font-size: 14px; font-weight: 600; }
.hdl-sammlung__text { font-size: 12px; }
.hdl-sammlung__fundort { margin-top: 2px; font-size: 11px; opacity: 0.7; }
`;

export function createSammlung(
  parent: HTMLElement,
  aktionen: {
    /** Nach „Zurück“ oder Esc; die Seite ist dann schon zu. */
    onZurueck(): void;
  },
): Bildschirm<SammlungTexte> {
  const doc = parent.ownerDocument;
  const win = doc.defaultView;
  ensureBildschirmStyle(doc);
  if (!doc.getElementById(STYLE_ID)) {
    const style = doc.createElement("style");
    style.id = STYLE_ID;
    style.textContent = CSS;
    doc.head.appendChild(style);
  }

  const el = <K extends keyof HTMLElementTagNameMap>(
    tag: K,
    cls: string,
    text = "",
  ): HTMLElementTagNameMap[K] => {
    const node = doc.createElement(tag);
    node.className = cls;
    node.textContent = text;
    return node;
  };

  const root = el("div", "hdl-bildschirm hdl-bildschirm--sammlung");
  root.hidden = true;
  const panel = el("div", "hdl-bildschirm__panel");
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Sammlung");
  const stand = el("div", "hdl-bildschirm__zeile hdl-bildschirm__zeile--gross");
  const liste = el("ul", "hdl-sammlung__liste");
  const leiste = el("div", "hdl-bildschirm__knoepfe");
  const zurueck = el(
    "button",
    "hdl-bildschirm__knopf hdl-bildschirm__knopf--haupt",
    "Zurück",
  );
  zurueck.type = "button";
  leiste.append(zurueck);
  panel.append(
    el("h2", "hdl-bildschirm__titel", "Sammlung"),
    stand,
    liste,
    leiste,
  );
  root.append(panel);
  parent.appendChild(root);

  const verbergen = (): void => {
    // Fokus raus, sonst trifft die Leertaste den verborgenen Knopf.
    if (root.contains(doc.activeElement)) {
      zurueck.blur();
    }
    root.hidden = true;
  };
  const schliessen = (): void => {
    verbergen();
    aktionen.onZurueck();
  };
  zurueck.addEventListener("click", schliessen);
  const beiEsc = (e: KeyboardEvent): void => {
    if (e.key !== "Escape" || e.repeat || e.defaultPrevented || root.hidden) {
      return;
    }
    e.preventDefault();
    schliessen();
  };
  win?.addEventListener("keydown", beiEsc);

  return {
    zeigen: (t) => {
      stand.textContent = t.stand;
      liste.replaceChildren(
        ...t.stuecke.map((s) => {
          const karte = el(
            "li",
            s.gefunden
              ? "hdl-sammlung__stueck"
              : "hdl-sammlung__stueck hdl-sammlung__stueck--unbekannt",
          );
          const zeichen = el("span", "hdl-sammlung__zeichen", s.zeichen);
          if (s.gefunden) {
            const bild = sammelbild(s.id, 44);
            bild.onerror = () => {
              zeichen.textContent = s.zeichen;
            };
            zeichen.replaceChildren(bild);
          }
          zeichen.setAttribute("aria-hidden", "true");
          const inhalt = el("div", "hdl-sammlung__inhalt");
          inhalt.append(
            el("div", "hdl-sammlung__name", s.name),
            el("div", "hdl-sammlung__text", s.text),
            el("div", "hdl-sammlung__fundort", s.fundort),
          );
          karte.append(zeichen, inhalt);
          return karte;
        }),
      );
      root.hidden = false;
    },
    verbergen,
    offen: () => !root.hidden,
    dispose: () => {
      win?.removeEventListener("keydown", beiEsc);
      root.remove();
    },
  };
}
