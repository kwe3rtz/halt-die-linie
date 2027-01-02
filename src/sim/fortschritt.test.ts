import {
  enfeldMk3,
  grabenflinteM97,
  karabinerM98,
  webbleyMk6,
} from "../data/neue-waffen";
import { describe, expect, it } from "vitest";
import {
  GRENZEN,
  STANDARD_EINSTELLUNGEN,
  type Einstellungen,
} from "../data/einstellungen";
import { PLATZ_DEFS, PLATZ_IDS, stahlhelm, type Platz } from "../data/mann";
import {
  grabendolch,
  grabenkeule,
  grabenspaten,
  langgewehrM98,
  pistoleP08,
  scharfspaten,
  sturmMp18,
  standardWaffe,
  tankgewehrM1918,
} from "../data/waffen";
import {
  FORMAT_VERSION,
  langwaffeDef,
  migriere,
  mitEinstellungen,
  mitLaufendemEinsatz,
  neuerFortschritt,
  normalisiereEinstellungen,
  ruesteUm,
  startAusruestung,
  verbucheAbbruch,
  verbucheHeimkehr,
  type Ausruestung,
  type Fortschritt,
} from "./fortschritt";

const gekauft = (id: string) => ({ art: "gekauft" as const, id });

function mit(teil: Partial<Fortschritt>): Fortschritt {
  return { ...neuerFortschritt(), ...teil };
}

describe("fortschritt — Buchungen", () => {
  it("heimkehr schreibt Einsatz-Sold gut und hebt Rekord", () => {
    const f = mit({
      sold: 100,
      rekord: 2,
      laufenderEinsatz: {
        etappe: 3,
        einsatzSold: 100,
        gehalten: 2,
        brotbeutel: [],
      },
    });
    const stand = { etappe: 4, einsatzSold: 291, gehalten: 3, brotbeutel: [] };
    const neu = verbucheHeimkehr(f, stand);
    expect(neu.sold).toBe(391);
    expect(neu.rekord).toBe(3);
    expect(neu.laufenderEinsatz).toBeNull();
    expect(verbucheHeimkehr(mit({ rekord: 5 }), stand).rekord).toBe(5);
  });

  it("heimkehr verändert die Eingabe nicht (eingefroren)", () => {
    const f = Object.freeze(
      mit({
        sold: 100,
        laufenderEinsatz: {
          etappe: 3,
          einsatzSold: 1,
          gehalten: 1,
          brotbeutel: [],
        },
      }),
    );
    const stand = Object.freeze({
      etappe: 4,
      einsatzSold: 291,
      gehalten: 3,
      brotbeutel: [],
    });
    expect(() => verbucheHeimkehr(f, stand)).not.toThrow();
    expect(f.sold).toBe(100);
    expect(f.laufenderEinsatz).not.toBeNull();
  });

  it("start mit laufendem Einsatz → verbucheAbbruch: halber Sold, Funde weg, laufenderEinsatz null", () => {
    const f = mit({
      sold: 100,
      laufenderEinsatz: {
        etappe: 3,
        einsatzSold: 291,
        gehalten: 3,
        brotbeutel: [],
      },
    });
    const neu = verbucheAbbruch(f);
    expect(neu.sold).toBe(245);
    expect(neu.rekord).toBe(3);
    expect(neu.laufenderEinsatz).toBeNull();
    expect(neu.lager).toEqual([]);
  });

  it("verbucheAbbruch ist idempotent", () => {
    const f = mit({
      sold: 100,
      laufenderEinsatz: {
        etappe: 3,
        einsatzSold: 291,
        gehalten: 3,
        brotbeutel: [],
      },
    });
    const erstes = verbucheAbbruch(f);
    expect(verbucheAbbruch(erstes)).toBe(erstes);
    const nichts = mit({ laufenderEinsatz: null });
    expect(verbucheAbbruch(nichts)).toBe(nichts);
  });

  it("verbucheAbbruch: Einsatz-Sold 0 lässt den Sold unverändert, nie negativ", () => {
    const f = mit({
      sold: 40,
      laufenderEinsatz: {
        etappe: 1,
        einsatzSold: 0,
        gehalten: 0,
        brotbeutel: [],
      },
    });
    const neu = verbucheAbbruch(f);
    expect(neu.sold).toBe(40);
    expect(neu.sold).toBeGreaterThanOrEqual(0);
    const negativ = verbucheAbbruch(
      mit({
        sold: 0,
        laufenderEinsatz: {
          etappe: 1,
          einsatzSold: -9,
          gehalten: 0,
          brotbeutel: [],
        },
      }),
    );
    expect(negativ.sold).toBe(0);
  });
});

