// Einstellungen (#38): Laden/Speichern (localStorage, wirft nie) und das
// Pause-Menü als DOM-Overlay im Stil des HUD. Das Menü kennt weder Loop noch
// Pointer-Lock – es meldet nur Änderungen und „Weiter“ (siehe `pause.ts`).
import {
  GRENZEN,
  SPEICHER_SCHLUESSEL,
  STANDARD_EINSTELLUNGEN,
  type Einstellungen,
} from "../data/einstellungen";

type ZahlFeld = keyof typeof GRENZEN;

function zahl(roh: unknown, feld: ZahlFeld): number {
  if (typeof roh !== "number" || !Number.isFinite(roh)) {
    return STANDARD_EINSTELLUNGEN[feld];
  }
  const g = GRENZEN[feld];
  return Math.max(g.min, Math.min(g.max, roh));
}

/** Fehlend → Standard, Zahl außerhalb → geklemmt, falscher Typ → Standard. */
export function normalisiere(roh: unknown): Einstellungen {
  const o: Record<string, unknown> =
    typeof roh === "object" && roh !== null
      ? (roh as Record<string, unknown>)
      : {};
  return {
    empfindlichkeit: zahl(o.empfindlichkeit, "empfindlichkeit"),
    yUmkehren:
      typeof o.yUmkehren === "boolean"
        ? o.yUmkehren
        : STANDARD_EINSTELLUNGEN.yUmkehren,
    lautstaerke: zahl(o.lautstaerke, "lautstaerke"),
    sichtfeldGrad: zahl(o.sichtfeldGrad, "sichtfeldGrad"),
  };
}

/** Wirft nie (kaputtes JSON, gesperrter Speicher, kein Speicher → Standard). */
export function ladeEinstellungen(
  speicher: Pick<Storage, "getItem"> | null,
): Einstellungen {
  if (!speicher) {
    return { ...STANDARD_EINSTELLUNGEN };
  }
  try {
    const text = speicher.getItem(SPEICHER_SCHLUESSEL);
    return normalisiere(text === null ? undefined : JSON.parse(text));
  } catch {
    return { ...STANDARD_EINSTELLUNGEN };
  }
}

/** Wirft nie (Speicher voll, privater Modus …): dann eben nicht gespeichert. */
export function speichereEinstellungen(
  speicher: Pick<Storage, "setItem"> | null,
  e: Einstellungen,
): void {
  try {
    speicher?.setItem(SPEICHER_SCHLUESSEL, JSON.stringify(e));
  } catch {
    // bewusst still
  }
}

export interface Menue {
  zeigen(): void;
  verbergen(): void;
  sichtbar(): boolean;
  /** Kurzer Hinweis unter dem Knopf; `null` blendet ihn aus. */
  hinweis(text: string | null): void;
  dispose(): void;
}

const STYLE_ID = "hdl-menue-style";

