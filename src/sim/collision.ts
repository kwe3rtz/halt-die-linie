// Gameplay-Kollision: statische, achsenparallele Quader (AABB) und die
// Auflösung einer Spieler-„Kapsel" (senkrechter Zylinder) dagegen.
//
// Bewusst simpel gehalten (TECHNIK.md: portabler Kollisionscode in der Sim,
// keine Physik-Engine). Achsenweise Auflösung: erst X, dann Z, dann die
// Schwerkraft-Achse Y — das ist stabil genug für Boxen-Geometrie und liefert
// nebenbei den Bodenkontakt.
import type { Vec3 } from "./math";

/**
 * Oberflächen-Material einer `LevelBox` (AP6-01c, Graben-Look). **Reine
 * Durchreiche** — die Sim/Kollision liest das Feld nie, nur der Renderer
 * (`src/render`) wählt danach ein flaches `StandardMaterial`. `erde` bzw. ein
 * fehlendes Feld heißt „heutiges Verhalten" (Zonen-Ton / Greybox-Fallback).
 * Echte Texturen sind ein späterer Schritt (KONZEPT.md §9.10).
 */
export type Oberflaeche =
  | "erde"
  | "holz"
  | "sandsack"
  | "wellblech"
  | "flechtwerk"
  | "laufrost"
  | "beton";

/** Ein Level-Baustein als reine Daten — kein Babylon-Typ. */
export interface LevelBox {
  /** Mittelpunkt in Weltkoordinaten. */
  center: Vec3;
  /** Volle Kantenlänge je Achse. */
  size: Vec3;
  /**
   * Oberflächen-Material (AP6-01c) — nur der Renderer wertet es aus, die Sim
   * ignoriert es. Ungesetzt = heutiges Verhalten.
   */
  oberflaeche?: Oberflaeche;
  /**
   * Optionales Etikett (frei wählbarer String). Getaggte Boxen kann die Sim
   * zur Laufzeit ab-/anschalten (`setKolliderAktiv`, AP4-06). Der Renderer
   * hält sie als Einzel-Meshes. Der Grabenabschnitt nutzt das seit HL-06
   * nicht mehr (keine Breschen).
   */
  tag?: string;
  /**
   * Nur Kollision, kein Mesh (AP5-03): die Kartengrenze sperrt die Bewegung,
   * bleibt aber unsichtbar — der Renderer baut kein Mesh, und Hitscan wie
   * Sichtlinie gehen hindurch (was man nicht sieht, hält keine Kugel auf).
   */
  unsichtbar?: boolean;
  /**
   * Nur Mesh, keine Kollision (AP6-01d) — das Gegenstück zu `unsichtbar`.
   * Die Verkleidungs-Formdetails (Pfosten, Bohlen-Kurse, Sandsäcke, Laufrost-
   * Querstege, Laterne) stehen ein paar Zentimeter vor der Grabenwand; als
   * Kollider ließen sie den Spieler beim Entlanglaufen an jeder Kante hängen
   * (AP6-01c-Spieltest). `createCollisionWorld` filtert sie deshalb heraus —
   * der Kollider ist die bündig dahinter gesetzte Erd-Basiswand. **Reine
   * Daten-Durchreiche, keine Sim-Logik.**
   */
  nurRender?: boolean;
}

export interface LevelData {
  /** Statische Kollisions- und Render-Geometrie. */
  boxes: readonly LevelBox[];
  /** Mögliche Startpositionen (Fußpunkt des Spielers). */
  spawnPoints: readonly Vec3[];
  /**
   * Mögliche Gegner-Startpositionen (Wave-Director). Fehlt sie, fällt die Sim
   * auf `spawnPoints` zurück.
   */
  enemySpawnPoints?: readonly Vec3[];
  /** HL-40: Spawnplätze an den Flanken (ab Etappe 3 selten). Fehlt: keine. */
  flankenSpawnPoints?: readonly Vec3[];
}

/** Achsenparalleler Kasten über Min/Max-Ecken. */
export interface Aabb {
  minX: number;
  minY: number;
  minZ: number;
  maxX: number;
  maxY: number;
  maxZ: number;
}

export interface CollisionWorld {
  readonly boxes: readonly Aabb[];
  /** Etikett je Box, parallel zu `boxes` (`undefined` ohne Tag). */
  readonly tags: readonly (string | undefined)[];
  /**
   * Aktiv-Flag je Box, parallel zu `boxes`. Inaktive Boxen sind für Bewegung,
   * Hitscan und Sichtlinie nicht vorhanden. Nur über `setKolliderAktiv` ändern.
   */
  readonly aktiv: boolean[];
  /**
   * Unsichtbar-Flag je Box, parallel zu `boxes` (AP5-03): sperrt nur die
   * Bewegung, nicht den Strahl (`raycast` / `sichtlinie`).
   */
  readonly unsichtbar: readonly boolean[];
}

