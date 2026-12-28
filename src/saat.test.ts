import { describe, expect, it } from "vitest";
import { startSaat } from "./saat";

const params = (s: string) => new URLSearchParams(s);

describe("startSaat", () => {
  it("ohne ?seed: gewürfelt, ganzzahlig, je Neuladen anders", () => {
    expect(startSaat(params(""), () => 0)).toBe(1);
    const a = startSaat(params(""), () => 0.25);
    const b = startSaat(params(""), () => 0.75);
    expect(a).not.toBe(b);
    for (const s of [a, b, startSaat(params(""), () => 0.9999999999)]) {
      expect(Number.isInteger(s)).toBe(true);
      expect(s).toBeGreaterThanOrEqual(1);
      // Reserve für „+ Einsatz-Nummer“ innerhalb von 32 Bit.
      expect(s).toBeLessThanOrEqual(2 ** 31);
    }
  });

  it("?seed=N legt die Saat fest", () => {
    const nie = () => {
      throw new Error("darf nicht würfeln");
    };
    expect(startSaat(params("?seed=1"), nie)).toBe(1);
    expect(startSaat(params("?etappe=3&seed=4711"), nie)).toBe(4711);
    expect(startSaat(params("?seed=0"), nie)).toBe(0);
  });

  it("ungültiges ?seed: gewürfelt wie ohne", () => {
    for (const s of [
      "?seed=",
      "?seed=abc",
      "?seed=-1",
      "?seed=1.5",
      "?seed=1e99",
    ]) {
      expect(startSaat(params(s), () => 0)).toBe(1);
    }
  });
});
