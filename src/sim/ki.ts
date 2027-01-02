// Zombie-KI im Niemandsland (HL-40): Schlurfen, Hören, Sehen, Jagen, Rufen.
// Ein Vor-Durchlauf je Tick vor `updateEnemies`: Er setzt für jeden Toten
// draußen Zustand, Fährte, Ziel-Nische und Pausen. Seit HL-49 hat keiner eine
// feste Nische: Das Ziel folgt seiner Lage oder dem, was er bemerkt hat. Die Bewegung selbst macht
// weiter `updateEnemies` (Tempo über `kiTempo`, Pause = stehen).
// Im Graben gilt die Wahrnehmung aus HL-25; dort setzt `kiImGraben` nur den
// Zustand fürs Anzeigen. Deterministisch: Zufall nur über `zufall`.
import type { Vec3 } from "./math";
import type { CollisionWorld } from "./collision";
import type { EnemyEntity } from "./enemies";
import type { NischeDef } from "./sektor";
import { bemerkt, type WahrnehmungsKontext } from "./wahrnehmung";
import { jagdTempo } from "./wesen";
import {
  GEDAECHTNIS_S,
  HOER_KOMMT_ANTEIL,
  LOCK_AB_M,
  RUF_M,
  SCHLURF_PAUSE_JE_S,
  SCHLURF_PAUSE_MAX_S,
  SCHLURF_PAUSE_MIN_S,
  SCHLURF_TEMPO,
  STUTZEN_MAX_S,
  STUTZEN_MIN_S,
  STREIF_SPUR_S,
} from "../data/wahrnehmung";

/**
 * Was ein Toter gerade „denkt“ (HL-40):
 * - `schlurfen`: hat nichts bemerkt, zieht langsam mit Pausen zum Graben.
 * - `aufmerksam`: hat etwas gehört (draußen) oder sucht den Graben ab.
 * - `jagen`: hat den Spieler gesehen oder gerochen, geht direkt auf ihn.
 * - `belagern`: an der Brüstung oder im Graben am Spieler dran.
 */
export type KiZustand = "schlurfen" | "aufmerksam" | "jagen" | "belagern";

export interface KiKontext {
  wahrnehmung: WahrnehmungsKontext;
  nischen: readonly NischeDef[];
  /**
   * Steht jemand an `p` im Vorfeld (HL-50)? Dort geht ein Jagender der Spur bis
   * ans Ende nach, statt sie hinter der nächsten Ruine zu verlieren.
   */
  imFeld?: (p: Vec3) => boolean;
  /** Zufallszahl 0..1 aus dem Strom der Sim. */
  zufall: () => number;
}

/** Draußen und frei beweglich: weder im Graben noch tot. */
export function draussen(e: EnemyEntity): boolean {
  return (
    !e.drinnen &&
    (e.zustand === "anmarsch" ||
      e.zustand === "an_bruestung" ||
      e.zustand === "angriff")
  );
}

/** Abstand (XZ) von `ort` zur Mitte der Angriffslinie. */
function abstandZurNische(n: NischeDef, ort: Vec3): number {
  const l = n.angriffsLinie;
  return Math.hypot((l.a.x + l.b.x) / 2 - ort.x, (l.a.z + l.b.z) / 2 - ort.z);
}

/**
 * HL-90: Lockt ihn ein ferner Schuss von seinem Weg? Nicht, wenn er stur ist
 * oder schon fast an seinem Grabenteil steht.
 */
function lockbar(e: EnemyEntity, nischen: readonly NischeDef[]): boolean {
  const ziel = nischen[e.nische];
  return (
    !e.stur && (ziel === undefined || abstandZurNische(ziel, e.pos) > LOCK_AB_M)
  );
}

/** Die Nische, deren Angriffslinie (Mitte) `ort` am nächsten liegt. */
export function naechsteNische(
  nischen: readonly NischeDef[],
  ort: Vec3,
): number {
  let beste = -1;
  let besteD = Infinity;
  nischen.forEach((n, i) => {
    const d = abstandZurNische(n, ort);
    if (d < besteD) {
      beste = i;
      besteD = d;
    }
  });
  return beste;
}

