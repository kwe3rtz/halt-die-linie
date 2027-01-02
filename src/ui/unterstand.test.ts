// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { UPGRADES } from "../data/upgrades";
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
  it("unterstandTexte: Sold 340, Rekord Etappe 6, Ausrüstung mit Gewicht", () => {
    expect(unterstandTexte(fortschritt({ sold: 340, rekord: 6 }), [])).toEqual({
      titel: "Unterstand",
      kopf: "Sold 340 · Rekord: Etappe 6",
      ausruestung: expect.any(Array) as unknown,
      gewicht: "Gewicht 5,5 kg · Tempo mit Spaten 1,01 / M98 0,86",
      perks: expect.any(Object) as unknown,
      hinweise: [],
      sammlung: expect.any(Object) as unknown,
      upgrades: expect.any(Array) as unknown,
      waffen: expect.any(Array) as unknown,
      lagerTitel: "Lager 0/12",
      lager: [],
    });
  });

  it("Lager (HL-16): Einträge mit Wirkung, Instand und Verkauf", () => {
    const t = unterstandTexte(
      fortschritt({
        sold: 5,
        lager: [
          { art: "pistole", zustand: 0.5 },
          { art: "stahlhelm", zustand: 0.9 },
        ],
        ausruestung: {
          ...neuerFortschritt().ausruestung,
          nahkampf: { art: "fund", fund: { art: "grabendolch", zustand: 0.7 } },
        },
      }),
      [],
    );
    expect(t.lagerTitel).toBe("Lager 2/12");
    expect(t.lager).toEqual([
      {
        index: 0,
        text: "P08 (50 %) · wirkt zu 75 %",
        instand: { text: "instand 6 Sold", moeglich: false },
        verkauf: "verkaufen +5",
        bild: "assets/icons/waffen/pistole-p08.png",
      },
      {
        index: 1,
        text: "Stahlhelm (verbeult) (90 %) · wirkt zu 95 %",
        instand: null,
        verkauf: "verkaufen +23",
        bild: "assets/icons/stahlhelm.webp",
      },
    ]);
    const nah = t.ausruestung.find((z) => z.platz === "nahkampf");
    expect(nah).toMatchObject({
      inhalt: "Grabendolch (70 %, wirkt zu 85 %) · 0,3 kg",
      knopf: { text: "ablegen", ziel: null },
    });
  });

  it("der Ausbau zeigt sieben Upgrades in drei Strängen, Waffen hängen an der Wand", () => {
    const t = unterstandTexte(fortschritt({ sold: 60 }), []);
    expect(t.upgrades).toHaveLength(7);
    expect(t.waffen).toHaveLength(10);
    expect(new Set(t.upgrades.map((z) => z.strang))).toEqual(
      new Set(["Waffe", "Stellung", "Mann"]),
    );
    const zeile = (id: string) => t.upgrades.find((z) => z.id === id);
    expect(zeile("spitzgeschoss")).toEqual({
      id: "spitzgeschoss",
      strang: "Waffe",
      name: "Spitzgeschoss",
      wirkung: "M98: 85 → 98 Schaden je Treffer, Kopf 170 → 196",
      stufe: "Stufe 0/3",
      knopf: "50 Sold",
      kaufbar: true,
    });
    expect(zeile("ladedrill")).toMatchObject({
      stufe: "Stufe 0/2",
      knopf: "90 Sold",
      kaufbar: false,
    });
    expect(zeile("pistole")).toBeUndefined();
    expect(zeile("bruestung")).toMatchObject({
      strang: "Stellung",
      name: "Brüstung verstärken",
      knopf: "40 Sold",
      kaufbar: true,
    });
    expect(zeile("stacheldraht")).toMatchObject({
      strang: "Stellung",
      stufe: "Stufe 0/2",
      knopf: "80 Sold",
      kaufbar: false,
    });

    const voll = unterstandTexte(
      fortschritt({ sold: 999, upgrades: { spitzgeschoss: 3, bruestung: 1 } }),
      [],
    );
    expect(voll.upgrades.find((z) => z.id === "spitzgeschoss")).toMatchObject({
      stufe: "Stufe 3/3",
      knopf: "voll",
      kaufbar: false,
    });
    expect(voll.upgrades.find((z) => z.id === "bruestung")).toMatchObject({
      stufe: "Stufe 1/3",
      knopf: "110 Sold",
      kaufbar: true,
    });
  });

  it("ausrüstungsspalte: vier Plätze mit Bild, Gewicht und Tempo", () => {
    const ablegen = { text: "ablegen", ziel: null };
    const start = neuerFortschritt().ausruestung;
    const t = unterstandTexte(fortschritt(), []);
    expect(t.ausruestung).toEqual([
      {
        platz: "langwaffe",
        titel: "Langwaffe",
        inhalt: "Langgewehr M98 · 4,1 kg",
        bild: "assets/icons/waffen/langgewehr-m98.png",
        knopf: ablegen,
      },
      {
        platz: "nebenwaffe",
        titel: "Nebenwaffe",
        inhalt: "–",
        bild: null,
        knopf: null,
      },
      {
        platz: "nahkampf",
        titel: "Nahkampf",
        inhalt: "Grabenspaten · 1,4 kg",
        bild: "assets/icons/waffen/grabenspaten.png",
        knopf: ablegen,
      },
      { platz: "kopf", titel: "Kopf", inhalt: "–", bild: null, knopf: null },
    ]);
    expect(t.gewicht).toBe("Gewicht 5,5 kg · Tempo mit Spaten 1,01 / M98 0,86");

    const ohne = unterstandTexte(
      fortschritt({ ausruestung: { ...start, langwaffe: null } }),
      [],
    );
    expect(ohne.ausruestung[0]?.knopf).toBeNull();
    expect(ohne.gewicht).toBe("Gewicht 1,4 kg · Tempo mit Spaten 1,14");

    // Ohne Nahkampfwaffe boxt man (HL-43): nichts abzulegen.
    const faust = unterstandTexte(
      fortschritt({ ausruestung: { ...start, nahkampf: null } }),
      [],
    ).ausruestung[2];
    expect(faust).toMatchObject({
      inhalt: "Fäuste · 0,0 kg",
      bild: "assets/icons/waffen/faeuste.png",
      knopf: null,
    });

    const helm = unterstandTexte(
      fortschritt({
        upgrades: { stahlhelm: 1 },
        ausruestung: { ...start, kopf: { art: "gekauft", id: "stahlhelm" } },
      }),
      [],
    );
    expect(helm.ausruestung[3]).toMatchObject({
      inhalt: "Stahlhelm · 1,3 kg",
      knopf: ablegen,
    });
    expect(helm.gewicht).toBe(
      "Gewicht 6,8 kg · Tempo mit Spaten 0,97 / M98 0,82",
    );
  });

  it("grabenkämpfer im unterstand: Gewicht 2,5 kg · Tempo 1,03", () => {
    const t = unterstandTexte(
      fortschritt({
        upgrades: { pistole: 1, grabendolch: 1, stahlhelm: 1 },
        ausruestung: {
          langwaffe: null,
          nebenwaffe: { art: "gekauft", id: "pistole-p08" },
          nahkampf: { art: "gekauft", id: "grabendolch" },
          kopf: { art: "gekauft", id: "stahlhelm" },
        },
      }),
      [],
    );
    expect(t.gewicht).toBe("Gewicht 2,5 kg · Tempo mit Dolch 1,11 / P08 1,03");
  });

  it("HL-41: Tempo je Hand für alles, was mitgeht (Spaten / P08 / M98)", () => {
    const t = unterstandTexte(
      fortschritt({
        upgrades: { pistole: 1 },
        ausruestung: {
          ...neuerFortschritt().ausruestung,
          nebenwaffe: { art: "gekauft", id: "pistole-p08" },
        },
      }),
      [],
    );
    // 6,4 kg → 0,908: × 1,08 / × 1,00 / × 0,92
    expect(t.gewicht).toBe(
      "Gewicht 6,4 kg · Tempo mit Spaten 0,98 / P08 0,91 / M98 0,84",
    );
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

  it("heimkehr (HL-15): Einsatz-Sold, Wertsachen und Ausrüstung", () => {
    expect(
      hinweisText({
        art: "heimkehr",
        einsatzSold: 120,
        wertsachen: 7,
        einzelwerte: [
          { name: "Taschenuhr", sold: 3 },
          { name: "Orden", sold: 4 },
        ],
        ausruestung: 1,
        verkauft: 0,
        verkauftSold: 0,
      }),
    ).toBe(
      "Heimgekehrt: +120 Sold aus dem Einsatz, +7 Sold aus 2 Wertsachen. Gefundene Ausrüstung (1) liegt jetzt im Lager.\nTaschenuhr · 3 Sold\nOrden · 4 Sold",
    );
    expect(
      hinweisText({
        art: "heimkehr",
        einsatzSold: 10,
        wertsachen: 0,
        einzelwerte: [],
        ausruestung: 3,
        verkauft: 2,
        verkauftSold: 11,
      }),
    ).toBe(
      "Heimgekehrt: +10 Sold aus dem Einsatz. Gefundene Ausrüstung (3) kam heim; das Lager war voll, 2 Funde wurden für 11 Sold verkauft.",
    );
    expect(
      hinweisText({
        art: "heimkehr",
        einsatzSold: 40,
        wertsachen: 0,
        einzelwerte: [],
        ausruestung: 0,
        verkauft: 0,
        verkauftSold: 0,
      }),
    ).toBe("Heimgekehrt: +40 Sold aus dem Einsatz.");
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

  it("Lager (HL-16): anlegen, instand und verkaufen rufen onLager einmal", () => {
    const onLager = vi.fn();
    b = createUnterstand(document.body, {
      onInDenGraben: vi.fn(),
      onEinstellungen: vi.fn(),
      onKaufen: vi.fn(),
      onUmruesten: vi.fn(),
      onLager,
    });
    const f = fortschritt({
      sold: 50,
      lager: [
        { art: "pistole", zustand: 0.5 },
        { art: "grabendolch", zustand: 0.4 },
      ],
    });
    b.zeigen(unterstandTexte(f, []));
    const instand = [...document.querySelectorAll("button")].filter((x) =>
      x.textContent?.startsWith("instand"),
    );
    expect(instand).toHaveLength(2);
    instand[1]!.click();
    instand[1]!.click();
    expect(onLager).toHaveBeenCalledTimes(1);
    expect(onLager).toHaveBeenCalledWith("instand", 1);
    b.zeigen(unterstandTexte(f, []));
    knopf("verkaufen +5").click();
    expect(onLager).toHaveBeenLastCalledWith("verkaufen", 0);
    b.zeigen(unterstandTexte(f, []));
    [...document.querySelectorAll("button")]
      .filter((x) => x.textContent === "anlegen")[0]!
      .click();
    expect(onLager).toHaveBeenLastCalledWith("anlegen", 0);
  });

  it("Knöpfe rufen onInDenGraben/onEinstellungen genau einmal je Klick", () => {
    const onInDenGraben = vi.fn();
    const onEinstellungen = vi.fn();
    const onHauptmenue = vi.fn();
    b = createUnterstand(document.body, {
      onInDenGraben,
      onEinstellungen,
      onHauptmenue,
      onKaufen: vi.fn(),
      onUmruesten: vi.fn(),
    });
    b.zeigen(unterstandTexte(fortschritt(), []));
    knopf("In den Graben").click();
    expect(onInDenGraben).toHaveBeenCalledTimes(1);
    expect(onEinstellungen).not.toHaveBeenCalled();
    knopf("Einstellungen").click();
    expect(onEinstellungen).toHaveBeenCalledTimes(1);
    expect(onInDenGraben).toHaveBeenCalledTimes(1);
    knopf("Hauptmenü").click();
    expect(onHauptmenue).toHaveBeenCalledTimes(1);
    // „In den Graben“ ist der Hauptknopf.
    expect(knopf("In den Graben").classList).toContain(
      "hdl-bildschirm__knopf--haupt",
    );
  });

  it("zeigen setzt Texte und Hinweise, ohne Hinweise keine Hinweiszeile; nach verbergen() ist offen() false", () => {
    b = createUnterstand(document.body, {
      onInDenGraben: vi.fn(),
      onEinstellungen: vi.fn(),
      onKaufen: vi.fn(),
      onUmruesten: vi.fn(),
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
    expect(text).toContain("Langgewehr M98 · 4,1 kg");
    expect(text).toContain("Gewicht 5,5 kg · Tempo mit Spaten 1,01 / M98 0,86");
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
      onKaufen: vi.fn(),
      onUmruesten: vi.fn(),
    });
    const css = [...document.querySelectorAll("style")]
      .map((s) => s.textContent)
      .join("\n");
    expect(css).toContain("2147483645");
  });

  const kaufKnopf = (id: string): HTMLButtonElement => {
    const k = document.querySelector<HTMLButtonElement>(
      `button[data-upgrade="${id}"]`,
    );
    if (!k) {
      throw new Error(`Kaufknopf ${id} fehlt`);
    }
    return k;
  };

  it("doppelklick auf Kaufen kauft einmal", () => {
    const onKaufen = vi.fn();
    b = createUnterstand(document.body, {
      onInDenGraben: vi.fn(),
      onEinstellungen: vi.fn(),
      onKaufen,
      onUmruesten: vi.fn(),
    });
    b.zeigen(unterstandTexte(fortschritt({ sold: 500 }), []));
    const k = kaufKnopf("spitzgeschoss");
    expect(k.textContent).toBe("50 Sold");
    expect(k.disabled).toBe(false);
    k.click();
    k.click();
    // Auch ein von Hand ausgelöstes Ereignis am gesperrten Knopf kauft nicht.
    k.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(onKaufen).toHaveBeenCalledTimes(1);
    expect(onKaufen).toHaveBeenCalledWith("spitzgeschoss");
    expect(k.disabled).toBe(true);

    b.zeigen(
      unterstandTexte(
        fortschritt({ sold: 450, upgrades: { spitzgeschoss: 1 } }),
        [],
      ),
    );
    expect(kaufKnopf("spitzgeschoss").disabled).toBe(false);
    expect(kaufKnopf("spitzgeschoss").textContent).toBe("120 Sold");
    expect(document.body.textContent).toContain("Stufe 1/3");
  });

  it("doppelklick mit sofortigem Neuzeigen kauft einmal (wie in der App)", () => {
    let sold = 500;
    let stufe = 0;
    const onKaufen = vi.fn(() => {
      sold -= 50;
      stufe += 1;
      b?.zeigen(
        unterstandTexte(
          fortschritt({ sold, upgrades: { spitzgeschoss: stufe } }),
          [],
        ),
      );
    });
    b = createUnterstand(document.body, {
      onInDenGraben: vi.fn(),
      onEinstellungen: vi.fn(),
      onKaufen,
      onUmruesten: vi.fn(),
    });
    b.zeigen(unterstandTexte(fortschritt({ sold }), []));
    const k = kaufKnopf("spitzgeschoss");
    // Browser-Doppelklick: zwei click-Ereignisse mit detail 1 und 2.
    k.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
    expect(k.disabled).toBe(false);
    k.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 2 }));
    expect(onKaufen).toHaveBeenCalledTimes(1);
    // Ein neuer, einzelner Klick kauft die nächste Stufe.
    k.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
    expect(onKaufen).toHaveBeenCalledTimes(2);
  });

  it("gehaltene Taste: Wiederholungen werden abgefangen", () => {
    b = createUnterstand(document.body, {
      onInDenGraben: vi.fn(),
      onEinstellungen: vi.fn(),
      onKaufen: vi.fn(),
      onUmruesten: vi.fn(),
    });
    b.zeigen(unterstandTexte(fortschritt({ sold: 500 }), []));
    const k = kaufKnopf("spitzgeschoss");
    const erst = new KeyboardEvent("keydown", {
      key: "Enter",
      cancelable: true,
    });
    k.dispatchEvent(erst);
    expect(erst.defaultPrevented).toBe(false);
    const wiederholt = new KeyboardEvent("keydown", {
      key: "Enter",
      repeat: true,
      cancelable: true,
    });
    k.dispatchEvent(wiederholt);
    expect(wiederholt.defaultPrevented).toBe(true);
  });

  it("nicht kaufbare Knöpfe sind gesperrt", () => {
    const onKaufen = vi.fn();
    b = createUnterstand(document.body, {
      onInDenGraben: vi.fn(),
      onEinstellungen: vi.fn(),
      onKaufen,
      onUmruesten: vi.fn(),
    });
    b.zeigen(
      unterstandTexte(
        fortschritt({ sold: 60, upgrades: { bruestung: 3 } }),
        [],
      ),
    );
    for (const id of ["ladedrill", "stacheldraht", "bruestung"]) {
      const k = kaufKnopf(id);
      expect(k.disabled).toBe(true);
      k.click();
      k.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    }
    expect(kaufKnopf("stacheldraht").textContent).toBe("80 Sold");
    expect(kaufKnopf("bruestung").textContent).toBe("voll");
    expect(onKaufen).not.toHaveBeenCalled();
  });

  it("umrüst-knopf ruft onUmruesten einmal", () => {
    const onUmruesten = vi.fn();
    b = createUnterstand(document.body, {
      onInDenGraben: vi.fn(),
      onEinstellungen: vi.fn(),
      onKaufen: vi.fn(),
      onUmruesten,
    });
    b.zeigen(unterstandTexte(fortschritt(), []));
    const zeilen = [...document.querySelectorAll(".hdl-unterstand__platz")].map(
      (z) => z.textContent,
    );
    expect(zeilen).toHaveLength(4);
    expect(document.body.textContent).toContain(
      "Gewicht 5,5 kg · Tempo mit Spaten 1,01 / M98 0,86",
    );
    const k = knopf("ablegen");
    k.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
    k.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 2 }));
    k.click();
    expect(onUmruesten).toHaveBeenCalledTimes(1);
    expect(onUmruesten).toHaveBeenCalledWith("langwaffe", null);
    expect(k.disabled).toBe(true);

    // Das nächste `zeigen` gibt die Knöpfe frei; der leere Platz hat keinen,
    // das Gewehr nimmt man wieder von der Wand.
    b.zeigen(
      unterstandTexte(
        fortschritt({
          ausruestung: { ...neuerFortschritt().ausruestung, langwaffe: null },
        }),
        [],
      ),
    );
    expect(
      document.querySelectorAll(".hdl-unterstand__platz button"),
    ).toHaveLength(1);
    knopf("nehmen").click();
    expect(onUmruesten).toHaveBeenLastCalledWith("langwaffe", "langgewehr-m98");
    expect(onUmruesten).toHaveBeenCalledTimes(2);
  });

  it("HL-64: jede Zeile zeigt ihre Wirkung und folgt dem Kauf", () => {
    b = createUnterstand(document.body, {
      onInDenGraben: vi.fn(),
      onEinstellungen: vi.fn(),
      onKaufen: vi.fn(),
      onUmruesten: vi.fn(),
    });
    const pruefe = (f: Fortschritt): void => {
      const t = unterstandTexte(f, []);
      b?.zeigen(t);
      for (const z of t.upgrades) {
        const k = document.querySelector(`button[data-upgrade="${z.id}"]`);
        const zeile = k?.closest(".hdl-unterstand__upgrade");
        const w = zeile?.querySelector(".hdl-unterstand__upgrade-wirkung");
        expect(w?.textContent).toBe(z.wirkung);
        // Auch die Vorlesehilfe nennt die Wirkung zum Knopf.
        expect(k?.getAttribute("aria-describedby")).toBe(w?.id);
      }
    };
    pruefe(fortschritt());
    pruefe(fortschritt({ upgrades: { spitzgeschoss: 3, bruestung: 1 } }));
  });

  it("gliedert den Ausbau nach Strang, die Perks stehen beim Mann", () => {
    b = createUnterstand(document.body, {
      onInDenGraben: vi.fn(),
      onEinstellungen: vi.fn(),
      onKaufen: vi.fn(),
      onUmruesten: vi.fn(),
    });
    b.zeigen(unterstandTexte(fortschritt(), []));
    const straenge = [
      ...document.querySelectorAll(
        ".hdl-unterstand__blatt > .hdl-unterstand__strang",
      ),
    ].map((n) => n.textContent);
    expect(straenge).toEqual(["Waffe", "Stellung", "Mann"]);
    expect(
      document
        .querySelector(".hdl-unterstand__perks")
        ?.closest(".hdl-unterstand__blatt")
        ?.querySelector("button")?.dataset.upgrade,
    ).toBe("ausdauer");
    // Jedes Upgrade gibt es genau einmal, im Ausbau oder an der Wand.
    const ids = [
      ...document.querySelectorAll<HTMLElement>("button[data-upgrade]"),
    ].map((k) => k.dataset.upgrade);
    expect([...ids].sort()).toEqual(UPGRADES.map((u) => u.id).sort());
  });
});
