// HL-06, Task 3: Hereinklettern, Kampf über die Brüstung, Flicken mit E —
// alles in der echten Sektor-Sim.
import { describe, expect, it } from "vitest";
import {
  createSim,
  type InputCommand,
  type Sim,
  type SimEreignis,
  type Vec3,
} from "./index";
import { abschnitt, sektorGreybox } from "../data/sektor";
import {
  faeuste,
  grabendolch,
  grabenkeule,
  grabenspaten,
  scharfspaten,
} from "../data/waffen";
import { ANGRIFF_UEBER_BRUESTUNG_M } from "../data/wirtschaft";

const DT = 1 / 60;
const N3 = sektorGreybox.meta.nischen[2]!;
/** Am Feuertritt von Nische 3, direkt an der Wand (0,35 m von der Linie). */
const N3_X = N3.kletterPunkt.x;
const N3_Z = N3.bruestungsLinie.a.z;
const AN_DER_WAND: Vec3 = { x: N3_X, y: -0.8, z: N3_Z - 0.35 };
/** Vorderkante des Feuertritts: 2,05 m von der Linie — zählt nicht. */
const VORDERKANTE: Vec3 = { x: N3_X, y: -1.75, z: N3_Z - 2.05 };

// HL-43: Geschlagen wird nur mit dem Nahkampf in der Hand – darum hält der
// Spieler hier immer Taste 3 (geschossen wird in diesen Tests nicht).
function cmd(b: { interact?: boolean; nahkampf?: boolean } = {}): InputCommand {
  return {
    wechsel: "nahkampf",
    move: { x: 0, y: 0 },
    look: { dx: 0, dy: 0 },
    buttons: {
      fire: false,
      aim: false,
      sprint: false,
      interact: b.interact ?? false,
      ability: false,
      jump: false,
      reload: false,
      nahkampf: b.nahkampf ?? false,
    },
  };
}

/** Auf dem Feuertritt der Nische `i`, direkt an der Wand. */
function anWand(i: number): Vec3 {
  const n = sektorGreybox.meta.nischen[i]!;
  return {
    x: n.kletterPunkt.x,
    y: -0.8,
    z: n.bruestungsLinie.a.z - 0.35,
  };
}

/** Punkt auf der Angriffslinie von Nische 3 bei `x`. */
function anLinie(x: number): Vec3 {
  return { x, y: 0.05, z: N3.angriffsLinie.a.z };
}

function sektorSim(
  spieler?: Vec3,
  etappe?: number,
  nahkampf = grabenspaten,
): Sim {
  const sim = createSim(
    1,
    sektorGreybox,
    etappe === undefined ? { nahkampf } : { etappe, nahkampf },
  );
  if (spieler) sim._setSpielerPos(spieler);
  return sim;
}

function gegner(sim: Sim, id: number) {
  return sim.getState().enemies.find((e) => e.id === id);
}

function ereignisse(sim: Sim, art: SimEreignis["art"]): SimEreignis[] {
  return sim.getState().ereignisse.filter((e) => e.art === art);
}

/** Steckt eine Gegner-Kapsel (r 0,35, h 1,8) in einem Kollider? */
function stecktKapsel(p: Vec3): boolean {
  const r = 0.35;
  const h = 1.8;
  const eps = 0.02;
  return sektorGreybox.boxes.some((b) => {
    if (b.nurRender === true) return false;
    const minX = b.center.x - b.size.x / 2;
    const maxX = b.center.x + b.size.x / 2;
    const minY = b.center.y - b.size.y / 2;
    const maxY = b.center.y + b.size.y / 2;
    const minZ = b.center.z - b.size.z / 2;
    const maxZ = b.center.z + b.size.z / 2;
    return (
      p.x + r - eps > minX &&
      p.x - r + eps < maxX &&
      p.z + r - eps > minZ &&
      p.z - r + eps < maxZ &&
      p.y + eps < maxY &&
      p.y + h - eps > minY
    );
  });
}

