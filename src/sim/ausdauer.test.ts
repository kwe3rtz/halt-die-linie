import { describe, expect, it } from "vitest";
import {
  advanceAusdauer,
  ausdauerWerte,
  createAusdauer,
  type AusdauerState,
  type AusdauerWerte,
} from "./ausdauer";
import { startAusruestung } from "./fortschritt";
import { kampfwerte } from "./upgrades";

const DT = 1 / 60;

/** Sprintet mit gehaltener Taste, bis die Ausdauer leer ist; liefert die Zeit, s. */
function sprintBisLeer(s: AusdauerState, w: AusdauerWerte): number {
  let t = 0;
  for (let i = 0; i < 6000 && !s.erschoepft; i += 1) {
    expect(advanceAusdauer(s, w, true, DT)).toBe(true);
    t += DT;
  }
  return t;
}

describe("ausdauer (HL-11)", () => {
  it("sprint 6 s, Erholung 4 s; über 3 kg +4 % Verbrauch je kg", () => {
    const w = ausdauerWerte(0);
    expect(w).toEqual({ sprintS: 6, erholungS: 4, verbrauchFaktor: 1 });
    const s = createAusdauer();
    expect(s).toEqual({ anteil: 1, erschoepft: false });
    // Bis 5,9 s gelingt der Sprint in jedem Tick.
    for (let i = 0; i < Math.round(5.9 * 60); i += 1) {
      expect(advanceAusdauer(s, w, true, DT)).toBe(true);
    }
    expect(s.erschoepft).toBe(false);
    // Nach 6,05 s ist die Ausdauer leer.
    for (let i = Math.round(5.9 * 60); i < Math.round(6.05 * 60); i += 1) {
      advanceAusdauer(s, w, true, DT);
    }
    expect(s.erschoepft).toBe(true);
    // Leer, danach erholt sie sich trotz gehaltener Taste (noch unter 25 %).
    expect(s.anteil).toBeLessThan(0.25);
    // 4 s ohne Sprint: wieder voll.
    for (let i = 0; i < 240; i += 1) {
      expect(advanceAusdauer(s, w, false, DT)).toBe(false);
    }
    expect(s.anteil).toBeCloseTo(1, 6);

    expect(ausdauerWerte(3).verbrauchFaktor).toBe(1);
    expect(ausdauerWerte(2.5).verbrauchFaktor).toBe(1);
    const schwer = ausdauerWerte(5.5);
    expect(schwer.verbrauchFaktor).toBeCloseTo(1.1, 9);
    // 6 s / 1,1 ≈ 5,45 s.
    const t = sprintBisLeer(createAusdauer(), schwer);
    expect(t).toBeGreaterThan(5.4);
    expect(t).toBeLessThan(5.5);
  });

  it("ausdauer-upgrade: +40 % Sprintdauer, Erholung −20 % je Stufe", () => {
    const erwartet = [
      { stufe: 1, sprintS: 8.4, erholungS: 3.2 },
      { stufe: 2, sprintS: 10.8, erholungS: 2.4 },
    ];
    for (const e of erwartet) {
      const k = kampfwerte(
        { upgrades: { ausdauer: e.stufe } },
        startAusruestung(),
      );
      const w = ausdauerWerte(0, k.sprintFaktor, k.erholungFaktor);
      expect(w.sprintS).toBeCloseTo(e.sprintS, 9);
      expect(w.erholungS).toBeCloseTo(e.erholungS, 9);
      expect(w.verbrauchFaktor).toBe(1);
      // Gemessen: Sprintdauer und Erholung im Takt.
      const s = createAusdauer();
      const t = sprintBisLeer(s, w);
      expect(t).toBeGreaterThan(e.sprintS - 0.05);
      expect(t).toBeLessThan(e.sprintS + 0.05);
      for (let i = 0; i < Math.round(e.erholungS * 60); i += 1) {
        advanceAusdauer(s, w, false, DT);
      }
      expect(s.anteil).toBeCloseTo(1, 6);
    }
  });

  it("leer: kein Sprint bis 25 %, kein Flackern", () => {
    const w = ausdauerWerte(0);
    const s = createAusdauer();
    sprintBisLeer(s, w);
    expect(s.erschoepft).toBe(true);
    // Sprinttaste dauerhaft gehalten.
    const verlauf: { t: number; sprint: boolean }[] = [];
    let t = 0;
    let leerGewesen = false;
    for (let i = 0; i < 600 && !leerGewesen; i += 1) {
      t += DT;
      const sprint = advanceAusdauer(s, w, true, DT);
      verlauf.push({ t, sprint });
      if (sprint && s.erschoepft) leerGewesen = true;
    }
    expect(leerGewesen).toBe(true);
    for (const v of verlauf) {
      if (v.t <= 0.95) expect(v.sprint, `t = ${v.t}`).toBe(false);
      if (v.t >= 1.05) expect(v.sprint, `t = ${v.t}`).toBe(true);
    }
    // Genau ein Wechsel von „geht“ zu „sprintet“, bis die Ausdauer wieder leer ist.
    let wechsel = 0;
    for (let i = 1; i < verlauf.length; i += 1) {
      if (verlauf[i]?.sprint !== verlauf[i - 1]?.sprint) wechsel += 1;
    }
    expect(wechsel).toBe(1);
  });

  it("ruhig zielen (HL-65): kostet je Tick genau so viel wie der Sprint", () => {
    for (const w of [ausdauerWerte(0), ausdauerWerte(8, 1.4, 0.8)]) {
      const sprint = createAusdauer();
      const ruhig = createAusdauer();
      for (let i = 0; i < 60; i += 1) {
        advanceAusdauer(sprint, w, true, DT);
        expect(advanceAusdauer(ruhig, w, false, DT, true)).toBe(false);
        expect(ruhig).toEqual(sprint);
      }
      for (let i = 0; i < 60 * 12 && !ruhig.erschoepft; i += 1) {
        advanceAusdauer(ruhig, w, false, DT, true);
      }
      expect(ruhig).toEqual({ anteil: 0, erschoepft: true });
      // Danach erholt sie sich wieder.
      advanceAusdauer(ruhig, w, false, DT);
      expect(ruhig.anteil).toBeGreaterThan(0);
    }
  });
});
