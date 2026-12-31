// HL-63: welche Hinweise des ersten Einsatzes auf diesem Gerät erledigt sind.
// Reine Client-Sache wie die Umgebungslautstärke; der Spielstand bleibt frei.
import { HINWEIS_IDS, type HinweisId } from "../input/steuerung";
import type { Fortschritt } from "../sim";
import type { Speicher } from "./speicher";

export const HINWEISE_SCHLUESSEL = "hdl-hinweise-erledigt";

/** Hat dieser Spielstand schon Einsätze hinter sich? */
export function hatGespielt(f: Readonly<Fortschritt>): boolean {
  return (
    f.rekord > 0 ||
    f.sold > 0 ||
    f.lager.length > 0 ||
    Object.keys(f.upgrades).length > 0 ||
    f.laufenderEinsatz !== null
  );
}

/**
 * Erledigte Hinweise. Ohne lesbaren Eintrag entscheidet der Spielstand: Wer
 * schon gespielt hat, bekommt keine. Wirft nie.
 */
export function ladeHinweise(
  speicher: Speicher | null,
  schonGespielt: boolean,
): HinweisId[] {
  try {
    const roh: unknown = JSON.parse(
      speicher?.getItem(HINWEISE_SCHLUESSEL) ?? "null",
    );
    if (Array.isArray(roh)) return HINWEIS_IDS.filter((id) => roh.includes(id));
  } catch {
    // Gesperrt oder kaputt: wie ohne Eintrag.
  }
  return schonGespielt ? [...HINWEIS_IDS] : [];
}

export function speichereHinweise(
  speicher: Speicher | null,
  erledigt: readonly HinweisId[],
): void {
  try {
    speicher?.setItem(HINWEISE_SCHLUESSEL, JSON.stringify(erledigt));
  } catch {
    // Gesperrter Speicher: gilt bis zum Neuladen.
  }
}
