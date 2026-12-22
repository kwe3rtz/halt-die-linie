// HL-48: Der Veteran – ein seltener Toter, der dem lange gezielten Schuss
// ausweicht.
import { describe, expect, it } from "vitest";
import { createCollisionWorld } from "./collision";
import { spawnEnemy, type EnemyEntity } from "./enemies";
import { createRng } from "./rng";
import {
  beobachteVisier,
  duckTiefe,
  imVisier,
  kannAusweichen,
  neuerVeteran,
  ungreifbar,
  weicheAus,
  wuerfleVeteran,
} from "./veteran";
import { schlurfer } from "../data/gegner";
import {
  AUSWEICHEN_AB_S,
  DUCKEN_S,
  DUCKEN_TIEFE_M,
  SEITSCHRITT_M,
  VETERAN_AB_ETAPPE,
  VETERAN_CHANCE,
  ZEICHEN_AB_S,
  ZEICHEN_S,
} from "../data/veteran";

const DT = 1 / 60;
const world = createCollisionWorld({
  boxes: [{ center: { x: 0, y: -0.5, z: 0 }, size: { x: 200, y: 1, z: 200 } }],
  spawnPoints: [{ x: 0, y: 0, z: 0 }],
});
const SPIELER = { x: 0, y: 0, z: 0 };
const AUGE = { x: 0, y: 1.6, z: 0 };

function veteran(x = 0, z = 20, rest = 2): EnemyEntity {
  const e = spawnEnemy(schlurfer, 1, { x, y: 0, z }, 1, -1);
  e.veteran = neuerVeteran(rest);
  return e;
}

/** Blick vom Auge auf die Brust von `e`. */
function blickAuf(e: EnemyEntity) {
  const d = { x: e.pos.x - AUGE.x, y: e.pos.y + 1.3 - AUGE.y, z: e.pos.z };
  const l = Math.hypot(d.x, d.y, d.z);
  return { x: d.x / l, y: d.y / l, z: d.z / l };
}

function ziele(e: EnemyEntity, sekunden: number, gezielt = true) {
  for (let t = 0; t < sekunden - 1e-9; t += DT) {
    beobachteVisier(
      e,
      imVisier(AUGE, blickAuf(e), e, world),
      gezielt,
      SPIELER,
      DT,
    );
  }
}

describe("Veteran würfeln (HL-48)", () => {
  it("vor Etappe 3 nie, danach selten; zieht immer zwei Zahlen", () => {
    const rng = createRng(11);
    let frueh = 0;
    let spaet = 0;
    for (let i = 0; i < 20000; i += 1) {
      if (wuerfleVeteran(rng, VETERAN_AB_ETAPPE - 1)) frueh += 1;
      if (wuerfleVeteran(rng, VETERAN_AB_ETAPPE)) spaet += 1;
    }
    expect(frueh).toBe(0);
    expect(spaet / 20000).toBeGreaterThan(VETERAN_CHANCE * 0.7);
    expect(spaet / 20000).toBeLessThan(VETERAN_CHANCE * 1.3);
    // Gleich viele Züge, ob Veteran oder nicht: der Strom bleibt im Takt.
    const a = createRng(5);
    const b = createRng(5);
    wuerfleVeteran(a, 1);
    wuerfleVeteran(b, 10);
    expect(a.next()).toBe(b.next());
  });

  it("weicht höchstens zweimal aus; erzwungen gibt es immer einen", () => {
    const rng = createRng(2);
    for (let i = 0; i < 200; i += 1) {
      const v = wuerfleVeteran(rng, 1, true);
      expect(v).not.toBeNull();
      expect(v!.rest).toBeGreaterThanOrEqual(1);
      expect(v!.rest).toBeLessThanOrEqual(2);
    }
  });
});

