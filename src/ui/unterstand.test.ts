// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { neuerFortschritt, type Fortschritt } from "../sim";
import type { Bildschirm } from "./stopp";
import {
  createUnterstand,
  hinweisText,
  unterstandTexte,
  type UnterstandTexte,
} from "./unterstand";

const fortschritt = (teil: Partial<Fortschritt> = {}): Fortschritt => ({
  ...neuerFortschritt(),
  ...teil,
});

describe("unterstandTexte", () => {
  it("unterstandTexte: Sold 340, Rekord Etappe 6, Langgewehr M98", () => {
    expect(unterstandTexte(fortschritt({ sold: 340, rekord: 6 }), [])).toEqual({
      titel: "Unterstand",
      kopf: "Sold 340 · Rekord: Etappe 6",
      langwaffe: "Langwaffe: Langgewehr M98",
      hinweise: [],
    });
  });

  it("rekord 0 → „Rekord: –“", () => {
    expect(unterstandTexte(fortschritt(), []).kopf).toBe("Sold 0 · Rekord: –");
  });

  it("übernimmt die Hinweise als Texte", () => {
    expect(
      unterstandTexte(fortschritt(), [{ art: "defekt" }, { art: "fluechtig" }])
        .hinweise,
    ).toEqual([
      hinweisText({ art: "defekt" }),
      hinweisText({ art: "fluechtig" }),
    ]);
  });
});

describe("hinweisText", () => {
  it("abbruch, defekt und fluechtig wörtlich", () => {
    expect(hinweisText({ art: "abbruch", etappe: 3, gutschrift: 145 })).toBe(
      "Der letzte Einsatz wurde abgebrochen und zählt als gefallen (Etappe 3): 145 Sold gutgeschrieben, Funde verloren.",
    );
    expect(hinweisText({ art: "defekt" })).toBe(
      "Der Spielstand war beschädigt. Du beginnst neu, der alte Stand ist im Browser gesichert.",
    );
    expect(hinweisText({ art: "fluechtig" })).toBe(
      "Dieser Browser lässt kein Speichern zu. Der Fortschritt hält nur bis zum Schließen.",
    );
  });
});

describe("createUnterstand", () => {
  let b: Bildschirm<UnterstandTexte> | null = null;
  afterEach(() => {
    b?.dispose();
    b = null;
  });

  const knopf = (text: string): HTMLButtonElement => {
    const k = [...document.querySelectorAll("button")].find(
      (x) => x.textContent === text,
    );
    if (!k) {
      throw new Error(`Knopf ${text} fehlt`);
    }
    return k;
  };

  it("Knöpfe rufen onInDenGraben/onEinstellungen genau einmal je Klick", () => {
    const onInDenGraben = vi.fn();
    const onEinstellungen = vi.fn();
    b = createUnterstand(document.body, { onInDenGraben, onEinstellungen });
    b.zeigen(unterstandTexte(fortschritt(), []));
    knopf("In den Graben").click();
    expect(onInDenGraben).toHaveBeenCalledTimes(1);
    expect(onEinstellungen).not.toHaveBeenCalled();
    knopf("Einstellungen").click();
    expect(onEinstellungen).toHaveBeenCalledTimes(1);
    expect(onInDenGraben).toHaveBeenCalledTimes(1);
    // „In den Graben“ ist der Hauptknopf.
    expect(knopf("In den Graben").classList).toContain(
      "hdl-bildschirm__knopf--haupt",
    );
  });

  it("zeigen setzt Texte und Hinweise, ohne Hinweise keine Hinweiszeile; nach verbergen() ist offen() false", () => {
    b = createUnterstand(document.body, {
      onInDenGraben: vi.fn(),
      onEinstellungen: vi.fn(),
    });
    expect(b.offen()).toBe(false);
    b.zeigen(
      unterstandTexte(fortschritt({ sold: 340, rekord: 6 }), [
        { art: "abbruch", etappe: 3, gutschrift: 145 },
      ]),
    );
    expect(b.offen()).toBe(true);
    const text = document.body.textContent ?? "";
    expect(text).toContain("Unterstand");
    expect(text).toContain("Sold 340 · Rekord: Etappe 6");
    expect(text).toContain("Langwaffe: Langgewehr M98");
    expect(document.querySelectorAll(".hdl-unterstand__hinweis")).toHaveLength(
      1,
    );
    expect(text).toContain("145 Sold gutgeschrieben");

    b.zeigen(unterstandTexte(fortschritt(), []));
    expect(document.querySelectorAll(".hdl-unterstand__hinweis")).toHaveLength(
      0,
    );
    expect(document.body.textContent).not.toContain("gutgeschrieben");
    expect(document.body.textContent).toContain("Sold 0 · Rekord: –");

    b.verbergen();
    expect(b.offen()).toBe(false);
  });

  it("liegt unter dem Pause-Menü (z-index 2147483645)", () => {
    b = createUnterstand(document.body, {
      onInDenGraben: vi.fn(),
      onEinstellungen: vi.fn(),
    });
    const css = [...document.querySelectorAll("style")]
      .map((s) => s.textContent)
      .join("\n");
    expect(css).toContain("2147483645");
  });
});
