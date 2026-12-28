// HL-74: Sammelstücke – seltene Wertsachen, die in der Sammlung bleiben.
import { describe, expect, it } from "vitest";
import { FUNDSTELLEN_ARTEN, SELTENER_FUND } from "../data/funde";
import {
  SAMMELSTUECK_CHANCE,
  SAMMELSTUECKE,
  type SammelstueckId,
} from "../data/sammlung";
import {
  migriere,
  mitLaufendemEinsatz,
  neuerFortschritt,
  verbucheAbbruch,
  verbucheHeimkehr,
  verbucheTod,
  type Fortschritt,
} from "./fortschritt";
import { fundText, wuerfleFund, type Fund } from "./funde";
import { createRng } from "./rng";
import { bereinigeSammlung, ergaenzeSammlung } from "./sammlung";

const stueck = (id: SammelstueckId, wertSold = 3): Fund => ({
  art: "wertsache",
  name: SAMMELSTUECKE.find((s) => s.id === id)!.name,
  zustand: null,
  wertSold,
  sammelstueck: id,
});

const stand = (brotbeutel: Fund[]) => ({
  etappe: 2,
  einsatzSold: 10,
  gehalten: 1,
  brotbeutel,
});

describe("Daten", () => {
  it("8 bis 12 Stücke, Ids und Namen eindeutig, jede Fundstelle hat welche", () => {
    expect(SAMMELSTUECKE.length).toBeGreaterThanOrEqual(8);
    expect(SAMMELSTUECKE.length).toBeLessThanOrEqual(12);
    expect(new Set(SAMMELSTUECKE.map((s) => s.id)).size).toBe(
      SAMMELSTUECKE.length,
    );
    expect(new Set(SAMMELSTUECKE.map((s) => s.name)).size).toBe(
      SAMMELSTUECKE.length,
    );
    for (const art of FUNDSTELLEN_ARTEN) {
      expect(SAMMELSTUECKE.some((s) => s.fundort === art)).toBe(true);
    }
  });
});

describe("wuerfleFund mit Sammelstücken", () => {
  it("Anteil der Wertsachen wie gesetzt, nur vom passenden Fundort, alle kommen vor", () => {
    const rng = createRng(74);
    const gesehen = new Set<string>();
    let wertsachen = 0;
    let stuecke = 0;
    for (const art of FUNDSTELLEN_ARTEN) {
      for (let i = 0; i < 20_000; i += 1) {
        const f = wuerfleFund(rng, 8, art, true);
        if (f.art !== "wertsache") {
          expect(f.sammelstueck).toBeUndefined();
          continue;
        }
        wertsachen += 1;
        if (f.sammelstueck === undefined) continue;
        stuecke += 1;
        gesehen.add(f.sammelstueck);
        const def = SAMMELSTUECKE.find((s) => s.id === f.sammelstueck)!;
        expect(def.fundort).toBe(art);
        expect(f.name).toBe(def.name);
        // Wert wie eine gewöhnliche Wertsache (Etappe 8: 23 bis 32 Sold).
        expect(f.wertSold).toBeGreaterThanOrEqual(23);
        expect(f.wertSold).toBeLessThanOrEqual(32);
      }
    }
    expect(Math.abs(stuecke / wertsachen - SAMMELSTUECK_CHANCE)).toBeLessThan(
      0.01,
    );
    expect(gesehen.size).toBe(SAMMELSTUECKE.length);
  });

  it("deterministisch und ohne zusätzlichen Zufallswert (gleiche Zahl je Wertsache)", () => {
    const ziehe = (seed: number) => {
      const rng = createRng(seed);
      let n = 0;
      const zaehlend = {
        ...rng,
        next: () => {
          n += 1;
          return rng.next();
        },
        range: (a: number, b: number) => {
          n += 1;
          return rng.range(a, b);
        },
        int: (a: number, b: number) => {
          n += 1;
          return rng.int(a, b);
        },
      };
      return { f: wuerfleFund(zaehlend, 3, "leiche", true), n };
    };
    for (let seed = 0; seed < 500; seed += 1) {
      const a = ziehe(seed);
      expect(ziehe(seed)).toEqual(a);
      if (a.f.art === "wertsache") {
        // Sorte, Wert, Name, Seltenheit – wie vor HL-74.
        expect(a.n).toBe(4);
      }
    }
  });

  it("die Goldene Taschenuhr ist kein Sammelstück", () => {
    const rng = createRng(3);
    for (let i = 0; i < 5000; i += 1) {
      const f = wuerfleFund(rng, 1, "leiche", true);
      if (f.name === SELTENER_FUND.name) {
        expect(f.sammelstueck).toBeUndefined();
      }
    }
  });

  it("fundText kennzeichnet Sammelstücke", () => {
    expect(fundText(stueck("mundharmonika"))).toBe(
      "Mundharmonika (Sammelstück)",
    );
  });
});

