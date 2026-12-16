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

/** Länge je Animation in Sekunden (Schlagen = Schlagtakt der Sim, 1,1 s). */
export const ZOMBIE_DAUER_S: Readonly<Record<ZombieAnimation, number>> = {
  gehen: 0.8,
  rennen: 0.6,
  schlagen: 1.1,
  klettern: 1.0,
  zucken: 0.3,
  sterben: 1.0,
};

/** Läuft in Schleife (sonst einmal und bleibt im letzten Bild stehen). */
export const ZOMBIE_SCHLEIFE: Readonly<Record<ZombieAnimation, boolean>> = {
  gehen: true,
  rennen: true,
  schlagen: true,
  klettern: true,
  zucken: false,
  sterben: false,
};

/**
 * Tempo, zu dem die Schrittlänge bei Abspieltempo 1 passt (m/s): Gehen für
 * den Schlurfer (2,6), Rennen für den Läufer (2,6 × 1,5).
 */
export const ZOMBIE_SOLL_TEMPO: Readonly<
  Partial<Record<ZombieAnimation, number>>
> = {
  gehen: 2.6,
  rennen: 3.9,
};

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