/** Wie hoch eine Kante sein darf, damit der Spieler sie hochsteigt statt anzustoßen. */
export const STEP_HEIGHT = 0.5;

const GRAVITY = -22;

export function aabbFromBox(box: LevelBox): Aabb {
  const hx = box.size.x / 2;
  const hy = box.size.y / 2;
  const hz = box.size.z / 2;
  return {
    minX: box.center.x - hx,
    minY: box.center.y - hy,
    minZ: box.center.z - hz,
    maxX: box.center.x + hx,
    maxY: box.center.y + hy,
    maxZ: box.center.z + hz,
  };
}

export function createCollisionWorld(level: LevelData): CollisionWorld {
  // `nurRender`-Boxen (Verkleidungs-Formdetail, AP6-01d) sind reine Optik und
  // kommen gar nicht erst in die Kollisionswelt — sie sparen damit auch jeden
  // Tick Arbeit in `moveCapsule`/`raycast`.
  const koerper = level.boxes.filter((b) => b.nurRender !== true);
  return {
    boxes: koerper.map(aabbFromBox),
    tags: koerper.map((b) => b.tag),
    aktiv: koerper.map(() => true),
    unsichtbar: koerper.map((b) => b.unsichtbar === true),
  };
}

/**
 * Schaltet alle Boxen mit dem Etikett `tag` an oder ab. Liefert die Anzahl
 * der betroffenen Boxen (0 = Tag unbekannt). Mutiert `world.aktiv` — die
 * einzige veränderliche Stelle der Kollisionswelt (AP4-06, Bresche = Loch).
 */
export function setKolliderAktiv(
  world: CollisionWorld,
  tag: string,
  aktiv: boolean,
): number {
  let n = 0;
  for (let i = 0; i < world.tags.length; i += 1) {
    if (world.tags[i] === tag) {
      world.aktiv[i] = aktiv;
      n += 1;
    }
  }
  return n;
}

/**
 * Kontakt-Toleranz in Metern: Durchdringungen unterhalb dieser Tiefe gelten
 * als Berührung, nicht als Kollision. Nötig, weil das Herausdrücken an eine
 * Boxfläche (`box.minX - radius`) in Gleitkomma nicht immer wieder exakt auf
 * der Fläche landet — z. B. 1,8 − 0,35 + 0,35 = 1,8000000000000003. Ohne die
 * Toleranz „steckte" die Kapsel danach 2e-16 m in der Wand, und die nächste
 * Achse löste diesen Rest als echte Kollision auf (AP5-01, Verbindungsgraben-
 * Wände bei x = ±1,8).
 */
const KONTAKT_EPS = 1e-6;

function capsuleAabb(pos: Vec3, radius: number, height: number): Aabb {
  return {
    minX: pos.x - radius,
    minY: pos.y,
    minZ: pos.z - radius,
    maxX: pos.x + radius,
    maxY: pos.y + height,
    maxZ: pos.z + radius,
  };
}

function overlaps(a: Aabb, b: Aabb): boolean {
  return (
    a.minX < b.maxX - KONTAKT_EPS &&
    a.maxX > b.minX + KONTAKT_EPS &&
    a.minY < b.maxY - KONTAKT_EPS &&
    a.maxY > b.minY + KONTAKT_EPS &&
    a.minZ < b.maxZ - KONTAKT_EPS &&
    a.maxZ > b.minZ + KONTAKT_EPS
  );
}

/** Durchdringungstiefe zweier überlappender Intervalle (die flachere Seite). */
function tiefe(aMin: number, aMax: number, bMin: number, bMax: number): number {
  return Math.min(aMax - bMin, bMax - aMin);
}

/** Kantenlänge einer Rasterzelle (m) für die Vorauswahl der Boxen. */
const ZELLE = 4;

/**
 * Raster über die Boxen (Index-Listen je Zelle, aufsteigend). Nur ein Filter:
 * Es ändert kein Ergebnis, spart aber fast alle Vergleiche. Einmal je Welt.
 */
interface Raster {
  x0: number;
  z0: number;
  nx: number;
  nz: number;
  zellen: number[][];
}
const raster = new WeakMap<CollisionWorld, Raster>();

