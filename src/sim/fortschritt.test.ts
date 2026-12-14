import { describe, expect, it } from "vitest";
import {
  GRENZEN,
  STANDARD_EINSTELLUNGEN,
  type Einstellungen,
} from "../data/einstellungen";
import { sturmMp18, standardWaffe } from "../data/waffen";
import {
  langwaffeDef,
  migriere,
  mitEinstellungen,
  mitLaufendemEinsatz,
  neuerFortschritt,
  normalisiereEinstellungen,
  verbucheAbbruch,
  verbucheHeimkehr,
  type Fortschritt,
} from "./fortschritt";

function mit(teil: Partial<Fortschritt>): Fortschritt {
  return { ...neuerFortschritt(), ...teil };
}

describe("fortschritt — Buchungen", () => {
  it("heimkehr schreibt Einsatz-Sold gut und hebt Rekord", () => {
    const f = mit({
      sold: 100,
      rekord: 2,
      laufenderEinsatz: { etappe: 3, einsatzSold: 100, gehalten: 2 },
    });
    const stand = { etappe: 4, einsatzSold: 291, gehalten: 3 };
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
        laufenderEinsatz: { etappe: 3, einsatzSold: 1, gehalten: 1 },
      }),
    );
    const stand = Object.freeze({ etappe: 4, einsatzSold: 291, gehalten: 3 });
    expect(() => verbucheHeimkehr(f, stand)).not.toThrow();
    expect(f.sold).toBe(100);
    expect(f.laufenderEinsatz).not.toBeNull();
  });

  it("start mit laufendem Einsatz → verbucheAbbruch: halber Sold, Funde weg, laufenderEinsatz null", () => {
    const f = mit({
      sold: 100,
      laufenderEinsatz: { etappe: 3, einsatzSold: 291, gehalten: 3 },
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
      laufenderEinsatz: { etappe: 3, einsatzSold: 291, gehalten: 3 },
    });
    const erstes = verbucheAbbruch(f);
    expect(verbucheAbbruch(erstes)).toBe(erstes);
    const nichts = mit({ laufenderEinsatz: null });
    expect(verbucheAbbruch(nichts)).toBe(nichts);
  });

  it("verbucheAbbruch: Einsatz-Sold 0 lässt den Sold unverändert, nie negativ", () => {
    const f = mit({
      sold: 40,
      laufenderEinsatz: { etappe: 1, einsatzSold: 0, gehalten: 0 },
    });
    const neu = verbucheAbbruch(f);
    expect(neu.sold).toBe(40);
    expect(neu.sold).toBeGreaterThanOrEqual(0);
    const negativ = verbucheAbbruch(
      mit({
        sold: 0,
        laufenderEinsatz: { etappe: 1, einsatzSold: -9, gehalten: 0 },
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
    const nullStand = { etappe: 1, einsatzSold: 0, gehalten: 0 };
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
    expect(
      migriere({
        ...roh,
        ausruestung: { langwaffe: { art: "gekauft", id: "gibts-nicht" } },
      })?.ausruestung.langwaffe,
    ).toEqual({ art: "gekauft", id: standardWaffe.id });
    expect(
      migriere({ ...roh, laufenderEinsatz: { etappe: "x" } })?.laufenderEinsatz,
    ).toEqual({ etappe: 1, einsatzSold: 0, gehalten: 0 });
  });
});

describe("fortschritt — Zustandswechsel", () => {
  it("mitLaufendemEinsatz setzt eine Kopie des Stands, f bleibt gleich", () => {
    const f = neuerFortschritt();
    const stand = { etappe: 2, einsatzSold: 5, gehalten: 1 };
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
  it("Langgewehr M98 als Standard, Sturm-MP 18 per id, null → Standard", () => {
    expect(langwaffeDef(neuerFortschritt().ausruestung)).toBe(standardWaffe);
    expect(
      langwaffeDef({ langwaffe: { art: "gekauft", id: sturmMp18.id } }),
    ).toBe(sturmMp18);
    expect(langwaffeDef({ langwaffe: null })).toBe(standardWaffe);
    expect(langwaffeDef({ langwaffe: { art: "gekauft", id: "nix" } })).toBe(
      standardWaffe,
    );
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
      empfindlichkeit: 1.5,
      yUmkehren: true,
      lautstaerke: 0.3,
      sichtfeldGrad: 80,
    };
    expect(normalisiereEinstellungen(e)).toEqual(e);
  });
});
