// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { HINWEIS_IDS } from "../input/steuerung";
import { neuerFortschritt } from "../sim";
import {
  hatGespielt,
  HINWEISE_SCHLUESSEL,
  ladeHinweise,
  speichereHinweise,
} from "./hinweise";

afterEach(() => localStorage.clear());

describe("hinweise — Merken je Gerät (HL-63)", () => {
  it("merkt sich Erledigtes über das Neuladen, auch nach dem ersten Einsatz", () => {
    expect(ladeHinweise(localStorage, false)).toEqual([]);
    speichereHinweise(localStorage, ["bewegen"]);
    expect(ladeHinweise(localStorage, true)).toEqual(["bewegen"]);
    speichereHinweise(localStorage, []);
    expect(ladeHinweise(localStorage, true)).toEqual([]);
  });

  it("alter Spielstand ohne Eintrag: alles erledigt", () => {
    expect(ladeHinweise(localStorage, true)).toEqual(HINWEIS_IDS);
  });

  it("kaputter Eintrag: der Spielstand entscheidet, Unbekanntes fällt weg", () => {
    for (const kaputt of ["{", "null", "7", '{"a":1}']) {
      localStorage.setItem(HINWEISE_SCHLUESSEL, kaputt);
      expect(ladeHinweise(localStorage, false)).toEqual([]);
      expect(ladeHinweise(localStorage, true)).toEqual(HINWEIS_IDS);
    }
    localStorage.setItem(HINWEISE_SCHLUESSEL, '["flicken","quatsch",3]');
    expect(ladeHinweise(localStorage, false)).toEqual(["flicken"]);
  });

  it("gesperrter oder fehlender Speicher bricht nichts", () => {
    const wirft = () => {
      throw new Error("gesperrt");
    };
    const gesperrt = { getItem: wirft, setItem: wirft } as unknown as Storage;
    for (const s of [gesperrt, null]) {
      expect(ladeHinweise(s, false)).toEqual([]);
      expect(() => speichereHinweise(s, ["bewegen"])).not.toThrow();
    }
  });

  it("erkennt gespielte Stände an Sold, Rekord, Lager, Upgrades oder Einsatz", () => {
    const neu = neuerFortschritt();
    expect(hatGespielt(neu)).toBe(false);
    expect(hatGespielt({ ...neu, rekord: 1 })).toBe(true);
    expect(hatGespielt({ ...neu, sold: 3 })).toBe(true);
    expect(hatGespielt({ ...neu, upgrades: { pistole: 1 } })).toBe(true);
  });
});
