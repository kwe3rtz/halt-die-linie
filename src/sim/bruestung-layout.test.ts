// HL-51: Deckung, Treffer, Durchbruch und Flicken an ALLEN vier Nischen des
// gebrochenen Grabens (HL-50) – jede hat eine andere Form und Tiefe.
import { describe, expect, it } from "vitest";
import { createSim, type InputCommand, type Vec3 } from "./index";
import { createCollisionWorld, sichtlinie } from "./collision";
import { segmentAmSpieler } from "./bruestung";
import { sektorGreybox } from "../data/sektor";
import { NISCHEN_FORM } from "../data/graben";
import { FEUERTRITT_OBERKANTE, GRABEN_SOHLE } from "../data/module";

const DT = 1 / 60;
const AUGE = 1.6;
const nischen = sektorGreybox.meta.nischen;
const welt = createCollisionWorld(sektorGreybox);
/** Von einem Ende des Segments zum anderen, 0,2 m eingerückt. */
const LAENGS = [-3.3, -1.7, 0, 1.7, 3.3];

function cmd(interact = false): InputCommand {
  return {
    wechsel: "nahkampf",
    move: { x: 0, y: 0 },
    look: { dx: 0, dy: 0 },
    buttons: {
      fire: false,
      aim: false,
      sprint: false,
      interact,
      ability: false,
      jump: false,
      reload: false,
      nahkampf: false,
    },
  };
}

const punktImKollider = (p: Vec3): boolean =>
  welt.boxes.some(
    (b) =>
      p.x > b.minX + 1e-6 &&
      p.x < b.maxX - 1e-6 &&
      p.y > b.minY + 1e-6 &&
      p.y < b.maxY - 1e-6 &&
      p.z > b.minZ + 1e-6 &&
      p.z < b.maxZ - 1e-6,
  );

describe.each(nischen.map((n, i) => [n.id, i] as const))(
  "Brüstung im gebrochenen Graben (HL-51): %s",
  (_id, i) => {
    const n = nischen[i]!;
    const mitte = n.kletterPunkt.x;
    const innen = n.bruestungsLinie.a.z;
    const draussen = (dx: number): Vec3 => ({
      x: mitte + dx,
      y: 0.05,
      z: n.angriffsLinie.a.z,
    });
    const bank = (dx: number): Vec3 => ({
      x: mitte + dx,
      y: FEUERTRITT_OBERKANTE,
      z: innen - 0.36,
    });

    it("Treffer: vom Feuertritt trifft man Kopf und Brust an der Brüstung, die Beine deckt die Erde", () => {
      for (const dx of LAENGS) {
        const auge = { ...bank(dx), y: FEUERTRITT_OBERKANTE + AUGE };
        for (const dz of LAENGS) {
          const ziel = draussen(dz);
          for (const y of [1.2, 1.6]) {
            expect(
              sichtlinie(welt, auge, { ...ziel, y }),
              `${dx} → ${dz}`,
            ).toBe(true);
          }
          expect(sichtlinie(welt, auge, { ...ziel, y: 0.3 })).toBe(false);
        }
      }
    });

    it("Deckung: Auf der Sohle sieht man die Toten vor der Brüstung nicht, und sie treffen einen nicht", () => {
      const unten = { x: mitte, y: GRABEN_SOHLE + 0.05, z: innen - 3.4 };
      const auge = { ...unten, y: unten.y + AUGE };
      for (const dx of LAENGS) {
        expect(sichtlinie(welt, auge, { ...draussen(dx), y: 1.2 })).toBe(false);
      }
      const sim = createSim(1, sektorGreybox);
      sim._setSpielerPos(unten);
      for (const dx of LAENGS) sim.spawnEnemy("schlurfer", draussen(dx), i);
      const hp = sim.getState().player.hp;
      // 5 Tote × 20 Punkte/s: Nach 2,5 s steht das Segment gerade noch.
      for (let t = 0; t < 2.5 / DT; t += 1) sim.tick(cmd(), DT);
      expect(sim.getState().player.hp).toBe(hp);
      expect(sim.getState().bruestung[i]!.hp).toBeLessThan(150);
      expect(sim.getState().bruestung[i]!.offen).toBe(false);
      expect(sim.getState().enemies.every((e) => !e.drinnen)).toBe(true);
    });

    it("Durchbruch: Über die offene Brüstung geht es von jeder Stelle hinein, nie durch Erde", () => {
      for (const dx of LAENGS) {
        const sim = createSim(1, sektorGreybox);
        sim._setSpielerPos({
          x: mitte,
          y: GRABEN_SOHLE + 0.05,
          z: innen - 3.4,
        });
        sim._setSegmentHp(i, 0);
        sim.spawnEnemy("schlurfer", draussen(dx), i);
        let ticks = 0;
        for (let t = 0; t < 240; t += 1) {
          sim.tick(cmd(), DT);
          const e = sim.getState().enemies[0]!;
          if (e.zustand === "klettern") {
            ticks += 1;
            expect(punktImKollider(e.pos), `${dx}: Tick ${ticks}`).toBe(false);
          } else if (ticks > 0) break;
        }
        expect(Math.abs(ticks - 90), `ab ${dx}`).toBeLessThanOrEqual(1);
        const e = sim.getState().enemies[0]!;
        expect(e.drinnen).toBe(true);
        expect(
          NISCHEN_FORM[i]!.stuecke.some(
            (s) =>
              e.pos.x > s.minX &&
              e.pos.x < s.maxX &&
              e.pos.z > s.minZ &&
              e.pos.z < s.maxZ,
          ),
        ).toBe(true);
      }
    });

    it("Flicken: überall am Segment, nicht daneben; danach ist die Sperre wieder zu", () => {
      for (const dx of LAENGS) {
        expect(segmentAmSpieler(nischen, bank(dx)), `${dx}`).toBe(i);
      }
      // Zwei Meter neben dem Segment nicht mehr (dort stehen feste Säcke).
      for (const dx of [-5.6, 5.6]) {
        expect(segmentAmSpieler(nischen, bank(dx))).not.toBe(i);
      }
      const sim = createSim(1, sektorGreybox);
      sim._setSpielerPos(bank(0));
      sim._setSegmentHp(i, 0);
      for (let t = 0; t < 73; t += 1) sim.tick(cmd(true), DT);
      expect(sim.getState().bruestung[i]!).toMatchObject({
        hp: 60,
        offen: false,
      });
      sim._setSpielerPos({ x: mitte, y: GRABEN_SOHLE + 0.05, z: innen - 3.4 });
      sim.spawnEnemy("schlurfer", draussen(0), i);
      for (let t = 0; t < 2 / DT; t += 1) sim.tick(cmd(), DT);
      const e = sim.getState().enemies[0]!;
      expect(e.zustand).toBe("an_bruestung");
      expect(e.drinnen).toBe(false);
    });
  },
);
