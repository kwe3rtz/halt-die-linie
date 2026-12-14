import { describe, expect, it } from "vitest";
import { startHand, waehleHand } from "./hand";
import type { Hand } from "../data/mann";

const ALLE: readonly Hand[] = ["langwaffe", "nebenwaffe", "nahkampf"];

describe("Hand-Wahl (HL-12)", () => {
  it("startHand: die erste belegte", () => {
    expect(startHand(ALLE)).toBe("langwaffe");
    expect(startHand(["nebenwaffe", "nahkampf"])).toBe("nebenwaffe");
    expect(startHand(["nahkampf"])).toBe("nahkampf");
    expect(startHand([])).toBe("nahkampf");
  });

  it("direkte wahl: belegt → die hand, unbelegt → aktuell", () => {
    expect(waehleHand("langwaffe", ALLE, "nebenwaffe")).toBe("nebenwaffe");
    expect(waehleHand("langwaffe", ALLE, "nahkampf")).toBe("nahkampf");
    expect(waehleHand("nahkampf", ALLE, "langwaffe")).toBe("langwaffe");
    expect(
      waehleHand("langwaffe", ["langwaffe", "nahkampf"], "nebenwaffe"),
    ).toBe("langwaffe");
    expect(waehleHand("nahkampf", ["nahkampf"], "langwaffe")).toBe("nahkampf");
  });

  it("mausrad läuft rundherum: weiter lang → neben → nah → lang, zurueck umgekehrt", () => {
    expect(waehleHand("langwaffe", ALLE, "weiter")).toBe("nebenwaffe");
    expect(waehleHand("nebenwaffe", ALLE, "weiter")).toBe("nahkampf");
    expect(waehleHand("nahkampf", ALLE, "weiter")).toBe("langwaffe");
    expect(waehleHand("langwaffe", ALLE, "zurueck")).toBe("nahkampf");
    expect(waehleHand("nahkampf", ALLE, "zurueck")).toBe("nebenwaffe");
    expect(waehleHand("nebenwaffe", ALLE, "zurueck")).toBe("langwaffe");
  });

  it("leere plätze werden übersprungen", () => {
    const ohneNeben: readonly Hand[] = ["langwaffe", "nahkampf"];
    expect(waehleHand("langwaffe", ohneNeben, "weiter")).toBe("nahkampf");
    expect(waehleHand("nahkampf", ohneNeben, "weiter")).toBe("langwaffe");
    expect(waehleHand("langwaffe", ohneNeben, "zurueck")).toBe("nahkampf");
    for (const w of ["weiter", "zurueck"] as const) {
      expect(waehleHand("nahkampf", ["nahkampf"], w)).toBe("nahkampf");
    }
  });
});