describe("fortschritt — migriere", () => {
  it("defekte Eingaben ergeben null", () => {
    const gut = JSON.parse(JSON.stringify(neuerFortschritt())) as Record<
      string,
      unknown
    >;
    const ohne = (k: string): unknown => {
      const kopie = { ...gut };
      delete kopie[k];
      return kopie;
    };
    expect(migriere(undefined)).toBeNull();
    expect(migriere("x")).toBeNull();
    expect(migriere({})).toBeNull();
    expect(migriere({ ...gut, formatVersion: 99 })).toBeNull();
    expect(migriere(ohne("formatVersion"))).toBeNull();
    expect(migriere(ohne("sold"))).toBeNull();
    expect(migriere({ ...gut, sold: -5 })).toBeNull();
    expect(migriere({ ...gut, sold: "10" })).toBeNull();
    expect(migriere(ohne("einstellungen"))).toBeNull();
  });

  it("migriere: fehlende oder falsch typisierte Felder ergeben null", () => {
    const gut = JSON.parse(JSON.stringify(neuerFortschritt())) as Record<
      string,
      unknown
    >;
    for (const feld of [
      "rekord",
      "upgrades",
      "ausruestung",
      "lager",
      "laufenderEinsatz",
    ]) {
      const kopie = { ...gut };
      delete kopie[feld];
      expect(migriere(kopie), `${feld} fehlt`).toBeNull();
    }
    expect(migriere({ ...gut, rekord: -1 })).toBeNull();
    expect(migriere({ ...gut, rekord: "3" })).toBeNull();
    expect(migriere({ ...gut, upgrades: "x" })).toBeNull();
    expect(migriere({ ...gut, upgrades: null })).toBeNull();
    expect(migriere({ ...gut, ausruestung: 5 })).toBeNull();
    expect(migriere({ ...gut, ausruestung: null })).toBeNull();
    expect(migriere({ ...gut, lager: {} })).toBeNull();
    expect(migriere({ ...gut, lager: "x" })).toBeNull();
  });

  it("migriere: ungültiger laufenderEinsatz wird zum 0-Stand, Stufe 0 bleibt", () => {
    const gut = JSON.parse(JSON.stringify(neuerFortschritt())) as Record<
      string,
      unknown
    >;
    const nullStand = {
      etappe: 1,
      einsatzSold: 0,
      gehalten: 0,
      brotbeutel: [],
    };
    expect(
      migriere({ ...gut, laufenderEinsatz: "x" })?.laufenderEinsatz,
    ).toEqual(nullStand);
    expect(migriere({ ...gut, laufenderEinsatz: 7 })?.laufenderEinsatz).toEqual(
      nullStand,
    );
    expect(
      migriere({ ...gut, laufenderEinsatz: null })?.laufenderEinsatz,
    ).toBeNull();
    expect(migriere({ ...gut, upgrades: { ladedrill: 0 } })?.upgrades).toEqual({
      ladedrill: 0,
    });
  });

  it("JSON-Rundreise von neuerFortschritt ist gleich", () => {
    const f = neuerFortschritt();
    expect(migriere(JSON.parse(JSON.stringify(f)))).toEqual(f);
  });

  it("bereinigt Einzelwerte", () => {
    const roh = JSON.parse(JSON.stringify(neuerFortschritt())) as Record<
      string,
      unknown
    >;
    expect(migriere({ ...roh, sold: 12.7 })?.sold).toBe(12);
    expect(
      migriere({
        ...roh,
        einstellungen: { ...STANDARD_EINSTELLUNGEN, sichtfeldGrad: 300 },
      })?.einstellungen.sichtfeldGrad,
    ).toBe(100);
    expect(
      migriere({
        ...roh,
        upgrades: {
          spitzgeschoss: 1,
          ladedrill: -1,
          bruestung: "x",
          foo: 2,
          stahlhelm: 5,
        },
      })?.upgrades,
    ).toEqual({ spitzgeschoss: 1, stahlhelm: 1 });
    // v1: unbekannte Langwaffe → M98 (wie bisher); v2: Platz wird geleert.
    expect(
      migriere({
        ...roh,
        formatVersion: 1,
        ausruestung: { langwaffe: { art: "gekauft", id: "gibts-nicht" } },
      })?.ausruestung.langwaffe,
    ).toEqual({ art: "gekauft", id: standardWaffe.id });
    expect(
      migriere({
        ...roh,
        ausruestung: {
          ...startAusruestung(),
          langwaffe: { art: "gekauft", id: "gibts-nicht" },
        },
      })?.ausruestung.langwaffe,
    ).toBeNull();
    expect(
      migriere({ ...roh, laufenderEinsatz: { etappe: "x" } })?.laufenderEinsatz,
    ).toEqual({ etappe: 1, einsatzSold: 0, gehalten: 0, brotbeutel: [] });
  });
});