describe("Visier und Ausweichen (HL-48)", () => {
  it("im Visier nur, wenn das Fadenkreuz auf ihm liegt und nichts dazwischen ist", () => {
    const e = veteran();
    expect(imVisier(AUGE, blickAuf(e), e, world)).toBe(true);
    expect(imVisier(AUGE, { x: 1, y: 0, z: 0 }, e, world)).toBe(false);
    const wand = createCollisionWorld({
      boxes: [
        { center: { x: 0, y: -0.5, z: 0 }, size: { x: 200, y: 1, z: 200 } },
        { center: { x: 0, y: 1.5, z: 10 }, size: { x: 4, y: 3, z: 0.5 } },
      ],
      spawnPoints: [{ x: 0, y: 0, z: 0 }],
    });
    expect(imVisier(AUGE, blickAuf(e), e, wand)).toBe(false);
  });

  it("weicht erst nach der Mindest-Zielzeit aus und nur gezielt", () => {
    const e = veteran();
    ziele(e, AUSWEICHEN_AB_S - 0.1);
    expect(kannAusweichen(e, true)).toBe(false);
    ziele(e, 0.2);
    expect(kannAusweichen(e, true)).toBe(true);
    // Aus der Hüfte nie, auch wenn er lange im Visier war.
    expect(kannAusweichen(e, false)).toBe(false);
    const h = veteran();
    ziele(h, 5, false);
    expect(kannAusweichen(h, true)).toBe(false);
    // Ein normaler Toter weicht nie aus.
    const n = spawnEnemy(schlurfer, 2, { x: 0, y: 0, z: 20 }, 1, -1);
    expect(kannAusweichen(n, true)).toBe(false);
  });

  it("gibt vorher ein Zeichen: bleibt stehen und schaut zum Spieler", () => {
    const e = veteran(3, 20);
    e.blick = { x: 0, z: 1 };
    ziele(e, ZEICHEN_AB_S - 0.05);
    expect(e.veteran!.zeichenRest).toBe(0);
    ziele(e, 0.1);
    expect(e.veteran!.zeichenRest).toBeGreaterThan(0);
    expect(e.veteran!.zeichenRest).toBeLessThanOrEqual(ZEICHEN_S);
    // Blick zum Spieler.
    const l = Math.hypot(3, 20);
    expect(e.blick.x).toBeCloseTo(-3 / l, 5);
    expect(e.blick.z).toBeCloseTo(-20 / l, 5);
  });

  it("höchstens zweimal, danach normal treffbar", () => {
    const e = veteran(0, 20, 2);
    const rng = createRng(4);
    for (let i = 0; i < 2; i += 1) {
      ziele(e, AUSWEICHEN_AB_S + 0.1);
      expect(kannAusweichen(e, true)).toBe(true);
      weicheAus(e, SPIELER, rng);
      expect(ungreifbar(e)).toBe(true);
      ziele(e, 1.5); // Ausweichen vorbei
      e.stossRest = 0; // den Seitschritt läuft sonst `updateEnemies` ab
      expect(ungreifbar(e)).toBe(false);
    }
    ziele(e, AUSWEICHEN_AB_S + 0.5);
    expect(kannAusweichen(e, true)).toBe(false);
  });

  it("Seitschritt schiebt ihn quer zum Spieler, Ducken senkt ihn kurz ab", () => {
    // Rng, dessen erster Wurf den Seitschritt wählt.
    const seit = veteran(0, 20);
    ziele(seit, AUSWEICHEN_AB_S + 0.1);
    weicheAus(seit, SPIELER, { next: () => 0.9, range: () => 0, int: () => 0 });
    expect(seit.veteran!.ausweichen).toBe("seit");
    expect(seit.stossRest).toBeGreaterThan(0);
    // Quer: kein Anteil zum Spieler hin, Weg wie gesetzt.
    expect(seit.stossVel.z).toBeCloseTo(0, 6);
    expect(Math.abs(seit.stossVel.x) * seit.stossRest).toBeCloseTo(
      SEITSCHRITT_M,
      6,
    );
    expect(seit.betaeubtRest).toBe(0);

    const duck = veteran(0, 20);
    ziele(duck, AUSWEICHEN_AB_S + 0.1);
    weicheAus(duck, SPIELER, { next: () => 0.1, range: () => 0, int: () => 0 });
    expect(duck.veteran!.ausweichen).toBe("ducken");
    expect(duck.stossRest).toBe(0);
    expect(duckTiefe(duck.veteran)).toBe(0);
    ziele(duck, DUCKEN_S / 2);
    expect(duckTiefe(duck.veteran)).toBeCloseTo(DUCKEN_TIEFE_M, 6);
    ziele(duck, DUCKEN_S);
    expect(duckTiefe(duck.veteran)).toBe(0);
  });

  it("gleiche Saat → gleiches Ausweichen", () => {
    const lauf = () => {
      const rng = createRng(9);
      const e = veteran(0, 20);
      ziele(e, AUSWEICHEN_AB_S + 0.1);
      weicheAus(e, SPIELER, rng);
      return { art: e.veteran!.ausweichen, vel: e.stossVel };
    };
    expect(lauf()).toEqual(lauf());
  });
});
