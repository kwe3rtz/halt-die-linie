/**
 * Welche Animation ein Toter gerade zeigt (HL-07). Rein und ohne Babylon,
 * damit Tests, Modell-Skript (`tools/zombies-bauen.ts`) und Prüfskript sie
 * gemeinsam nutzen.
 */
import type { EnemyView } from "../sim";
import {
  gelenkStand,
  mischeStand,
  zombieDauer,
  ZOMBIE_SCHLEIFE,
  ZUCKEN_S,
  type GelenkStand,
  type ZombieAnimation,
  type ZombieArt,
} from "../sim/zombie-pose";
import { lebendAnimation, UEBERBLENDUNG_S } from "../sim/koerperbild";
import type { Vec3 } from "../sim/math";

export {
  tempoFaktor,
  ZOMBIE_ANIMATIONEN,
  ZOMBIE_DAUER_S,
  ZOMBIE_SCHLEIFE,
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

export function animationFuer(
  view: EnemyView,
  sterben: SterbeArt = "sterben",
): ZombieAnimation {
  return view.zustand === "tot"
    ? sterben
    : (lebendAnimation(view.defId, view.zustand, view.kriecht) ?? "gehen");
}

/** Weiche zeitbasierte Überblendung, dieselbe Dauer wie der normale Wechsel. */
function blendGewicht(ms: number): number {
  const t = Math.max(0, Math.min(1, ms / (UEBERBLENDUNG_S * 1000)));
  return t * t * (3 - 2 * t);
}

/** Nur für tote Figuren und den Notfall ohne Körperbild. Lebende Posen
 * werden unverändert übernommen, damit Modell und Trefferkörper deckungsgleich bleiben.
 * Ein nicht wiederholter Clip bleibt am Ende liegen, ohne weitere Gelenkarbeit. */
export class ZombieBewegung {
  private letzterStand: GelenkStand | null = null;
  private von: GelenkStand | null = null;
  private anim: ZombieAnimation | null = null;
  private start = 0;
  private letzteZeit = 0;
  private zeitS = 0;
  private fertig = false;

  constructor(private readonly art: ZombieArt) {}

  stelle(stand: GelenkStand): void {
    this.letzterStand = stand;
    this.anim = null;
  }

  spiele(
    anim: ZombieAnimation,
    tempo: number,
    nowMs: number,
  ): GelenkStand | null {
    if (anim !== this.anim) {
      this.von = this.letzterStand;
      this.anim = anim;
      this.start = this.letzteZeit = nowMs;
      this.zeitS = 0;
      this.fertig = false;
    }
    if (this.fertig) return null;
    this.zeitS += (Math.max(0, nowMs - this.letzteZeit) * tempo) / 1000;
    this.letzteZeit = nowMs;
    const dauer = zombieDauer(this.art, anim);
    const ziel = gelenkStand(this.art, anim, this.zeitS);
    const w = blendGewicht(nowMs - this.start);
    const stand =
      this.von && w === 0
        ? this.von
        : this.von && w < 1
          ? mischeStand(this.von, ziel, w)
          : ziel;
    if (w >= 1) this.von = null;
    this.fertig = !ZOMBIE_SCHLEIFE[anim] && this.zeitS >= dauer && w >= 1;
    this.letzterStand = stand;
    return stand;
  }
}

interface WurzelBild {
  ort: Vec3;
  dreh: number;
  rollen: number;
}

/** Beim Sterben nicht zur gewürfelten Fallrichtung springen. Nur den
 * anfänglichen Versatz abbauen; die echte Fallbahn aus der Sim läuft weiter. */
export class SterbeUebergang {
  private readonly versatz: Vec3;
  private readonly winkel: number;
  constructor(
    private readonly von: WurzelBild,
    ziel: WurzelBild,
    private readonly start: number,
  ) {
    this.versatz = {
      x: von.ort.x - ziel.ort.x,
      y: von.ort.y - ziel.ort.y,
      z: von.ort.z - ziel.ort.z,
    };
    const delta = von.dreh - ziel.dreh;
    this.winkel = Math.atan2(Math.sin(delta), Math.cos(delta));
  }

  bild(ziel: WurzelBild, nowMs: number): WurzelBild {
    const w = blendGewicht(nowMs - this.start);
    if (w === 0) return this.von;
    if (w === 1) return ziel;
    const alt = 1 - w;
    return {
      ort: {
        x: ziel.ort.x + this.versatz.x * alt,
        y: ziel.ort.y + this.versatz.y * alt,
        z: ziel.ort.z + this.versatz.z * alt,
      },
      dreh: ziel.dreh + this.winkel * alt,
      rollen: ziel.rollen + (this.von.rollen - ziel.rollen) * alt,
    };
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
