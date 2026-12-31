// Das Drehbuch einer Etappe (HL-79a, design.md §6 „Das Drehbuch“): Seiten,
// Stöße, Stille und Krise am reinen Wellen-Director, dazu das erste Ziel
// jedes Trupps in der Sim.
import { describe, expect, it } from "vitest";
import { createRng } from "./rng";
import {
  createEtappenWellen,
  seitenPunkte,
  updateWave,
  wellenGroessen,
  type WaveContext,
  type WaveState,
} from "./wave";
import type { SimEreignis } from "./ereignisse";
import { createSim } from "./index";
import { seitlichNaechsteNische } from "./druck";
import { sektorGreybox } from "../data/sektor";
import {
  ERSTER_TRUPP_MAX_X,
  ERSTER_TRUPP_Z,
  ETAPPE_AUFBAU_S,
  KRISE_ZWEITER_FRUEHESTENS_S,
  KRISE_ZWEITER_SPAETESTENS_S,
  STILLE_S,
  STILLE_SPAETESTENS_S,
  ZANGE_VERSATZ_S,
} from "../data/wirtschaft";

const DT = 1 / 60;
const HAUPT = [
  { x: -18, y: 0, z: 61.5 },
  { x: 0, y: 0, z: 61.5 },
  { x: 18, y: 0, z: 61.5 },
];
const FLANKEN = [
  { x: -30, y: 0, z: 47 },
  { x: 30, y: 0, z: 47 },
];

interface Spawn {
  t: number;
  defId: string;
  x: number;
  z: number;
  welle: number;
}

/**
 * Prüfstand: `tot` = jeder fällt im Moment seines Spawns, `halte` = so viele
 * Gegner leben dauerhaft (z. B. 1 = einer bleibt am Leben).
 */
function lauf(etappe: number, seed: number, opt: { halte?: number } = {}) {
  const s: WaveState = createEtappenWellen(etappe);
  const spawns: Spawn[] = [];
  const ereignisse: { t: number; e: SimEreignis }[] = [];
  let t = 0;
  const ctx: WaveContext = {
    lebendeGegner: 0,
    spawnPunkte: HAUPT,
    flankenPunkte: FLANKEN,
    rng: createRng(seed),
    spawn: (defId, pos) => {
      spawns.push({ t, defId, x: pos.x, z: pos.z, welle: s.welle });
    },
    melde: (e) => ereignisse.push({ t, e }),
  };
  for (let i = 0; i < 400 * 60 && s.phase !== "gebrochen"; i += 1) {
    t += DT;
    ctx.lebendeGegner = opt.halte ?? 0;
    updateWave(s, ctx, DT);
  }
  const stoesse = ereignisse.flatMap((x) =>
    x.e.art === "stossBeginn" ? [{ t: x.t, ...x.e }] : [],
  );
  const starts = ereignisse.flatMap((x) =>
    x.e.art === "welleStart" ? [{ t: x.t, welle: x.e.welle }] : [],
  );
  const nebel = ereignisse.flatMap((x) =>
    x.e.art === "nebel" ? [{ t: x.t, zustand: x.e.zustand }] : [],
  );
  return { s, spawns, stoesse, starts, nebel };
}

