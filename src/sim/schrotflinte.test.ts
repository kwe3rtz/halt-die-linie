// HL-93: Grabenflinte M97 – Schrote, Abfall, Einzelladen, Panzerung, Kauf und
// Gleichgewicht im Rechenmodell.
import { describe, expect, it } from "vitest";
import { grabenflinteM97 } from "../data/neue-waffen";
import { langgewehrM98, pistoleP08 } from "../data/waffen";
import { durchschlagsKette } from "./durchschlag";
import {
  createSim,
  type Hand,
  type InputCommand,
  type LevelData,
  type Sim,
} from "./index";
import { migriere, neuerFortschritt, startAusruestung } from "./fortschritt";
import { bewerteEtappe, tiefsteHaltbareEtappe } from "./rechenmodell";
import { buendle } from "./schrot";
import { kampfwerte, kaufe, simOptionen, vollausbau } from "./upgrades";
import {
  brichNachladenAb,
  createWeaponState,
  hebeMagazinAuf,
  reload,
} from "./weapon";

const DT = 1 / 60;
const ebene: LevelData = {
  boxes: [{ center: { x: 0, y: -0.5, z: 0 }, size: { x: 200, y: 1, z: 200 } }],
  spawnPoints: [{ x: 0, y: 1, z: 0 }],
};
const cmd = (
  b: Partial<InputCommand["buttons"]> = {},
  wechsel: Hand | null = null,
): InputCommand => ({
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
    ...b,
  },
  wechsel,
});

function flinte(seed = 1): Sim {
  const s = createSim(seed, ebene, { weapon: grabenflinteM97 });
  for (let i = 0; i < 60; i++) s.tick(cmd(), DT);
  return s;
}

/**
 * Ein Schuss geradeaus auf einen Schlurfer in `abstand` m.
 * Liefert den Zustand nach dem Schuss.
 */
function schuss(seed: number, abstand: number, brust = false) {
  const s = flinte(seed);
  if (brust) {
    // Blick vom Auge auf die Brust senken; die Empfindlichkeit wird gemessen.
    const blick = (dy: number) => s.tick({ ...cmd(), look: { dx: 0, dy } }, DT);
    blick(1);
    const jeEinheit = s.getState().player.pitch;
    blick(-Math.atan(0.35 / abstand) / jeEinheit - 1);
  }
  const p = s.getState().player;
  const fuss = {
    x: p.pos.x + Math.sin(p.yaw) * abstand,
    y: 0,
    z: p.pos.z + Math.cos(p.yaw) * abstand,
  };
  s.spawnEnemy("schlurfer", fuss);
  s.tick(cmd({ fire: true }), DT);
  return s.getState();
}

