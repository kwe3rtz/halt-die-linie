// HL-68: Zwei Rundwege. Die Toten kommen nicht nur als Schlange hinterher,
// einige schneiden dem Spieler den Weg ab – höchstens `ABSCHNEIDEN_MAX`.
import { describe, expect, it } from "vitest";
import { gegnerDefs } from "../data/gegner";
import { sektorGreybox } from "../data/sektor";
import { ABSCHNEIDEN_MAX } from "../data/wahrnehmung";
import { teileEin, wegAussenherum, type Jaeger } from "./abschneiden";
import { createCollisionWorld } from "./collision";
import { spawnEnemy, updateEnemies, type EnemyEntity } from "./enemies";
import type { Vec3 } from "./math";
import { kuerzesterWeg } from "./navgraph";
import type { WahrnehmungsKontext } from "./wahrnehmung";

const graph = sektorGreybox.meta.navGraph;
const welt = createCollisionWorld(sektorGreybox);
const knoten = (id: string): Vec3 => graph.knoten.find((k) => k.id === id)!.pos;

describe("kürzester Weg nach Metern (HL-68)", () => {
  it("wählt den kürzeren der beiden Rundwege, nicht den mit weniger Knoten", () => {
    const { pfad, laenge } = kuerzesterWeg(graph, "h-1", "h-8");
    // Hinten entlang sind es gut 50 m, vorn herum über 60.
    expect(pfad).toContain("h-4");
    expect(pfad).not.toContain("rl-b");
    expect(laenge).toBeGreaterThan(44);
    expect(laenge).toBeLessThan(60);
  });

  it("umgeht gesperrte Knoten; ohne Weg bleibt der Pfad leer", () => {
    const { pfad } = kuerzesterWeg(graph, "h-1", "h-4", new Set(["h-2"]));
    expect(pfad).toContain("vb");
    expect(kuerzesterWeg(graph, "h-1", "vor-1").pfad).toEqual([]);
    expect(kuerzesterWeg(graph, "h-1", "h-1").pfad).toEqual(["h-1"]);
  });
});

describe("Den Weg abschneiden (HL-68)", () => {
  const jaeger = (n: number): Jaeger[] =>
    Array.from({ length: n }, (_, i) => ({
      id: i + 1,
      pos: { x: i * 2, y: 0, z: 0 },
      aussenherum: false,
    }));
  const hier: Vec3 = { x: -3, y: 0, z: 0 };

  it("jeder dritte geht außen herum, die hintersten zuerst, höchstens drei", () => {
    expect([...teileEin(jaeger(2), hier)]).toEqual([]);
    expect([...teileEin(jaeger(3), hier)]).toEqual([3]);
    expect([...teileEin(jaeger(7), hier)]).toEqual([7, 6]);
    expect(teileEin(jaeger(30), hier).size).toBe(ABSCHNEIDEN_MAX);
  });

  it("wer schon außen herum geht, bleibt dabei", () => {
    const j = jaeger(6).map((x) => ({ ...x, aussenherum: x.id === 1 }));
    expect([...teileEin(j, hier)]).toEqual([1, 6]);
  });

  it("der Weg meidet die Seite der Verfolger", () => {
    // Spieler hinten im Westgang, Verfolger kommen über die West-Verbindung.
    const weg = wegAussenherum(graph, "rl-1", "h-1m", knoten("va"), "va")!;
    expect(weg.at(-2)).toBe("h-2");
    expect(weg).toContain("vb");
    // Auch wenn der vorderste schon bei ihm steht.
    const nah = { ...knoten("h-1m"), x: knoten("h-1m").x - 1 };
    expect(wegAussenherum(graph, "rl-1", "h-1m", nah, "h-1m")!.at(-2)).toBe(
      "h-2",
    );
  });

  it("sechs Jagende kreisen einen stillen Spieler von beiden Seiten ein", () => {
    const def = gegnerDefs.find((d) => d.id === "schlurfer")!;
    const spieler = { ...knoten("h-1m"), y: -2.66 };
    // Taub und blind bis auf die Nähe: Sie folgen nur der Fährte.
    const sinne: WahrnehmungsKontext = {
      laerm: [],
      faktor: 0.1,
      neuesStreifZiel: () => "rl-5",
    };
    const lauf = (): { west: number; ost: number } => {
      let tote: EnemyEntity[] = Array.from({ length: 6 }, (_, i) => {
        const p = { x: -22.9 + (i % 3), y: -2.6, z: 18.6 + Math.floor(i / 3) };
        const e = spawnEnemy(def, i + 1, p);
        e.drinnen = true;
        e.zustand = "im_graben";
        e.faehrte = { ...spieler };
        e.gedaechtnis = 60;
        return e;
      });
      const von = new Map<number, "west" | "ost">();
      for (let i = 0; i < 60 * 45; i += 1) {
        tote = updateEnemies(
          tote,
          welt,
          spieler,
          true,
          () => undefined,
          1 / 60,
          { graph, zielFuer: () => "", reinfKnoten: "" },
          undefined,
          sinne,
        );
        for (const e of tote) {
          if (von.has(e.id)) continue;
          const dx = e.pos.x - spieler.x;
          if (Math.abs(dx) < 2.5 && e.pos.z < 12.4) {
            von.set(e.id, dx < 0 ? "west" : "ost");
          }
        }
      }
      const seiten = [...von.values()];
      return {
        west: seiten.filter((s) => s === "west").length,
        ost: seiten.filter((s) => s === "ost").length,
      };
    };
    const a = lauf();
    expect(a).toEqual({ west: 4, ost: 2 });
    expect(lauf()).toEqual(a);
  });

  it("wechselt die Fährte dauernd, läuft er nicht zum Knoten hinter sich zurück", () => {
    const def = gegnerDefs.find((d) => d.id === "schlurfer")!;
    // Zwischen h-4 (hinter ihm) und h-3, der Spieler tänzelt am Knick.
    const e = spawnEnemy(def, 1, { x: -5, y: -2.6, z: 8.3 });
    e.drinnen = true;
    e.zustand = "im_graben";
    const sinne: WahrnehmungsKontext = {
      laerm: [],
      faktor: 0.1,
      neuesStreifZiel: () => "rl-5",
    };
    for (let i = 0; i < 60 * 3; i += 1) {
      const ziel = Math.floor(i / 20) % 2 === 0 ? "h-2" : "h-1m";
      e.faehrte = { ...knoten(ziel) };
      e.gedaechtnis = 5;
      updateEnemies(
        [e],
        welt,
        { ...knoten("h-1m"), y: -2.66 },
        true,
        () => undefined,
        1 / 60,
        { graph, zielFuer: () => "", reinfKnoten: "" },
        undefined,
        sinne,
      );
    }
    expect(e.pos.x).toBeLessThan(-9);
  });
});