function rasterVon(world: CollisionWorld): Raster {
  const da = raster.get(world);
  if (da) return da;
  let x0 = 0;
  let z0 = 0;
  let x1 = 0;
  let z1 = 0;
  for (const b of world.boxes) {
    x0 = Math.min(x0, b.minX);
    z0 = Math.min(z0, b.minZ);
    x1 = Math.max(x1, b.maxX);
    z1 = Math.max(z1, b.maxZ);
  }
  // Das Umland reicht hunderte Meter weit; außerhalb zählt die Randzelle.
  x0 = Math.max(x0, -RASTER_WEITE);
  z0 = Math.max(z0, -RASTER_WEITE);
  x1 = Math.min(x1, RASTER_WEITE);
  z1 = Math.min(z1, RASTER_WEITE);
  const nx = Math.max(1, Math.ceil((x1 - x0) / ZELLE));
  const nz = Math.max(1, Math.ceil((z1 - z0) / ZELLE));
  const r: Raster = {
    x0,
    z0,
    nx,
    nz,
    zellen: Array.from({ length: nx * nz }, () => []),
  };
  world.boxes.forEach((b, i) => {
    for (let j = zelle(b.minZ, z0, nz); j <= zelle(b.maxZ, z0, nz); j += 1) {
      for (let k = zelle(b.minX, x0, nx); k <= zelle(b.maxX, x0, nx); k += 1) {
        r.zellen[j * nx + k]!.push(i);
      }
    }
  });
  raster.set(world, r);
  return r;
}
const RASTER_WEITE = 120;

function zelle(v: number, von: number, n: number): number {
  return Math.max(0, Math.min(n - 1, Math.floor((v - von) / ZELLE)));
}

/** Boxen, die ein Rechteck berühren können, in der Reihenfolge der Welt. */
function boxenBei(
  world: CollisionWorld,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
): readonly number[] {
  const r = rasterVon(world);
  const k0 = zelle(minX, r.x0, r.nx);
  const k1 = zelle(maxX, r.x0, r.nx);
  const j0 = zelle(minZ, r.z0, r.nz);
  const j1 = zelle(maxZ, r.z0, r.nz);
  if (k0 === k1 && j0 === j1) return r.zellen[j0 * r.nx + k0]!;
  const alle = new Set<number>();
  for (let j = j0; j <= j1; j += 1) {
    for (let k = k0; k <= k1; k += 1) {
      for (const i of r.zellen[j * r.nx + k]!) alle.add(i);
    }
  }
  return [...alle].sort((a, b) => a - b);
}

export interface MoveResult {
  pos: Vec3;
  vel: Vec3;
  onGround: boolean;
}

/**
 * Bewegt eine Kapsel (Fußpunkt `pos`, `radius`, `height`) um `vel * dt`,
 * wendet Schwerkraft an und löst die Durchdringung statischer Boxen auf.
 * Reine Funktion: Eingaben werden nicht mutiert.
 *
 * Grundsatz der achsenweisen Auflösung (AP5-01): **eine Achse löst nur auf,
 * was ihre eigene Bewegung verursacht haben kann** — höchstens `|Δ| +
 * KONTAKT_EPS` tief. Eine tiefere Überlappung stammt von einer anderen Achse
 * (oder ist ein Rundungsrest) und wird von dieser Achse übersprungen. Würde
 * sie trotzdem hier „gelöst", landete die Kapsel an der nächstgelegenen Fläche
 * der Box entlang dieser Achse — bei einer 33 m langen Grabenwand meterweit
 * entfernt (der Teleport-Bug). Damit ist jede Einzelauflösung von Haus aus auf
 * den Tick-Weg begrenzt; ein separates Clamping ist nicht nötig.
 *
 * Eine Kapsel, die *tief* in einer Box startet (Datenfehler — ein Spawn oder
 * Nav-Knoten im Kollider), wird darum nicht mehr herausgeschoben; dagegen
 * schützt der Begehbarkeits-Test (`navgraph-begehbarkeit.test.ts`).
 */