/** Steckt ein Punkt (Fußpunkt) in einem echten Kollider? Ränder zählen nicht. */
function punktImKollider(p: Vec3): boolean {
  const eps = 1e-6;
  return sektorGreybox.boxes.some(
    (b) =>
      b.nurRender !== true &&
      Math.abs(p.x - b.center.x) < b.size.x / 2 - eps &&
      Math.abs(p.z - b.center.z) < b.size.z / 2 - eps &&
      Math.abs(p.y - b.center.y) < b.size.y / 2 - eps,
  );
}

/** Ein Klick, dann bis zum Treffer nach dem Ausholen; `true` = getroffen. */
function schlagZu(sim: Sim): boolean {
  sim.tick(cmd({ nahkampf: true }), DT);
  for (let i = 0; i < 20; i += 1) {
    sim.tick(cmd(), DT);
    if (ereignisse(sim, "treffer").length > 0) return true;
  }
  return false;
}

describe("Brüstung im Kampf (HL-06, Task 3)", () => {
  it("offenes Segment: Toter klettert 1,5 s und ist dabei treffbar", () => {
    const sim = sektorSim(AN_DER_WAND);
    sim._setSegmentHp(2, 0);
    sim.spawnEnemy("schlurfer", anLinie(N3_X - 1), 2);
    let kletterTicks = 0;
    let danach: string | undefined;
    let maxY = -Infinity;
    for (let i = 0; i < 200; i += 1) {
      sim.tick(cmd(), DT);
      const e = gegner(sim, 1)!;
      if (e.zustand === "klettern") {
        kletterTicks += 1;
        maxY = Math.max(maxY, e.pos.y);
        // Die Bahn geht über die Krone, nicht durch die Erde der Brustwehr.
        expect(
          punktImKollider(e.pos),
          `Kletter-Tick ${kletterTicks}: (${e.pos.y.toFixed(2)}, ${e.pos.z.toFixed(2)})`,
        ).toBe(false);
      } else if (kletterTicks > 0) {
        danach = e.zustand;
        expect(e.pos.z).toBeLessThan(N3_Z);
        break;
      }
    }
    expect(Math.abs(kletterTicks - 90)).toBeLessThanOrEqual(1);
    expect(["im_graben", "angriff"]).toContain(danach);
    // Höchster Punkt: die Krone (Brustwehr-Oberkante über dem Segment).
    expect(maxY).toBeCloseTo(N3.bruestungsLinie.a.y, 6);

    // Spatenschlag während des Kletterns: Treffer, aber kein Stoß. Er trifft
    // 0,15 s nach dem Klick, also früh genug vor dem Absprung schlagen.
    const sim2 = sektorSim({ x: N3_X, y: -1.75, z: N3_Z - 1.8 });
    sim2._setSegmentHp(2, 0);
    sim2.spawnEnemy("schlurfer", anLinie(N3_X), 2);
    let kletterTick = 0;
    let getroffen = false;
    for (let i = 0; i < 200 && !getroffen; i += 1) {
      const klettert = gegner(sim2, 1)?.zustand === "klettern";
      if (klettert) kletterTick += 1;
      sim2.tick(cmd({ nahkampf: klettert && kletterTick >= 72 }), DT);
      const treffer = ereignisse(sim2, "treffer");
      if (treffer.length > 0) {
        getroffen = true;
        expect(gegner(sim2, 1)?.zustand).toBe("klettern");
        expect(ereignisse(sim2, "wucht")).toEqual([]);
        expect(gegner(sim2, 1)?.hp).toBe(100 - grabenspaten.schaden);
      }
    }
    expect(getroffen).toBe(true);
    sim2.tick(cmd(), DT);
    expect(gegner(sim2, 1)?.zustand).toBe("klettern");
    expect(gegner(sim2, 1)?.betaeubt).toBe(false);
  });

  it("zweiter Toter wartet, bis der erste drinnen ist", () => {
    // Spieler bleibt im Laufgang (Spawn), weit weg.
    const sim = sektorSim();
    sim._setSegmentHp(2, 0);
    sim.spawnEnemy("schlurfer", anLinie(N3_X - 1), 2);
    sim.spawnEnemy("schlurfer", anLinie(8), 2);
    let ersterLetzter = -1;
    let zweiterErster = -1;
    for (let i = 1; i <= 260; i += 1) {
      sim.tick(cmd(), DT);
      const a = gegner(sim, 1)!;
      const b = gegner(sim, 2)!;
      expect(a.zustand === "klettern" && b.zustand === "klettern").toBe(false);
      if (a.zustand === "klettern") ersterLetzter = i;
      if (b.zustand === "klettern" && zweiterErster < 0) zweiterErster = i;
    }
    expect(ersterLetzter).toBeGreaterThan(0);
    expect(zweiterErster).toBeGreaterThan(ersterLetzter);
    expect(["im_graben", "angriff"]).toContain(gegner(sim, 2)!.zustand);
  });

  it("spieler höchstens 1,6 m am Segment: Tote schlagen den Spieler, Segment-HP bleiben", () => {
    const sim = sektorSim(AN_DER_WAND);
    sim.spawnEnemy("schlurfer", anLinie(N3_X), 2);
    for (let i = 0; i < 180; i += 1) sim.tick(cmd(), DT);
    expect(gegner(sim, 1)?.zustand).toBe("an_bruestung");
    expect(sim.getState().player.hp).toBeLessThan(100);
    expect(sim.getState().bruestung[2]!.hp).toBe(300);

    // Gegenprobe: an der Vorderkante des Feuertritts (2,05 m) nicht am Segment.
    const sim2 = sektorSim(VORDERKANTE);
    sim2.spawnEnemy("schlurfer", anLinie(N3_X - 1), 2);
    for (let i = 0; i < 180; i += 1) sim2.tick(cmd(), DT);
    expect(sim2.getState().bruestung[2]!.hp).toBeCloseTo(240, 6);
    expect(sim2.getState().player.hp).toBe(100);
  });

  it("über die Brüstung schlägt nur, wer den Spieler erreicht (≤ ANGRIFF_UEBER_BRUESTUNG_M); weiter weg trifft es die Sandsäcke", () => {
    const spieler: Vec3 = { x: N3_X + 0.5, y: -0.8, z: N3_Z - 0.35 };
    const sim = sektorSim(spieler);
    sim.spawnEnemy("schlurfer", anLinie(N3_X + 0.5), 2); // 1,95 m
    sim.spawnEnemy("schlurfer", anLinie(N3_X - 3.4), 2); // 4 m entlang des Segments
    for (let i = 0; i < 180; i += 1) sim.tick(cmd(), DT);
    const s = sim.getState();
    const nah = gegner(sim, 1)!;
    const fern = gegner(sim, 2)!;
    expect(nah.zustand).toBe("an_bruestung");
    expect(fern.zustand).toBe("an_bruestung");
    const abstand = (p: Vec3) =>
      Math.hypot(p.x - s.player.pos.x, p.z - s.player.pos.z);
    expect(abstand(nah.pos)).toBeLessThanOrEqual(ANGRIFF_UEBER_BRUESTUNG_M);
    expect(abstand(fern.pos)).toBeGreaterThan(ANGRIFF_UEBER_BRUESTUNG_M);
    // Der Nahe schlägt den Spieler, nur der Ferne die Sandsäcke (3 s × 20).
    expect(s.player.hp).toBeLessThan(100);
    expect(s.bruestung[2]!.hp).toBeCloseTo(240, 6);
  });

  it.each([faeuste, grabendolch, grabenkeule, scharfspaten, grabenspaten])(
    "$name: trifft über die intakte Brüstung zurück (HL-84)",
    (waffe) => {
      const schlagAus = (spieler: Vec3) => {
        const sim = sektorSim(spieler, undefined, waffe);
        sim.spawnEnemy("schlurfer", anLinie(N3_X), 2);
        for (let i = 0; i < 30; i += 1) sim.tick(cmd(), DT);
        expect(gegner(sim, 1)?.zustand).toBe("an_bruestung");
        return { sim, treffer: schlagZu(sim) };
      };
      const { sim, treffer } = schlagAus(AN_DER_WAND);
      expect(treffer).toBe(true);
      expect(gegner(sim, 1)!.hp).toBe(Math.max(0, 100 - waffe.schaden));
      const s = sim.getState();
      const e = gegner(sim, 1)!;
      const d = Math.hypot(e.pos.x - s.player.pos.x, e.pos.z - s.player.pos.z);
      expect(d).toBeGreaterThan(1.6);
      expect(d).toBeLessThanOrEqual(ANGRIFF_UEBER_BRUESTUNG_M + 0.2);

      expect(schlagAus(VORDERKANTE).treffer).toBe(false);
    },
  );

  it("E halten: alle 1,2 s +60, höchstens bis max; unter Druck kein Fortschritt; kein Sold", () => {
    const sim = sektorSim(AN_DER_WAND);
    sim._setSegmentHp(2, 100);
    const E = cmd({ interact: true });
    const anteile: number[] = [];
    for (let i = 1; i <= 71; i += 1) {
      sim.tick(E, DT);
      anteile.push(sim.getState().player.flicken?.anteil ?? -1);
    }
    expect(sim.getState().bruestung[2]!.hp).toBe(100);
    expect(sim.getState().player.flicken).toMatchObject({
      segment: "nische-3",
      unterDruck: false,
    });
    expect(anteile[35]!).toBeGreaterThan(anteile[10]!);
    expect(anteile[70]!).toBeGreaterThan(0.95);
    sim.tick(E, DT);
    expect(sim.getState().bruestung[2]!.hp).toBe(160);
    expect(ereignisse(sim, "segmentGeflickt")).toEqual([
      {
        art: "segmentGeflickt",
        segment: "nische-3",
        hp: 160,
        pos: {
          x: (N3.bruestungsLinie.a.x + N3.bruestungsLinie.b.x) / 2,
          y: N3.bruestungsLinie.a.y,
          z: N3.bruestungsLinie.a.z,
        },
      },
    ]);
    for (let i = 0; i < 3 * 72; i += 1) sim.tick(E, DT);
    expect(sim.getState().bruestung[2]!.hp).toBe(300);
    // Voll: nichts mehr zu flicken.
    expect(sim.getState().player.flicken).toBeNull();
    expect(sim.getState().einsatz.einsatzSold).toBe(0);

    // Unter Druck: ein Toter an Nische 3.
    const sim2 = sektorSim(AN_DER_WAND);
    sim2._setSegmentHp(2, 100);
    sim2.spawnEnemy("schlurfer", anLinie(N3_X - 1), 2);
    for (let i = 0; i < 180; i += 1) sim2.tick(E, DT);
    expect(sim2.getState().bruestung[2]!.hp).toBe(100);
    expect(sim2.getState().player.flicken).toMatchObject({
      segment: "nische-3",
      unterDruck: true,
      anteil: 0,
    });

    // E an Segment 3 (Nische 4) flickt nicht Segment 2 (Nische 3).
    const sim3 = sektorSim(anWand(3));
    sim3._setSegmentHp(2, 100);
    for (let i = 0; i < 180; i += 1) sim3.tick(E, DT);
    expect(sim3.getState().bruestung[2]!.hp).toBe(100);
    expect(sim3.getState().player.flicken).toBeNull();
  });

  it("flicken: Loslassen von E setzt die Lagen-Uhr zurück", () => {
    const sim = sektorSim(AN_DER_WAND);
    sim._setSegmentHp(2, 100);
    for (let i = 0; i < 60; i += 1) sim.tick(cmd({ interact: true }), DT);
    sim.tick(cmd(), DT);
    expect(sim.getState().player.flicken?.anteil).toBe(0);
    for (let i = 0; i < 71; i += 1) sim.tick(cmd({ interact: true }), DT);
    expect(sim.getState().bruestung[2]!.hp).toBe(100);
  });

  it("zu Beginn jeder Etappe alle Segmente voll", () => {
    const s = sektorSim(undefined, 5).getState();
    expect(s.bruestung).toHaveLength(4);
    for (const b of s.bruestung) {
      expect(b).toMatchObject({ hp: 300, maxHp: 300, offen: false });
    }
  });

  it("spieler im vorfeld: nahe Tote greifen ihn direkt an, er ist nicht am Segment", () => {
    const sim = sektorSim({ x: 7, y: 0, z: 27.5 });
    sim.spawnEnemy("schlurfer", anLinie(N3_X), 2);
    let angriff = false;
    for (let i = 0; i < 120; i += 1) {
      sim.tick(cmd({ interact: true }), DT);
      expect(gegner(sim, 1)?.zustand).not.toBe("an_bruestung");
      if (gegner(sim, 1)?.zustand === "angriff") angriff = true;
      expect(sim.getState().player.flicken).toBeNull();
    }
    expect(angriff).toBe(true);
    expect(sim.getState().bruestung[2]!.hp).toBe(300);
  });

  it("HL-33: beim Klettern blickt der Tote in Kletterrichtung (Trefferkörper)", () => {
    // Spieler seitlich versetzt: an der Brüstung schaut der Tote zu ihm.
    const sim = sektorSim({ ...AN_DER_WAND, x: AN_DER_WAND.x + 2.5 });
    sim._setSegmentHp(2, 0);
    sim.spawnEnemy("schlurfer", anLinie(N3_X - 1), 2);
    let geprueft = 0;
    let vorher: Vec3 | undefined;
    for (let i = 0; i < 200; i += 1) {
      sim.tick(cmd(), DT);
      const e = gegner(sim, 1)!;
      if (e.zustand === "klettern") {
        vorher ??= { ...e.pos };
        // Die Bahn führt von draußen in den Graben (−z).
        expect(e.blick.z).toBeLessThan(-0.9);
        geprueft += 1;
      } else if (vorher) break;
    }
    expect(geprueft).toBeGreaterThan(80);
  });

  it("flicken während des Kletterns: der Kletterer landet auf dem Feuertritt, der nächste klettert nicht", () => {
    const sim = sektorSim();
    sim._setSegmentHp(2, 0);
    sim.spawnEnemy("schlurfer", anLinie(N3_X - 1), 2);
    sim.spawnEnemy("schlurfer", anLinie(8), 2);
    for (let i = 0; i < 46; i += 1) sim.tick(cmd(), DT);
    expect(gegner(sim, 1)?.zustand).toBe("klettern");
    sim._setSegmentHp(2, 60);
    let gelandet: Vec3 | undefined;
    for (let i = 0; i < 120 && !gelandet; i += 1) {
      sim.tick(cmd(), DT);
      const a = gegner(sim, 1)!;
      if (a.zustand !== "klettern") gelandet = { ...a.pos };
      expect(gegner(sim, 2)?.zustand).toBe("an_bruestung");
    }
    expect(gelandet).toBeDefined();
    const p = gelandet!;
    expect(p.y).toBeLessThan(0);
    expect(p.z).toBeGreaterThan(21.8);
    expect(p.z).toBeLessThan(24.2);
    expect(stecktKapsel(p)).toBe(false);
    // Und er steht dort auf Boden: ein paar Ticks später nicht tiefer
    // als die Grabensohle und weiterhin frei.
    for (let i = 0; i < 20; i += 1) sim.tick(cmd(), DT);
    const a = gegner(sim, 1)!;
    expect(stecktKapsel(a.pos)).toBe(false);
    expect(a.pos.y).toBeGreaterThanOrEqual(-2.7 - 1e-6);
    expect(sim.getState().bruestung[2]!.offen).toBe(false);
  });

  it("spatenwucht an der brüstung: Toter kehrt zurück und schlägt weiter", () => {
    const sim = sektorSim(AN_DER_WAND);
    sim.spawnEnemy("schlurfer", anLinie(N3_X), 2);
    for (let i = 0; i < 30; i += 1) sim.tick(cmd(), DT);
    expect(schlagZu(sim)).toBe(true);
    const linieZ = N3.angriffsLinie.a.z;
    // Spieler tritt von der Wand zurück: nicht mehr am Segment.
    sim._setSpielerPos(VORDERKANTE);
    let zurueckNach = -1;
    let hp4 = 0;
    for (let i = 1; i <= 300; i += 1) {
      sim.tick(cmd(), DT);
      const e = gegner(sim, 1)!;
      // Kein Watchdog-Eingriff: nie weit weg (keine Relokation) …
      expect(Math.abs(e.pos.z - linieZ)).toBeLessThan(3);
      if (zurueckNach < 0 && e.zustand === "an_bruestung") zurueckNach = i;
      if (i === 240) hp4 = sim.getState().bruestung[2]!.hp;
    }
    // … und lange vor den 4 s Stillstand wieder am Segment.
    expect(zurueckNach).toBeGreaterThan(0);
    expect(zurueckNach).toBeLessThan(120);
    expect(gegner(sim, 1)?.zustand).toBe("an_bruestung");
    expect(sim.getState().bruestung[2]!.hp).toBeLessThan(hp4);
    expect(hp4).toBeLessThan(300);
  });

  it("spieler tot: Tote an der Brüstung schlagen wieder die Sandsäcke, E flickt nicht", () => {
    const sim = sektorSim(AN_DER_WAND);
    sim.spawnEnemy("schlurfer", anLinie(N3_X - 1), 2);
    for (let i = 0; i < 30; i += 1) sim.tick(cmd(), DT);
    expect(sim.getState().bruestung[2]!.hp).toBe(300);
    sim.applyDamage(1000);
    expect(() => {
      for (let i = 0; i < 180; i += 1) sim.tick(cmd({ interact: true }), DT);
    }).not.toThrow();
    const s = sim.getState();
    expect(s.player.tot).toBe(true);
    expect(s.bruestung[2]!.hp).toBeCloseTo(240, 6);
    expect(s.player.flicken).toBeNull();
    expect(gegner(sim, 1)?.zustand).toBe("an_bruestung");
  });
});

