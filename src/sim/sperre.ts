// Selbst gebaute Sperre im Graben (#138, design.md §20): Spanischer Reiter
// bzw. Sandsack-Sperre. B halten zeigt den Platz vor dem Spieler; wer 3 s
// stillsteht, baut sie. Einmal je Etappe, ab Etappe 2. Die Toten im Graben
// werden davor langsamer, bleiben an ihr hängen und schlagen sie kaputt; wer
// kann, geht außen herum (etwa durch eine Nische). Am Ende der Etappe ist sie
// weg. Der Spieler steigt hinüber, Schüsse gehen hindurch (Setzungen).
// Rein und deterministisch, ohne Zufall.
import { raycast, type Aabb, type CollisionWorld } from "./collision";
import type { Vec3 } from "./math";
import {
  SPERRE_AB_ETAPPE,
  SPERRE_ABSTAND_M,
  SPERRE_BAU_S,
  SPERRE_BREITE_MAX_M,
  SPERRE_BREITE_MIN_M,
  SPERRE_HOEHE_M,
  SPERRE_HP,
  SPERRE_PRUEF_HOEHE_M,
  SPERRE_TIEFE_M,
} from "../data/sperre";

export interface Sperre {
  box: Aabb;
  hp: number;
  maxHp: number;
}

export interface SperrenZustand {
  /** Die stehende Sperre oder `null`. */
  steht: Sperre | null;
  /** In dieser Etappe darf noch eine gebaut werden. */
  verfuegbar: boolean;
  /** Sekunden, die B schon gehalten wird (0..`SPERRE_BAU_S`). */
  bau: number;
  /** Platz der Vorschau, solange B gehalten wird; sonst `null`. */
  vorschau: Aabb | null;
  /** Passt die Sperre dort hin? */
  vorschauOk: boolean;
}

export function createSperrenZustand(etappe: number): SperrenZustand {
  return {
    steht: null,
    verfuegbar: etappe >= SPERRE_AB_ETAPPE,
    bau: 0,
    vorschau: null,
    vorschauOk: false,
  };
}

/** Neue Etappe: alte Sperre weg, ab Etappe 2 wieder eine frei. */
export function sperreNeueEtappe(z: SperrenZustand, etappe: number): void {
  Object.assign(z, createSperrenZustand(etappe));
}

/** Etappe vorbei (Stopp, Tod, Übergang): die Sperre verschwindet. */
export function sperreWeg(z: SperrenZustand): void {
  z.steht = null;
  z.bau = 0;
  z.vorschau = null;
  z.vorschauOk = false;
}

function ueberlappt(a: Aabb, b: Aabb): boolean {
  return (
    a.minX < b.maxX &&
    a.maxX > b.minX &&
    a.minY < b.maxY &&
    a.maxY > b.minY &&
    a.minZ < b.maxZ &&
    a.maxZ > b.minZ
  );
}

/**
 * Platz der Sperre vor dem Spieler (`fuss` = Fußpunkt, `yaw` = Blick).
 * Achsparallel: quer zur Hauptrichtung des Blicks, so breit, wie der Graben
 * es zulässt (Wände links und rechts per Strahl, höchstens
 * `SPERRE_BREITE_MAX_M`). `ok` = mindestens `SPERRE_BREITE_MIN_M` breit und
 * kein Toter steht im Weg.
 */
