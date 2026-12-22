// HL-20: Cheat-Panel nur zum Testen (fliegt in HL-19 wieder raus). Reines DOM
// + CSS, Stil wie das Debug-Overlay, aber klickbar. Die Taste Ü schaltet es um.
import type { EinsatzPhase } from "../sim/einsatz";
import { KI_LEGENDE } from "../render/ki-anzeige";

export interface CheatOrt {
  ort: "unterstand" | "einsatz";
  phase: EinsatzPhase;
  unverwundbar: boolean;
  /** HL-33: Trefferkörper als Drahtgitter sichtbar. */
  trefferKoerper: boolean;
  /** HL-40: Farbmarke „was er denkt“ über jedem Toten. */
  kiAnzeige: boolean;
}

export interface CheatAktionen {
  sold(): void;
  freischalten(): void;
  munition(): void;
  unverwundbar(an: boolean): void;
  etappeBeenden(): void;
  /** HL-13: sofort 30 lebende Tote (Leistung messen, F3 zeigt FPS und Draw Calls). */
  lastprobe(): void;
  /** HL-48: sofort einen Veteranen schicken (weicht zweimal aus). */
  veteran(): void;
  /** #137: Einsatz-Sold fürs Feldtelefon. */
  einsatzSold(): void;
  /** HL-33: Trefferkörper als Drahtgitter ein- oder ausblenden. */
  trefferKoerper(an: boolean): void;
  /** HL-40: Farbmarke „was er denkt“ ein- oder ausblenden. */
  kiAnzeige(an: boolean): void;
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
.hdl-cheats[hidden] { display: none; }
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

/**
 * Die Cheat-Taste: Ü (deutsche Belegung, auch am Mac). Auf anderen Belegungen
 * liegt an derselben Stelle `BracketLeft`.
 */
export function istCheatTaste(event: KeyboardEvent): boolean {
  return event.key.toLowerCase() === "ü" || event.code === "BracketLeft";
}

export function createCheatPanel(
  root: HTMLElement,
  a: CheatAktionen,
  ort: () => CheatOrt,
  /** Ist die Maus gefangen, öffnet Ü immer (Pause-Menü folgt), statt umzuschalten. */
  sollOeffnen: () => boolean = () => false,
): CheatPanel {
  const doc = root.ownerDocument;
  ensureStyle(doc);

  const el = doc.createElement("div");
  el.className = "hdl-cheats";
  el.hidden = true;
  root.appendChild(el);

  let offen = false;
  // „Etappe beenden“ ist nach dem Klick gesperrt, bis sich Ort oder Phase ändern.
  let beendet = false;
  let letzterOrt = "";

  const zeichne = (): void => {
    const o = ort();
    const schluessel = `${o.ort}/${o.phase}`;
    if (schluessel !== letzterOrt) {
      letzterOrt = schluessel;
      beendet = false;
    }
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
    knopf(
      `Trefferkörper zeigen: ${o.trefferKoerper ? "an" : "aus"}`,
      true,
      () => a.trefferKoerper(!o.trefferKoerper),
    );
    knopf(`Was die Toten denken: ${o.kiAnzeige ? "an" : "aus"}`, true, () =>
      a.kiAnzeige(!o.kiAnzeige),
    );
    if (o.kiAnzeige) {
      const legende = document.createElement("div");
      legende.textContent = KI_LEGENDE;
      el.appendChild(legende);
    }
    knopf("Lastprobe: 30 Tote", imEinsatz && o.phase === "etappe", () =>
      a.lastprobe(),
    );
    knopf("Veteran schicken", imEinsatz && o.phase === "etappe", () =>
      a.veteran(),
    );
    knopf("+150 Einsatz-Sold", imEinsatz && o.phase === "etappe", () =>
      a.einsatzSold(),
    );
    knopf(
      "Etappe beenden (nach ‚Weiter‘)",
      imEinsatz && o.phase === "etappe" && !beendet,
      () => {
        beendet = true;
        a.etappeBeenden();
      },
    );
  };

  const zeigen = (): void => {
    if (!offen) {
      beendet = false;
    }
    offen = true;
    zeichne();
    el.hidden = false;
  };
  const verbergen = (): void => {
    offen = false;
    el.hidden = true;
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (istCheatTaste(event)) {
      event.preventDefault();
      if (event.repeat) {
        return;
      }
      if (offen && !sollOeffnen()) {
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
