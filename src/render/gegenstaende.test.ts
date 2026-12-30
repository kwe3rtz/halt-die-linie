import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  NullEngine,
  Scene,
  StandardMaterial,
  type AbstractMesh,
} from "@babylonjs/core";
import { langgewehrM98, pistoleP08 } from "../data/waffen";
import { REQUISIT_ARTEN, abschnitt, sektorGreybox } from "../data/sektor";
import type { FundstellenArt, SimState } from "../sim";
import { erzeugeGegenstaende, HELLIGKEIT } from "./gegenstaende";
import { createCollisionWorld, sichtlinie } from "../sim/collision";
import { SCHILD, schildOrt } from "./schilder";
import { Bau } from "./gegenstandsformen";
import * as modelle from "./gegenstandsmodelle";

type Fundstellen = SimState["fundstellen"];
type Sperre = SimState["stellung"]["sperre"];
const ARTEN: readonly FundstellenArt[] = ["leiche", "kiste", "tornister"];

let engine: NullEngine;
let scene: Scene;
let sack: StandardMaterial;
let g: ReturnType<typeof erzeugeGegenstaende>;
beforeEach(() => {
  engine = new NullEngine();
  scene = new Scene(engine);
  sack = new StandardMaterial("sack", scene);
  g = erzeugeGegenstaende(scene, sektorGreybox.boxes, 0, sack);
});
afterEach(() => {
  g.dispose();
  expect(scene.meshes).toHaveLength(0);
  expect(scene.transformNodes).toHaveLength(0);
  // Nur das geliehene Sandsack-Material bleibt (und Babylons Standard).
  expect(
    scene.materials.filter((m) => /gegenstand|sperre/.test(m.name)),
  ).toHaveLength(0);
  expect(scene.materials).toContain(sack);
  engine.dispose();
});

const funde = (gefuellt: boolean): Fundstellen =>
  ARTEN.map((art, i) => ({
    id: `f1-${i}`,
    art,
    pos: abschnitt.fundKandidaten[i * 4]!,
    gefuellt,
  }));
const dreiecke = (ms: readonly AbstractMesh[]) =>
  ms.reduce((s, m) => s + m.getTotalIndices() / 3, 0);
const mit = (name: string) =>
  scene.meshes.filter((m) => m.name.startsWith(name));

