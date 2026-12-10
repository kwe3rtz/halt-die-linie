// Durchlauf-Test für einen langen, geraden Laufgraben (AP5-01): eine
// Spielerkapsel läuft ihn mehrfach in beide Richtungen ab — mittig, an beiden
// Wänden schleifend (seitlicher Druck), im Zickzack, gehend, sprintend,
// springend. Pro Tick darf sich die Kapsel höchstens so weit bewegen, wie ihr
// Tempo × dt erlaubt; alles darüber ist ein „Teleport".
//
// Hintergrund (Spieltest 2026-09-04): beim Wandkontakt schleuderte
// `moveCapsule` die Kapsel in einem Tick an das Ende der langen Grabenwand. Der
// X-Push auf `box.minX − radius` ließ in Gleitkomma einen Rest von 2e-16 m
// Durchdringung stehen, und die Z-Achse „löste" diesen Rest an der nächsten
// Z-Fläche der Wand — bis zu 16,5 m entfernt. Die Gegenprobe unten trifft
// genau diesen Zustand. Der Fix sitzt in `collision.ts` (KONTAKT_EPS +
// achsenweise Tiefengrenze), nicht in der Sektorgeometrie.
//
// HL-02: der Sektor hat keinen Express-Laufgraben mehr (das Verbindungsgraben-
// Netz ist weg). Die Gegenprobe läuft deshalb auf einem **eigenen Testgraben**
// mit denselben Maßen: 2,0 m lichte Weite, ~49 m Wand am Stück ohne Port —
// gebaut mit demselben Baukasten (`grabenWand`, `laufrost`) wie der Abschnitt.
// Die frühere Spieler-Sim-Variante (durch `createSim` auf dem echten Sektor)
// entfällt mit dem Express-Laufgraben.
import { describe, expect, it } from "vitest";
import {
  createCollisionWorld,
  moveCapsule,
  STEP_HEIGHT,
  type CollisionWorld,
} from "./collision";
import type { Vec3 } from "./math";
import {
  bodenPlatten,
  grabenWand,
  laufrost,
  GRABEN_SOHLE,
  OBERFLAECHE,
} from "../data/module";

const DT = 1 / 60;
/** Spielerkapsel — `PLAYER_RADIUS` / `PLAYER_HEIGHT` in `index.ts` (nicht exportiert). */
const RADIUS = 0.35;
const HEIGHT = 1.8;
/** `WALK_SPEED` / `SPRINT_SPEED` / `JUMP_SPEED` in `index.ts`. */
const GEHEN = 4.5;
const SPRINT = 7.0;
const SPRUNG = 7.2;
/** Rundungsspielraum auf die Plausibilitätsgrenze. */
const TOLERANZ = 1e-3;
/** Zeitbudget je Durchlauf (~47 m mit Seitendruck bei Gehtempo ≈ 14 s). */
const MAX_SEKUNDEN = 60;

// Testgraben (Maße des früheren Express-Laufgrabens): Laufrost-Oberkante
// −2,66, lichte Breite x ∈ [−1,0, 1,0], Wände z −33,8 … 15,6 ohne
// Unterbrechung, an beiden Enden offen in einen breiten Graben.
const SOHLE = -2.66;
const WAND_INNEN = 1.0;
/** Start-/Zielpunkte: Nord- bzw. Südende des Korridors. */
const NORD_Z = 14;
const SUED_Z = -33;
/** Der durchgehende Korridor reicht z −33,8 … 15,6 (die ganze Länge). */
const KORRIDOR_SUED = -33.3;
const KORRIDOR_NORD = 15.1;
const imKorridor = (z: number): boolean =>
  z > KORRIDOR_SUED && z < KORRIDOR_NORD;

/** Der Testgraben als eigene Kollisionswelt. */
function testgraben(): CollisionWorld {
  const wand = (x: number, n: number) =>
    grabenWand({
      a: { x, z: -33.8 },
      b: { x, z: 15.6 },
      normale: { x: n, z: 0 },
      krone: OBERFLAECHE + 0.25,
      dicke: 1.2,
    });
  return createCollisionWorld({
    boxes: [
      // Durchgehender Auffangboden auf Sohlen-Höhe + Laufrost im Korridor.
      ...bodenPlatten(
        { minX: -10, maxX: 10, minZ: -45, maxZ: 25 },
        [],
        GRABEN_SOHLE - 0.8,
        GRABEN_SOHLE,
      ),
      ...laufrost({ minX: -10, maxX: 10, minZ: -45, maxZ: 25 }),
      ...wand(-WAND_INNEN, 1),
      ...wand(WAND_INNEN, -1),
    ],
    spawnPoints: [{ x: 0, y: SOHLE, z: 0 }],
  });
}

interface Durchlauf {
  /** Seitendruck −1 (Westwand) … +1 (Ostwand), fest oder zeitabhängig. */
  seite: number | ((sekunden: number) => number);
  tempo: number;
  /** Sprung-Intervall in Sekunden (0 = nie). */
  sprung?: number;
}

