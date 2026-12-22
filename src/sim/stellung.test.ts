// HL-14: Stacheldraht und Leuchtraketen (design.md §11) — Logik und echte
// Sektor-Sim.
import { describe, expect, it } from "vitest";
import {
  createSim,
  kampfwerte,
  simOptionen,
  type InputCommand,
  type Sim,
  type Vec3,
} from "./index";
import { abschnitt, sektorGreybox } from "../data/sektor";
import { startAusruestung } from "./fortschritt";
import {
  createLeuchtState,
  drahtZonen,
  fuelleRaketen,
  imDraht,
  brenne,
  zuende,
} from "./stellung";

const DT = 1 / 60;
const N3 = sektorGreybox.meta.nischen[2]!;
const ZONE = N3.drahtZone!;
const IM_DRAHT: Vec3 = {
  x: 7,
  y: 0.2,
  z: ZONE.maxZ - 0.3,
};

function cmd(leuchtrakete = false): InputCommand {
  return {
    move: { x: 0, y: 0 },
    look: { dx: 0, dy: 0 },
    buttons: {
      fire: false,
      aim: false,
      sprint: false,
      interact: false,
      ability: false,
      jump: false,
      reload: false,
      nahkampf: false,
      leuchtrakete,
    },
  };
}

function optionen(upgrades: Record<string, number>) {
  return simOptionen(kampfwerte({ upgrades }, startAusruestung()));
}

function sim(upgrades: Record<string, number>, extra = {}): Sim {
  return createSim(1, sektorGreybox, { ...optionen(upgrades), ...extra });
}

function laufe(s: Sim, sekunden: number, c = cmd()): void {
  const n = Math.round(sekunden / DT);
  for (let i = 0; i < n; i += 1) s.tick(c, DT);
}

/** Weg eines Schlurfers aus dem Draht Richtung Brüstung in `sekunden`. */
function weg(upgrades: Record<string, number>, sekunden: number): number {
  const s = sim(upgrades);
  s.spawnEnemy("schlurfer", IM_DRAHT, 2);
  const vorher = s.getState().enemies[0]!.pos;
  laufe(s, sekunden);
  const nachher = s.getState().enemies[0]!.pos;
  return Math.hypot(nachher.x - vorher.x, nachher.z - vorher.z);
}

describe("Stacheldraht (HL-14)", () => {
  it("jede Nische hat eine Drahtzone vor der Brüstung, im Feld", () => {
    for (const n of sektorGreybox.meta.nischen) {
      const z = n.drahtZone!;
      expect(z.minZ).toBeGreaterThan(n.angriffsLinie.a.z);
      expect(z.maxZ).toBeGreaterThan(z.minZ);
      expect(z.minX).toBeLessThan(n.angriffsLinie.a.x);
      expect(z.maxX).toBeGreaterThan(n.angriffsLinie.b.x);
    }
    expect(abschnitt.nischen).toBe(sektorGreybox.meta.nischen);
  });

  it("draht Stufe 1: −40 % Tempo, Stufe 2: −55 %", () => {
    const frei = weg({}, 0.5);
    expect(frei).toBeGreaterThan(0.3);
    expect(weg({ stacheldraht: 1 }, 0.5) / frei).toBeCloseTo(0.6, 1);
    expect(weg({ stacheldraht: 2 }, 0.5) / frei).toBeCloseTo(0.45, 1);
  });

  it("Stufe 1: 8 Schaden/s, Stufe 2: 12, nur im Drahtbereich", () => {
    const s = sim({ stacheldraht: 1 });
    s.spawnEnemy("schlurfer", IM_DRAHT, 2);
    s.spawnEnemy("schlurfer", { x: 7, y: 0.2, z: 45 }, 2);
    const [drin, draussen] = s.getState().enemies;
    laufe(s, 1);
    const nach = s.getState().enemies;
    expect(drin!.hp - nach[0]!.hp).toBeCloseTo(8, 1);
    expect(nach[1]!.hp).toBe(draussen!.hp);
    // Kein Trefferblitz durch den Draht.
    expect(nach[0]!.letzterTreffer).toBe(drin!.letzterTreffer);
  });

  it("der Draht tötet: kill-Ereignis und Sold wie ein Körpertreffer", () => {
    const s = sim({ stacheldraht: 1 });
    s.spawnEnemy("schlurfer", IM_DRAHT, 2);
    const id = s.getState().enemies[0]!.id;
    s._schadeGegner(id, s.getState().enemies[0]!.hp - 0.05);
    s.tick(cmd(), DT);
    s.tick(cmd(), DT);
    const st = s.getState();
    expect(st.enemies[0]!.zustand).toBe("tot");
    expect(st.einsatz.etappenSold).toBeGreaterThan(0);
  });

  it("Brocken lassen auch im Draht mit 5 % etwas fallen (§10)", () => {
    const s = sim({ stacheldraht: 2 });
    for (let i = 0; i < 200; i += 1) {
      s.spawnEnemy("brocken", IM_DRAHT, 2);
      const e = s.getState().enemies.at(-1)!;
      s._schadeGegner(e.id, e.hp - 0.01);
      s.tick(cmd(), DT);
    }
    expect(s.getState().einsatz.einsatzSold).toBe(200);
    const beute = s.getState().fundstellen.length;
    expect(beute).toBeGreaterThan(2);
    expect(beute).toBeLessThan(25);
  });

  it("ohne Upgrade: kein Draht", () => {
    expect(sim({}).getState().stellung.drahtZonen).toEqual([]);
    expect(
      sim({ stacheldraht: 1 }).getState().stellung.drahtZonen,
    ).toHaveLength(4);
    const s = sim({});
    s.spawnEnemy("schlurfer", IM_DRAHT, 2);
    const hp = s.getState().enemies[0]!.hp;
    laufe(s, 1);
    expect(s.getState().enemies[0]!.hp).toBe(hp);
  });

  it("drahtZonen/imDraht", () => {
    const n = sektorGreybox.meta.nischen;
    expect(drahtZonen(n, { tempoFaktor: 1, schadenProS: 0 })).toEqual([]);
    const z = drahtZonen(n, { tempoFaktor: 0.7, schadenProS: 5 });
    expect(imDraht(z, IM_DRAHT)).toBe(true);
    expect(imDraht(z, { x: 0, y: 0, z: IM_DRAHT.z })).toBe(false);
    expect(imDraht(z, { x: 7, y: 0, z: 40 })).toBe(false);
  });
});

