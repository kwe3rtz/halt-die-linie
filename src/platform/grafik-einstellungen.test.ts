/** @vitest-environment jsdom */
import { expect, it } from "vitest";
import { ladeAufloesung, speichereAufloesung } from "./grafik-einstellungen";
it("HL-77: Grafikstufe bleibt gespeichert; alte/ungültige Werte nutzen 100 %", () => {
  localStorage.clear();
  expect(ladeAufloesung(localStorage)).toBe(100);
  speichereAufloesung(localStorage, 75);
  expect(ladeAufloesung(localStorage)).toBe(75);
  localStorage.setItem("hdl-aufloesung", "99");
  expect(ladeAufloesung(localStorage)).toBe(100);
  expect(ladeAufloesung(null)).toBe(100);
});
