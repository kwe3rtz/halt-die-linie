// HL-40: Was ein Toter „denkt“, als Farbmarke über dem Lebensbalken (nur im
// Cheat-Menü). Ohne Babylon-Import, damit es testbar ist.
import type { KiZustand } from "../sim";

/** Farbe je Zustand (Hex) und kurze Legende fürs Cheat-Menü. */
export const KI_FARBE: Readonly<Record<KiZustand, string>> = {
  schlurfen: "#9a9a9a",
  aufmerksam: "#f2d23c",
  jagen: "#e5342b",
  belagern: "#f08a1c",
};

export const KI_LEGENDE =
  "grau schlurft · gelb aufmerksam · rot jagt · orange belagert";