describe("Grabenflinte: ein Schuss (HL-93)", () => {
  it("auf 3 m fällt ein Schlurfer mit einem Schuss", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const st = schuss(seed, 3);
      expect(
        st.ereignisse.filter((e) => e.art === "kill"),
        `Saat ${seed}`,
      ).toHaveLength(1);
      // Neun Schrote, aber ein Treffer je Totem.
      expect(st.ereignisse.filter((e) => e.art === "treffer")).toHaveLength(1);
    }
  });

  it("auch auf die Brust gezielt, nur Panzerung rettet", () => {
    let ungepanzert = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const st = schuss(seed, 3, true);
      expect(st.player.pitch).toBeCloseTo(-Math.atan(0.35 / 3));
      if (st.enemies[0]!.panzerung !== null) continue;
      ungepanzert += 1;
      const kill = st.ereignisse.find((e) => e.art === "kill");
      expect(kill, `Saat ${seed}`).toMatchObject({ kopf: false });
    }
    expect(ungepanzert).toBeGreaterThan(40);
  });

  it("auf 20 m nicht, und weiter als 24 m reicht sie gar nicht", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const st = schuss(seed, 20);
      expect(st.ereignisse.some((e) => e.art === "kill")).toBe(false);
      expect(st.enemies[0]!.hp, `Saat ${seed}`).toBeGreaterThan(40);
      expect(schuss(seed, 26).ereignisse.some((e) => e.art === "treffer")).toBe(
        false,
      );
    }
  });

  it("meldet einen Schuss mit neun Endpunkten, gleich bei gleicher Saat", () => {
    const lies = (seed: number) => {
      const e = schuss(seed, 30).ereignisse.find((x) => x.art === "schuss");
      if (e?.art !== "schuss") throw new Error("kein Schuss");
      return e;
    };
    const a = lies(7);
    expect(a.schrote).toHaveLength(9);
    expect(a.schrote![0]).toEqual(a.nach);
    expect(new Set(a.schrote!.map((p) => `${p.x}|${p.y}`)).size).toBe(9);
    expect(lies(7)).toEqual(a);
    expect(lies(8).schrote).not.toEqual(a.schrote);
  });

  it("ein Schuss kostet eine Patrone; das M98 meldet keine Schrote", () => {
    const s = flinte();
    s.tick(cmd({ fire: true }), DT);
    expect(s.getState().player.weapon?.imLauf).toBe(4);
    const m = createSim(1, ebene, { weapon: langgewehrM98 });
    for (let i = 0; i < 60; i++) m.tick(cmd(), DT);
    m.tick(cmd({ fire: true }), DT);
    const e = m.getState().ereignisse.find((x) => x.art === "schuss");
    expect(e).toBeDefined();
    expect(e).not.toHaveProperty("schrote");
  });
});

describe("Schrote bündeln (HL-93)", () => {
  const p = { x: 0, y: 1, z: 2 };
  it("ein Eintrag je Totem, Schaden und Glieder summiert", () => {
    const w = buendle([
      { enemyId: 2, kopf: false, schaden: 10, punkt: p, glied: "armL" },
      { enemyId: 1, kopf: true, schaden: 30, punkt: p },
      { enemyId: 2, kopf: false, schaden: 5, punkt: p, glied: "armL" },
      { enemyId: 2, kopf: true, schaden: 4, punkt: p },
    ]);
    expect(w.map((x) => [x.enemyId, x.schaden, x.kopf])).toEqual([
      [2, 19, false],
      [1, 30, true],
    ]);
    expect(w[0]!.glieder.get("armL")).toBe(15);
  });

  it("Panzerung hält Schrot besser aus als eine Gewehrkugel", () => {
    const anteil = (def: typeof langgewehrM98) => {
      const t = { enemyId: 1, punkt: p, zone: "rumpf" as const, distanz: 2 };
      const ohne = durchschlagsKette(def, [t])[0]!.schaden;
      const mit = durchschlagsKette(def, [
        { ...t, panzer: { schluck: 0.5, dicke: 80 } },
      ])[0]!.schaden;
      return mit / ohne;
    };
    expect(anteil(langgewehrM98)).toBeCloseTo(0.5);
    expect(anteil(grabenflinteM97)).toBeCloseTo(0.5 / 3);
  });
});

