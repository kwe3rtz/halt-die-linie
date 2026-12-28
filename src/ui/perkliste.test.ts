// @vitest-environment jsdom
// HL-73: Texte und Knöpfe der Perks im Unterstand.
import { describe, expect, it, vi } from "vitest";
import type { PerkId } from "../data/perks";
import { neuerFortschritt, type Fortschritt } from "../sim";
import { createPerkListe, perkTexte, perkWirkung } from "./perkliste";
import { upgradeWirkung } from "./upgradetext";

const stand = (teil: Partial<Fortschritt> = {}): Fortschritt => ({
  ...neuerFortschritt(),
  ...teil,
});
const perks = (gekauft: PerkId[], angelegt: PerkId[] = gekauft) => ({
  perks: { gekauft, angelegt },
});

describe("perkWirkung", () => {
  it("vorher → nachher vor dem Kauf", () => {
    const f = stand();
    expect(perkWirkung(f, "bandelier")).toBe(
      "Langgewehr M98: 45 → 70 Schuss Reserve",
    );
    expect(perkWirkung(f, "schnelllader")).toBe(
      "Langgewehr M98: nachladen 1,6 → 1,1 s",
    );
    expect(perkWirkung(f, "ruhigerAtem")).toBe(
      "Langgewehr M98: schwankt beim Zielen 26 → 15 cm auf 40 m",
    );
  });

  it("angelegt: nur der aktuelle Wert", () => {
    const f = stand(perks(["schnelllader"]));
    expect(perkWirkung(f, "schnelllader")).toBe(
      "Langgewehr M98: nachladen 1,1 s",
    );
  });

  it("rechnet mit Upgrades, P08 und ohne Langwaffe", () => {
    const f = stand({
      upgrades: { pistole: 1, ladedrill: 2 },
      ausruestung: {
        ...neuerFortschritt().ausruestung,
        langwaffe: null,
        nebenwaffe: { art: "gekauft", id: "pistole-p08" },
      },
    });
    expect(perkWirkung(f, "schnelllader")).toBe(
      "Langgewehr M98: nachladen 1,0 → 0,7 s, P08 1,6 → 1,1 s",
    );
  });

  it("Die Upgrade-Zeile rechnet den Schnelllader mit", () => {
    expect(upgradeWirkung(stand(perks(["schnelllader"])), "ladedrill")).toBe(
      "M98: 50 → 56 Schuss je Minute, nachladen 1,1 → 0,9 s",
    );
  });
});

describe("perkTexte", () => {
  const knoepfe = (f: Fortschritt) => perkTexte(f).zeilen.map((z) => z.knopf);

  it("Start: Preise, kaufbar nur mit genug Sold, Hinweis auf den zweiten Platz", () => {
    const f = stand({ sold: 100 });
    expect(perkTexte(f)).toMatchObject({
      titel: "Perks (0 von 1 Platz belegt)",
      hinweis: "Zweiter Platz, sobald du Etappe 5 gehalten hast.",
    });
    expect(knoepfe(f)).toEqual([
      { text: "90 Sold", aktion: "kaufen" },
      { text: "110 Sold", aktion: null },
      { text: "150 Sold", aktion: null },
    ]);
  });

  it("ablegen, Platz voll, anlegen", () => {
    const f = stand(perks(["bandelier", "ruhigerAtem"], ["bandelier"]));
    expect(knoepfe(f).slice(0, 2)).toEqual([
      { text: "ablegen", aktion: "ablegen" },
      { text: "Platz voll", aktion: null },
    ]);
    const zwei = { ...f, rekord: 5 };
    expect(knoepfe(zwei)[1]).toEqual({ text: "anlegen", aktion: "anlegen" });
    expect(perkTexte(zwei)).toMatchObject({
      titel: "Perks (1 von 2 Plätzen belegt)",
      hinweis: null,
    });
  });
});

describe("createPerkListe", () => {
  it("ein Klick löst einmal aus, gesperrt bis zum nächsten zeigen", () => {
    const onPerk = vi.fn();
    const liste = createPerkListe(document, onPerk);
    const knopf = liste.element.querySelector<HTMLButtonElement>(
      '[data-perk="bandelier"]',
    )!;
    liste.zeigen(perkTexte(stand({ sold: 90 })));
    knopf.click();
    knopf.click();
    expect(onPerk.mock.calls).toEqual([["kaufen", "bandelier"]]);

    liste.zeigen(perkTexte(stand(perks(["bandelier"]))));
    knopf.dispatchEvent(new MouseEvent("click", { detail: 2 }));
    expect(onPerk).toHaveBeenCalledTimes(1);
    knopf.click();
    expect(onPerk).toHaveBeenLastCalledWith("ablegen", "bandelier");
    expect(knopf.getAttribute("aria-label")).toBe("Bandelier: ablegen");
  });
});
