import { describe, expect, it } from "vitest";
import { UPGRADES } from "../data/upgrades";
import { langgewehrM98, standardWaffe, sturmMp18 } from "../data/waffen";
import {
  neuerFortschritt,
  startAusruestung,
  type Ausruestung,
  type Fortschritt,
} from "./fortschritt";
import {
  kampfwerte,
  kaufe,
  naechsterPreis,
  simOptionen,
  stufen,
  upgradeDef,
  vollausbau,
} from "./upgrades";

function mitSold(
  sold: number,
  upgrades: Fortschritt["upgrades"] = {},
): Fortschritt {
  return { ...neuerFortschritt(), sold, upgrades };
}

describe("Upgrade-Daten", () => {
  it("upgrades: 10 Stück, 18 Stufen, Summe aller Preise 2.000", () => {
    expect(UPGRADES).toHaveLength(10);
    expect(UPGRADES.reduce((s, u) => s + u.preise.length, 0)).toBe(18);
    expect(UPGRADES.flatMap((u) => u.preise).reduce((s, p) => s + p, 0)).toBe(
      2000,
    );
  });

  it("nur Spitzgeschoss, Ladedrill und Brüstung sind imSpiel", () => {
    expect(UPGRADES.filter((u) => u.imSpiel).map((u) => u.id)).toEqual([
      "spitzgeschoss",
      "ladedrill",
      "bruestung",
    ]);
  });

  it("Preise je Upgrade wie §11", () => {
    expect(upgradeDef("spitzgeschoss").preise).toEqual([50, 120, 220]);
    expect(upgradeDef("bruestung").preise).toEqual([40, 110, 200]);
    expect(upgradeDef("ladedrill").preise).toEqual([90, 190]);
    expect(upgradeDef("pistole").preise).toEqual([40]);
    expect(upgradeDef("grabendolch").preise).toEqual([50]);
    expect(upgradeDef("nahkampfdrill").preise).toEqual([90, 200]);
    expect(upgradeDef("stacheldraht").preise).toEqual([80, 170]);
    expect(upgradeDef("leuchtraketen").preise).toEqual([80]);
    expect(upgradeDef("stahlhelm").preise).toEqual([100]);
    expect(upgradeDef("ausdauer").preise).toEqual([50, 120]);
  });
});

describe("kaufe", () => {
  it("kaufe zieht den Preis ab und hebt die Stufe", () => {
    const f = Object.freeze(mitSold(100));
    const r = kaufe(f, "spitzgeschoss");
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.f.sold).toBe(50);
      expect(r.f.upgrades.spitzgeschoss).toBe(1);
    }
    expect(f.sold).toBe(100);
    expect(f.upgrades).toEqual({});
  });

  it("kaufe lehnt ab bei zu wenig Sold und bei Maximalstufe", () => {
    expect(kaufe(mitSold(49), "spitzgeschoss")).toEqual({
      ok: false,
      grund: "zu_wenig_sold",
    });
    expect(kaufe(mitSold(1000, { spitzgeschoss: 3 }), "spitzgeschoss")).toEqual(
      {
        ok: false,
        grund: "maximal",
      },
    );
    const genau = kaufe(mitSold(50), "spitzgeschoss");
    expect(genau.ok).toBe(true);
    if (genau.ok) {
      expect(genau.f.sold).toBe(0);
    }
  });

  it("naechsterPreis: 50 → 120 → 220 → null", () => {
    expect(naechsterPreis(mitSold(0), "spitzgeschoss")).toBe(50);
    expect(
      naechsterPreis(mitSold(0, { spitzgeschoss: 1 }), "spitzgeschoss"),
    ).toBe(120);
    expect(
      naechsterPreis(mitSold(0, { spitzgeschoss: 2 }), "spitzgeschoss"),
    ).toBe(220);
    expect(
      naechsterPreis(mitSold(0, { spitzgeschoss: 3 }), "spitzgeschoss"),
    ).toBeNull();
  });

  it("stufen füllt fehlende mit 0, vollausbau ist die Maximalstufe", () => {
    expect(stufen({ ladedrill: 1 }).ladedrill).toBe(1);
    expect(stufen({}).stahlhelm).toBe(0);
    const v = vollausbau();
    expect(Object.values(v).reduce((s, n) => s + n, 0)).toBe(18);
    expect(v.spitzgeschoss).toBe(3);
  });
});

const M98: Ausruestung = {
  ...startAusruestung(),
  langwaffe: { art: "gekauft", id: langgewehrM98.id },
};
const MP18: Ausruestung = {
  ...startAusruestung(),
  langwaffe: { art: "gekauft", id: sturmMp18.id },
};
const OHNE_LANGWAFFE: Ausruestung = { ...startAusruestung(), langwaffe: null };

