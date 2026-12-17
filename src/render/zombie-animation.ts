/**
 * Welche Animation ein Toter gerade zeigt (HL-07). Rein und ohne Babylon,
 * damit Tests, Modell-Skript (`tools/zombies-bauen.ts`) und Prüfskript sie
 * gemeinsam nutzen.
 */
import type { EnemyView } from "../sim";
import { ZUCKEN_S, type ZombieAnimation } from "../sim/zombie-pose";

export {
  tempoFaktor,
  ZOMBIE_ANIMATIONEN,
  ZOMBIE_DAUER_S,
  ZOMBIE_SCHLEIFE,
  ZOMBIE_SOLL_TEMPO,
  ZUCK_SCHICHT,
  ZUCKEN_S,
  zuckRuck,
  type ZombieAnimation,
} from "../sim/zombie-pose";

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
