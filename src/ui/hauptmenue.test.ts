// @vitest-environment jsdom
// HL-92: Hauptmenü auf dem gemalten Bild, Spielstand-Zeile, Pfeiltasten.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STANDARD_EINSTELLUNGEN } from "../data/einstellungen";
import { NEUIGKEITEN } from "../data/neuigkeiten";
import { neuerFortschritt } from "../sim";
import { createMenue, type Menue } from "./einstellungen";
import { standText } from "./hauptmenue";

describe("standText", () => {
  it("bleibt beim ersten Start leer und nennt sonst Rekord, Sold und Sammlung", () => {
    expect(standText(neuerFortschritt())).toBe("");
    expect(
      standText({
        ...neuerFortschritt(),
        rekord: 3,
        sold: 650,
        sammlung: ["mundharmonika"],
      }),
    ).toBe("Rekord: Etappe 3 · 650 Sold · Sammlung 1/12");
    expect(standText({ ...neuerFortschritt(), sold: 20 })).toBe(
      "20 Sold · Sammlung 0/12",
    );
  });
});

describe("Hauptmenü", () => {
  let m: Menue;
  beforeEach(() => {
    m = createMenue(document.body, STANDARD_EINSTELLUNGEN, {
      onAendern: vi.fn(),
      onWeiter: vi.fn(),
    });
  });
  afterEach(() => m.dispose());
  const root = () => document.querySelector(".hdl-menue")!;
  const klick = (name: string) =>
    [...document.querySelectorAll("button")]
      .find((b) => !b.closest("[hidden]") && b.textContent === name)!
      .click();

  it("das Bild liegt hinter Startseite und Unterseiten, nicht hinter der Pause", () => {
    m.hauptmenue(vi.fn(), "20 Sold");
    expect(root().className).toBe(
      "hdl-menue hdl-menue--haupt hdl-menue--start",
    );
    expect(root().textContent).toContain("20 Sold");
    klick("Was ist neu");
    expect(root().className).toBe("hdl-menue hdl-menue--haupt");
    for (const text of NEUIGKEITEN) expect(root().textContent).toContain(text);
    m.zeigen();
    expect(root().className).toBe("hdl-menue");
  });

  it("Pfeiltasten wandern durch die Liste und laufen um", () => {
    m.hauptmenue(vi.fn());
    const taste = (key: string) =>
      document.activeElement!.dispatchEvent(
        new KeyboardEvent("keydown", { key, bubbles: true }),
      );
    const aktiv = () => document.activeElement?.textContent;
    taste("ArrowDown");
    expect(aktiv()).toBe("Spielen");
    taste("ArrowDown");
    expect(aktiv()).toBe("Einstellungen");
    taste("ArrowUp");
    taste("ArrowUp");
    expect(aktiv()).toBe("Was ist neu");
  });
});