describe("Grabenflinte: Patrone für Patrone (HL-93)", () => {
  const leere = (s: Sim, n: number) => {
    for (let k = 0; k < n; k++) {
      s.tick(cmd({ fire: true }), DT);
      for (let i = 0; i < 65; i++) s.tick(cmd(), DT);
    }
  };
  const waffe = (s: Sim) => s.getState().player.weapon!;

  it("lädt einzeln nach und verliert dabei nichts", () => {
    const s = flinte();
    leere(s, 3);
    expect(waffe(s).imLauf).toBe(2);
    s.tick(cmd({ reload: true }), DT);
    const stufen = new Set<number>();
    for (let i = 0; i < 130; i++) {
      s.tick(cmd(), DT);
      stufen.add(waffe(s).imLauf);
    }
    expect([...stufen]).toEqual([2, 3, 4, 5]);
    expect(waffe(s).kugelnGesamt).toBe(27);
    expect(s.getState().magazine).toHaveLength(0);
  });

  it.each([
    ["Feuern", cmd({ fire: true })],
    ["Waffenwechsel", cmd({}, "nahkampf")],
    ["Sprint", { ...cmd({ sprint: true }), move: { x: 0, y: 1 } }],
  ])("Abbruch durch %s: die Patrone in der Hand fällt", (_, abbruch) => {
    const s = flinte();
    leere(s, 3);
    s.tick(cmd({ reload: true }), DT);
    for (let i = 0; i < 50; i++) s.tick(cmd(), DT); // eine Patrone ist drin
    expect(waffe(s).imLauf).toBe(3);
    s.tick(abbruch, DT);
    s.tick(cmd(), DT);
    const liegt = s.getState().magazine;
    expect(liegt.map((m) => [m.waffe, m.kugeln])).toEqual([
      [grabenflinteM97.id, 1],
    ]);
  });

  it("Aufheben bringt sie zurück; die letzte Patrone fällt genau einmal", () => {
    const st = { ...createWeaponState(grabenflinteM97), imLauf: 0, reserve: 1 };
    expect(reload(st, grabenflinteM97)).toBe(true);
    brichNachladenAb(st, grabenflinteM97);
    brichNachladenAb(st, grabenflinteM97);
    expect([st.reserve, st.abwurf]).toEqual([0, [1]]);
    hebeMagazinAuf(st, grabenflinteM97, 1);
    expect(st.reserve).toBe(1);
  });
});

describe("Grabenflinte: Kauf und Gleichgewicht (HL-93)", () => {
  const ref = (id: string) => ({ art: "gekauft" as const, id });

  it("Kauf legt sie auf Platz 1, Gewicht zwischen P08 und M98", () => {
    const r = kaufe({ ...neuerFortschritt(), sold: 100 }, "flinte");
    if (!r.ok) throw new Error(r.grund);
    expect(r.f.sold).toBe(0);
    expect(r.f.ausruestung.langwaffe).toEqual(ref(grabenflinteM97.id));
    // Übersteht Speichern und Laden.
    expect(migriere(JSON.parse(JSON.stringify(r.f)))?.ausruestung).toEqual(
      r.f.ausruestung,
    );
    expect(simOptionen(kampfwerte(r.f, r.f.ausruestung)).weapon).toEqual(
      grabenflinteM97,
    );
    expect(grabenflinteM97.gewichtKg).toBeGreaterThan(pistoleP08.gewichtKg);
    expect(grabenflinteM97.gewichtKg).toBeLessThan(langgewehrM98.gewichtKg);
  });

  // Spitzgeschoss und Ladedrill gelten nur für Gewehre: Ohne Ausbau liegt die
  // Flinte gleichauf, hinter einem voll ausgebauten M98 bleibt sie zurück.
  it("im Modell gleichauf mit dem M98, aber kein Ersatz für den Vollausbau", () => {
    const vergleich = (upgrades: Record<string, number>) => {
      const k = (id: string) =>
        kampfwerte({ upgrades }, { ...startAusruestung(), langwaffe: ref(id) });
      const flinte = k(grabenflinteM97.id);
      const m98 = k(langgewehrM98.id);
      let schnitt = 0;
      for (let n = 1; n <= 9; n++) {
        schnitt += bewerteEtappe(flinte, n, 1).ld / bewerteEtappe(m98, n, 1).ld;
      }
      return {
        schnitt: schnitt / 9,
        tiefer:
          tiefsteHaltbareEtappe(flinte, 1) - tiefsteHaltbareEtappe(m98, 1),
      };
    };
    const start = vergleich({ flinte: 1 });
    expect(start.schnitt).toBeGreaterThan(0.88);
    expect(start.schnitt).toBeLessThan(1.05);
    expect(start.tiefer).toBe(0);
    const voll = vergleich(vollausbau());
    expect(voll.schnitt).toBeLessThan(0.8);
    expect(voll.tiefer).toBeLessThan(0);
  });
});
