// @vitest-environment jsdom
// HL-74: Seite „Sammlung“ im Unterstand.
import { afterEach, describe, expect, it, vi } from "vitest";
import { SAMMELSTUECKE } from "../data/sammlung";
import { neuerFortschritt } from "../sim";
import { createSammlung, sammlungTexte } from "./sammlung";
import { createUnterstand, hinweisText, unterstandTexte } from "./unterstand";

const n = SAMMELSTUECKE.length;

describe("sammlungTexte", () => {
  it("gefunden mit Name und Beschreibung, unbekannt nur mit Fundort", () => {
    const t = sammlungTexte(["soldbuch"]);
    expect(t.stand).toBe(`1 von ${n} gefunden`);
    expect(t.knopf).toBe(`Sammlung 1/${n}`);
    expect(t.stuecke).toHaveLength(n);
    const def = SAMMELSTUECKE.find((s) => s.id === "soldbuch")!;
    expect(t.stuecke.find((s) => s.id === "soldbuch")).toEqual({
      id: "soldbuch",
      gefunden: true,
      zeichen: def.zeichen,
      name: "Soldbuch",
      text: def.text,
      fundort: "Fundort: Gefallener",
    });
    expect(t.stuecke.find((s) => s.id === "liederbuch")).toEqual({
      id: "liederbuch",
      gefunden: false,
      zeichen: "?",
      name: "Unbekannt",
      text: "Noch nicht gefunden.",
      fundort: "Fundort: Tornister",
    });
  });
});

describe("Seite", () => {
  let weg: (() => void) | null = null;
  afterEach(() => {
    weg?.();
    weg = null;
  });

  it("zeigt alle Stücke; Zurück und Esc schließen", () => {
    const zu = vi.fn();
    const s = createSammlung(document.body, { onZurueck: zu });
    weg = () => s.dispose();
    expect(s.offen()).toBe(false);
    s.zeigen(sammlungTexte(["soldbuch"]));
    expect(s.offen()).toBe(true);
    expect(document.querySelectorAll(".hdl-sammlung__liste img")).toHaveLength(
      1,
    );
    expect(
      document.querySelector(".hdl-sammlung__liste img")?.getAttribute("src"),
    ).toBe(import.meta.env.BASE_URL + "assets/icons/soldbuch.webp");
    expect(
      document.querySelector(".hdl-sammlung__stueck--unbekannt img"),
    ).toBeNull();
    expect(document.querySelectorAll(".hdl-sammlung__stueck")).toHaveLength(n);
    expect(
      document.querySelectorAll(".hdl-sammlung__stueck--unbekannt"),
    ).toHaveLength(n - 1);
    document
      .querySelector<HTMLButtonElement>(
        ".hdl-bildschirm--sammlung .hdl-bildschirm__knopf",
      )!
      .click();
    expect(s.offen()).toBe(false);
    expect(zu).toHaveBeenCalledTimes(1);

    s.zeigen(sammlungTexte([]));
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(s.offen()).toBe(false);
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(zu).toHaveBeenCalledTimes(2);
  });

  it("Unterstand: Knopf öffnet die Seite, Verbergen schließt sie mit", () => {
    const u = createUnterstand(document.body, {
      onInDenGraben: vi.fn(),
      onEinstellungen: vi.fn(),
      onKaufen: vi.fn(),
      onUmruesten: vi.fn(),
    });
    weg = () => u.dispose();
    u.zeigen(
      unterstandTexte({ ...neuerFortschritt(), sammlung: ["soldbuch"] }, []),
    );
    const seite = document.querySelector<HTMLElement>(
      ".hdl-bildschirm--sammlung",
    )!;
    const knopf = [...document.querySelectorAll("button")].find(
      (k) => k.textContent === `Sammlung 1/${n}`,
    )!;
    expect(seite.hidden).toBe(true);
    knopf.click();
    expect(seite.hidden).toBe(false);
    expect(seite.textContent).toContain("Soldbuch");
    u.verbergen();
    expect(seite.hidden).toBe(true);
    u.dispose();
    weg = null;
    expect(document.querySelector(".hdl-bildschirm--sammlung")).toBeNull();
  });

  it("Heimkehr-Hinweis nennt neue Sammelstücke", () => {
    expect(
      hinweisText({
        art: "heimkehr",
        einsatzSold: 10,
        wertsachen: 3,
        einzelwerte: [{ name: "Soldbuch", sold: 3 }],
        ausruestung: 0,
        verkauft: 0,
        verkauftSold: 0,
        neueStuecke: ["Soldbuch"],
      }),
    ).toBe(
      "Heimgekehrt: +10 Sold aus dem Einsatz, +3 Sold aus einer Wertsache.\nSoldbuch · 3 Sold\nNeu in der Sammlung: Soldbuch",
    );
  });
});