describe("fortschritt — Spielstand v2 (HL-11)", () => {
  const einstellungen = { ...STANDARD_EINSTELLUNGEN };

  function v2(teil: Record<string, unknown>): Record<string, unknown> {
    return {
      ...(JSON.parse(JSON.stringify(neuerFortschritt())) as Record<
        string,
        unknown
      >),
      ...teil,
    };
  }

  it("neuerFortschritt: formatVersion 2, Startausrüstung M98 und Spaten", () => {
    const f = neuerFortschritt();
    expect(FORMAT_VERSION).toBe(2);
    expect(f.formatVersion).toBe(2);
    expect(f.ausruestung).toEqual({
      langwaffe: gekauft(langgewehrM98.id),
      nebenwaffe: null,
      nahkampf: gekauft(grabenspaten.id),
      kopf: null,
    });
    expect(startAusruestung()).toEqual(f.ausruestung);
  });

  it("migriere v1 → v2 behält alles, neue Plätze mit Startwert", () => {
    const v1 = {
      formatVersion: 1,
      sold: 340,
      rekord: 6,
      upgrades: { spitzgeschoss: 2 },
      ausruestung: { langwaffe: { art: "gekauft", id: "sturm-mp-18" } },
      lager: [],
      einstellungen,
      laufenderEinsatz: {
        etappe: 3,
        einsatzSold: 90,
        gehalten: 2,
        brotbeutel: [],
      },
    };
    const f = migriere(JSON.parse(JSON.stringify(v1)));
    expect(f).not.toBeNull();
    expect(f?.formatVersion).toBe(2);
    expect(f?.sold).toBe(340);
    expect(f?.rekord).toBe(6);
    expect(f?.upgrades).toEqual({ spitzgeschoss: 2 });
    expect(f?.einstellungen).toEqual(einstellungen);
    expect(f?.laufenderEinsatz).toEqual({
      etappe: 3,
      einsatzSold: 90,
      gehalten: 2,
      brotbeutel: [],
    });
    expect(f?.ausruestung).toEqual({
      langwaffe: gekauft(sturmMp18.id),
      nebenwaffe: null,
      nahkampf: gekauft(grabenspaten.id),
      kopf: null,
    });
    expect(
      migriere({ ...v1, ausruestung: { langwaffe: null } })?.ausruestung
        .langwaffe,
    ).toEqual(gekauft(langgewehrM98.id));
  });

  it("migriere nimmt nicht freigeschaltete Ausrüstung ab", () => {
    const mitPlatz = (
      teil: Partial<Record<keyof Ausruestung, unknown>>,
      upgrades: Record<string, number> = {},
    ) =>
      migriere(
        v2({ upgrades, ausruestung: { ...startAusruestung(), ...teil } }),
      )?.ausruestung;

    const helm = gekauft(stahlhelm.id);
    expect(mitPlatz({ kopf: helm })?.kopf).toBeNull();
    expect(mitPlatz({ kopf: helm }, { stahlhelm: 1 })?.kopf).toEqual(helm);
    expect(mitPlatz({ nebenwaffe: gekauft(pistoleP08.id) })?.nebenwaffe).toBe(
      null,
    );
    expect(
      mitPlatz({ nebenwaffe: gekauft(pistoleP08.id) }, { pistole: 1 })
        ?.nebenwaffe,
    ).toEqual(gekauft(pistoleP08.id));
    // HL-16: ein Fund bleibt nur in seinem eigenen Platz.
    const dolchFund = {
      art: "fund" as const,
      fund: { art: "grabendolch" as const, zustand: 0.5 },
    };
    expect(mitPlatz({ nahkampf: dolchFund })?.nahkampf).toEqual(dolchFund);
    expect(
      mitPlatz({ nahkampf: { art: "fund", fund: { art: "pistole" } } })
        ?.nahkampf,
    ).toEqual(gekauft(grabenspaten.id));
    expect(mitPlatz({ nahkampf: gekauft(grabendolch.id) })?.nahkampf).toEqual(
      gekauft(grabenspaten.id),
    );
    expect(mitPlatz({ kopf: gekauft(langgewehrM98.id) })?.kopf).toBeNull();
    expect(mitPlatz({ kopf: "quatsch" })?.kopf).toBeNull();
    expect(mitPlatz({ langwaffe: null })?.langwaffe).toBeNull();
    expect(
      mitPlatz({ langwaffe: { art: "fund", fund: { art: "pistole" } } })
        ?.langwaffe,
    ).toBe(null);
    // Fehlende Plätze in v2: wie ungültig behandelt.
    expect(migriere(v2({ ausruestung: {} }))?.ausruestung).toEqual({
      langwaffe: null,
      nebenwaffe: null,
      nahkampf: gekauft(grabenspaten.id),
      kopf: null,
    });
  });
});

