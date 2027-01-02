import { NullEngine, Scene, Vector3 } from "@babylonjs/core";
import { describe, expect, it } from "vitest";
import { langgewehrM98, pistoleP08 } from "../data/waffen";
import { createSim, type InputCommand } from "../sim";
import type { LevelBox } from "../sim/collision";
import { erzeugeMagazine, MAX_FLIEGENDE_MAGAZINE } from "./magazin";

const boden: LevelBox = {
  center: { x: 0, y: -0.5, z: 0 },
  size: { x: 40, y: 1, z: 40 },
};
const befehl = (fire = false, reload = false): InputCommand => ({
  move: { x: 0, y: 0 },
  look: { dx: 0, dy: 0 },
  buttons: {
    fire,
    reload,
    sprint: false,
    aim: false,
    interact: false,
    ability: false,
    jump: false,
    nahkampf: false,
  },
});
const start = new Vector3(0.15, 1.3, 0.5);
const kamera = new Vector3(0, 1.6, 0);
const nullV = { x: 0, y: 0, z: 0 };

function probe(boxen = [boden]) {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const magazine = erzeugeMagazine(scene, boxen, () => 0.5);
  return {
    magazine,
    scene,
    ende() {
      magazine.dispose();
      expect(scene.meshes).toHaveLength(0);
      engine.dispose();
    },
  };
}

