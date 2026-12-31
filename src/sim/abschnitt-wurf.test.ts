// HL-08: Der Abschnitt wird je Etappe neu gewürfelt — Requisiten, Fundstellen
// und Lichtstimmung, rein aus dem übergebenen Rng.
import { describe, expect, it } from "vitest";
import { abschnitt } from "../data/sektor";
import {
  FUNDSTELLEN_ZU_BEGINN,
  REQUISITEN_JE_ABSCHNITT,
} from "../data/wirtschaft";
import { wuerfleAbschnitt } from "./abschnitt-wurf";
import { createRng } from "./rng";

const gleich = (a: { x: number; y: number; z: number }) => (b: typeof a) =>
  a.x === b.x && a.y === b.y && a.z === b.z;

describe("wuerfleAbschnitt (HL-08)", () => {
  it("gleicher Seed → gleicher Wurf", () => {
    const a = wuerfleAbschnitt(abschnitt, 1, createRng(77));
    const b = wuerfleAbschnitt(abschnitt, 1, createRng(77));
    expect(a).toEqual(b);
    const c = wuerfleAbschnitt(abschnitt, 1, createRng(78));
    expect(c).not.toEqual(a);
  });

  it("5 Requisiten und 2 Fundstellen zu Beginn, je ohne Wiederholung, alle aus den Kandidaten", () => {
    expect(REQUISITEN_JE_ABSCHNITT).toBe(5);
    expect(FUNDSTELLEN_ZU_BEGINN).toBe(2);
    for (let seed = 1; seed <= 30; seed += 1) {
      const w = wuerfleAbschnitt(abschnitt, 1, createRng(seed));
      expect(w.requisiten).toHaveLength(5);
      expect(w.fundstellen).toHaveLength(2);
      const rPos = w.requisiten.map((r) => r.pos);
      for (const p of rPos) {
        expect(abschnitt.requisitenKandidaten.some(gleich(p))).toBe(true);
      }
      expect(new Set(rPos.map((p) => `${p.x}|${p.z}`)).size).toBe(5);
      for (const p of w.fundstellen) {
        expect(abschnitt.fundKandidaten.some(gleich(p))).toBe(true);
      }
      expect(new Set(w.fundstellen.map((p) => `${p.x}|${p.z}`)).size).toBe(2);
    }
  });

  it("über 20 Würfe kommen alle drei Lichtstimmungen und mindestens zwei Requisit-Arten vor", () => {
    const licht = new Set<string>();
    const arten = new Set<string>();
    const rng = createRng(2026);
    for (let i = 0; i < 20; i += 1) {
      const w = wuerfleAbschnitt(abschnitt, i + 1, rng);
      licht.add(w.licht);
      for (const r of w.requisiten) arten.add(r.art);
    }
    expect([...licht].sort()).toEqual(["dunst", "klar", "wolkig"]);
    expect(arten.size).toBeGreaterThanOrEqual(2);
  });

  it("nummer wird übernommen", () => {
    expect(wuerfleAbschnitt(abschnitt, 1, createRng(1)).nummer).toBe(1);
    expect(wuerfleAbschnitt(abschnitt, 7, createRng(1)).nummer).toBe(7);
  });
});