interface Ergebnis {
  fehler: string[];
  angekommen: boolean;
  ticks: number;
}

/**
 * Läuft von z = `von` nach z = `nach` (x startet mittig) und prüft je Tick
 * die Plausibilitätsgrenze — horizontal der eigene Weg (|v| · dt), vertikal
 * eine Stufe — sowie im Korridor, dass die Kapsel weder durch die Wand
 * (|x| > lichte Breite − Radius) noch auf die Wand / das Feld gerät. Ein
 * Sprung von der Sohle (−2,66) erreicht höchstens y ≈ −1,48 (Apex 1,18 m).
 */
function laufe(
  world: CollisionWorld,
  von: number,
  nach: number,
  opt: Durchlauf,
): Ergebnis {
  let pos: Vec3 = { x: 0, y: SOHLE + 0.05, z: von };
  let vel: Vec3 = { x: 0, y: 0, z: 0 };
  let onGround = false;
  const fehler: string[] = [];
  const sprungTicks = opt.sprung ? Math.round(opt.sprung / DT) : 0;
  for (let t = 0; t < MAX_SEKUNDEN / DT; t += 1) {
    if (Math.abs(pos.z - nach) < 0.5) {
      return { fehler, angekommen: true, ticks: t };
    }
    const seite =
      typeof opt.seite === "function" ? opt.seite(t * DT) : opt.seite;
    // Wunschrichtung wie der Controller: quer + längs, auf 1 normiert.
    let wx = imKorridor(pos.z) ? seite : Math.max(-1, Math.min(1, -pos.x * 2)); // außen: zur Mittellinie
    let wz = Math.sign(nach - pos.z);
    const len = Math.hypot(wx, wz);
    if (len > 1) {
      wx /= len;
      wz /= len;
    }
    vel = { x: wx * opt.tempo, y: vel.y, z: wz * opt.tempo };
    if (
      sprungTicks > 0 &&
      onGround &&
      imKorridor(pos.z) &&
      t % sprungTicks === 0
    ) {
      vel.y = SPRUNG;
    }
    const r = moveCapsule(world, pos, vel, RADIUS, HEIGHT, DT);

    const dh = Math.hypot(r.pos.x - pos.x, r.pos.z - pos.z);
    const grenze = Math.hypot(vel.x, vel.z) * DT + TOLERANZ;
    const wo = `Tick ${t} bei (${pos.x.toFixed(2)}, ${pos.y.toFixed(2)}, ${pos.z.toFixed(2)})`;
    if (dh > grenze) {
      fehler.push(
        `${wo}: horizontaler Sprung ${dh.toFixed(3)} m (erlaubt ${grenze.toFixed(3)}) → (${r.pos.x.toFixed(2)}, ${r.pos.z.toFixed(2)})`,
      );
    }
    if (Math.abs(r.pos.y - pos.y) > STEP_HEIGHT + TOLERANZ) {
      fehler.push(
        `${wo}: vertikaler Sprung ${(r.pos.y - pos.y).toFixed(3)} m → y ${r.pos.y.toFixed(2)}`,
      );
    }
    const innen = imKorridor(r.pos.z);
    if (innen && Math.abs(r.pos.x) > WAND_INNEN - RADIUS + TOLERANZ) {
      fehler.push(`${wo}: durch die Wand → x ${r.pos.x.toFixed(3)}`);
    }
    if (innen && r.pos.y >= -1.3) {
      fehler.push(`${wo}: auf der Wand / dem Feld → y ${r.pos.y.toFixed(2)}`);
    }
    if (fehler.length >= 5) {
      break;
    }
    pos = r.pos;
    vel = r.vel;
    onGround = r.onGround;
  }
  return { fehler, angekommen: false, ticks: MAX_SEKUNDEN / DT };
}

