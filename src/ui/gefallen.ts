// Gefallen-Bildschirm (HL-08, design.md §16.2): Der Mann ist gefallen. Die
// Tafel nennt, was verloren ist (alle Funde, die Hälfte des Solds) und was
// bleibt; ein Knopf führt zurück in den Unterstand.
import { fundText, todesGutschrift, todesVerlust, type SimState } from "../sim";
import { baueBildschirm, rekordText, type Bildschirm } from "./stopp";
import type { FeedbackZugang } from "./feedback";

export interface GefallenTexte {
  titel: string;
  verloren: string;
  bleibt: string;
  erreicht: string;
}

export function gefallenTexte(
  e: SimState["einsatz"],
  rekord: number,
): GefallenTexte {
  const verlust = todesVerlust(e.einsatzSold);
  // HL-15: Was im Brotbeutel war, steht in Klammern dahinter.
  const funde =
    e.brotbeutel.length > 0
      ? `alle Funde (${e.brotbeutel.map(fundText).join(", ")})`
      : "alle Funde";
  return {
    titel: "Gefallen",
    // „(die Hälfte)“ nur, wenn überhaupt Sold da war.
    verloren:
      verlust > 0
        ? `Verloren: ${funde} · ${verlust} Sold (die Hälfte)`
        : `Verloren: ${funde} · 0 Sold`,
    bleibt: `Es bleibt: ${todesGutschrift(e.einsatzSold)} Sold · alle Upgrades`,
    erreicht: `Erreicht: Etappe ${e.etappe} · ${rekordText(rekord, e.gehalten)}`,
  };
}

export function createGefallenBildschirm(
  parent: HTMLElement,
  aktionen: { onWeiter(): void; feedback?: FeedbackZugang },
): Bildschirm<GefallenTexte> {
  return baueBildschirm<GefallenTexte>(parent, {
    name: "Gefallen",
    ...(aktionen.feedback ? { feedback: aktionen.feedback } : {}),
    modifier: "hdl-bildschirm--gefallen",
    zeilen: [
      { feld: "verloren", art: "gross" },
      { feld: "bleibt" },
      { feld: "erreicht", art: "leise" },
    ],
    knoepfe: [{ text: "Zurück in den Unterstand", onKlick: aktionen.onWeiter }],
  });
}