describe("Drehbuch — Ablauf (HL-79a)", () => {
  it("bei gleichem Startwert laufen Seiten und Zeiten gleich ab", () => {
    for (const etappe of [1, 2, 4]) {
      const a = lauf(etappe, 11);
      const b = lauf(etappe, 11);
      expect(a.stoesse).toEqual(b.stoesse);
      expect(a.spawns).toEqual(b.spawns);
      expect(a.starts).toEqual(b.starts);
    }
    // … und ein anderer Startwert gibt einen anderen Ablauf.
    const seiten = (seed: number) =>
      lauf(1, seed)
        .stoesse.map((x) => x.seite)
        .join();
    expect(new Set([1, 2, 3, 4, 5, 6].map(seiten)).size).toBeGreaterThan(1);
  });

  it("die Etappe hat vier Wellen mit 4 + 1 Stößen: 1 · 1 · 2 · 2", () => {
    const l = lauf(1, 3);
    const jeWelle = [1, 2, 3, 4].map(
      (w) => l.stoesse.filter((x) => x.welle === w).length,
    );
    expect(jeWelle).toEqual([1, 1, 2, 2]);
    const gesamt = wellenGroessen(1).reduce((a, b) => a + b, 0);
    expect(l.spawns).toHaveLength(gesamt);
  });

  it("nie zweimal dieselbe Seite nacheinander, auch mit Flanken ab Etappe 3", () => {
    for (let etappe = 1; etappe <= 5; etappe += 1) {
      for (let seed = 1; seed <= 25; seed += 1) {
        const seiten = lauf(etappe, seed).stoesse.map((x) => x.seite);
        for (let i = 1; i < seiten.length; i += 1) {
          expect(seiten[i]).not.toBe(seiten[i - 1]);
        }
      }
    }
  });

  it("Flanken zählen erst ab Etappe 3 als Seite", () => {
    const maxSeite = (etappe: number) =>
      Math.max(
        ...[...Array(20).keys()].flatMap((i) =>
          lauf(etappe, i + 1).stoesse.map((x) => x.seite),
        ),
      );
    expect(maxSeite(1)).toBeLessThanOrEqual(2);
    expect(maxSeite(2)).toBeLessThanOrEqual(2);
    expect(maxSeite(3)).toBeGreaterThan(2);
    expect(
      seitenPunkte(2, { spawnPunkte: HAUPT, flankenPunkte: FLANKEN }),
    ).toHaveLength(3);
    expect(
      seitenPunkte(3, { spawnPunkte: HAUPT, flankenPunkte: FLANKEN }),
    ).toHaveLength(5);
  });
});

describe("Drehbuch — Welle 1, Kontakt", () => {
  it("1 s Aufbau, der erste Trupp steht gleich im Feld (z 44)", () => {
    for (let seed = 1; seed <= 12; seed += 1) {
      const l = lauf(1, seed);
      const w1 = l.starts[0]!;
      expect(w1.welle).toBe(1);
      expect(w1.t).toBeGreaterThanOrEqual(ETAPPE_AUFBAU_S - 1e-9);
      expect(w1.t).toBeLessThan(ETAPPE_AUFBAU_S + 3 * DT);
      const erste = l.spawns[0]!;
      expect(erste.z).toBe(ERSTER_TRUPP_Z);
      expect(Math.abs(erste.x)).toBeLessThanOrEqual(ERSTER_TRUPP_MAX_X + 2);
      // Nur der erste Trupp; alles Weitere kommt von den Spawnplätzen.
      const spaeter = l.spawns.filter((s) => s.z === ERSTER_TRUPP_Z);
      expect(spaeter.length).toBeLessThanOrEqual(3);
    }
  });

  it("der erste Trupp bleibt auf der Seite seines Stoßes", () => {
    for (let seed = 1; seed <= 12; seed += 1) {
      const l = lauf(1, seed);
      const px = HAUPT[l.stoesse[0]!.seite]!.x;
      const erste = l.spawns[0]!;
      if (px === 0) {
        expect(Math.abs(erste.x)).toBeLessThan(2);
      } else {
        expect(Math.sign(erste.x)).toBe(Math.sign(px));
      }
    }
  });
});

