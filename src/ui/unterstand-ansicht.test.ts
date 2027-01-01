// @vitest-environment jsdom
// HL-69: das gestaltete Menü. Texte und Klicks prüft `unterstand.test.ts`.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { neuerFortschritt, type Fortschritt } from "../sim";
import type { StartHinweis } from "../spielablauf";
import { createUnterstand, unterstandTexte } from "./unterstand";
import { unterstandOptik } from "./unterstand-optik";

const bauen = () =>
  createUnterstand(document.body, {
    onInDenGraben: vi.fn(),
    onEinstellungen: vi.fn(),
    onKaufen: vi.fn(),
    onUmruesten: vi.fn(),
    onLager: vi.fn(),
  });

describe("Unterstand als gestaltetes Menü (HL-69)", () => {
  let b: ReturnType<typeof bauen>;
  beforeEach(() => {
    b = bauen();
  });
  afterEach(() => b.dispose());

  const zeigen = (
    teil: Partial<Fortschritt> = {},
    hinweise: StartHinweis[] = [],
  ): void => {
    const f = { ...neuerFortschritt(), ...teil };
    b.zeigen({
      ...unterstandTexte(f, hinweise),
      optik: unterstandOptik(f, hinweise),
    });
  };
  const alle = (sel: string) => [
    ...document.querySelectorAll<HTMLElement>(sel),
  ];
  const upgrade = (id: string): HTMLElement =>
    document
      .querySelector(`button[data-upgrade="${id}"]`)!
      .closest<HTMLElement>(".hdl-unterstand__upgrade")!;
  const marken = (id: string): string =>
    [...upgrade(id).querySelectorAll(".hdl-unterstand__marke")]
      .map((m) =>
        m.classList.contains("hdl-unterstand__marke--voll") ? "x" : "o",
      )
      .join("");

  it("drei Reiter, offen ist einer, und die Wahl überlebt einen Kauf (HL-87)", () => {
    zeigen({ sold: 60, lager: [{ art: "pistole", zustand: 0.5 }] });
    const reiter = () =>
      alle('[role="tab"]').map((r) => [
        r.textContent,
        r.getAttribute("aria-selected"),
      ]);
    const offen = () =>
      alle('[role="tabpanel"]')
        .filter((s) => !s.hidden)
        .map((s) => s.dataset.seite);
    expect(offen()).toEqual(["waffen"]);
    expect(reiter()).toEqual([
      ["Waffen · 3 kaufbar", "true"],
      ["Ausbau · 3 kaufbar", "false"],
      ["Lager 1/12", "false"],
    ]);
    alle('[role="tab"]')[1]!.click();
    zeigen({ sold: 0 });
    expect(offen()).toEqual(["ausbau"]);
    expect(reiter().map((r) => r[0])).toEqual([
      "Waffen",
      "Ausbau",
      "Lager 0/12",
    ]);
  });

  it("Sold und Rekord sind eigene Karten, vorgelesen als eine Zeile", () => {
    zeigen({ sold: 340, rekord: 6 });
    expect(
      alle(".hdl-unterstand__kopfkarte").map((k) => k.textContent),
    ).toEqual(["Sold 340", "Rekord: Etappe 6"]);
    expect(
      document.querySelector(".hdl-unterstand__kopfkarte--rekord")?.textContent,
    ).toBe("Rekord: Etappe 6");
    expect(document.querySelector(".hdl-unterstand__sold")?.textContent).toBe(
      "Sold 340 · Rekord: Etappe 6",
    );
  });

  it("Stufen-Marken und Status folgen dem Kauf, der Knopf bleibt derselbe", () => {
    zeigen({ sold: 60, upgrades: { bruestung: 2 } });
    expect(marken("bruestung")).toBe("xxo");
    expect(upgrade("bruestung").dataset.status).toBe("zu-teuer");
    const vorher = document.querySelector('button[data-upgrade="bruestung"]');
    zeigen({ sold: 60, upgrades: { bruestung: 3 } });
    expect(marken("bruestung")).toBe("xxx");
    expect(upgrade("bruestung").dataset.status).toBe("voll");
    expect(document.querySelector('button[data-upgrade="bruestung"]')).toBe(
      vorher,
    );
  });

  it("Plätze nennen ihre Herkunft, leere zeigen kein Bild", () => {
    zeigen();
    const platz = (p: string) =>
      document.querySelector<HTMLElement>(`[data-platz="${p}"]`)!;
    expect(platz("langwaffe").dataset.herkunft).toBe("eigen");
    expect(platz("kopf").dataset.herkunft).toBe("leer");
    const bild = (p: string) =>
      platz(p).querySelector<HTMLImageElement>(".hdl-unterstand__bild")!;
    expect(bild("langwaffe").hidden).toBe(false);
    expect(bild("langwaffe").src).toContain("langgewehr-m98.png");
    expect(bild("kopf").hidden).toBe(true);
  });

  it("Lager: zwölf Fächer und je Fund ein Zustandsbalken", () => {
    zeigen({
      lager: [
        { art: "pistole", zustand: 0.35 },
        { art: "stahlhelm", zustand: 0.9 },
      ],
    });
    expect(alle(".hdl-unterstand__fach")).toHaveLength(12);
    expect(alle(".hdl-unterstand__fach--belegt")).toHaveLength(2);
    expect(
      alle(".hdl-unterstand__zustand-fuellung").map((x) => [
        x.style.width,
        x.dataset.note,
      ]),
    ).toEqual([
      ["35%", "schlecht"],
      ["90%", "gut"],
    ]);
  });

  it("Hinweise kommen als Feldpost oder Meldung", () => {
    zeigen({}, [
      {
        art: "heimkehr",
        einsatzSold: 12,
        wertsachen: 0,
        einzelwerte: [],
        ausruestung: 0,
        verkauft: 0,
        verkauftSold: 0,
      },
      { art: "fluechtig" },
    ]);
    expect(
      alle(".hdl-unterstand__hinweis").map((h) => [
        h.dataset.art,
        h.querySelector(".hdl-unterstand__hinweis-art")?.textContent,
      ]),
    ).toEqual([
      ["Feldpost", "Feldpost"],
      ["Meldung", "Meldung"],
    ]);
    expect(
      document.querySelector(".hdl-unterstand__hinweis-text")?.textContent,
    ).toBe("Heimgekehrt: +12 Sold aus dem Einsatz.");
  });
});
