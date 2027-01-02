import { describe, expect, it } from "vitest";
import { dateiMischung, mischePcm } from "./mischung";

describe("Nacharbeit HL-47: Pegel und Ausklingen", () => {
  it("macht leise Schussvarianten kräftig, bremst zu laute Schritte und den Verschluss", () => {
    const welle = (peak: number) =>
      Float32Array.from({ length: 150 }, (_, i) => (i === 1 ? peak : 0.001));
    const m98 = welle(0.07);
    const p08 = welle(0.06);
    const fuss = welle(1.12);
    const repetieren = welle(1.15);
    mischePcm([m98], 100, "m98-schuss");
    mischePcm([p08], 100, "p08-schuss");
    mischePcm([fuss], 100, "spieler-schritte");
    mischePcm([repetieren], 100, "m98-repetieren");
    expect(m98[1]).toBeGreaterThan(p08[1]!);
    expect(m98[1]).toBeGreaterThan(0.6);
    expect(fuss[1]).toBeLessThan(0.5);
    expect(repetieren[1]).toBeLessThan(0.45);
    expect(m98[1]).toBeLessThan(1);
    expect(p08[100]).toBe(0);
    expect(m98[40]).toBeGreaterThan(0); // kurzer räumlicher Nachhall bleibt
    expect(m98[100]).toBe(0);
  });
  it("gleicht Treffer, Kopftreffer, Sandsack und Luftanhalten an", () => {
    // Aufnahmespitzen der leisesten und lautesten Variante (gemessen).
    for (const [gruppe, leise, laut] of [
      ["tote-treffer", 0.029, 0.88],
      ["tote-kopftreffer", 0.175, 0.98],
      ["sandsack", 0.036, 0.036],
      ["luft-anhalten", 0.042, 0.042],
    ] as const) {
      for (const spitze of [leise, laut]) {
        const k = new Float32Array(300);
        k[1] = spitze;
        expect(mischePcm([k], 100, gruppe)).toBe(true);
        expect(k[1], `${gruppe} ${spitze}`).toBeGreaterThan(0.4);
        expect(k[1]).toBeLessThan(0.9);
      }
    }
  });
  it("lässt Schuss und Repetieren vor der nächsten normalen Schussfolge ausklingen", () => {
    const m98 = dateiMischung("m98-schuss")!;
    const p08 = dateiMischung("p08-schuss")!;
    const repetieren = dateiMischung("m98-repetieren")!;
    expect(p08.dauer).toBeLessThan(60 / 180);
    expect(m98.dauer).toBeGreaterThan(p08.dauer);
    expect(0.29 + repetieren.dauer / 1.4).toBeLessThan(60 / 50);
    expect(mischePcm([new Float32Array(20)], 100, "m98-schuss")).toBe(false);
  });
});

it("gleicht die Stimmen an und blendet Draht und Rufe weich aus", () => {
  for (const gruppe of [
    "tote-stoehnen",
    "tote-schrei",
    "tote-angriff",
    "tote-sterben",
    "stacheldraht",
  ] as const) {
    const pcm = new Float32Array(3000).fill(1);
    expect(mischePcm([pcm], 1000, gruppe)).toBe(true);
    expect(pcm[100]).toBeLessThan(0.8);
    const ende = Math.floor(dateiMischung(gruppe)!.dauer * 1000);
    expect(pcm[ende - 50]).toBeLessThan(pcm[100]!);
    expect(pcm[ende - 1]).toBe(0);
  }
});