/** Faktor aufs Marschtempo draußen nach dem Zustand. */
export function kiTempo(e: EnemyEntity): number {
  if (e.drinnen) {
    return 1;
  }
  switch (e.ki) {
    case "schlurfen":
      return SCHLURF_TEMPO;
    case "jagen":
      return jagdTempo(e.wesen);
    default:
      return 1;
  }
}

function merke(e: EnemyEntity, ort: Vec3): void {
  e.faehrte = { x: ort.x, y: ort.y, z: ort.z };
  e.gedaechtnis = GEDAECHTNIS_S * e.wesen.aggression;
}

/** Zählt das Stehenbleiben herunter; `true`, solange er noch steht. */
function steht(e: EnemyEntity, dt: number): boolean {
  if (e.pauseRest <= 0) {
    return false;
  }
  e.pauseRest = e.pauseRest - dt <= 1e-9 ? 0 : e.pauseRest - dt;
  return true;
}

/** HL-90: Ein Schuss lässt ihn kurz stocken und zur Quelle schauen. */
function stutzen(e: EnemyEntity, ort: Vec3, zufall: () => number): void {
  const dx = ort.x - e.pos.x;
  const dz = ort.z - e.pos.z;
  const d = Math.hypot(dx, dz);
  if (d > 1e-6) {
    e.blick = { x: dx / d, z: dz / d };
  }
  e.pauseRest = STUTZEN_MIN_S + (STUTZEN_MAX_S - STUTZEN_MIN_S) * zufall();
}

/** Ab und zu stehen bleiben und sich umdrehen (nur im Anmarsch). */
function schlurfPause(e: EnemyEntity, zufall: () => number, dt: number) {
  if (steht(e, dt)) {
    return;
  }
  if (e.zustand !== "anmarsch") {
    return;
  }
  if (zufall() < SCHLURF_PAUSE_JE_S * dt) {
    e.pauseRest =
      SCHLURF_PAUSE_MIN_S +
      (SCHLURF_PAUSE_MAX_S - SCHLURF_PAUSE_MIN_S) * zufall();
    const winkel = 2 * Math.PI * zufall();
    e.blick = { x: Math.cos(winkel), z: Math.sin(winkel) };
  }
}

/**
 * Vor-Durchlauf für die Toten draußen. Sieht oder riecht einer den Spieler,
 * jagt er, geht zur Nische am Spieler und ruft die anderen in `RUF_M` mit.
 * Hört er nur etwas, wird er aufmerksam: volles Tempo, keine Schlurf-Pausen.
 * Ein Schuss lässt ihn kurz stocken und lockt ihn zum Grabenteil dort (HL-90);
 * dabei bleibt er auch nach dem Gedächtnis. Sture Trupps und leise Geräusche:
 * nur aus der Nähe (HL-49). Wer gejagt hat und die Spur verliert, schlurft zum
 * Grabenteil vor ihm.
 */
