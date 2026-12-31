// „Linie gehalten“ und „Fund des Letzten“ (HL-79d, design.md §5, §6, §16.1).
import { describe, expect, it } from "vitest";
import { createEinsatzState, updateEinsatz, vorruecken } from "./einsatz";
import { createRng } from "./rng";
import { createSim, type InputCommand } from "./index";
import { etappenGrundsold, liniensold } from "./wirtschaft";
import { abschnitt, sektorGreybox } from "../data/sektor";

const DT = 1 / 60;
const RUHE: InputCommand = {
  wechsel: "nahkampf",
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
  },
};

describe("liniensold", () => {
  it("Etappe 1: 4 Sold je gehaltenem Segment, 0 bis 4 Segmente", () => {
    expect([0, 1, 2, 3, 4].map((g) => liniensold(1, g))).toEqual([
      0, 4, 8, 12, 16,
    ]);
  });
  it("wächst mit dem Grundsold (10 %)", () => {
    expect(liniensold(5, 4)).toBe(4 * Math.round(etappenGrundsold(5) * 0.1));
  });
});

describe("Einsatz: Linie gehalten", () => {
  it("zahlt zum Grundsold den Liniensold und merkt ihn für den Stopp", () => {
    const e = createEinsatzState(1);
    updateEinsatz(e, {
      wavePhase: "gebrochen",
      spielerTot: false,
      dt: DT,
      spawneNachzuegler: () => {},
      linie: { gehalten: 3, gesamt: 4 },
    });
    expect(e.phase).toBe("stopp");
    expect(e.linie).toEqual({ gehalten: 3, gesamt: 4, sold: 12 });
    expect(e.etappenSold).toBe(40 + 12);
    expect(e.einsatzSold).toBe(40 + 12);
    vorruecken(e, createRng(1));
    expect(e.linie).toEqual({ gehalten: 0, gesamt: 0, sold: 0 });
  });
});

function sim() {
  return createSim(1, sektorGreybox, { waves: true, abschnitt });
}

describe("Sim: Linie gehalten", () => {
  const brich = (s: ReturnType<typeof sim>) => {
    s._brichWelle();
    s.tick(RUHE, DT);
    return s.getState().einsatz;
  };

  it("alle Segmente nie offen: voller Liniensold", () => {
    const e = brich(sim());
    expect(e.phase).toBe("stopp");
    expect(e.linie?.gehalten).toBe(e.linie?.gesamt);
    expect(e.linie?.gesamt).toBeGreaterThan(0);
    expect(e.linie?.sold).toBe(liniensold(1, e.linie?.gesamt ?? 0));
  });

  it("ein durchbrochenes Segment zählt nicht, auch nicht nach dem Flicken", () => {
    const s = sim();
    s.tick(RUHE, DT);
    s._setSegmentHp(1, 0);
    s.tick(RUHE, DT);
    s._setSegmentHp(1, 1e9); // wieder ganz (Flicken)
    s.tick(RUHE, DT);
    const e = brich(s);
    expect(e.linie?.gehalten).toBe((e.linie?.gesamt ?? 0) - 1);
    expect(e.linie?.sold).toBe(liniensold(1, e.linie?.gehalten ?? 0));
  });

  it("alle Segmente offen: 0 Sold, Zeile trotzdem da", () => {
    const s = sim();
    for (let i = 0; i < 8; i++) s._setSegmentHp(i, 0);
    s.tick(RUHE, DT);
    const e = brich(s);
    expect(e.linie?.gehalten).toBe(0);
    expect(e.linie?.sold).toBe(0);
    expect(e.etappenSold).toBe(40);
  });
});

describe("Fund des Letzten (Welle 3)", () => {
  function lauf(behalteLetzten: boolean) {
    const s = sim();
    const start = s.getState().fundstellen.length;
    let behalten: number | null = null;
    let zuletzt = 0;
    for (let t = 0; t < 60 * 400; t++) {
      s.tick(RUHE, DT);
      const st = s.getState();
      for (const g of st.enemies) {
        if (g.zustand === "tot") continue;
        if (behalteLetzten && st.wave.welle === 3 && behalten === null) {
          behalten = g.id;
        }
        if (g.id === behalten && st.wave.welle < 4) continue;
        s._schadeGegner(g.id, 1e9);
      }
      zuletzt = t;
      if (st.wave.welle >= 4 && st.fundstellen.some((f) => f.id === "l1")) {
        break;
      }
    }
    return { s, start, zuletzt };
  }

  it("zu Beginn zwei Fundstellen, der Letzte der Welle 3 lässt die dritte fallen", () => {
    const { s, start } = lauf(false);
    expect(start).toBe(2);
    const l = s.getState().fundstellen.filter((f) => f.id === "l1");
    expect(l).toHaveLength(1);
    expect(l[0]?.art).toBe("leiche");
    expect(l[0]?.gefuellt).toBe(true);
  });

  it("auch wenn der Letzte erst in der Krise fällt: genau einmal", () => {
    const { s } = lauf(true);
    const l = s.getState().fundstellen.filter((f) => f.id === "l1");
    expect(l).toHaveLength(1);
  });
});