describe("Gegenstände (HL-66)", () => {
  it("bleibt im Budget: wenige Meshes, höchstens 6.000 Dreiecke je Stück", () => {
    g.baueLaternen(sektorGreybox.meta!.lichter);
    g.syncTelefon(abschnitt.feldtelefon);
    g.syncKiste(abschnitt.munitionskiste, "bereit");
    g.syncFundstellen(funde(true), null);
    g.syncRequisiten(
      REQUISIT_ARTEN.map((art, i) => ({
        art,
        pos: abschnitt.requisitenKandidaten[i]!,
      })),
    );
    // Alle Laternen zusammen je Oberfläche ein Mesh.
    expect(mit("laternen")).toHaveLength(4);
    expect(mit("requisiten").length).toBeLessThanOrEqual(4);
    for (const name of [
      "feldtelefon",
      "munitionskiste",
      ...ARTEN.map((a) => `fund_${a}`),
    ]) {
      const ms = mit(name);
      expect(ms.length, name).toBeGreaterThan(0);
      expect(ms.length, name).toBeLessThanOrEqual(3);
      expect(dreiecke(ms), name).toBeGreaterThan(300);
      expect(dreiecke(ms), name).toBeLessThan(6000);
    }
    expect(scene.meshes.length).toBeLessThanOrEqual(23);
    for (const m of scene.meshes) {
      expect(m.isPickable).toBe(false);
      expect(m.isWorldMatrixFrozen).toBe(true);
    }
  });

  it("Wegweiser (HL-68): hängen frei sichtbar an der Wand", () => {
    const schilder = sektorGreybox.meta.schilder!;
    expect(new Set(schilder.map((s) => s.text)).size).toBe(3);
    const zuWand = createCollisionWorld(sektorGreybox);
    for (const s of schilder) {
      const o = schildOrt(sektorGreybox.boxes, s);
      const wo = `${s.text} ${o.x.toFixed(1)}/${o.z.toFixed(1)}`;
      const vor = (d: number) => ({
        x: o.x + Math.sin(o.yaw) * d,
        y: o.y,
        z: o.z + Math.cos(o.yaw) * d,
      });
      // Hängt an einer Wand, und aus 2 m davor sieht man es frei.
      expect(sichtlinie(zuWand, vor(0.05), vor(-0.4)), wo).toBe(false);
      expect(sichtlinie(zuWand, vor(2), vor(0.05)), wo).toBe(true);
    }
  });

  it("Wegweiser sind kleine, matte Holztafeln und behalten alle Texte und Pfeile", () => {
    const ctx = {
      fillStyle: "",
      font: "",
      fillRect: vi.fn(),
      fillText: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      fill: vi.fn(),
    };
    const canvas = {
      width: 1,
      height: 1,
      getContext: () => ctx,
    } as unknown as ReturnType<NullEngine["createCanvas"]>;
    vi.spyOn(engine, "createCanvas").mockReturnValue(canvas);
    const schilder = sektorGreybox.meta.schilder!;
    g.baueSchilder(schilder);
    expect(SCHILD.breite).toBeLessThan(1);
    expect(SCHILD.hoehe).toBeLessThan(0.22);
    const schrift = scene.getMeshByName("schilder_schrift")!;
    expect(schrift.getTotalIndices()).toBe(schilder.length * 6);
    expect(
      (schrift.material as StandardMaterial).emissiveColor.toLuminance(),
    ).toBeLessThan(0.13);
    expect(new Set(ctx.fillText.mock.calls.map(([text]) => text))).toEqual(
      new Set(schilder.map((s) => s.text)),
    );
    expect(ctx.fill.mock.calls.length).toBeGreaterThanOrEqual(3);
    expect(mit("schilder")).toHaveLength(2);
  });

  it("teilt die Materialien zwischen gleichen Oberflächen", () => {
    g.syncFundstellen(funde(true), null);
    const mats = new Set(mit("fund_").map((m) => m.material));
    // Holz, Glattes, Stoff, Fell, Metall: je Oberfläche genau eins.
    expect(mats.size).toBeLessThanOrEqual(5);
    g.syncTelefon(abschnitt.feldtelefon);
    g.baueLaternen(sektorGreybox.meta!.lichter);
    const metall = [...mit("laternen"), ...mit("feldtelefon")].filter((m) =>
      m.name.endsWith("_metall"),
    );
    expect(metall).toHaveLength(2);
    expect(metall[0]!.material).toBe(metall[1]!.material);
  });

  it("HL-67: Uniform und Zeltbahn aus Stoff, Fell nur am Tornister", () => {
    for (const voll of [true, false]) {
      g.syncFundstellen(funde(voll), null);
      const bild = (name: string) =>
        (
          (scene.getMeshByName(name)?.material as StandardMaterial | undefined)
            ?.diffuseTexture as { url?: string } | undefined
        )?.url;
      expect(bild("fund_leiche_f1-0_stoff")).toContain("texturen/tuch.webp");
      expect(bild("fund_tornister_f1-2_fell")).toContain("texturen/fell.webp");
      expect(scene.getMeshByName("fund_leiche_f1-0_fell")).toBeNull();
      // Leder und Haut bleiben ohne Gewebe.
      expect(bild("fund_leiche_f1-0_tuch") ?? "").not.toContain("tuch.webp");
    }
  });

  it("HL-67: Fell läuft an der senkrechten Klappe mit, statt zu verschmieren", () => {
    const b = new Bau();
    b.flaeche(
      "fell",
      1,
      4,
      (u, v) => [u, 1 - v, 0],
      () => "#FFFFFF",
    );
    const [t] = b.meshes("klappe", scene);
    const uv = t!.mesh.getVerticesData("uv")!;
    const v = Array.from(uv).filter((_, i) => i % 2 === 1);
    expect(Math.max(...v) - Math.min(...v)).toBeCloseTo(1 / 0.6, 3);
    t!.mesh.dispose();
  });

  it("Munitionskiste: leer sieht anders aus, nur beim Wechsel neu gebaut", () => {
    const p = abschnitt.munitionskiste;
    g.syncKiste(p, "bereit");
    const voll = mit("munitionskiste");
    const n = dreiecke(voll);
    g.syncKiste(p, "reserveVoll");
    expect(mit("munitionskiste")).toEqual(voll);
    g.syncKiste(p, "leer");
    const leer = mit("munitionskiste");
    expect(voll.every((m) => m.isDisposed())).toBe(true);
    expect(dreiecke(leer)).toBeLessThan(n);
    expect((leer[0]!.material as StandardMaterial).emissiveColor).toEqual(
      HELLIGKEIT.leer,
    );
    g.syncKiste(p, "bereit");
    expect(dreiecke(mit("munitionskiste"))).toBe(n);
  });

  it("Fundstellen: voll, in Reichweite, geplündert, weg", () => {
    const schein = () =>
      (mit("fund_leiche")[0]!.material as StandardMaterial).emissiveColor;
    g.syncFundstellen(funde(true), null);
    const vorher = mit("fund_leiche");
    expect(schein()).toEqual(HELLIGKEIT.fund);
    g.syncFundstellen(funde(true), "f1-0");
    expect(schein()).toEqual(HELLIGKEIT.nah);
    expect(mit("fund_leiche")).toEqual(vorher); // nur das Material wechselt
    const stoff = () =>
      mit("fund_leiche").find((m) => m.name.endsWith("_stoff"))!;
    const mitte = stoff().getBoundingInfo().boundingBox.centerWorld;
    g.syncFundstellen(funde(false), "f1-0");
    expect(schein()).toEqual(HELLIGKEIT.leer);
    expect(vorher.every((m) => m.isDisposed())).toBe(true);
    // Geplündert bleibt es am selben Platz liegen.
    const jetzt = stoff().getBoundingInfo().boundingBox.centerWorld;
    expect(Math.hypot(jetzt.x - mitte.x, jetzt.z - mitte.z)).toBeLessThan(0.4);
    g.syncFundstellen([], null);
    expect(mit("fund_")).toHaveLength(0);
  });

  it("Funde liegen nicht in Requisiten", () => {
    // Nachbarplätze in den Daten: 0,9 m auseinander.
    g.syncRequisiten([{ art: "kiste", pos: { x: -11.7, y: -2.5, z: 19.4 } }]);
    g.syncFundstellen(
      [
        {
          id: "a",
          art: "leiche",
          pos: { x: -11, y: -2.5, z: 20 },
          gefuellt: true,
        },
      ],
      null,
    );
    const huelle = (ms: AbstractMesh[]) => {
      const b = ms.map((m) => m.getBoundingInfo().boundingBox);
      return {
        minX: Math.min(...b.map((x) => x.minimumWorld.x)),
        maxX: Math.max(...b.map((x) => x.maximumWorld.x)),
        minZ: Math.min(...b.map((x) => x.minimumWorld.z)),
        maxZ: Math.max(...b.map((x) => x.maximumWorld.z)),
      };
    };
    const a = huelle(mit("requisiten"));
    const b = huelle(mit("fund_"));
    expect(
      a.maxX < b.minX || b.maxX < a.minX || a.maxZ < b.minZ || b.maxZ < a.minZ,
    ).toBe(true);
  });

  it("neuer Abschnitt räumt die alten Requisiten weg", () => {
    const pos = abschnitt.requisitenKandidaten[0]!;
    g.syncRequisiten([{ art: "fass", pos }]);
    const alt = [...scene.meshes];
    g.syncRequisiten([{ art: "sandsaecke", pos }]);
    expect(alt.every((m) => m.isDisposed())).toBe(true);
    expect(scene.meshes).toHaveLength(1);
    expect(scene.meshes[0]!.material).toBe(sack);
    g.syncRequisiten([]);
    expect(scene.meshes).toHaveLength(0);
  });

  it("Sperre: füllt ihre Box, sackt mit dem Schaden, Vorschau in Grün/Rot", () => {
    const box = {
      minX: 1,
      maxX: 1.6,
      minY: -2.7,
      maxY: -1.5,
      minZ: 15,
      maxZ: 17.4,
    };
    const zeige = (hp: number | null, vorschau: Sperre["vorschau"] = null) =>
      g.syncSperre({
        steht: hp === null ? null : { box, hp, maxHp: 200 },
        verfuegbar: true,
        vorschau,
      });
    const hoehe = () =>
      Math.max(
        ...mit("sperre_").map((m) => {
          m.computeWorldMatrix(true);
          return m.getBoundingInfo().boundingBox.maximumWorld.y;
        }),
      ) - box.minY;
    zeige(200);
    expect(hoehe()).toBeGreaterThan(1.1);
    expect(hoehe()).toBeLessThan(1.25);
    for (const m of mit("sperre_")) {
      const b = m.getBoundingInfo().boundingBox;
      expect(b.minimumWorld.x).toBeGreaterThan(box.minX - 0.1);
      expect(b.maximumWorld.x).toBeLessThan(box.maxX + 0.1);
      expect(b.minimumWorld.z).toBeGreaterThan(box.minZ - 0.1);
      expect(b.maximumWorld.z).toBeLessThan(box.maxZ + 0.1);
    }
    zeige(20);
    expect(hoehe()).toBeLessThan(0.75);
    zeige(null, { box, ok: true, anteil: 0.5 });
    const farbe = () =>
      (mit("sperre_vorschau")[0]!.material as StandardMaterial).emissiveColor;
    expect(farbe().g).toBeGreaterThan(farbe().r);
    zeige(null, { box, ok: false, anteil: 0.5 });
    expect(farbe().r).toBeGreaterThan(farbe().g);
    zeige(null);
    expect(mit("sperre_").every((m) => !m.isEnabled())).toBe(true);
  });
});

