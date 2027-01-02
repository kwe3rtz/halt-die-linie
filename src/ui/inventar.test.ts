// @vitest-environment jsdom
import { expect, it } from "vitest";
import { createInventar, inventarDaten, type InventarDaten } from "./inventar";
import { createSim } from "../sim";
import { standardWaffe, pistoleP08 } from "../data/waffen";
import { neuerFortschritt } from "../sim/fortschritt";
import type { Fund } from "../sim/funde";
import { STEUERUNG } from "../input/steuerung";

const f = neuerFortschritt();
const sim = createSim(1, undefined, {
  weapon: standardWaffe,
  nebenwaffe: pistoleP08,
});
const geprueft = sim.getState();
const leer = () => inventarDaten(geprueft, f, sim.getMunition());
const funde: Fund[] = [
  {
    art: "wertsache",
    name: "Erkennungsmarke",
    zustand: null,
    wertSold: 10,
    sammelstueck: "erkennungsmarke",
  },
  { art: "pistole", name: "P08", zustand: 0.55, wertSold: null },
  { art: "wertsache", name: "Taschenuhr", zustand: null, wertSold: 8 },
  { art: "grabendolch", name: "Grabendolch", zustand: 0.62, wertSold: null },
];
it("HL-78: Daten kommen aus dem Zustand, nicht aus festen Munitionszahlen", () => {
  const d = leer();
  expect(d.waffen.map((w) => w.platz)).toEqual([
    "Langwaffe",
    "Nebenwaffe",
    "Nahkampf",
  ]);
  expect(d.waffen[0]?.munition).toContain(
    String(geprueft.player.weapon!.imLauf),
  );
  expect(d.waffen[0]?.munition).toContain("Ladestreifen");
  expect(d.waffen[1]?.munition).toContain(String(pistoleP08.magazin));
  expect(d.waffen[1]?.munition).toContain("Magazine");
  expect(d.funde).toEqual([]);
  expect(d.perks).toEqual([]);
});
it("HL-78: leeres und volles Inventar, Fundzustand, Perks und vorhandene Sammel-Icons", () => {
  const ui = createInventar(document.body);
  const d: InventarDaten = leer();
  ui.zeigen(d);
  const root = document.querySelector<HTMLElement>(".hdl-inventar")!;
  expect(root.hidden).toBe(false);
  expect(root.textContent).toContain("Brotbeutel 0/4");
  expect(root.textContent).toContain("Keine Sammelstücke");
  expect(root.querySelectorAll(".hdl-inventar__fund")).toHaveLength(4);
  const voll = inventarDaten(
    { ...geprueft, einsatz: { ...geprueft.einsatz, brotbeutel: funde } },
    {
      ...f,
      perks: {
        gekauft: ["bandelier", "schnelllader"],
        angelegt: ["bandelier"],
      },
    },
    sim.getMunition(),
  );
  ui.update(voll);
  expect(root.textContent).toContain("Brotbeutel 4/4");
  expect(root.textContent).toContain("55 %");
  expect(root.textContent).toContain("Bandelier");
  expect(root.textContent).not.toContain("Schnelllader");
  // Bilder für Waffen, Wertsachen und Perks.
  for (const datei of [
    "waffen/langgewehr-m98.png",
    "waffen/pistole-p08.png",
    "taschenuhr.webp",
    "bandelier.webp",
  ])
    expect(root.querySelector(`img[src$="/${datei}"]`), datei).toBeTruthy();
  expect(root.querySelector('img[src$="/erkennungsmarke.webp"]')).toBeTruthy();
  expect(root.querySelector("button")).toBeNull();
  const kind = root.querySelector(".hdl-inventar__fund");
  ui.update(voll);
  expect(root.querySelector(".hdl-inventar__fund")).toBe(kind);
  ui.verbergen();
  expect(root.hidden).toBe(true);
  ui.dispose();
  expect(document.querySelector(".hdl-inventar")).toBeNull();
});
it("erklärt Tab in der Steuerung", () => {
  expect(STEUERUNG.flatMap((g) => g.zeilen)).toContainEqual({
    taste: "Tab halten",
    text: "Inventar ansehen",
    aktionen: [],
  });
});

it("liefert beide Waffen schreibgeschützt, auch nach Wahl der Nahkampfwaffe", () => {
  const s = createSim(1, undefined, { nebenwaffe: pistoleP08 });
  s._setReserve(17);
  const a = s.getMunition();
  expect(a).toHaveLength(2);
  expect(a[0]).toMatchObject({ hand: "langwaffe", reserve: 17 });
  expect(a[1]).toMatchObject({
    hand: "nebenwaffe",
    reserve: pistoleP08.reserve,
  });
  expect(Object.isFrozen(a)).toBe(true);
  expect(Object.isFrozen(a[0])).toBe(true);
  s.tick(
    {
      move: { x: 0, y: 0 },
      look: { dx: 0, dy: 0 },
      buttons: {
        fire: false,
        aim: false,
        sprint: false,
        interact: false,
        ability: false,
        jump: false,
        reload: false,
        nahkampf: false,
      },
      wechsel: "nahkampf",
    },
    1 / 60,
  );
  expect(s.getState().player.weapon).toBeNull();
  expect(s.getMunition()).toEqual(a);
});