describe("Leuchtraketen (HL-14)", () => {
  it("2 pro Etappe, jede 20 s; G ohne Rakete tut nichts", () => {
    const s = sim({ leuchtraketen: 1 });
    expect(s.getState().stellung.raketen).toBe(2);
    s.tick(cmd(true), DT);
    let st = s.getState();
    expect(st.ereignisse.filter((e) => e.art === "leuchtrakete")).toHaveLength(
      1,
    );
    expect(st.stellung.raketen).toBe(1);
    expect(st.stellung.leuchtrakete?.rest).toBeCloseTo(20, 1);
    expect(st.stellung.leuchtrakete!.pos.z).toBeGreaterThan(st.player.pos.z);
    // Gehalten: keine zweite; neu gedrückt, während eine brennt: auch nicht.
    laufe(s, 1, cmd(true));
    s.tick(cmd(), DT);
    s.tick(cmd(true), DT);
    expect(s.getState().stellung.raketen).toBe(1);
    // Nach 20 s ist sie aus.
    laufe(s, 19.5);
    expect(s.getState().stellung.leuchtrakete).toBeNull();
    s.tick(cmd(true), DT);
    s.tick(cmd(), DT);
    expect(s.getState().stellung.raketen).toBe(0);
    laufe(s, 21);
    s.tick(cmd(true), DT);
    st = s.getState();
    expect(st.stellung.raketen).toBe(0);
    expect(st.stellung.leuchtrakete).toBeNull();
    expect(st.ereignisse.some((e) => e.art === "leuchtrakete")).toBe(false);
  });

  it("neue Etappe füllt auf", () => {
    const s = sim({ leuchtraketen: 1 }, { abschnitt, waves: true });
    s._setUnverwundbar(true); // Nachzügler im Übergang
    s.tick(cmd(true), DT);
    s.tick(cmd(), DT);
    s.tick(cmd(true), DT); // brennt noch → nichts
    expect(s.getState().stellung.raketen).toBe(1);
    s._brichWelle();
    s.tick(cmd(), DT);
    expect(s.getState().einsatz.phase).toBe("stopp");
    s.vorruecken();
    for (let i = 0; i < 60 * 120; i += 1) {
      s.tick(cmd(), DT);
      if (s.getState().einsatz.phase === "etappe") break;
    }
    expect(s.getState().einsatz.etappe).toBe(2);
    expect(s.getState().stellung.raketen).toBe(2);
  });

  it("ohne Upgrade: G wirkungslos", () => {
    const s = sim({});
    s.tick(cmd(true), DT);
    const st = s.getState();
    expect(st.stellung.raketenJeEtappe).toBe(0);
    expect(st.stellung.leuchtrakete).toBeNull();
    expect(st.ereignisse).toEqual([]);
  });

  it("LeuchtState: zünden, brennen, auffüllen", () => {
    const l = createLeuchtState(2, 20);
    expect(zuende(l, { x: 1, y: 0, z: 2 })).toBe(true);
    expect(zuende(l, { x: 1, y: 0, z: 2 })).toBe(false);
    brenne(l, 20);
    expect(l.pos).toBeNull();
    expect(zuende(l, { x: 1, y: 0, z: 2 })).toBe(true);
    brenne(l, 25);
    expect(zuende(l, { x: 1, y: 0, z: 2 })).toBe(false);
    fuelleRaketen(l);
    expect(l.uebrig).toBe(2);
  });
});