describe("Drehbuch — Welle 3, Zange", () => {
  it("zwei Stöße von beiden Außenseiten, 5 s versetzt", () => {
    for (let seed = 1; seed <= 15; seed += 1) {
      const l = lauf(1, seed);
      const z = l.stoesse.filter((x) => x.welle === 3);
      expect(z).toHaveLength(2);
      expect(new Set(z.map((x) => x.seite))).toEqual(new Set([0, 2]));
      // 5 s nach dem letzten Spawn des ersten Stoßes.
      const letzterErster = l.spawns
        .filter((s) => s.welle === 3 && s.t < z[1]!.t - 1e-9)
        .at(-1)!;
      expect(z[1]!.t - letzterErster.t).toBeGreaterThanOrEqual(
        ZANGE_VERSATZ_S - 1e-9,
      );
      expect(z[1]!.t - letzterErster.t).toBeLessThan(ZANGE_VERSATZ_S + 3 * DT);
    }
  });

  it("ab Etappe 2 tauschen Welle 2 und 3 manchmal, in Etappe 1 nie", () => {
    const zangeInW2 = (etappe: number) =>
      [...Array(40).keys()].filter(
        (i) =>
          lauf(etappe, i + 1).stoesse.filter((x) => x.welle === 2).length === 2,
      ).length;
    expect(zangeInW2(1)).toBe(0);
    const n = zangeInW2(2);
    expect(n).toBeGreaterThan(5);
    expect(n).toBeLessThan(35);
  });
});

describe("Drehbuch — Stille und Krise", () => {
  it("Stille 10 s, sobald Welle 3 tot ist; dann beginnt die Krise", () => {
    const l = lauf(1, 5);
    const stille = l.nebel.find((n) => n.zustand === "stille")!;
    const w4 = l.starts.find((s) => s.welle === 4)!;
    const krise = l.nebel.find((n) => n.zustand === "krise")!;
    const letzterW3 = l.spawns.filter((s) => s.welle === 3).at(-1)!;
    expect(stille.t - letzterW3.t).toBeLessThan(3 * DT);
    expect(w4.t - stille.t).toBeGreaterThanOrEqual(STILLE_S - 1e-9);
    expect(w4.t - stille.t).toBeLessThan(STILLE_S + 3 * DT);
    expect(krise.t).toBeCloseTo(w4.t, 5);
    const ende = l.nebel.at(-1)!;
    expect(ende.zustand).toBe("ende");
    expect(l.nebel.map((n) => n.zustand)).toEqual(["stille", "krise", "ende"]);
  });

  it("die Krise kommt auch, wenn der letzte Tote von Welle 3 lebt: spätestens 65 s nach Beginn", () => {
    const l = lauf(1, 5, { halte: 1 });
    const w3 = l.starts.find((s) => s.welle === 3)!;
    const w4 = l.starts.find((s) => s.welle === 4)!;
    expect(w4.t - w3.t).toBeGreaterThanOrEqual(STILLE_SPAETESTENS_S - 1e-9);
    expect(w4.t - w3.t).toBeLessThan(STILLE_SPAETESTENS_S + 3 * DT);
    // Keine Stille, aber die Krise läuft.
    expect(l.nebel.map((n) => n.zustand)).not.toContain("stille");
    expect(l.nebel.map((n) => n.zustand)).toContain("krise");
  });

  it("Krise: zwei Stöße von zwei verschiedenen Seiten, der zweite frühestens 4 s danach", () => {
    for (let seed = 1; seed <= 15; seed += 1) {
      const l = lauf(2, seed);
      const k = l.stoesse.filter((x) => x.welle === 4);
      expect(k).toHaveLength(2);
      expect(k[0]!.seite).not.toBe(k[1]!.seite);
      const letzterErster = l.spawns
        .filter((s) => s.welle === 4 && s.t < k[1]!.t - 1e-9)
        .at(-1)!;
      expect(k[1]!.t - letzterErster.t).toBeGreaterThanOrEqual(
        KRISE_ZWEITER_FRUEHESTENS_S - 1e-9,
      );
    }
  });

  it("Krise: der zweite Stoß wartet auf den Rest des ersten, spätestens 30 s", () => {
    const l = lauf(1, 7, { halte: 5 });
    const k = l.stoesse.filter((x) => x.welle === 4);
    expect(k).toHaveLength(2);
    const letzterErster = l.spawns
      .filter((s) => s.welle === 4 && s.t < k[1]!.t - 1e-9)
      .at(-1)!;
    // Bei 5 Lebenden bleibt es bei der Obergrenze: 30 s nach dem Ende des ersten.
    expect(k[1]!.t - letzterErster.t).toBeGreaterThanOrEqual(
      KRISE_ZWEITER_SPAETESTENS_S - 1e-9,
    );
    expect(k[1]!.t - letzterErster.t).toBeLessThan(
      KRISE_ZWEITER_SPAETESTENS_S + KRISE_ZWEITER_FRUEHESTENS_S,
    );
  });

  it("ab Etappe 4 führt ein Brocken den ersten Stoß der Krise an, ab Etappe 2 stehen Läufer vorn im zweiten", () => {
    for (let seed = 1; seed <= 10; seed += 1) {
      const e4 = lauf(4, seed);
      const k4 = e4.spawns.filter((s) => s.welle === 4);
      expect(k4[0]!.defId).toBe("brocken");
      const zweiter = e4.stoesse.filter((x) => x.welle === 4)[1]!;
      const nachZweitem = k4.filter((s) => s.t >= zweiter.t - 1e-9);
      expect(nachZweitem.slice(0, 2).map((s) => s.defId)).toEqual([
        "laeufer",
        "laeufer",
      ]);
      // Etappe 1: nur Schlurfer, nichts wird umbesetzt.
      expect(new Set(lauf(1, seed).spawns.map((s) => s.defId))).toEqual(
        new Set(["schlurfer"]),
      );
    }
  });

  it("die Mischung der Krise bleibt dieselbe wie ohne Umordnen (Anzahl je Klasse)", () => {
    const z = (etappe: number) => {
      const l = lauf(etappe, 9);
      return (
        wellenGroessen(etappe)[3]! ===
        l.spawns.filter((s) => s.welle === 4).length
      );
    };
    expect(z(4)).toBe(true);
    expect(z(2)).toBe(true);
  });
});