export function denkeDraussen(
  enemies: readonly EnemyEntity[],
  spieler: Vec3,
  spielerLebt: boolean,
  world: CollisionWorld,
  k: KiKontext,
  dt: number,
): void {
  const rufer: EnemyEntity[] = [];
  for (const e of enemies) {
    if (!draussen(e)) {
      continue;
    }
    const b = spielerLebt
      ? bemerkt(e.pos, e.blick, spieler, world, k.wahrnehmung, e.wesen)
      : null;
    if (b) {
      const spuertIhn = b.art !== "laerm";
      if (spuertIhn) {
        e.pauseRest = 0;
      } else if (e.ki === "schlurfen") {
        e.pauseRest = 0; // keine alte Schlurf-Pause mitnehmen
        if (b.schuss === true && e.zustand === "anmarsch") {
          stutzen(e, b.ort, k.zufall);
        }
      }
      if (spuertIhn && e.ki !== "jagen") {
        rufer.push(e);
      }
      if (spuertIhn || e.ki !== "jagen") {
        merke(e, b.ort);
        if (spuertIhn && k.imFeld?.(b.ort)) {
          e.gedaechtnis = Math.max(e.gedaechtnis, STREIF_SPUR_S);
        }
        // Aus der Nähe kommt jeder zum Geräusch (HL-49), von weiter weg nur
        // zu einem Schuss und nur, wer sich locken lässt (HL-90).
        if (
          !spuertIhn &&
          (b.anteil <= HOER_KOMMT_ANTEIL ||
            (b.schuss === true && lockbar(e, k.nischen))) &&
          e.zustand === "anmarsch" &&
          k.nischen.length > 0
        ) {
          e.nische = naechsteNische(k.nischen, b.ort);
        }
      } else {
        // Jagt schon: ein Geräusch frischt nur das Gedächtnis auf.
        e.gedaechtnis = GEDAECHTNIS_S * e.wesen.aggression;
      }
      e.ki = spuertIhn || e.ki === "jagen" ? "jagen" : "aufmerksam";
    } else if (e.ki !== "schlurfen") {
      e.gedaechtnis = Math.max(0, e.gedaechtnis - dt);
      if (
        e.faehrte &&
        k.imFeld?.(e.faehrte) &&
        Math.hypot(e.faehrte.x - e.pos.x, e.faehrte.z - e.pos.z) < 1
      ) {
        e.gedaechtnis = 0; // angekommen, niemand mehr da
      }
      if (e.gedaechtnis === 0 || !spielerLebt) {
        const hatGejagt = e.ki === "jagen";
        e.ki = "schlurfen";
        e.faehrte = null;
        e.gedaechtnis = 0;
        // HL-49: Spur verloren, von hier aus weiter zum nächsten Grabenteil
        // (nur im Anmarsch; ohne Nischen bleibt es bei −1). Wer nur etwas
        // gehört hat, bleibt bei seinem Ziel (HL-90).
        if (hatGejagt && e.zustand === "anmarsch" && k.nischen.length > 0) {
          e.nische = naechsteNische(k.nischen, e.pos);
        }
      }
    }
    if (e.ki === "schlurfen") {
      schlurfPause(e, k.zufall, dt);
    } else {
      steht(e, dt);
    }
  }
  for (const r of rufer) {
    for (const o of enemies) {
      if (o === r || !draussen(o) || o.ki === "jagen" || !r.faehrte) {
        continue;
      }
      if (Math.hypot(o.pos.x - r.pos.x, o.pos.z - r.pos.z) <= RUF_M) {
        o.ki = "jagen";
        merke(o, r.faehrte);
        o.pauseRest = 0;
      }
    }
  }
  if (k.nischen.length === 0) {
    return;
  }
  // Wer jagt, geht zum Grabenteil an der Fährte. Wer nur etwas gehört hat,
  // wurde oben schon umgelenkt, falls er nah genug war (HL-49).
  for (const e of enemies) {
    if (
      draussen(e) &&
      e.zustand === "anmarsch" &&
      e.ki === "jagen" &&
      e.faehrte
    ) {
      e.nische = naechsteNische(k.nischen, e.faehrte);
    }
  }
}

/**
 * Zustand fürs Anzeigen nach dem Bewegen: An der Brüstung und beim Klettern
 * belagert er. Im Graben belagert er, solange er den Spieler jagt, sonst
 * sucht er (aufmerksam).
 */
export function kiNachBewegung(e: EnemyEntity, jagtImGraben: boolean): void {
  if (e.zustand === "tot") {
    return;
  }
  if (e.drinnen) {
    e.ki = jagtImGraben ? "belagern" : "aufmerksam";
  } else if (e.zustand === "an_bruestung" || e.zustand === "klettern") {
    e.ki = "belagern";
  }
}
