// #137: Wie ein Einschlag im Bild verläuft (rein).
import { describe, expect, it } from "vitest";
import { EINSCHLAG_SICHTBAR_S } from "../data/artillerie";
import { einschlagBild } from "./artillerie";

describe("einschlagBild (#137)", () => {
  it("Blitz und Licht sind kurz, der Staub wächst und verweht", () => {
    const jetzt = einschlagBild(0);
    expect(jetzt.blitzAlpha).toBe(1);
    expect(jetzt.licht).toBe(1);
    const spaeter = einschlagBild(0.5);
    expect(spaeter.blitzAlpha).toBe(0);
    expect(spaeter.licht).toBe(0);
    expect(spaeter.staub).toBeGreaterThan(jetzt.staub);
    expect(einschlagBild(EINSCHLAG_SICHTBAR_S).staubAlpha).toBe(0);
  });
});
