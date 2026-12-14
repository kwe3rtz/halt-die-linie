// HL-20: Cheat-Panel nur zum Testen (fliegt in HL-19 wieder raus). Reines DOM
// + CSS, Stil wie das Debug-Overlay, aber klickbar. F9 schaltet es um.
import type { EinsatzPhase } from "../sim/einsatz";

export interface CheatOrt {
  ort: "unterstand" | "einsatz";
  phase: EinsatzPhase;
  unverwundbar: boolean;
}

export interface CheatAktionen {
  sold(): void;
  freischalten(): void;
  munition(): void;
  unverwundbar(an: boolean): void;
  etappeBeenden(): void;
}

export interface CheatPanel {
  offen(): boolean;
  zeigen(): void;
  verbergen(): void;
  dispose(): void;
}

const STYLE_ID = "hdl-cheats-style";

const CSS = `
.hdl-cheats {
  position: fixed;
  top: 8px;
  right: 8px;
  z-index: 2147483647;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 10px;
  font: 12px/1.45 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  color: #d8e2d0;
  background: rgba(16, 18, 15, 0.88);
  border: 1px solid rgba(216, 226, 208, 0.18);
  border-radius: 4px;
}
.hdl-cheats h2 {
  margin: 0 0 4px;
  font-size: 12px;
  font-weight: bold;
}
.hdl-cheats button {
  font: inherit;
  color: inherit;
  text-align: left;
  padding: 3px 8px;
  background: rgba(216, 226, 208, 0.1);
  border: 1px solid rgba(216, 226, 208, 0.25);
  border-radius: 3px;
  cursor: pointer;
}
.hdl-cheats button:disabled {
  opacity: 0.4;
  cursor: default;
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

export function createCheatPanel(
  root: HTMLElement,
  a: CheatAktionen,
  ort: () => CheatOrt,
): CheatPanel {
  const doc = root.ownerDocument;
  ensureStyle(doc);

  const el = doc.createElement("div");
  el.className = "hdl-cheats";
  el.hidden = true;
  root.appendChild(el);

  let offen = false;

  const zeichne = (): void => {
    const o = ort();
    const imUnterstand = o.ort === "unterstand";
    const imEinsatz = o.ort === "einsatz";
    el.replaceChildren();
    const h = doc.createElement("h2");
    h.textContent = "Cheats – nur zum Testen";
    el.appendChild(h);
    const knopf = (text: string, aktiv: boolean, tu: () => void): void => {
      const b = doc.createElement("button");
      b.type = "button";
      b.textContent = text;
      b.disabled = !aktiv;
      b.addEventListener("click", () => {
        tu();
        if (offen) {
          zeichne();
        }
      });
      el.appendChild(b);
    };
    knopf("+500 Sold", imUnterstand, () => a.sold());
    knopf("Alles freischalten", imUnterstand, () => a.freischalten());
    knopf("Munition auffüllen", imEinsatz, () => a.munition());
    knopf(`Unverwundbar: ${o.unverwundbar ? "an" : "aus"}`, true, () =>
      a.unverwundbar(!o.unverwundbar),
    );
    knopf("Etappe beenden", imEinsatz && o.phase === "etappe", () =>
      a.etappeBeenden(),
    );
  };

  const zeigen = (): void => {
    offen = true;
    zeichne();
    el.hidden = false;
  };
  const verbergen = (): void => {
    offen = false;
    el.hidden = true;
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.code === "F9") {
      event.preventDefault();
      if (offen) {
        verbergen();
      } else {
        zeigen();
      }
    }
  };
  const win = doc.defaultView ?? window;
  win.addEventListener("keydown", onKeyDown);

  return {
    offen: () => offen,
    zeigen,
    verbergen,
    dispose: () => {
      win.removeEventListener("keydown", onKeyDown);
      offen = false;
      el.remove();
    },
  };
}
