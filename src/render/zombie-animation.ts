/**
 * Welche Animation ein Toter gerade zeigt (HL-07). Rein und ohne Babylon,
 * damit Tests, Modell-Skript (`tools/zombies-bauen.ts`) und Prüfskript sie
 * gemeinsam nutzen.
 */
import type { EnemyView } from "../sim";
import { KLETTERN_S } from "../data/wirtschaft";

export const ZOMBIE_ANIMATIONEN = [
  "gehen",
  "rennen",
  "schlagen",
  "klettern",
  "zucken",
  "sterben",
  "sterbenVorn",
  "sterbenKopf",
] as const;

export type ZombieAnimation = (typeof ZOMBIE_ANIMATIONEN)[number];

/**
 * Wie ein Toter fällt (HL-13): `sterben` rücklings, `sterbenVorn` aufs
 * Gesicht, `sterbenKopf` sackt nach einem Kopftreffer in sich zusammen.
 */
export type SterbeArt = "sterben" | "sterbenVorn" | "sterbenKopf";

const STERBE_ARTEN: ReadonlySet<ZombieAnimation> = new Set<ZombieAnimation>([
  "sterben",
  "sterbenVorn",
  "sterbenKopf",
]);

/** Treffer-Zucken (HL-13): so lange liegt die Zuck-Schicht über der Bewegung. */
export const ZUCKEN_S = 0.25;

/**
 * Länge je Animation in Sekunden (Schlagen = Schlagtakt der Sim, 1,1 s;
 * Klettern = Kletterzeit der Sim, damit Griff und Sprung zur Bahn passen).
 */
export const ZOMBIE_DAUER_S: Readonly<Record<ZombieAnimation, number>> = {
  gehen: 0.8,
  rennen: 0.6,
  schlagen: 1.1,
  klettern: KLETTERN_S,
  zucken: ZUCKEN_S,
  sterben: 1.0,
  sterbenVorn: 0.9,
  sterbenKopf: 0.8,
};

/** Läuft in Schleife (sonst einmal und bleibt im letzten Bild stehen). */
export const ZOMBIE_SCHLEIFE: Readonly<Record<ZombieAnimation, boolean>> = {
  gehen: true,
  rennen: true,
  schlagen: true,
  klettern: false,
  zucken: false,
  sterben: false,
  sterbenVorn: false,
  sterbenKopf: false,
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

export function animationFuer(
  view: EnemyView,
  sterben: SterbeArt = "sterben",
): ZombieAnimation {
  switch (view.zustand) {
    case "tot":
      return sterben;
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

/**
 * Was ein Toter gerade zeigt (HL-13): die Grund-Animation und ob die
 * Zuck-Schicht darüber liegt — ab dem Treffer `ZUCKEN_S` lang, danach läuft
 * die vorige Animation einfach weiter. `seitTrefferS` `null`: nie getroffen.
 */
export function zuckLage(
  grund: ZombieAnimation,
  seitTrefferS: number | null,
): { grund: ZombieAnimation; zucken: boolean } {
  const zucken =
    seitTrefferS !== null &&
    seitTrefferS >= 0 &&
    seitTrefferS < ZUCKEN_S &&
    !STERBE_ARTEN.has(grund);
  return { grund, zucken };
}

/**
 * Sterbe-Art aus dem tödlichen Treffer (HL-13): Kopftreffer sackt zusammen;
 * sonst fällt er aufs Gesicht, wenn er zum Schützen hin kippt, sonst rücklings.
 */
export function sterbeArt(kopf: boolean, zumSchuetzen: boolean): SterbeArt {
  if (kopf) return "sterbenKopf";
  return zumSchuetzen ? "sterbenVorn" : "sterben";
}

/**
 * Drehung des Modells beim Sterben: rücklings zeigt der Rücken in die
 * Fallrichtung, nach vorn und beim Zusammensacken das Gesicht.
 */
export function sterbeBlick(
  art: SterbeArt,
  fall: { x: number; z: number },
): number {
  return art === "sterben"
    ? blickWinkel({ x: -fall.x, z: -fall.z })
    : blickWinkel(fall);
}