export function moveCapsule(
  world: CollisionWorld,
  pos: Vec3,
  vel: Vec3,
  radius: number,
  height: number,
  dt: number,
): MoveResult {
  const next: Vec3 = { x: pos.x, y: pos.y, z: pos.z };
  const v: Vec3 = { x: vel.x, y: vel.y, z: vel.z };

  // Weiter als der Tick-Weg kommt die Kapsel nicht (siehe oben).
  const wx = Math.abs(v.x * dt) + radius + 0.1;
  const wz = Math.abs(v.z * dt) + radius + 0.1;
  const nahe = boxenBei(world, pos.x - wx, pos.x + wx, pos.z - wz, pos.z + wz);

  // --- X-Achse ---
  const dx = v.x * dt;
  next.x += dx;
  const maxTiefeX = Math.abs(dx) + KONTAKT_EPS;
  for (const i of nahe) {
    const box = world.boxes[i];
    if (!box || !world.aktiv[i]) {
      continue;
    }
    const kapsel = capsuleAabb(next, radius, height);
    if (!overlaps(kapsel, box)) {
      continue;
    }
    const ledge = box.maxY - next.y;
    if (ledge <= 0) {
      continue; // Boden / Stufe abwärts — kein horizontales Hindernis
    }
    if (ledge <= STEP_HEIGHT) {
      next.y = box.maxY; // kleine Stufe: hochsteigen statt blockieren
      continue;
    }
    if (tiefe(kapsel.minX, kapsel.maxX, box.minX, box.maxX) > maxTiefeX) {
      continue; // nicht von dieser Achse verursacht — nicht entlang X lösen
    }
    const center = (box.minX + box.maxX) / 2;
    next.x = next.x < center ? box.minX - radius : box.maxX + radius;
    v.x = 0;
  }

  // --- Z-Achse ---
  const dz = v.z * dt;
  next.z += dz;
  const maxTiefeZ = Math.abs(dz) + KONTAKT_EPS;
  for (const i of nahe) {
    const box = world.boxes[i];
    if (!box || !world.aktiv[i]) {
      continue;
    }
    const kapsel = capsuleAabb(next, radius, height);
    if (!overlaps(kapsel, box)) {
      continue;
    }
    const ledge = box.maxY - next.y;
    if (ledge <= 0) {
      continue;
    }
    if (ledge <= STEP_HEIGHT) {
      next.y = box.maxY;
      continue;
    }
    if (tiefe(kapsel.minZ, kapsel.maxZ, box.minZ, box.maxZ) > maxTiefeZ) {
      continue; // nicht von dieser Achse verursacht — nicht entlang Z lösen
    }
    const center = (box.minZ + box.maxZ) / 2;
    next.z = next.z < center ? box.minZ - radius : box.maxZ + radius;
    v.z = 0;
  }

  // --- Y-Achse (Schwerkraft + Bodenkontakt) ---
  v.y += GRAVITY * dt;
  const dy = v.y * dt;
  next.y += dy;
  const maxTiefeY = Math.abs(dy) + KONTAKT_EPS;
  let onGround = false;
  for (const i of nahe) {
    const box = world.boxes[i];
    if (!box || !world.aktiv[i]) {
      continue;
    }
    const kapsel = capsuleAabb(next, radius, height);
    if (!overlaps(kapsel, box)) {
      continue;
    }
    const vonOben = box.maxY - next.y; // Fußpunkt unter der Oberseite
    const vonUnten = kapsel.maxY - box.minY; // Kopf über der Unterseite
    if (v.y > 0 && vonUnten <= maxTiefeY) {
      next.y = box.minY - height; // Kopf an einer echten Decke anstoßen
    } else if (vonOben <= maxTiefeY) {
      next.y = box.maxY; // auf der Oberseite landen
      onGround = true;
    } else {
      continue; // seitlicher Kontakt (Wand) — nicht Sache der Y-Achse
    }
    v.y = 0;
  }

  return { pos: next, vel: v, onGround };
}

/** Spielraum der Vorauswahl beim Strahl (Gleitkomma), m. */
const STRAHL_RAND = 1e-3;

export interface RayHit {
  /** Weltpunkt des Treffers. */
  punkt: Vec3;
  /** Entfernung vom Ursprung entlang der (normalisierten) Richtung. */
  distanz: number;
}

/**
 * Grobe Sichtlinie zwischen zwei Weltpunkten: `true`, wenn kein statischer
 * Quader dazwischen liegt (AP4-02: Gegner sieht Spieler). Reine Funktion.
 */
export function sichtlinie(
  world: CollisionWorld,
  von: Vec3,
  nach: Vec3,
): boolean {
  const dx = nach.x - von.x;
  const dy = nach.y - von.y;
  const dz = nach.z - von.z;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < 1e-6) {
    return true;
  }
  const hit = raycast(
    world,
    von,
    { x: dx / dist, y: dy / dist, z: dz / dist },
    dist,
  );
  return hit === undefined || hit.distanz >= dist - 0.05;
}

/**
 * Hitscan: nächster Schnittpunkt eines Strahls mit den statischen AABBs.
 * `richtung` muss normalisiert sein. Liefert `undefined`, wenn innerhalb von
 * `maxDistanz` nichts getroffen wird. Slab-Verfahren pro Box; Strahlen, die
 * innerhalb einer Box starten, werden ignoriert (Eintritts-`t` < 0).
 * Unsichtbare Kollider (Kartengrenze, AP5-03) zählen nicht.
 */