describe("Drehbuch — Randfall ein Hauptspawnpunkt", () => {
  it("die Krise kommt von zwei verschiedenen Seiten, wenn eine Flanke frei ist", () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const s: WaveState = createEtappenWellen(3);
      const seiten: number[] = [];
      const ctx: WaveContext = {
        lebendeGegner: 0,
        spawnPunkte: [HAUPT[1]!],
        flankenPunkte: FLANKEN,
        rng: createRng(seed),
        spawn: () => undefined,
        melde: (e) => {
          if (e.art === "stossBeginn" && e.welle === 4) seiten.push(e.seite);
        },
      };
      for (let i = 0; i < 400 * 60 && s.phase !== "gebrochen"; i += 1) {
        updateWave(s, ctx, DT);
      }
      expect(seiten).toHaveLength(2);
      expect(seiten[0]).not.toBe(seiten[1]);
    }
  });
});

describe("Drehbuch — erstes Ziel in der Sim", () => {
  it("seitlichNaechsteNische wählt die Nische mit dem kleinsten X-Abstand", () => {
    const nischen = sektorGreybox.meta.nischen;
    for (const [i, n] of nischen.entries()) {
      const mitte = (n.bruestungsLinie.a.x + n.bruestungsLinie.b.x) / 2;
      expect(seitlichNaechsteNische(nischen, mitte)).toBe(i);
    }
    expect(seitlichNaechsteNische([], 3)).toBeUndefined();
  });

  it("der erste Trupp jedes Stoßes zielt zuerst auf die Nische seiner Seite", () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const sim = createSim(seed, sektorGreybox, { waves: true });
      const cmd = {
        move: { x: 0, y: 0 },
        look: { x: 0, y: 0 },
        buttons: {},
      } as never;
      for (let i = 0; i < 80 && sim.getState().enemies.length === 0; i += 1) {
        sim.tick(cmd, DT);
      }
      const es = sim.getState().enemies;
      expect(es.length).toBeGreaterThan(0);
      const erste = es[0]!;
      expect(erste.nische).toBe(
        seitlichNaechsteNische(sektorGreybox.meta.nischen, erste.pos.x),
      );
      // Ein Trupp geht geschlossen zum Ziel seines ersten.
      for (const e of es) {
        expect(e.nische).toBe(erste.nische);
      }
    }
  });
});