describe("Kampfwerte (HL-10)", () => {
  it("spitzgeschoss: M98 85 → 98 → 110 → 123", () => {
    const schaden = [0, 1, 2, 3].map(
      (s) =>
        kampfwerte({ upgrades: { spitzgeschoss: s } }, M98).langwaffe!.def
          .basisSchaden,
    );
    expect(schaden).toEqual([85, 98, 110, 123]);
  });

  it("ladedrill: +12 % Takt, −20 % Nachladezeit je Stufe", () => {
    const erwartet = [
      { kadenz: 50, faktor: 1, s: 1.6 },
      { kadenz: 56, faktor: 0.8, s: 1.28 },
      { kadenz: 62, faktor: 0.6, s: 0.96 },
    ];
    erwartet.forEach((e, stufe) => {
      const w = kampfwerte({ upgrades: { ladedrill: stufe } }, M98).langwaffe!;
      expect(w.def.kadenz).toBe(e.kadenz);
      expect(w.nachladeFaktor).toBeCloseTo(e.faktor, 9);
      expect(w.nachladeS).toBeCloseTo(e.s, 9);
    });
  });

  it("brüstung: +30 % Haltepunkte je Stufe", () => {
    const f = [0, 1, 2, 3].map(
      (s) => kampfwerte({ upgrades: { bruestung: s } }, M98).bruestungHpFaktor,
    );
    [1, 1.3, 1.6, 1.9].forEach((x, i) => expect(f[i]).toBeCloseTo(x, 9));
  });

  it("upgrades gelten nur für den Waffentyp", () => {
    const k = kampfwerte(
      { upgrades: { spitzgeschoss: 3, ladedrill: 2 } },
      MP18,
    );
    expect(k.langwaffe!.def.id).toBe(sturmMp18.id);
    expect(k.langwaffe!.def.basisSchaden).toBe(28);
    expect(k.langwaffe!.def.kadenz).toBe(450);
    expect(k.langwaffe!.nachladeFaktor).toBe(1);
  });

  it("kampfwerte rechnet auch die übrigen Wirkungen", () => {
    const start = kampfwerte({ upgrades: {} }, M98);
    expect(start.erlittenFaktor).toBe(1);
    expect(start.drahtTempoFaktor).toBe(1);
    expect(start.drahtSchadenProS).toBe(0);
    expect(start.leuchtraketen).toBe(0);
    expect(start.sprintFaktor).toBe(1);
    expect(start.erholungFaktor).toBe(1);
    expect(start.nebenwaffe).toBeNull();
    expect(start.nahkampf.def.id).toBe("grabenspaten");
    expect(start.nahkampf.def.schaden).toBe(70);
    expect(start.nahkampf.risikoArt).toBe("spaten");

    expect(
      kampfwerte({ upgrades: { stahlhelm: 1 } }, M98).erlittenFaktor,
    ).toBeCloseTo(0.75, 9);
    const draht = kampfwerte({ upgrades: { stacheldraht: 2 } }, M98);
    expect(draht.drahtTempoFaktor).toBeCloseTo(0.55, 9);
    expect(draht.drahtSchadenProS).toBe(5);
    const ausdauer = kampfwerte({ upgrades: { ausdauer: 2 } }, M98);
    expect(ausdauer.sprintFaktor).toBeCloseTo(1.8, 9);
    expect(ausdauer.erholungFaktor).toBeCloseTo(0.6, 9);
    expect(
      kampfwerte({ upgrades: { leuchtraketen: 1 } }, M98).leuchtraketen,
    ).toBe(2);

    const p08 = kampfwerte({ upgrades: { pistole: 1 } }, M98).nebenwaffe!;
    expect(p08.def.id).toBe("pistole-p08");
    expect(p08.nachladeS).toBeCloseTo(1.6, 9);
    const p08Drill = kampfwerte(
      { upgrades: { pistole: 1, nahkampfdrill: 2 } },
      M98,
    ).nebenwaffe!;
    expect(p08Drill.nachladeS).toBeCloseTo(0.96, 9);
    expect(p08Drill.def.basisSchaden).toBe(34);

    const dolch = kampfwerte(
      { upgrades: { grabendolch: 1, nahkampfdrill: 2 } },
      M98,
    ).nahkampf;
    expect(dolch.def.id).toBe("grabendolch");
    expect(dolch.risikoArt).toBe("dolch");
    expect(dolch.def.schaden).toBe(63);
    expect(dolch.def.intervall).toBeCloseTo(0.4 / 1.3, 9);
  });

  it("ohne Langwaffe keine Langwaffen-Werte; stufen und ausrüstung reisen mit", () => {
    const k = kampfwerte({ upgrades: { bruestung: 2 } }, OHNE_LANGWAFFE);
    expect(k.langwaffe).toBeNull();
    expect(k.stufen).toEqual(stufen({ bruestung: 2 }));
    expect(k.ausruestung).toEqual(OHNE_LANGWAFFE);
  });

  it("simOptionen: Startstand → M98 unverändert, Faktoren 1", () => {
    const o = simOptionen(kampfwerte(neuerFortschritt(), M98));
    expect(o.weapon).toBe(standardWaffe);
    expect(o.nachladeFaktor).toBe(1);
    expect(o.bruestungHpFaktor).toBe(1);
  });

  it("simOptionen: gekaufte Stufen landen in Waffe und Faktoren", () => {
    const o = simOptionen(
      kampfwerte(
        { upgrades: { spitzgeschoss: 1, ladedrill: 1, bruestung: 2 } },
        M98,
      ),
    );
    expect(o.weapon?.basisSchaden).toBe(98);
    expect(o.weapon?.kadenz).toBe(56);
    expect(o.nachladeFaktor).toBeCloseTo(0.8, 9);
    expect(o.bruestungHpFaktor).toBeCloseTo(1.6, 9);
    // Die Daten bleiben unberührt.
    expect(langgewehrM98.basisSchaden).toBe(85);
  });
});