export function raycast(
  world: CollisionWorld,
  origin: Vec3,
  richtung: Vec3,
  maxDistanz: number,
  endeEinschliessen = false,
): RayHit | undefined {
  let nearest = maxDistanz;
  let hit = false;

  const endeX = origin.x + richtung.x * maxDistanz;
  const endeZ = origin.z + richtung.z * maxDistanz;
  const minX = Math.min(origin.x, endeX) - STRAHL_RAND;
  const maxX = Math.max(origin.x, endeX) + STRAHL_RAND;
  const minZ = Math.min(origin.z, endeZ) - STRAHL_RAND;
  const maxZ = Math.max(origin.z, endeZ) + STRAHL_RAND;

  for (let i = 0; i < world.boxes.length; i += 1) {
    const box = world.boxes[i];
    if (
      !box ||
      box.minX > maxX ||
      box.maxX < minX ||
      box.minZ > maxZ ||
      box.maxZ < minZ ||
      !world.aktiv[i] ||
      world.unsichtbar[i]
    ) {
      continue;
    }
    let tNear = 0;
    let tFar = maxDistanz;
    let miss = false;
    for (let achse = 0; achse < 3; achse += 1) {
      const o = achse === 0 ? origin.x : achse === 1 ? origin.y : origin.z;
      const d =
        achse === 0 ? richtung.x : achse === 1 ? richtung.y : richtung.z;
      const lo = achse === 0 ? box.minX : achse === 1 ? box.minY : box.minZ;
      const hi = achse === 0 ? box.maxX : achse === 1 ? box.maxY : box.maxZ;
      if (Math.abs(d) < 1e-9) {
        if (o < lo || o > hi) {
          miss = true;
          break;
        }
        continue;
      }
      let t1 = (lo - o) / d;
      let t2 = (hi - o) / d;
      if (t1 > t2) {
        [t1, t2] = [t2, t1];
      }
      tNear = Math.max(tNear, t1);
      tFar = Math.min(tFar, t2);
      if (tNear > tFar) {
        miss = true;
        break;
      }
    }

    if (
      miss ||
      tNear <= 0 ||
      tNear > nearest ||
      (tNear === nearest && (!endeEinschliessen || hit))
    ) {
      continue;
    }
    nearest = tNear;
    hit = true;
  }

  if (!hit) {
    return undefined;
  }
  return {
    punkt: {
      x: origin.x + richtung.x * nearest,
      y: origin.y + richtung.y * nearest,
      z: origin.z + richtung.z * nearest,
    },
    distanz: nearest,
  };
}

/**
 * Hitscan gegen einen stehenden Zylinder (Näherung für eine Gegner-Kapsel:
 * Achse senkrecht, `feet` = Fußpunkt, Höhe `height`, Radius `radius`).
 * Liefert die Trefferdistanz `t` oder `undefined`. `richtung` muss normalisiert
 * sein. Trichter durch die Deckflächen wird nicht behandelt (für Schüsse auf
 * Augenhöhe irrelevant).
 */
export function raycastCylinder(
  origin: Vec3,
  richtung: Vec3,
  feet: Vec3,
  radius: number,
  height: number,
  maxDistanz: number,
  abfall?: (distanz: number) => number,
): number | undefined {
  const ox = origin.x - feet.x;
  const oz = origin.z - feet.z;
  const a = richtung.x * richtung.x + richtung.z * richtung.z;
  const c = ox * ox + oz * oz - radius * radius;

  let t: number;
  if (a < 1e-9) {
    // Strahl läuft senkrecht — nur ein Treffer, wenn er in der Säule startet.
    if (c > 0) {
      return undefined;
    }
    t = 0;
  } else {
    const b = 2 * (ox * richtung.x + oz * richtung.z);
    const disc = b * b - 4 * a * c;
    if (disc < 0) {
      return undefined;
    }
    const sq = Math.sqrt(disc);
    const tEnter = (-b - sq) / (2 * a);
    const tExit = (-b + sq) / (2 * a);
    if (tEnter >= 0) {
      t = tEnter;
    } else if (tExit >= 0) {
      t = tExit;
    } else {
      return undefined;
    }
  }

  if (t > maxDistanz) {
    return undefined;
  }
  const y = origin.y + richtung.y * t - (abfall?.(t) ?? 0);
  if (y < feet.y || y > feet.y + height) {
    return undefined;
  }
  return t;
}