export function sperrenPlatz(
  fuss: Vec3,
  yaw: number,
  world: CollisionWorld,
  hindernisse: readonly { pos: Vec3; radius: number }[] = [],
): { box: Aabb; ok: boolean } {
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const entlangX = Math.abs(fx) >= Math.abs(fz);
  // Vorwärts auf die Hauptachse gerundet, quer dazu die Breite.
  const vor = entlangX
    ? { x: Math.sign(fx), z: 0 }
    : { x: 0, z: Math.sign(fz) || 1 };
  const quer = { x: -vor.z, y: 0, z: vor.x };
  const mitte = {
    x: fuss.x + vor.x * SPERRE_ABSTAND_M,
    y: fuss.y + SPERRE_PRUEF_HOEHE_M,
    z: fuss.z + vor.z * SPERRE_ABSTAND_M,
  };
  const halb = SPERRE_BREITE_MAX_M / 2;
  const weit = (s: number): number =>
    raycast(world, mitte, { x: quer.x * s, y: 0, z: quer.z * s }, halb)
      ?.distanz ?? halb;
  const links = weit(1);
  const rechts = weit(-1);
  // Mitte zwischen den Wänden.
  const versatz = (links - rechts) / 2;
  const breite = links + rechts;
  const cx = mitte.x + quer.x * versatz;
  const cz = mitte.z + quer.z * versatz;
  const hx = (entlangX ? SPERRE_TIEFE_M : breite) / 2;
  const hz = (entlangX ? breite : SPERRE_TIEFE_M) / 2;
  const box: Aabb = {
    minX: cx - hx,
    maxX: cx + hx,
    minY: fuss.y,
    maxY: fuss.y + SPERRE_HOEHE_M,
    minZ: cz - hz,
    maxZ: cz + hz,
  };
  // Die Mitte selbst darf nicht in einer Wand liegen.
  const inWand = world.boxes.some(
    (b, i) =>
      world.aktiv[i] === true &&
      world.unsichtbar[i] !== true &&
      ueberlappt(b, {
        minX: mitte.x - 0.05,
        maxX: mitte.x + 0.05,
        minY: mitte.y - 0.05,
        maxY: mitte.y + 0.05,
        minZ: mitte.z - 0.05,
        maxZ: mitte.z + 0.05,
      }),
  );
  const imWeg = hindernisse.some((h) => beruehrt(box, h.pos, h.radius));
  return { box, ok: !inWand && breite >= SPERRE_BREITE_MIN_M && !imWeg };
}

/**
 * Ein Tick Bauen. `halten`: B gedrückt; `darf`: lebendig, am Boden, in der
 * Etappe. Bewegt sich der Spieler oder passt der Platz nicht, beginnt es von
 * vorn. Liefert `true`, wenn die Sperre in diesem Tick fertig wurde.
 */
export function baueSperre(
  z: SperrenZustand,
  halten: boolean,
  darf: boolean,
  bewegt: boolean,
  platz: { box: Aabb; ok: boolean } | null,
  dt: number,
): boolean {
  if (!halten || !darf || !z.verfuegbar || z.steht !== null || !platz) {
    z.bau = 0;
    z.vorschau = null;
    z.vorschauOk = false;
    return false;
  }
  z.vorschau = platz.box;
  z.vorschauOk = platz.ok;
  if (bewegt || !platz.ok) {
    z.bau = 0;
    return false;
  }
  z.bau += dt;
  if (z.bau + 1e-9 < SPERRE_BAU_S) {
    return false;
  }
  z.steht = { box: { ...platz.box }, hp: SPERRE_HP, maxHp: SPERRE_HP };
  z.verfuegbar = false;
  z.bau = 0;
  z.vorschau = null;
  z.vorschauOk = false;
  return true;
}

/** Berührt ein Kreis (Fußpunkt, Radius, waagerecht) die Sperre? */
export function beruehrt(box: Aabb, pos: Vec3, radius: number): boolean {
  const nx = Math.max(box.minX, Math.min(pos.x, box.maxX));
  const nz = Math.max(box.minZ, Math.min(pos.z, box.maxZ));
  return (
    Math.hypot(pos.x - nx, pos.z - nz) < radius &&
    pos.y < box.maxY &&
    pos.y + 0.1 > box.minY - 0.5
  );
}

/** Waagerechter Abstand eines Punkts zur Sperre (0 = drin). */
export function abstandZurSperre(box: Aabb, pos: Vec3): number {
  const dx = Math.max(box.minX - pos.x, 0, pos.x - box.maxX);
  const dz = Math.max(box.minZ - pos.z, 0, pos.z - box.maxZ);
  return Math.hypot(dx, dz);
}

/** Schaden auf die Sperre; bei 0 fällt sie. Liefert `true`, wenn sie fiel. */
export function schadeSperre(z: SperrenZustand, menge: number): boolean {
  if (!z.steht) return false;
  z.steht.hp = Math.max(0, z.steht.hp - menge);
  if (z.steht.hp === 0) {
    z.steht = null;
    return true;
  }
  return false;
}