describe("HL-45: Abwurf am Ende des echten Nachladeblocks", () => {
  for (const waffe of [pistoleP08, langgewehrM98]) {
    it.each([1, 0.6])(
      `${waffe.id}: Ladefaktor %s, Flug und Landepunkt`,
      (faktor) => {
        const { magazine, scene, ende } = probe();
        const sim = createSim(
          1,
          { boxes: [boden], spawnPoints: [nullV] },
          waffe === pistoleP08
            ? { weapon: null, nebenwaffe: waffe, nebenNachladeFaktor: faktor }
            : { weapon: waffe, nachladeFaktor: faktor },
        );
        let zeit = 0;
        const sync = () => {
          magazine.sync(
            sim.getState().magazine,
            zeit,
            () => start,
            0,
            nullV,
            kamera,
          );
        };
        function tick(cmd = befehl()) {
          sim.tick(cmd, 1 / 60);
          zeit += 1000 / 60;
          sync();
        }
        tick(befehl(true));
        for (let i = 0; i < 100; i++) tick();
        tick(befehl(false, true));
        const ladeStart = zeit;
        while (
          sim.getState().magazine.length === 0 &&
          zeit < ladeStart + 2000
        ) {
          expect(scene.meshes).toHaveLength(0);
          tick();
        }
        expect(zeit - ladeStart).toBeGreaterThanOrEqual(1600 * faktor - 1);
        expect(zeit - ladeStart).toBeLessThan(1600 * faktor + 35);
        const m = sim.getState().magazine[0]!;
        const mesh = scene.meshes[0]!;
        expect(Vector3.Distance(mesh.position, start)).toBeLessThan(0.001);
        expect(magazine.flugAnzahl()).toBe(1);
        tick();
        expect(mesh.position.y > start.y).toBe(waffe === langgewehrM98);
        if (waffe === langgewehrM98)
          expect(mesh.position.x).not.toBeCloseTo(start.x, 3);
        let min = Infinity;
        let sprung = false;
        for (let i = 0; i < 240; i++) {
          tick();
          if (mesh.position.y < min) min = mesh.position.y;
          else if (min < 0.12 && mesh.position.y - min > 0.01) sprung = true;
        }
        expect(sprung).toBe(true);
        expect(magazine.flugAnzahl()).toBe(0);
        // Abwurf bleibt im erreichbaren Nahbereich, aber am physikalischen
        // Landepunkt statt an der alten Sim-Koordinate.
        expect(
          Math.hypot(mesh.position.x - m.pos.x, mesh.position.z - m.pos.z),
        ).toBeLessThan(1.0);
        expect(mesh.isPickable).toBe(false);
        // Das aufhebbare Teil betrifft ausschließlich die Sim; das Mesh verschwindet mit ihm.
        tick({ ...befehl(), buttons: { ...befehl().buttons, interact: true } });
        expect(sim.getState().magazine).toHaveLength(0);
        expect(scene.meshes).toHaveLength(0);
        ende();
      },
    );
  }

  it("bricht das Nachladen ab, ohne einen Abwurf zu erzeugen", () => {
    const { magazine, scene, ende } = probe();
    const sim = createSim(1, { boxes: [boden], spawnPoints: [nullV] });
    sim.tick(befehl(true), 1 / 60);
    for (let i = 0; i < 100; i++) sim.tick(befehl(), 1 / 60);
    sim.tick(befehl(false, true), 1 / 60);
    sim.tick({ ...befehl(), wechsel: "nahkampf" }, 1 / 60);
    for (let i = 0; i < 150; i++) {
      sim.tick(befehl(), 1 / 60);
      magazine.sync(
        sim.getState().magazine,
        (i * 1000) / 60,
        () => start,
        0,
        nullV,
        kamera,
      );
    }
    expect(scene.meshes).toHaveLength(0);
    ende();
  });

  it("begrenzt die Zahl der gleichzeitig fliegenden Teile, nicht der Sim-Magazine", () => {
    const { magazine, scene, ende } = probe();
    const alle = Array.from(
      { length: MAX_FLIEGENDE_MAGAZINE + 5 },
      (_, id) => ({
        id,
        waffe: pistoleP08.id,
        kugeln: 0,
        pos: { x: 0, y: 0, z: 0.7 },
      }),
    );
    magazine.sync(alle, 0, () => start, 0, nullV, kamera);
    expect(scene.meshes).toHaveLength(alle.length);
    expect(magazine.flugAnzahl()).toBe(MAX_FLIEGENDE_MAGAZINE);
    magazine.sync(alle.slice(1), 100, () => start, 0, nullV, kamera);
    expect(scene.meshes).toHaveLength(alle.length - 1);
    magazine.springen(alle.slice(1));
    expect(magazine.flugAnzahl()).toBe(MAX_FLIEGENDE_MAGAZINE - 1);
    expect(scene.meshes).toHaveLength(alle.length - 1);
    ende();
  });

  it.each([langgewehrM98, pistoleP08])(
    "$id: speichert den wirklichen Landepunkt auch bei Bewegung, späterem Sync und Sprung",
    (waffe) => {
      const { magazine, scene, ende } = probe();
      const m = {
        id: 1,
        waffe: waffe.id,
        kugeln: 2,
        pos: { x: 0, y: 0, z: 0.7 },
      };
      const sync = (t: number) =>
        magazine.sync([m], t, () => start, 0, { x: 1.5, y: 0, z: 0.3 }, kamera);
      sync(0);
      for (let t = 10; t <= 2000; t += 10) sync(t);
      const mesh = scene.meshes[0]!;
      const landepunkt = mesh.position.clone();
      expect(magazine.flugAnzahl()).toBe(0);
      expect(
        Math.hypot(landepunkt.x - m.pos.x, landepunkt.z - m.pos.z),
      ).toBeGreaterThan(0.06);
      expect(
        Math.hypot(landepunkt.x - m.pos.x, landepunkt.z - m.pos.z),
      ).toBeLessThan(1.0);
      expect(landepunkt.y).toBeLessThan(0.06);
      for (let t = 2010; t <= 5000; t += 10) sync(t);
      expect(Vector3.Distance(mesh.position, landepunkt)).toBeLessThan(0.00001);
      magazine.springen([m]);
      expect(scene.meshes[0]).toBe(mesh);
      expect(Vector3.Distance(mesh.position, landepunkt)).toBeLessThan(0.00001);
      magazine.sync([], 6000, () => null, 0, nullV, kamera);
      expect(scene.meshes).toHaveLength(0);
      ende();
    },
  );

  it("prallt an der Wand ab und bleibt auf derselben Seite liegen", () => {
    const wand: LevelBox = {
      center: { x: 0.37, y: 1, z: 0 },
      size: { x: 0.04, y: 3, z: 8 },
    };
    const { magazine, scene, ende } = probe([boden, wand]);
    const m = {
      id: 1,
      waffe: langgewehrM98.id,
      kugeln: 0,
      pos: { x: 0.2, y: 0, z: 0.7 },
    };
    const sync = (t: number) =>
      magazine.sync([m], t, () => start, 0, nullV, kamera);
    sync(0);
    let vorher = start.x;
    let wandstoss = false;
    for (let t = 10; t <= 4000; t += 10) {
      sync(t);
      const p = scene.meshes[0]!.position;
      expect(p.x).toBeLessThan(0.35);
      if (p.y > 0.5 && p.x < vorher - 0.0001) wandstoss = true;
      vorher = p.x;
    }
    expect(wandstoss).toBe(true);
    expect(magazine.flugAnzahl()).toBe(0);
    const landepunkt = scene.meshes[0]!.position.clone();
    sync(6000);
    expect(
      Vector3.Distance(scene.meshes[0]!.position, landepunkt),
    ).toBeLessThan(0.00001);
    ende();
  });

  it("löscht ein während des Flugs aufgehobenes Magazin sofort", () => {
    const { magazine, scene, ende } = probe();
    const m = {
      id: 1,
      waffe: pistoleP08.id,
      kugeln: 3,
      pos: { x: 0, y: 0, z: 0.7 },
    };
    magazine.sync([m], 0, () => start, 0, nullV, kamera);
    expect(magazine.flugAnzahl()).toBe(1);
    magazine.sync([], 100, () => start, 0, nullV, kamera);
    expect(magazine.flugAnzahl()).toBe(0);
    expect(scene.meshes).toHaveLength(0);
    ende();
  });
});

it("M97: Beim Abbruch fällt eine einzelne Patrone aus der Hand", () => {
  const { magazine, scene, ende } = probe();
  const m = { id: 1, waffe: "grabenflinte-m97", kugeln: 1, pos: nullV };
  magazine.sync([m], 0, () => start, 0, nullV, kamera);
  expect(magazine.flugAnzahl()).toBe(1);
  expect(
    scene.meshes[0]!.getBoundingInfo().boundingBox.extendSize.z,
  ).toBeCloseTo(0.036, 3);
  magazine.sync([], 100, () => null, 0, nullV, kamera);
  expect(magazine.flugAnzahl()).toBe(0);
  ende();
});