describe("Sammlung", () => {
  it("ergaenzeSammlung: neue Stücke einmal, sonst dieselbe Referenz", () => {
    const alt: SammelstueckId[] = ["mundharmonika"];
    const neu = ergaenzeSammlung(alt, [
      stueck("soldbuch"),
      stueck("soldbuch"),
      stueck("mundharmonika"),
    ]);
    expect(neu).toEqual(["mundharmonika", "soldbuch"]);
    expect(alt).toEqual(["mundharmonika"]);
    expect(ergaenzeSammlung(neu, [stueck("soldbuch")])).toBe(neu);
  });

  it("Heimkehr: Sold wie Wertsachen und dauerhaft in der Sammlung", () => {
    const f = verbucheHeimkehr(neuerFortschritt(), stand([stueck("soldbuch")]));
    expect(f.sold).toBe(13);
    expect(f.lager).toEqual([]);
    expect(f.sammlung).toEqual(["soldbuch"]);
    // Ein Doppel bringt Sold, aber keinen zweiten Eintrag.
    const g = verbucheHeimkehr(f, stand([stueck("soldbuch")]));
    expect(g.sold).toBe(26);
    expect(g.sammlung).toEqual(["soldbuch"]);
  });

  it("Tod und Abbruch: das getragene Stück ist weg, die Sammlung bleibt", () => {
    const f = {
      ...neuerFortschritt(),
      sammlung: ["soldbuch"] as SammelstueckId[],
    };
    const s = stand([stueck("mundharmonika")]);
    expect(verbucheTod(f, s).sammlung).toEqual(["soldbuch"]);
    expect(verbucheAbbruch(mitLaufendemEinsatz(f, s)).sammlung).toEqual([
      "soldbuch",
    ]);
  });
});

describe("Spielstand", () => {
  it("alter Stand ohne Sammlung lädt mit leerer Sammlung, alles andere bleibt", () => {
    const alt: Partial<Fortschritt> = {
      ...neuerFortschritt(),
      sold: 77,
      rekord: 4,
    };
    delete alt.sammlung;
    expect(migriere(JSON.parse(JSON.stringify(alt)))).toEqual({
      ...neuerFortschritt(),
      sold: 77,
      rekord: 4,
      sammlung: [],
    });
  });

  it("speichern und laden erhält Sammlung und Stück im Brotbeutel", () => {
    const f = mitLaufendemEinsatz(
      { ...neuerFortschritt(), sammlung: ["soldbuch"] },
      stand([stueck("mundharmonika")]),
    );
    expect(migriere(JSON.parse(JSON.stringify(f)))).toEqual(f);
  });

  it("bereinigt Unbekanntes, Doppeltes und falsche Typen", () => {
    expect(
      bereinigeSammlung(["soldbuch", "gibtsnicht", 3, null, "soldbuch"]),
    ).toEqual(["soldbuch"]);
    expect(bereinigeSammlung("soldbuch")).toEqual([]);
    const f = mitLaufendemEinsatz(neuerFortschritt(), stand([]));
    const roh = JSON.parse(JSON.stringify(f)) as {
      laufenderEinsatz: { brotbeutel: unknown[] };
    };
    roh.laufenderEinsatz.brotbeutel = [
      { ...stueck("soldbuch"), sammelstueck: "gibtsnicht" },
    ];
    expect(migriere(roh)?.laufenderEinsatz?.brotbeutel[0]).not.toHaveProperty(
      "sammelstueck",
    );
  });
});