describe("fortschritt — Lager (HL-16)", () => {
  it("migriere behält gültige Lager-Einträge, höchstens 12, Zustand geklemmt", () => {
    const lager = [
      { art: "pistole", zustand: 0.5 },
      { art: "wertsache", zustand: 0.5 },
      { art: "stahlhelm", zustand: 7 },
      "quatsch",
      { art: "pistole" },
      ...Array.from({ length: 12 }, () => ({
        art: "grabendolch",
        zustand: 0.4,
      })),
    ];
    const f = migriere({ ...neuerFortschritt(), lager });
    expect(f?.lager).toHaveLength(12);
    expect(f?.lager[0]).toEqual({ art: "pistole", zustand: 0.5 });
    expect(f?.lager[1]).toEqual({ art: "stahlhelm", zustand: 1 });
  });

  it("ruesteUm legt einen getragenen Fund ins Lager zurück", () => {
    const f = mit({
      upgrades: { pistole: 1 },
      ausruestung: {
        ...startAusruestung(),
        nebenwaffe: { art: "fund", fund: { art: "pistole", zustand: 0.5 } },
      },
    });
    const neu = ruesteUm(f, "nebenwaffe", pistoleP08.id);
    expect(neu.ausruestung.nebenwaffe).toEqual(gekauft(pistoleP08.id));
    expect(neu.lager).toEqual([{ art: "pistole", zustand: 0.5 }]);
  });
});

describe("fortschritt — ruesteUm", () => {
  it("M98 ablegen und wieder mitnehmen", () => {
    const f = neuerFortschritt();
    const ohne = ruesteUm(f, "langwaffe", null);
    expect(ohne.ausruestung.langwaffe).toBeNull();
    expect(ohne.ausruestung.nahkampf).toEqual(gekauft(grabenspaten.id));
    const mit = ruesteUm(ohne, "langwaffe", langgewehrM98.id);
    expect(mit.ausruestung.langwaffe).toEqual(gekauft(langgewehrM98.id));
  });

  it("Helm nur nach dem Kauf; ungültig → dieselbe Referenz", () => {
    const f = neuerFortschritt();
    expect(ruesteUm(f, "kopf", stahlhelm.id)).toBe(f);
    expect(ruesteUm(f, "kopf", "gibts-nicht")).toBe(f);
    expect(ruesteUm(f, "kopf", langgewehrM98.id)).toBe(f);
    expect(ruesteUm(f, "langwaffe", grabenspaten.id)).toBe(f);
    const gekauftF = { ...f, upgrades: { stahlhelm: 1 } };
    expect(ruesteUm(gekauftF, "kopf", stahlhelm.id).ausruestung.kopf).toEqual(
      gekauft(stahlhelm.id),
    );
  });

  it("verändert die eingefrorene Eingabe nicht", () => {
    const f = neuerFortschritt();
    Object.freeze(f.ausruestung);
    Object.freeze(f);
    expect(() => ruesteUm(f, "langwaffe", null)).not.toThrow();
    expect(f.ausruestung.langwaffe).toEqual(gekauft(langgewehrM98.id));
  });
});

describe("fortschritt — Zustandswechsel", () => {
  it("mitLaufendemEinsatz setzt eine Kopie des Stands, f bleibt gleich", () => {
    const f = neuerFortschritt();
    const stand = { etappe: 2, einsatzSold: 5, gehalten: 1, brotbeutel: [] };
    const neu = mitLaufendemEinsatz(f, stand);
    expect(neu.laufenderEinsatz).toEqual(stand);
    expect(neu.laufenderEinsatz).not.toBe(stand);
    expect(f.laufenderEinsatz).toBeNull();
  });

  it("mitEinstellungen ersetzt nur die Einstellungen", () => {
    const f = mit({ sold: 7 });
    const e: Einstellungen = { ...STANDARD_EINSTELLUNGEN, yUmkehren: true };
    const neu = mitEinstellungen(f, e);
    expect(neu.einstellungen).toEqual(e);
    expect(neu.sold).toBe(7);
    expect(f.einstellungen.yUmkehren).toBe(false);
  });
});