describe("Verbindungsgraben — Durchlauf ohne Sprünge (AP5-01)", () => {
  const world = testgraben();
  const zickzack = (s: number): number =>
    Math.floor(s / 0.5) % 2 === 0 ? 1 : -1;

  const faelle: Array<[string, Durchlauf]> = [
    ["mittig, gehen", { seite: 0, tempo: GEHEN }],
    ["mittig, Sprint", { seite: 0, tempo: SPRINT }],
    ["an der Ostwand schleifend, gehen", { seite: 1, tempo: GEHEN }],
    ["an der Ostwand schleifend, Sprint", { seite: 1, tempo: SPRINT }],
    ["an der Westwand schleifend, gehen", { seite: -1, tempo: GEHEN }],
    ["an der Westwand schleifend, Sprint", { seite: -1, tempo: SPRINT }],
    ["leichter Seitendruck Ost, Sprint", { seite: 0.3, tempo: SPRINT }],
    [
      "Zickzack zwischen beiden Wänden, Sprint",
      { seite: zickzack, tempo: SPRINT },
    ],
    [
      "Ostwand schleifend mit Sprüngen",
      { seite: 1, tempo: GEHEN, sprung: 1.5 },
    ],
    [
      "Westwand schleifend mit Sprüngen, Sprint",
      { seite: -1, tempo: SPRINT, sprung: 1.0 },
    ],
  ];

  for (const [name, opt] of faelle) {
    it(`${name}: Nord → Süd → Nord`, () => {
      const hin = laufe(world, NORD_Z, SUED_Z, opt);
      expect(hin.fehler).toEqual([]);
      expect(
        hin.angekommen,
        `hin: nach ${hin.ticks} Ticks nicht angekommen`,
      ).toBe(true);
      const zurueck = laufe(world, SUED_Z, NORD_Z, opt);
      expect(zurueck.fehler).toEqual([]);
      expect(
        zurueck.angekommen,
        `zurück: nach ${zurueck.ticks} Ticks nicht angekommen`,
      ).toBe(true);
    });
  }

  it("stehend gegen jede Wand drücken: die Kapsel bleibt auf der Stelle", () => {
    for (const seite of [1, -1]) {
      let pos: Vec3 = { x: 0, y: SOHLE, z: -20 };
      let vel: Vec3 = { x: 0, y: 0, z: 0 };
      let kontakt: Vec3 | undefined;
      for (let t = 0; t < 120; t += 1) {
        vel = { x: seite * GEHEN, y: vel.y, z: 0 };
        const r = moveCapsule(world, pos, vel, RADIUS, HEIGHT, DT);
        expect(
          Math.hypot(r.pos.x - pos.x, r.pos.z - pos.z),
        ).toBeLessThanOrEqual(GEHEN * DT + TOLERANZ);
        pos = r.pos;
        vel = r.vel;
        if (kontakt) {
          expect(pos).toEqual(kontakt); // anliegend: keinerlei Drift
        } else if (r.vel.x === 0) {
          kontakt = pos;
        }
      }
      expect(kontakt).toBeDefined();
      expect(Math.abs(pos.x)).toBeCloseTo(WAND_INNEN - RADIUS, 6);
      expect(pos.z).toBe(-20);
      expect(pos.y).toBeCloseTo(SOHLE, 6);
    }
  });
});

describe("Verbindungsgraben — die Ursache (Gegenprobe, AP5-01)", () => {
  it("Gleitkomma: 1,8 − 0,35 + 0,35 ist nicht 1,8 — der X-Push ließ 2e-16 m Durchdringung stehen", () => {
    // Dokumentiert die Zahl, an der der Bug hing: Innenfläche der Ostwand des
    // AP5-01-Laufgrabens (x = 1,8) minus Spielerradius (0,35), zurückgerechnet
    // auf die Kapselkante. Bewusst als Konstante festgehalten — der Sektor darf
    // seine Grabenbreite ändern, die dokumentierte Ursache nicht.
    const AP5_01_WAND = 1.8;
    expect(AP5_01_WAND - RADIUS + RADIUS).toBeGreaterThan(AP5_01_WAND);
    expect(-AP5_01_WAND + RADIUS - RADIUS).toBeLessThan(-AP5_01_WAND);
  });

  it("anliegend an der Ostwand weiter dagegen drücken: kein Sprung ans Wandende (vorher: z −20 → weit weg)", () => {
    const world = testgraben();
    // Exakt der Zustand nach dem X-Push des vorigen Ticks.
    let pos: Vec3 = { x: WAND_INNEN - RADIUS, y: SOHLE, z: -20 };
    for (let t = 0; t < 10; t += 1) {
      const r = moveCapsule(
        world,
        pos,
        { x: GEHEN, y: 0, z: 0 },
        RADIUS,
        HEIGHT,
        DT,
      );
      expect(r.pos.z).toBe(-20);
      expect(r.pos.x).toBeLessThanOrEqual(WAND_INNEN - RADIUS + 1e-9);
      expect(r.pos.y).toBeCloseTo(SOHLE, 6);
      pos = r.pos;
    }
  });

  it("anliegend an der Westwand weiter dagegen drücken: kein Sprung ans Wandende (vorher: z −25 → weit weg)", () => {
    const world = testgraben();
    let pos: Vec3 = { x: -(WAND_INNEN - RADIUS), y: SOHLE, z: -25 };
    for (let t = 0; t < 10; t += 1) {
      const r = moveCapsule(
        world,
        pos,
        { x: -GEHEN, y: 0, z: 0 },
        RADIUS,
        HEIGHT,
        DT,
      );
      expect(r.pos.z).toBe(-25);
      expect(r.pos.x).toBeGreaterThanOrEqual(-(WAND_INNEN - RADIUS) - 1e-9);
      expect(r.pos.y).toBeCloseTo(SOHLE, 6);
      pos = r.pos;
    }
  });
});
