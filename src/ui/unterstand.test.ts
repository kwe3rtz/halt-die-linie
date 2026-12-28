// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { neuerFortschritt, type Fortschritt } from "../sim";
import type { Bildschirm } from "./stopp";
import {
  createUnterstand,
  hinweisText,
  unterstandTexte,
  type AusruestungsZeile,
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
      },
      {
        index: 1,
        text: "Stahlhelm (verbeult) (90 %) · wirkt zu 95 %",
        instand: null,
        verkauf: "verkaufen +23",
      },
    ]);
    const nah = t.ausruestung.find((z) => z.platz === "nahkampf");
    expect(nah).toMatchObject({
      inhalt: "Grabendolch (70 %, wirkt zu 85 %) · 0,3 kg",
      knopf: { text: "ablegen", ziel: null },
    });
  });

  it("unterstandTexte zeigt 12 Upgrades und 3 Wahlwaffen in drei Strängen", () => {
    const t = unterstandTexte(fortschritt({ sold: 60 }), []);
    expect(t.upgrades).toHaveLength(15);
    expect(new Set(t.upgrades.map((z) => z.strang))).toEqual(
      new Set(["Waffe", "Stellung", "Mann"]),
    );
    const zeile = (id: string) => t.upgrades.find((z) => z.id === id);
    expect(zeile("spitzgeschoss")).toEqual({
      id: "spitzgeschoss",
      strang: "Waffe",
      ast: "Schütze",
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
    expect(zeile("pistole")).toMatchObject({ ast: "Grabenkämpfer" });
    expect(zeile("bruestung")).toMatchObject({
      strang: "Stellung",
      ast: null,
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

  it("ausrüstungsspalte: vier Plätze, Gewicht und Tempo", () => {
    const start = unterstandTexte(fortschritt(), []);
    expect(start.ausruestung).toEqual([
      {
        platz: "langwaffe",
        titel: "Langwaffe",
        inhalt: "Langgewehr M98 · 4,1 kg",
        knopf: { text: "ablegen", ziel: null },
      },
      { platz: "nebenwaffe", titel: "Nebenwaffe", inhalt: "–", knopf: null },
      {
        platz: "nahkampf",
        titel: "Nahkampf",
        inhalt: "Grabenspaten · 1,4 kg",
        // HL-43: Den Spaten kann man immer ablegen (dann Fäuste).
        knopf: { text: "ablegen", ziel: null },
        zweiterKnopf: null,
      },
      { platz: "kopf", titel: "Kopf", inhalt: "–", knopf: null },
    ]);
    expect(start.gewicht).toBe(
      "Gewicht 5,5 kg · Tempo mit Spaten 1,01 / M98 0,86",
    );

    const ohne = fortschritt({
      ausruestung: { ...neuerFortschritt().ausruestung, langwaffe: null },
    });
    const t = unterstandTexte(ohne, []);
    expect(t.ausruestung[0]).toEqual({
      platz: "langwaffe",
      titel: "Langwaffe",
      inhalt: "–",
      knopf: { text: "mitnehmen", ziel: "langgewehr-m98" },
    });
    expect(t.gewicht).toBe("Gewicht 1,4 kg · Tempo mit Spaten 1,14");

    // Gekauft, aber abgesetzt: „aufsetzen“.
    const abgesetzt = unterstandTexte(
      fortschritt({ upgrades: { stahlhelm: 1 } }),
      [],
    );
    expect(abgesetzt.ausruestung[3]).toEqual({
      platz: "kopf",
      titel: "Kopf",
      inhalt: "–",
      knopf: { text: "aufsetzen", ziel: "stahlhelm" },
    });

    const helm = unterstandTexte(
      fortschritt({
        upgrades: { stahlhelm: 1 },
        ausruestung: {
          ...neuerFortschritt().ausruestung,
          kopf: { art: "gekauft", id: "stahlhelm" },
        },
      }),
      [],
    );
    expect(helm.ausruestung[3]).toEqual({
      platz: "kopf",
      titel: "Kopf",
      inhalt: "Stahlhelm · 1,3 kg",
      knopf: { text: "absetzen", ziel: null },
    });
    expect(helm.gewicht).toBe(
      "Gewicht 6,8 kg · Tempo mit Spaten 0,97 / M98 0,82",
    );
  });

  it("HL-71: gekaufte Lang- und Nebenwaffen reihum nehmen", () => {
    const start = neuerFortschritt().ausruestung;
    const zeilen = (
      upgrades: Fortschritt["upgrades"],
      lang: string | null,
      neben: string | null = null,
    ) =>
      unterstandTexte(
        fortschritt({
          upgrades,
          ausruestung: {
            ...start,
            langwaffe: lang === null ? null : { art: "gekauft", id: lang },
            nebenwaffe: neben === null ? null : { art: "gekauft", id: neben },
          },
        }),
        [],
      );
    const alle = { enfeld: 1, karabiner: 1, webbley: 1, pistole: 1 };
    const zweiter = (lang: string | null) =>
      zeilen(alle, lang).ausruestung[0]?.zweiterKnopf;
    expect(zweiter("langgewehr-m98")).toEqual({
      text: "Enfeld nehmen",
      ziel: "enfeld-mk3",
    });
    expect(zweiter("enfeld-mk3")?.ziel).toBe("karabiner-m98");
    expect(zweiter("karabiner-m98")).toEqual({
      text: "M98 nehmen",
      ziel: "langgewehr-m98",
    });
    expect(zweiter(null)?.ziel).toBe("enfeld-mk3");

    // Nebenwaffe: nur Webbley gekauft → „mitnehmen“ nimmt ihn.
    expect(zeilen({ webbley: 1 }, null).ausruestung[1]).toMatchObject({
      knopf: { text: "mitnehmen", ziel: "webbley-mk6" },
    });
    const w = zeilen(alle, "karabiner-m98", "webbley-mk6");
    expect(w.ausruestung[1]).toEqual({
      platz: "nebenwaffe",
      titel: "Nebenwaffe",
      inhalt: "Webbley-Revolver Mk VI · 1,1 kg",
      knopf: { text: "ablegen", ziel: null },
      zweiterKnopf: { text: "P08 nehmen", ziel: "pistole-p08" },
    });
    expect(w.gewicht).toMatch(/Webbley 0,92 \/ Karabiner 0,90$/);
  });

  it("nebenwaffe und nahkampf umrüsten, sobald gekauft", () => {
    const start = neuerFortschritt().ausruestung;
    // Ohne Kauf kein Knopf (wie HL-11); den Spaten kann man ablegen (HL-43).
    const ohne = unterstandTexte(fortschritt(), []).ausruestung;
    expect(ohne[1]?.knopf).toBeNull();
    expect(ohne[2]?.knopf).toEqual({ text: "ablegen", ziel: null });

    // P08 gekauft, Platz leer → „mitnehmen“.
    const leer = unterstandTexte(
      fortschritt({ upgrades: { pistole: 1 } }),
      [],
    ).ausruestung;
    expect(leer[1]).toEqual({
      platz: "nebenwaffe",
      titel: "Nebenwaffe",
      inhalt: "–",
      knopf: { text: "mitnehmen", ziel: "pistole-p08" },
    });
    const mitP08 = unterstandTexte(
      fortschritt({
        upgrades: { pistole: 1 },
        ausruestung: {
          ...start,
          nebenwaffe: { art: "gekauft", id: "pistole-p08" },
        },
      }),
      [],
    ).ausruestung;
    expect(mitP08[1]).toEqual({
      platz: "nebenwaffe",
      titel: "Nebenwaffe",
      inhalt: "Pistole P08 · 0,9 kg",
      knopf: { text: "ablegen", ziel: null },
    });

    // Dolch gekauft, Spaten im Platz → „Dolch nehmen“.
    const spaten = unterstandTexte(
      fortschritt({ upgrades: { grabendolch: 1 } }),
      [],
    ).ausruestung;
    expect(spaten[2]).toEqual({
      platz: "nahkampf",
      titel: "Nahkampf",
      inhalt: "Grabenspaten · 1,4 kg",
      knopf: { text: "Dolch nehmen", ziel: "grabendolch" },
      zweiterKnopf: { text: "ablegen", ziel: null },
    });
    // Leerer Nahkampf-Platz = Fäuste (HL-43); „Spaten nehmen“ führt zurück,
    // mit gekauftem Dolch auch „Dolch nehmen“.
    const faustOhneDolch = unterstandTexte(
      fortschritt({ ausruestung: { ...start, nahkampf: null } }),
      [],
    ).ausruestung;
    expect(faustOhneDolch[2]).toEqual({
      platz: "nahkampf",
      titel: "Nahkampf",
      inhalt: "Fäuste · 0,0 kg",
      knopf: { text: "Spaten nehmen", ziel: "grabenspaten" },
      zweiterKnopf: null,
    });
    const nahLeer = unterstandTexte(
      fortschritt({
        upgrades: { grabendolch: 1 },
        ausruestung: { ...start, nahkampf: null },
      }),
      [],
    ).ausruestung;
    expect(nahLeer[2]?.knopf).toEqual({
      text: "Spaten nehmen",
      ziel: "grabenspaten",
    });
    expect(nahLeer[2]?.zweiterKnopf).toEqual({
      text: "Dolch nehmen",
      ziel: "grabendolch",
    });
    const dolch = unterstandTexte(
      fortschritt({
        upgrades: { grabendolch: 1 },
        ausruestung: {
          ...start,
          nahkampf: { art: "gekauft", id: "grabendolch" },
        },
      }),
      [],
    ).ausruestung;
    expect(dolch[2]).toEqual({
      platz: "nahkampf",
      titel: "Nahkampf",
      inhalt: "Grabendolch · 0,3 kg",
      knopf: { text: "Spaten nehmen", ziel: "grabenspaten" },
      zweiterKnopf: { text: "ablegen", ziel: null },
    });
  });

  it("nahkampf reihum: jede gekaufte Waffe ist erreichbar (HL-72)", () => {
    const upgrades = { grabendolch: 1, grabenkeule: 1, scharfspaten: 1 };
    const knoepfe: string[] = [];
    let id: string | null = "grabenspaten";
    for (let i = 0; i < 4; i += 1) {
      const zeile: AusruestungsZeile | undefined = unterstandTexte(
        fortschritt({
          upgrades,
          ausruestung: {
            ...neuerFortschritt().ausruestung,
            nahkampf: { art: "gekauft", id: id ?? "" },
          },
        }),
        [],
      ).ausruestung[2];
      expect(zeile?.zweiterKnopf).toEqual({ text: "ablegen", ziel: null });
      knoepfe.push(zeile?.knopf?.text ?? "");
      id = zeile?.knopf?.ziel ?? null;
    }
    expect(knoepfe).toEqual([
      "Dolch nehmen",
      "Keule nehmen",
      "Scharfen Spaten nehmen",
      "Spaten nehmen",
    ]);
    // Fäuste, nur die Keule gekauft: zurück zum Spaten oder zur Keule.
    const faust = unterstandTexte(
      fortschritt({
        upgrades: { grabenkeule: 1 },
        ausruestung: { ...neuerFortschritt().ausruestung, nahkampf: null },
      }),
      [],
    ).ausruestung[2];
    expect(faust?.knopf?.ziel).toBe("grabenspaten");
    expect(faust?.zweiterKnopf?.ziel).toBe("grabenkeule");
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

  it("Pistole, Dolch und Drill sind kaufbar", () => {
    const t = unterstandTexte(fortschritt({ sold: 100 }), []);
    const zeile = (id: string) => t.upgrades.find((z) => z.id === id);
    expect(zeile("pistole")).toMatchObject({ knopf: "40 Sold", kaufbar: true });
    expect(zeile("grabendolch")).toMatchObject({
      knopf: "50 Sold",
      kaufbar: true,
    });
    expect(zeile("nahkampfdrill")).toMatchObject({
      knopf: "90 Sold",
      kaufbar: true,
    });
    expect(
      t.upgrades.filter((z) => z.knopf === "kommt bald").map((z) => z.id),
    ).toEqual([]);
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
    b = createUnterstand(document.body, {
      onInDenGraben,
      onEinstellungen,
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

    // Das nächste `zeigen` gibt den Knopf frei, jetzt „mitnehmen“.
    b.zeigen(
      unterstandTexte(
        fortschritt({
          ausruestung: { ...neuerFortschritt().ausruestung, langwaffe: null },
        }),
        [],
      ),
    );
    const mit = knopf("mitnehmen");
    expect(mit.disabled).toBe(false);
    mit.click();
    expect(onUmruesten).toHaveBeenLastCalledWith("langwaffe", "langgewehr-m98");
    expect(onUmruesten).toHaveBeenCalledTimes(2);
    // Plätze ohne Knopf haben keinen; der Spaten hat „ablegen“ (HL-43).
    expect(
      document.querySelectorAll(".hdl-unterstand__platz button"),
    ).toHaveLength(2);
  });

  it("HL-43: dolch und spaten gekauft – „ablegen“ macht den platz leer (fäuste)", () => {
    const onUmruesten = vi.fn();
    b = createUnterstand(document.body, {
      onInDenGraben: vi.fn(),
      onEinstellungen: vi.fn(),
      onKaufen: vi.fn(),
      onUmruesten,
    });
    b.zeigen(
      unterstandTexte(
        fortschritt({
          upgrades: { grabendolch: 1 },
          ausruestung: {
            ...neuerFortschritt().ausruestung,
            nahkampf: { art: "gekauft", id: "grabendolch" },
          },
        }),
        [],
      ),
    );
    const zeile = document.querySelector(
      '.hdl-unterstand__platz[data-platz="nahkampf"]',
    );
    const texte = [...(zeile?.querySelectorAll("button") ?? [])].map(
      (k) => k.textContent,
    );
    expect(texte).toEqual(["Spaten nehmen", "ablegen"]);
    const weg = [...(zeile?.querySelectorAll("button") ?? [])][1]!;
    weg.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
    expect(onUmruesten).toHaveBeenCalledWith("nahkampf", null);
    // Beide Knöpfe der Zeile sind bis zum nächsten `zeigen` gesperrt.
    expect(
      [...(zeile?.querySelectorAll("button") ?? [])].every((k) => k.disabled),
    ).toBe(true);
  });

  it("klick „Dolch nehmen“ ruft onUmruesten einmal (Doppelklick)", () => {
    const onUmruesten = vi.fn();
    b = createUnterstand(document.body, {
      onInDenGraben: vi.fn(),
      onEinstellungen: vi.fn(),
      onKaufen: vi.fn(),
      onUmruesten,
    });
    b.zeigen(
      unterstandTexte(fortschritt({ upgrades: { grabendolch: 1 } }), []),
    );
    const k = knopf("Dolch nehmen");
    k.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
    k.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 2 }));
    k.click();
    expect(onUmruesten).toHaveBeenCalledTimes(1);
    expect(onUmruesten).toHaveBeenCalledWith("nahkampf", "grabendolch");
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

  it("gliedert nach Strang (Überschrift) und Ast (Unterzeile)", () => {
    b = createUnterstand(document.body, {
      onInDenGraben: vi.fn(),
      onEinstellungen: vi.fn(),
      onKaufen: vi.fn(),
      onUmruesten: vi.fn(),
    });
    b.zeigen(unterstandTexte(fortschritt(), []));
    const straenge = [
      ...document.querySelectorAll(".hdl-unterstand__strang"),
    ].map((n) => n.textContent);
    expect(straenge).toEqual(["Waffe", "Stellung", "Mann"]);
    const aeste = [...document.querySelectorAll(".hdl-unterstand__ast")].map(
      (n) => n.textContent,
    );
    expect(aeste).toEqual(["Schütze", "Grabenkämpfer"]);
    expect(document.querySelectorAll("button[data-upgrade]")).toHaveLength(15);
  });
});
