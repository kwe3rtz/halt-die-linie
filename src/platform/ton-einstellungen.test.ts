// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import {
  ladeUmgebung,
  speichereUmgebung,
  UMGEBUNG_SCHLUESSEL,
} from "./ton-einstellungen";

afterEach(() => localStorage.clear());

it("übernimmt beim ersten Start die bisherige Lautstärke", () => {
  expect(ladeUmgebung(localStorage, 0.4)).toBe(0.4);
  expect(ladeUmgebung(localStorage, 0)).toBe(0);
});

it("speichert die Umgebungslautstärke getrennt und prüft ungültige Werte", () => {
  speichereUmgebung(localStorage, 0.25);
  expect(ladeUmgebung(localStorage, 0.8)).toBe(0.25);
  speichereUmgebung(localStorage, 3);
  expect(ladeUmgebung(localStorage, 0.5)).toBe(1);
  localStorage.setItem(UMGEBUNG_SCHLUESSEL, "kaputt");
  expect(ladeUmgebung(localStorage, 0.5)).toBe(0.5);
  localStorage.setItem(UMGEBUNG_SCHLUESSEL, "null");
  expect(ladeUmgebung(localStorage, 0.5)).toBe(0.5);
  expect(() => speichereUmgebung(null, 0.1)).not.toThrow();
});