describe("fortschritt — langwaffeDef", () => {
  it("Langgewehr M98 als Start, Sturm-MP 18 per id; leer, Fund und unbekannt → null", () => {
    const mitLang = (langwaffe: Ausruestung["langwaffe"]): Ausruestung => ({
      ...startAusruestung(),
      langwaffe,
    });
    expect(langwaffeDef(neuerFortschritt().ausruestung)).toBe(standardWaffe);
    expect(langwaffeDef(mitLang(gekauft(sturmMp18.id)))).toBe(sturmMp18);
    expect(langwaffeDef(mitLang(null))).toBeNull();
    expect(langwaffeDef(mitLang(gekauft("nix")))).toBeNull();
    expect(
      langwaffeDef(
        mitLang({ art: "fund", fund: { art: "pistole", zustand: 0.5 } }),
      ),
    ).toBeNull();
  });

  it("PLATZ_IDS kommt aus den Def-Listen je Platz", () => {
    for (const platz of Object.keys(PLATZ_DEFS) as Platz[]) {
      expect(PLATZ_IDS[platz]).toEqual(PLATZ_DEFS[platz].map((d) => d.id));
    }
    expect(PLATZ_DEFS.langwaffe).toEqual([
      langgewehrM98,
      sturmMp18,
      tankgewehrM1918,
      enfeldMk3,
      karabinerM98,
      grabenflinteM97,
    ]);
    expect(PLATZ_DEFS.nebenwaffe).toEqual([pistoleP08, webbleyMk6]);
    expect(PLATZ_DEFS.nahkampf).toEqual([
      grabenspaten,
      grabendolch,
      grabenkeule,
      scharfspaten,
    ]);
    expect(PLATZ_DEFS.kopf).toEqual([stahlhelm]);
  });
});

describe("einstellungen — normalisiereEinstellungen", () => {
  it("fehlende Werte ergeben den Standard", () => {
    expect(normalisiereEinstellungen(undefined)).toEqual(
      STANDARD_EINSTELLUNGEN,
    );
    expect(normalisiereEinstellungen(null)).toEqual(STANDARD_EINSTELLUNGEN);
    expect(normalisiereEinstellungen({})).toEqual(STANDARD_EINSTELLUNGEN);
    expect(normalisiereEinstellungen("quatsch")).toEqual(
      STANDARD_EINSTELLUNGEN,
    );
  });

  it("zielen: halten oder umschalten, sonst Standard halten (HL-39)", () => {
    expect(normalisiereEinstellungen({ zielen: "umschalten" }).zielen).toBe(
      "umschalten",
    );
    expect(normalisiereEinstellungen({ zielen: "quatsch" }).zielen).toBe(
      "halten",
    );
    expect(STANDARD_EINSTELLUNGEN.zielen).toBe("halten");
  });

  it("Zahlen außerhalb der Grenzen werden geklemmt", () => {
    expect(
      normalisiereEinstellungen({ empfindlichkeit: 99 }).empfindlichkeit,
    ).toBe(3);
    expect(
      normalisiereEinstellungen({ empfindlichkeit: 0 }).empfindlichkeit,
    ).toBe(GRENZEN.empfindlichkeit.min);
    expect(normalisiereEinstellungen({ lautstaerke: -1 }).lautstaerke).toBe(0);
    expect(
      normalisiereEinstellungen({ sichtfeldGrad: 200 }).sichtfeldGrad,
    ).toBe(100);
  });

  it("falscher Typ ergibt den Standardwert", () => {
    expect(normalisiereEinstellungen({ lautstaerke: "laut" }).lautstaerke).toBe(
      1.0,
    );
    expect(
      normalisiereEinstellungen({ empfindlichkeit: Number.NaN })
        .empfindlichkeit,
    ).toBe(1.0);
    expect(normalisiereEinstellungen({ yUmkehren: "ja" }).yUmkehren).toBe(
      false,
    );
  });

  it("gültige Werte bleiben erhalten", () => {
    const e: Einstellungen = {
      ...STANDARD_EINSTELLUNGEN,
      empfindlichkeit: 1.5,
      yUmkehren: true,
      lautstaerke: 0.3,
      sichtfeldGrad: 80,
    };
    expect(normalisiereEinstellungen(e)).toEqual(e);
  });
});
