// HL-34: Gliedmaßen abschießen – Kriecher (Paket aus Idee #84). Alle Werte
// [C] PLATZHALTER, im Bündel-Test nachstellbar.

/** Gliedmaßen, die sich abschießen lassen. */
export type Gliedmasse = "armL" | "armR" | "beinL" | "beinR";

export const GLIEDMASSEN: readonly Gliedmasse[] = [
  "armL",
  "armR",
  "beinL",
  "beinR",
];

/** Trefferpunkte eines Glieds als Anteil der Lebenspunkte des Toten. */
export const GLIED_HP_ANTEIL: Readonly<Record<"arm" | "bein", number>> = {
  arm: 0.25,
  bein: 0.35,
};

/** Tempo eines Kriechers als Faktor auf sein Marschtempo. */
export const KRIECH_TEMPO = 0.35;

/** Ein Kriecher ist nur bis zu dieser Höhe (m über dem Fuß) zu treffen. */
export const KRIECH_HOEHE_M = 0.6;

/** So lange (s) bricht ein Toter zusammen, wenn sein Bein fällt. */
export const KRIECH_STURZ_S = 0.6;

/** So lange (s) kriecht er durch eine offene Lücke in der Brüstung. */
export const KRIECH_DURCH_S = 3;

/** Schadensfaktor je verlorenem Arm (Spieler und Brüstung). */
export const ARM_VERLUST_SCHADEN = 0.6;
