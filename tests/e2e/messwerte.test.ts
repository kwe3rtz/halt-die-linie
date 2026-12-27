import { describe, expect, it } from "vitest";
import { besteFrameZeit, frameZeit, pruefeMesswerte } from "./messwerte";

describe("FPS- und Smoke-Test: Messwerte auswerten", () => {
  it("rechnet die echte mittlere Frame-Zeit (nicht den Mittelwert von FPS)", () => {
    expect(frameZeit(20_000, 400)).toBe(50);
    expect(frameZeit(20_000, 200)).toBe(100);
  });

  it("verwirft eine leere oder ungültige Messung", () => {
    expect(() => frameZeit(20_000, 0)).toThrow("Frame");
    expect(() => frameZeit(NaN, 400)).toThrow("Frame");
    expect(() => frameZeit(0, 100)).toThrow("Frame");
    expect(() => frameZeit(10, 0.5)).toThrow("Frame");
  });

  const basis = { frameMs: 100, richtwertMs: 100, heap10: 100, heap60: 100 };

  it("akzeptiert genau 20 % längere Frames und 50 % mehr Speicher", () => {
    expect(pruefeMesswerte({ ...basis, frameMs: 120, heap60: 150 })).toEqual(
      [],
    );
  });

  it("meldet Performance- und Speicherregressionen einzeln und gemeinsam", () => {
    expect(pruefeMesswerte({ ...basis, frameMs: 120.01 })).toEqual([
      expect.stringContaining("Frame-Zeit"),
    ]);
    expect(pruefeMesswerte({ ...basis, heap60: 150.01 })).toEqual([
      expect.stringContaining("Speicher"),
    ]);
    expect(
      pruefeMesswerte({ ...basis, frameMs: 130, heap60: 160 }),
    ).toHaveLength(2);
  });

  it("lässt fehlende oder ungültige Werte nicht als bestandenen Test durch", () => {
    expect(pruefeMesswerte({ ...basis, frameMs: NaN })).toHaveLength(1);
    expect(pruefeMesswerte({ ...basis, richtwertMs: 0 })).toHaveLength(1);
    expect(pruefeMesswerte({ ...basis, heap10: 0 })).toHaveLength(1);
    expect(pruefeMesswerte({ ...basis, heap60: Infinity })).toHaveLength(1);
  });
});

describe("FPS-Test: mehrere Messfenster", () => {
  it("wertet das beste Fenster, damit ein Ausreißer des Runners nicht zählt", () => {
    const fenster = [
      { dauerMs: 20_000, intervalle: 27 },
      { dauerMs: 10_000, intervalle: 30 },
      { dauerMs: 10_000, intervalle: 25 },
    ];
    expect(besteFrameZeit(fenster)).toBeCloseTo(10_000 / 30, 5);
  });

  it("verwirft eine leere Liste und ungültige Fenster", () => {
    expect(() => besteFrameZeit([])).toThrow("Frame");
    expect(() => besteFrameZeit([{ dauerMs: 10_000, intervalle: 0 }])).toThrow(
      "Frame",
    );
  });
});
