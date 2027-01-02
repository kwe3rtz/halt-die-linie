// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { existsSync } from "node:fs";
import { neuerFortschritt, type Fortschritt } from "../sim";
import { createWaffenwand, waffenKarten } from "./waffenwand";

const stand = (teil: Partial<Fortschritt> = {}): Fortschritt => ({
  ...neuerFortschritt(),
  ...teil,
});
const karte = (f: Fortschritt, id: string) =>
  waffenKarten(f).find((k) => k.id === id)!;

describe("waffenKarten (HL-87)", () => {
  it("Start: M98 und Spaten in Gebrauch, der Rest nach Sold", () => {
    const f = stand({ sold: 80 });
    expect(karte(f, "langgewehr-m98")).toMatchObject({
      status: "getragen",
      knopf: "in Gebrauch",
      upgrade: null,
    });
    expect(karte(f, "webbley-mk6")).toMatchObject({
      status: "kaufbar",
      knopf: "80 Sold",
      upgrade: "webbley",
    });
    expect(karte(f, "enfeld-mk3").status).toBe("zu-teuer");
    for (const k of waffenKarten(f)) {
      expect(existsSync(`public/${k.bild}`), k.bild).toBe(true);
    }
  });

  it("gekauft, aber nicht getragen: nehmen", () => {
    const f = stand({ upgrades: { grabenkeule: 1 } });
    expect(karte(f, "grabenkeule")).toMatchObject({
      status: "da",
      knopf: "nehmen",
    });
  });

  it("Werte zählen Upgrades mit und messen sich am Besten im Platz", () => {
    const schaden = (f: Fortschritt) =>
      karte(f, "langgewehr-m98").werte.find((w) => w.name === "Schaden")!;
    expect(schaden(stand())).toMatchObject({ text: "85" });
    // Am meisten richtet die Flinte an: alle Schrote zusammen (HL-93).
    expect(schaden(stand())?.anteil).toBeCloseTo(85 / 144);
    expect(
      karte(stand(), "grabenflinte-m97").werte.find(
        (w) => w.name === "Schaden",
      ),
    ).toMatchObject({ text: "9 × 16", anteil: 1 });
    expect(schaden(stand({ upgrades: { spitzgeschoss: 1 } })).text).toBe("98");
    const keule = karte(stand(), "grabenkeule");
    expect(keule.werte.map((w) => w.text)).toEqual(["120", "0,8/s", "2,1 m"]);
    expect(keule.detail).toBe("trifft bis zu 3 · 1,8 kg");
    for (const k of waffenKarten(stand()))
      for (const w of k.werte) expect(w.anteil).toBeLessThanOrEqual(1);
  });
});

describe("createWaffenwand", () => {
  afterEach(() => document.body.replaceChildren());

  it("kauft oder nimmt mit einem Klick, ein Doppelklick zählt einmal", () => {
    const onKaufen = vi.fn();
    const onUmruesten = vi.fn();
    const wand = createWaffenwand(document, { onKaufen, onUmruesten });
    document.body.append(wand.element);
    const knopf = (id: string) =>
      document.querySelector<HTMLButtonElement>(`[data-waffe="${id}"] button`)!;
    const klick = (id: string, detail: number) =>
      knopf(id).dispatchEvent(
        new MouseEvent("click", { bubbles: true, detail }),
      );
    wand.zeigen(
      waffenKarten(stand({ sold: 70, upgrades: { grabendolch: 1 } })),
    );
    expect(knopf("langgewehr-m98").disabled).toBe(true);
    expect(knopf("enfeld-mk3").disabled).toBe(true);
    klick("karabiner-m98", 1);
    klick("karabiner-m98", 2);
    klick("grabendolch", 1);
    expect(onKaufen.mock.calls).toEqual([["karabiner"]]);
    expect(onUmruesten).not.toHaveBeenCalled();

    wand.zeigen(waffenKarten(stand({ upgrades: { grabendolch: 1 } })));
    klick("grabendolch", 1);
    expect(onUmruesten.mock.calls).toEqual([["nahkampf", "grabendolch"]]);
  });
});
