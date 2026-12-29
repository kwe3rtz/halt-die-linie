// @vitest-environment jsdom
import { expect, it } from "vitest";
import { ladeLpZahl, speichereLpZahl } from "./hud-einstellungen";

it("HL-76: LP-Zahl standardmäßig aus und getrennt vom Spielstand gespeichert", () => {
  localStorage.clear();
  expect(ladeLpZahl(localStorage)).toBe(false);
  speichereLpZahl(localStorage, true);
  expect(ladeLpZahl(localStorage)).toBe(true);
  speichereLpZahl(localStorage, false);
  expect(ladeLpZahl(localStorage)).toBe(false);
  expect(ladeLpZahl(null)).toBe(false);
});