describe("Brüstung verstärken in der Sim (HL-10)", () => {
  it("bruestungHpFaktor 1,6: alle Segmente 480, nach dem Vorrücken wieder voll mit 480", () => {
    const sim = createSim(1, sektorGreybox, {
      waves: true,
      abschnitt,
      bruestungHpFaktor: 1.6,
    });
    for (const sg of sim.getState().bruestung) {
      expect(sg.maxHp).toBe(480);
      expect(sg.hp).toBe(480);
    }
    sim._brichWelle();
    sim.tick(cmd(), DT);
    expect(sim.getState().einsatz.phase).toBe("stopp");
    sim._setSegmentHp(1, 0);
    sim.vorruecken();
    let s = sim.getState();
    let ticks = 0;
    while (s.einsatz.phase !== "etappe" && ticks < 40 * 60) {
      // Nachzügler fallen per Testeingang, bevor sie den Spieler erreichen.
      for (const e of s.enemies) {
        if (e.zustand !== "tot") sim._schadeGegner(e.id, 1e6);
      }
      sim.tick(cmd(), DT);
      ticks += 1;
      s = sim.getState();
    }
    expect(s.einsatz.phase).toBe("etappe");
    expect(s.einsatz.etappe).toBe(2);
    for (const sg of s.bruestung) {
      expect(sg.maxHp).toBe(480);
      expect(sg.hp).toBe(480);
      expect(sg.offen).toBe(false);
    }
  });

  it("ohne Faktor bleibt es bei 300 je Segment", () => {
    const sim = createSim(1, sektorGreybox);
    for (const sg of sim.getState().bruestung) expect(sg.maxHp).toBe(300);
  });
});
