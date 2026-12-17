// HL-13: Lastprobe — der Cheat füllt bis zur 30er-Grenze mit Toten auf.
import { describe, expect, it } from "vitest";
import { abschnitt, sektorGreybox } from "../data/sektor";
import { MAX_LEBENDE_GEGNER } from "../data/wirtschaft";
import { createSim } from "./index";

const lebende = (sim: ReturnType<typeof createSim>): number =>
  sim.getState().enemies.filter((e) => e.zustand !== "tot").length;

describe("_lastprobe (HL-13)", () => {
  it("füllt auf 30 lebende Tote auf, gemischt aus allen drei Arten", () => {
    const sim = createSim(1, sektorGreybox, { waves: false, abschnitt });
    expect(lebende(sim)).toBe(0);
    sim._lastprobe();
    expect(lebende(sim)).toBe(MAX_LEBENDE_GEGNER);
    const arten = new Set(sim.getState().enemies.map((e) => e.defId));
    expect([...arten].sort()).toEqual(["brocken", "laeufer", "schlurfer"]);
  });

  it("zweimal gedrückt bleibt es bei 30", () => {
    const sim = createSim(1, sektorGreybox, { waves: false, abschnitt });
    sim._lastprobe();
    sim._lastprobe();
    expect(lebende(sim)).toBe(MAX_LEBENDE_GEGNER);
  });

  it("ist deterministisch", () => {
    const a = createSim(3, sektorGreybox, { waves: false, abschnitt });
    const b = createSim(3, sektorGreybox, { waves: false, abschnitt });
    a._lastprobe();
    b._lastprobe();
    expect(a.getState().enemies).toEqual(b.getState().enemies);
  });
});
