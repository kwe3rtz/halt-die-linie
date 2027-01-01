// HL-47 Nacharbeit: MP3s haben stark unterschiedliche Aufnahmepegel.
// Nur betroffene Effektgruppen angleichen, keine Dynamikkompression der
// Hintergrundschleifen. Der natürliche Schussausklang bleibt erhalten.
import type { DateiGruppe } from "./dateien";

type Mischung = { spitze: number; dauer: number; fade: number };
const MISCHUNG: Partial<Record<DateiGruppe, Mischung>> = {
  "m98-schuss": { spitze: 0.88, dauer: 0.85, fade: 0.15 },
  "p08-schuss": { spitze: 0.62, dauer: 0.28, fade: 0.06 },
  "m98-repetieren": { spitze: 0.35, dauer: 1.2, fade: 0.08 },
  "spieler-schritte": { spitze: 0.42, dauer: 0.24, fade: 0.04 },
  "tote-stoehnen": { spitze: 0.58, dauer: 2.05, fade: 0.32 },
  "tote-schrei": { spitze: 0.7, dauer: 1.55, fade: 0.23 },
  "tote-angriff": { spitze: 0.58, dauer: 2, fade: 0.18 },
  "tote-sterben": { spitze: 0.55, dauer: 2.5, fade: 0.24 },
  "tote-klettern": { spitze: 0.55, dauer: 2, fade: 0.16 },
  stacheldraht: { spitze: 0.07, dauer: 0.95, fade: 0.18 },
  "tote-schritte": { spitze: 0.42, dauer: 0.65, fade: 0.08 },
  "spaten-schwung": { spitze: 0.6, dauer: 0.45, fade: 0.08 },
  "spaten-treffer": { spitze: 0.68, dauer: 0.45, fade: 0.08 },
  "dolch-stich": { spitze: 0.62, dauer: 0.42, fade: 0.08 },
  // Aufnahmen bis 30 dB auseinander: sonst wäre jeder dritte Treffer stumm.
  "tote-treffer": { spitze: 0.6, dauer: 0.45, fade: 0.08 },
  "tote-kopftreffer": { spitze: 0.8, dauer: 0.45, fade: 0.08 },
  sandsack: { spitze: 0.6, dauer: 0.8, fade: 0.1 },
  "luft-anhalten": { spitze: 0.5, dauer: 2.4, fade: 0.1 },
};
export const dateiMischung = (gruppe: DateiGruppe) => MISCHUNG[gruppe];

/** Einmal beim Dekodieren: stereo gemeinsam skalieren, Ausklang weich kürzen.
 * Unbrauchbar leise Varianten nicht künstlich hochziehen (Rauschgrenze).
 */
export function mischePcm(
  kanaele: readonly Float32Array[],
  rate: number,
  gruppe: DateiGruppe,
): boolean {
  const m = dateiMischung(gruppe);
  if (!m) return true;
  const ende = Math.min(kanaele[0]?.length ?? 0, Math.floor(rate * m.dauer));
  if (gruppe === "m98-schuss") {
    // Zwei leise, frühe Reflexionen der realen Aufnahme, keine zusätzliche
    // Knallquelle. Rückwärts lesen, damit kein sich aufschaukelndes Echo entsteht.
    const kurz = Math.max(1, Math.round(rate * 0.085));
    const lang = Math.max(1, Math.round(rate * 0.17));
    for (const k of kanaele)
      for (let i = ende - 1; i >= kurz; i--)
        k[i] =
          k[i]! + k[i - kurz]! * 0.2 + (i >= lang ? k[i - lang]! * 0.1 : 0);
  }
  let spitze = 0;
  for (const k of kanaele)
    for (let i = 0; i < ende; i++) spitze = Math.max(spitze, Math.abs(k[i]!));
  if (!Number.isFinite(spitze) || spitze < 0.02) return false;
  const gain = Math.min(16, m.spitze / spitze);
  const fade = Math.max(1, Math.min(ende, Math.floor(rate * m.fade)));
  for (const k of kanaele) {
    for (let i = 0; i < ende; i++) {
      const faktor = Math.min(1, (ende - 1 - i) / fade);
      k[i] = k[i]! * gain * faktor;
    }
    k.fill(0, ende);
  }
  return true;
}