// Gleiche z-Ebene wie das HUD, aber später eingehängt → darüber; das
// F3-Debug-Overlay (2147483647) bleibt obenauf. Nur das Panel nimmt Klicks
// an, daneben fängt ein Klick auf den Canvas weiterhin die Maus.
const CSS = `
.hdl-menue {
  position: fixed;
  inset: 0;
  z-index: 2147483646;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  background: rgba(8, 9, 8, 0.35);
  font: 13px/1.4 ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  color: #e6ece0;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.7);
}
.hdl-menue[hidden] { display: none; }
.hdl-menue__panel {
  pointer-events: auto;
  width: min(340px, calc(100vw - 32px));
  box-sizing: border-box;
  padding: 16px 18px 12px;
  background: rgba(16, 18, 15, 0.82);
  border: 1px solid rgba(216, 226, 208, 0.14);
  border-radius: 4px;
}
.hdl-menue__titel { margin: 0 0 12px; font-size: 22px; font-weight: 600; letter-spacing: 0.08em; }
.hdl-menue__zeile { display: block; margin-bottom: 10px; }
.hdl-menue__kopf { display: flex; justify-content: space-between; gap: 12px; }
.hdl-menue__wert { font-variant-numeric: tabular-nums; opacity: 0.85; }
.hdl-menue__zeile input[type="range"] { width: 100%; margin: 4px 0 0; accent-color: #b8dc8c; }
.hdl-menue__kaestchen { display: flex; align-items: center; gap: 8px; margin-bottom: 12px; cursor: pointer; }
.hdl-menue__kaestchen input { accent-color: #b8dc8c; }
.hdl-menue__knopf {
  width: 100%;
  padding: 8px 0;
  font: inherit;
  font-size: 15px;
  font-weight: 600;
  color: #10120f;
  background: #b8dc8c;
  border: 0;
  border-radius: 3px;
  cursor: pointer;
}
.hdl-menue__knopf:hover { background: #c9e8a3; }
.hdl-menue__knopf:focus-visible { outline: 2px solid #e6ece0; outline-offset: 2px; }
.hdl-menue__hinweis { margin-top: 8px; color: #e6c66a; font-size: 12px; text-align: center; }
.hdl-menue__tasten { margin-top: 10px; font-size: 11px; opacity: 0.65; text-align: center; }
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

const FORMAT: Record<ZahlFeld, (v: number) => string> = {
  empfindlichkeit: (v) => v.toFixed(2).replace(".", ","),
  lautstaerke: (v) => `${Math.round(v * 100)} %`,
  sichtfeldGrad: (v) => `${Math.round(v)}°`,
};

const BESCHRIFTUNG: Record<ZahlFeld, string> = {
  empfindlichkeit: "Maus-Empfindlichkeit",
  lautstaerke: "Lautstärke",
  sichtfeldGrad: "Sichtfeld",
};

export function createMenue(
  parent: HTMLElement,
  start: Einstellungen,
  aufrufe: { onAendern(e: Einstellungen): void; onWeiter(): void },
): Menue {
  const doc = parent.ownerDocument;
  ensureStyle(doc);
  let werte: Einstellungen = normalisiere(start);

  const el = <K extends keyof HTMLElementTagNameMap>(
    tag: K,
    cls = "",
  ): HTMLElementTagNameMap[K] => {
    const node = doc.createElement(tag);
    if (cls) {
      node.className = cls;
    }
    return node;
  };

  const root = el("div", "hdl-menue");
  root.hidden = true;
  const panel = el("div", "hdl-menue__panel");
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Pause");
  const titel = el("h2", "hdl-menue__titel");
  titel.textContent = "Pause";
  panel.append(titel);

  const melde = (): void => {
    aufrufe.onAendern({ ...werte });
  };

  const regler = (feld: ZahlFeld): HTMLElement => {
    const zeile = el("label", "hdl-menue__zeile");
    const kopf = el("span", "hdl-menue__kopf");
    const name = el("span");
    name.textContent = BESCHRIFTUNG[feld];
    const wert = el("span", "hdl-menue__wert");
    wert.textContent = FORMAT[feld](werte[feld]);
    kopf.append(name, wert);
    const input = el("input");
    input.type = "range";
    input.name = feld;
    input.min = String(GRENZEN[feld].min);
    input.max = String(GRENZEN[feld].max);
    input.step = String(GRENZEN[feld].schritt);
    input.value = String(werte[feld]);
    input.addEventListener("input", () => {
      werte = normalisiere({ ...werte, [feld]: Number(input.value) });
      wert.textContent = FORMAT[feld](werte[feld]);
      melde();
    });
    zeile.append(kopf, input);
    return zeile;
  };

  const kaestchenZeile = el("label", "hdl-menue__kaestchen");
  const kaestchen = el("input");
  kaestchen.type = "checkbox";
  kaestchen.name = "yUmkehren";
  kaestchen.checked = werte.yUmkehren;
  kaestchen.addEventListener("change", () => {
    werte = { ...werte, yUmkehren: kaestchen.checked };
    melde();
  });
  const kaestchenText = el("span");
  kaestchenText.textContent = "Maus-Y-Achse umkehren";
  kaestchenZeile.append(kaestchen, kaestchenText);

  const knopf = el("button", "hdl-menue__knopf");
  knopf.type = "button";
  knopf.textContent = "Spielen";
  knopf.addEventListener("click", () => {
    aufrufe.onWeiter();
  });

  const hinweisZeile = el("div", "hdl-menue__hinweis");
  hinweisZeile.hidden = true;
  const tasten = el("div", "hdl-menue__tasten");
  tasten.textContent = "Esc: Pause · T: Ton an/aus";

  panel.append(
    regler("empfindlichkeit"),
    kaestchenZeile,
    regler("lautstaerke"),
    regler("sichtfeldGrad"),
    knopf,
    hinweisZeile,
    tasten,
  );
  root.append(panel);
  parent.appendChild(root);

  // Erst nach dem ersten Verbergen (= es wurde gespielt) heißt es „Weiter“.
  let gespielt = false;

  const hinweis = (text: string | null): void => {
    hinweisZeile.hidden = text === null;
    hinweisZeile.textContent = text ?? "";
  };

  return {
    zeigen: () => {
      knopf.textContent = gespielt ? "Weiter" : "Spielen";
      root.hidden = false;
    },
    verbergen: () => {
      if (!root.hidden) {
        gespielt = true;
      }
      // Fokus raus, sonst treffen Leertaste/Pfeiltasten nach „Weiter“ noch
      // den verborgenen Knopf oder einen Regler.
      const aktiv = doc.activeElement;
      if (aktiv instanceof HTMLElement && root.contains(aktiv)) {
        aktiv.blur();
      }
      root.hidden = true;
      hinweis(null);
    },
    sichtbar: () => !root.hidden,
    hinweis,
    dispose: () => {
      root.remove();
    },
  };
}
