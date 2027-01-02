import { describe, expect, it } from "vitest";
import { dauerSekunden, kommandoFuerTick, parseBefehl } from "./befehl";

describe("Zug-Befehle", () => {
  it("versteht Umlaute und ß", () => {
    expect(parseBefehl("schießen").art).toBe("schiessen");
    expect(parseBefehl("laufen zurück").vor).toBe(-1);
  });

  it("lehnt Unbekanntes ab, statt still zu warten", () => {
    for (const b of ["", "huepfen", "drehen abc", "laufen oben", "waffe 7"]) {
      expect(() => parseBefehl(b)).toThrow();
    }
  });

  it("läuft höchstens 2 Sekunden", () => {
    expect(dauerSekunden(parseBefehl("warten 99"))).toBe(2);
  });

  it("drückt den Abzug nur im ersten Tick", () => {
    const b = parseBefehl("schiessen");
    expect(kommandoFuerTick(b, 0, false).buttons.fire).toBe(true);
    expect(kommandoFuerTick(b, 1, false).buttons.fire).toBe(false);
  });
});