describe("Formen (HL-66)", () => {
  const grenzen = (bau: (b: Bau) => void) => {
    const b = new Bau();
    bau(b);
    const boxen = b
      .meshes("x", scene)
      .map((t) => t.mesh.getBoundingInfo().boundingBox);
    const aus = (["x", "y", "z"] as const).map((a) => [
      Math.min(...boxen.map((q) => q.minimumWorld[a])),
      Math.max(...boxen.map((q) => q.maximumWorld[a])),
    ]);
    for (const m of [...scene.meshes]) m.dispose();
    return aus as [number, number][];
  };
  it.each([
    ["munitionskiste", (b: Bau) => modelle.munitionskiste(b, true)],
    ["munitionskiste", (b: Bau) => modelle.munitionskiste(b, false)],
    ["leiche", (b: Bau) => modelle.gefallener(b, true)],
    ["leiche", (b: Bau) => modelle.gefallener(b, false)],
    ["kiste", (b: Bau) => modelle.fundkiste(b, true)],
    ["kiste", (b: Bau) => modelle.fundkiste(b, false)],
    ["tornister", (b: Bau) => modelle.tornister(b, true)],
    ["tornister", (b: Bau) => modelle.tornister(b, false)],
    ["requisitkiste", modelle.requisitkiste],
    ["fass", modelle.fass],
    ["drahtrolle", modelle.drahtrolle],
  ] as const)("%s %#: steht auf dem Boden und in seiner Fläche", (art, bau) => {
    const [x, y, z] = grenzen(bau);
    const f = modelle.MASSE[art];
    expect(y![0]).toBeGreaterThan(-0.03);
    expect(y![0]).toBeLessThan(0.03);
    expect(y![1]).toBeLessThan(f.hoehe + 0.05);
    for (const [[von, bis], mass] of [
      [x!, f.breite],
      [z!, f.tiefe],
    ] as const) {
      expect(von).toBeGreaterThan(-mass / 2 - 0.05);
      expect(bis).toBeLessThan(mass / 2 + 0.05);
    }
  });
  it("abgeworfene Magazine: ein Mesh, volle zeigen Patronen", () => {
    for (const w of [langgewehrM98.id, pistoleP08.id, "andere"]) {
      const n = [0, 5].map((kugeln) => {
        const b = new Bau();
        modelle.liegendesMagazin(b, w, kugeln);
        const t = b.meshes("m", scene);
        expect(t).toHaveLength(1);
        const summe = dreiecke(t.map((q) => q.mesh));
        t[0]!.mesh.dispose();
        return summe;
      });
      expect(n[1]).toBeGreaterThan(n[0]!);
      expect(n[1]).toBeLessThan(700);
    }
  });
});
