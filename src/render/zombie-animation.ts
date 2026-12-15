/**
 * Welche Animation ein Toter gerade zeigt (HL-07). Rein und ohne Babylon,
 * damit Tests, Modell-Skript (`tools/zombies-bauen.ts`) und Prüfskript sie
 * gemeinsam nutzen.
 */
import type { EnemyView } from "../sim";

export const ZOMBIE_ANIMATIONEN = [
  "gehen",
  "rennen",
  "schlagen",
  "klettern",
  "zucken",
  "sterben",
] as const;

export type ZombieAnimation = (typeof ZOMBIE_ANIMATIONEN)[number];

/** Arten, die im Anmarsch rennen statt gehen. */
const RENNER: ReadonlySet<string> = new Set(["laeufer"]);

export function animationFuer(view: EnemyView): ZombieAnimation {
  switch (view.zustand) {
    case "tot":
      return "sterben";
    case "klettern":
      return "klettern";
    case "an_bruestung":
    case "angriff":
      return "schlagen";
    case "anmarsch":
    case "im_graben":
      return RENNER.has(view.defId) ? "rennen" : "gehen";
  }
}

/** Abspieltempo der Lauf-Animation: echtes Tempo / Tempo, auf das sie gebaut ist. */
export function tempoFaktor(istMProS: number, sollMProS: number): number {
  if (sollMProS <= 0) return 1;
  return Math.min(1.6, Math.max(0.6, istMProS / sollMProS));
}

/** Drehung um y, damit das Modell (schaut entlang +z) in `richtung` blickt. */
export function blickWinkel(richtung: { x: number; z: number }): number {
  return Math.atan2(richtung.x, richtung.z);
}
