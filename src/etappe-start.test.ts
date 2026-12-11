import { describe, expect, it } from "vitest";
import { startEtappe } from "./etappe-start";

describe("startEtappe", () => {
  it("fehlend, ungültig oder kleiner 1 ergibt Etappe 1", () => {
    expect(startEtappe(new URLSearchParams(""))).toBe(1);
    expect(startEtappe(new URLSearchParams("?etappe=abc"))).toBe(1);
    expect(startEtappe(new URLSearchParams("?etappe=0"))).toBe(1);
    expect(startEtappe(new URLSearchParams("?etappe=-3"))).toBe(1);
    expect(startEtappe(new URLSearchParams("?etappe="))).toBe(1);
  });

  it("liest eine ganze Zahl und rundet Dezimalzahlen ab", () => {
    expect(startEtappe(new URLSearchParams("?etappe=4"))).toBe(4);
    expect(startEtappe(new URLSearchParams("?etappe=2.7"))).toBe(2);
  });

  it("klemmt große Werte auf höchstens 99 (kein Einfrieren)", () => {
    expect(startEtappe(new URLSearchParams("?etappe=99"))).toBe(99);
    expect(startEtappe(new URLSearchParams("?etappe=150"))).toBe(99);
    expect(startEtappe(new URLSearchParams("?etappe=1e9"))).toBe(99);
    expect(startEtappe(new URLSearchParams("?etappe=Infinity"))).toBe(1);
  });
});
