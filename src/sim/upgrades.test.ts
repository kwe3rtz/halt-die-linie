import { describe, expect, it } from "vitest";
import { stahlhelm } from "../data/mann";
import { UPGRADES } from "../data/upgrades";
import { NAHKAMPF_RISIKO } from "../data/rechenmodell";
import {
  faeuste,
  grabendolch,
  grabenkeule,
  grabenspaten,
  langgewehrM98,
  pistoleP08,
  scharfspaten,
  standardWaffe,
  sturmMp18,
} from "../data/waffen";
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
  ruesteGekauftesAus,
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
  // HL-71: Wahlwaffen zählen nicht zum Ausbau.
  const ausbau = UPGRADES.filter((u) => !u.wahl);

  it("upgrades: 12 Stück, 20 Stufen, Summe aller Preise 2.130", () => {
    expect(ausbau).toHaveLength(12);
    expect(ausbau.reduce((s, u) => s + u.preise.length, 0)).toBe(20);
    expect(ausbau.flatMap((u) => u.preise).reduce((s, p) => s + p, 0)).toBe(
      2130,
    );
  });

  it("alle Upgrades sind im Spiel (HL-14)", () => {
    expect(UPGRADES.filter((u) => !u.imSpiel).map((u) => u.id)).toEqual([]);
  });

  it("Preise je Upgrade wie §11", () => {
    expect(upgradeDef("spitzgeschoss").preise).toEqual([50, 120, 220]);
    expect(upgradeDef("bruestung").preise).toEqual([40, 110, 200]);
    expect(upgradeDef("ladedrill").preise).toEqual([90, 190]);
    expect(upgradeDef("pistole").preise).toEqual([40]);
    expect(upgradeDef("grabendolch").preise).toEqual([50]);
    expect(upgradeDef("grabenkeule").preise).toEqual([70]);
    expect(upgradeDef("scharfspaten").preise).toEqual([60]);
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
    // 20 Stufen und die vier Wahlwaffen (HL-71, HL-93).
    expect(Object.values(v).reduce((s, n) => s + n, 0)).toBe(24);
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
const MIT_HELM: Ausruestung = {
  ...M98,
  kopf: { art: "gekauft", id: stahlhelm.id },
};
const M98_P08: Ausruestung = {
  ...M98,
  nebenwaffe: { art: "gekauft", id: pistoleP08.id },
};
const M98_DOLCH: Ausruestung = {
  ...M98,
  nahkampf: { art: "gekauft", id: grabendolch.id },
};
const P08_DOLCH: Ausruestung = {
  ...M98_P08,
  nahkampf: { art: "gekauft", id: grabendolch.id },
};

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

    const draht = kampfwerte({ upgrades: { stacheldraht: 2 } }, M98);
    expect(draht.drahtTempoFaktor).toBeCloseTo(0.45, 9);
    expect(draht.drahtSchadenProS).toBe(12);
    const draht1 = kampfwerte({ upgrades: { stacheldraht: 1 } }, M98);
    expect(draht1.drahtTempoFaktor).toBeCloseTo(0.6, 9);
    expect(draht1.drahtSchadenProS).toBe(8);
    const ausdauer = kampfwerte({ upgrades: { ausdauer: 2 } }, M98);
    expect(ausdauer.sprintFaktor).toBeCloseTo(1.8, 9);
    expect(ausdauer.erholungFaktor).toBeCloseTo(0.6, 9);
    expect(
      kampfwerte({ upgrades: { leuchtraketen: 1 } }, M98).leuchtraketen,
    ).toBe(2);

    const p08 = kampfwerte({ upgrades: { pistole: 1 } }, M98_P08).nebenwaffe!;
    expect(p08.def.id).toBe("pistole-p08");
    expect(p08.nachladeS).toBeCloseTo(1.6, 9);
    const p08Drill = kampfwerte(
      { upgrades: { pistole: 1, nahkampfdrill: 2 } },
      M98_P08,
    ).nebenwaffe!;
    expect(p08Drill.nachladeS).toBeCloseTo(0.96, 9);
    expect(p08Drill.def.basisSchaden).toBe(34);

    const dolch = kampfwerte(
      { upgrades: { grabendolch: 1, nahkampfdrill: 2 } },
      M98_DOLCH,
    ).nahkampf;
    expect(dolch.def.id).toBe("grabendolch");
    expect(dolch.risikoArt).toBe("dolch");
    expect(dolch.def.schaden).toBe(49);
    expect(dolch.def.intervall).toBeCloseTo(0.32 / 1.3, 9);
  });

  it("ohne Langwaffe keine Langwaffen-Werte; stufen und ausrüstung reisen mit", () => {
    const k = kampfwerte({ upgrades: { bruestung: 2 } }, OHNE_LANGWAFFE);
    expect(k.langwaffe).toBeNull();
    expect(k.stufen).toEqual(stufen({ bruestung: 2 }));
    expect(k.ausruestung).toEqual(OHNE_LANGWAFFE);
  });

  it("stahlhelm: −25 % erlittener Schaden nur auf dem Kopf", () => {
    expect(
      kampfwerte({ upgrades: { stahlhelm: 1 } }, MIT_HELM).erlittenFaktor,
    ).toBeCloseTo(0.75, 9);
    expect(kampfwerte({ upgrades: { stahlhelm: 1 } }, M98).erlittenFaktor).toBe(
      1,
    );
    expect(
      kampfwerte({ upgrades: { stahlhelm: 0 } }, MIT_HELM).erlittenFaktor,
    ).toBe(1);
  });

  it("gekaufte Ausrüstung belegt keinen Lagerplatz und ist immer 100 %", () => {
    const r = kaufe(mitSold(100), "stahlhelm");
    if (!r.ok) throw new Error("Kauf fehlgeschlagen");
    expect(r.f.sold).toBe(0);
    expect(r.f.lager).toEqual([]);
    expect(r.f.ausruestung.kopf).toEqual({ art: "gekauft", id: "stahlhelm" });
    expect(kampfwerte(r.f, r.f.ausruestung).erlittenFaktor).toBe(0.75);

    // Ist der Kopf schon belegt, bleibt er.
    const belegt: Fortschritt = {
      ...mitSold(100),
      ausruestung: {
        ...startAusruestung(),
        kopf: { art: "gekauft", id: "anderer-hut" },
      },
    };
    const r2 = kaufe(belegt, "stahlhelm");
    if (!r2.ok) throw new Error("Kauf fehlgeschlagen");
    expect(r2.f.ausruestung.kopf).toEqual({
      art: "gekauft",
      id: "anderer-hut",
    });
    // Andere Käufe lassen die Ausrüstung in Ruhe.
    const r3 = kaufe(mitSold(100), "ausdauer");
    if (!r3.ok) throw new Error("Kauf fehlgeschlagen");
    expect(r3.f.ausruestung).toEqual(startAusruestung());
  });

  it("kampfwerte: Gewicht und Tempo aus der Ausrüstung", () => {
    const start = kampfwerte({ upgrades: {} }, startAusruestung());
    expect(start.gewichtKg).toBeCloseTo(5.5, 6);
    expect(start.tempoFaktor).toBeCloseTo(0.935, 6);
    const ohne = kampfwerte({ upgrades: {} }, OHNE_LANGWAFFE);
    expect(ohne.gewichtKg).toBeCloseTo(1.4, 6);
    expect(ohne.tempoFaktor).toBeCloseTo(1.058, 6);
    const helm = kampfwerte({ upgrades: { stahlhelm: 1 } }, MIT_HELM);
    expect(helm.gewichtKg).toBeCloseTo(6.8, 6);
    expect(helm.tempoFaktor).toBeCloseTo(0.896, 6);
  });

  it("simOptionen: Tempo, Ausdauer und Schutz; ohne Langwaffe weapon null", () => {
    const start = simOptionen(kampfwerte(neuerFortschritt(), M98));
    expect(start.weapon).toBe(standardWaffe);
    expect(start.tempoFaktor).toBeCloseTo(0.935, 6);
    expect(start.ausdauer.sprintS).toBeCloseTo(6, 9);
    expect(start.ausdauer.erholungS).toBeCloseTo(4, 9);
    expect(start.ausdauer.verbrauchFaktor).toBeCloseTo(1.1, 9);
    expect(start.erlittenFaktor).toBe(1);

    const ohne = simOptionen(kampfwerte(neuerFortschritt(), OHNE_LANGWAFFE));
    expect(ohne.weapon).toBeNull();
    expect(ohne.nachladeFaktor).toBe(1);

    const voll = simOptionen(
      kampfwerte({ upgrades: { ausdauer: 2, stahlhelm: 1 } }, MIT_HELM),
    );
    expect(voll.ausdauer.sprintS).toBeCloseTo(10.8, 9);
    expect(voll.ausdauer.erholungS).toBeCloseTo(2.4, 9);
    expect(voll.ausdauer.verbrauchFaktor).toBeCloseTo(1.152, 9);
    expect(voll.erlittenFaktor).toBeCloseTo(0.75, 9);
  });

  it.each([grabenkeule, scharfspaten])(
    "$name (HL-72): kaufen, ersetzt den Spaten, nicht den Dolch, mit Drill",
    (def) => {
      const id = def.id as "grabenkeule" | "scharfspaten";
      const k = kaufe(mitSold(100, { nahkampfdrill: 1 }), id);
      if (!k.ok) throw new Error("Kauf fehlgeschlagen");
      expect(k.f.ausruestung.nahkampf).toEqual({ art: "gekauft", id });
      expect(ruesteGekauftesAus(M98_DOLCH, id)).toBe(M98_DOLCH);
      const w = simOptionen(kampfwerte(k.f, k.f.ausruestung)).nahkampf;
      expect(w.id).toBe(id);
      expect(w.schaden).toBeCloseTo(def.schaden * 1.2, 6);
      expect(w.intervall).toBeCloseTo(def.intervall / 1.15, 9);
      expect(w.wucht).toEqual(def.wucht);
      // Ohne Kauf zählt der Spaten.
      expect(kampfwerte({ upgrades: {} }, k.f.ausruestung).nahkampf.def).toBe(
        grabenspaten,
      );
    },
  );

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

describe("Grabenkämpfer (HL-12)", () => {
  it("nahkampfdrill je Stufe: Nahkampf +20 % Schaden, +15 % Tempo; P08 −20 % Nachladezeit", () => {
    const erwartet = [
      { dolch: 35, dolchI: 0.32, spaten: 70, spatenI: 0.8, nachladeS: 1.6 },
      {
        dolch: 42,
        dolchI: 0.32 / 1.15,
        spaten: 84,
        spatenI: 0.8 / 1.15,
        nachladeS: 1.28,
      },
      {
        dolch: 49,
        dolchI: 0.32 / 1.3,
        spaten: 98,
        spatenI: 0.8 / 1.3,
        nachladeS: 0.96,
      },
    ];
    erwartet.forEach((e, stufe) => {
      const upgrades = { pistole: 1, grabendolch: 1, nahkampfdrill: stufe };
      const k = kampfwerte({ upgrades }, P08_DOLCH);
      expect(k.nahkampf.def.id).toBe(grabendolch.id);
      expect(k.nahkampf.def.schaden).toBe(e.dolch);
      expect(k.nahkampf.def.intervall).toBeCloseTo(e.dolchI, 9);
      expect(k.nebenwaffe!.nachladeS).toBeCloseTo(e.nachladeS, 9);
      expect(k.nebenwaffe!.def.basisSchaden).toBe(34);

      const spaten = kampfwerte({ upgrades }, M98_P08).nahkampf;
      expect(spaten.def.id).toBe(grabenspaten.id);
      expect(spaten.def.schaden).toBe(e.spaten);
      expect(spaten.def.intervall).toBeCloseTo(e.spatenI, 9);
    });
  });

  it("upgrade wirkt auf den Waffentyp", () => {
    // Ein Upgrade-Stand, zwei Ausrüstungen: Der Drill wirkt auf jede
    // Nahkampfwaffe und auf jede P08 im Nebenwaffen-Platz (§11).
    // Fund-P08 aus dem Lager folgt mit HL-16.
    const f = {
      upgrades: { pistole: 1, grabendolch: 1, nahkampfdrill: 2 },
    };
    const mitDolch = simOptionen(kampfwerte(f, P08_DOLCH));
    const mitSpaten = simOptionen(kampfwerte(f, M98_P08));
    expect(mitDolch.nahkampf.id).toBe(grabendolch.id);
    expect(mitDolch.nahkampf.schaden).toBe(49);
    expect(mitSpaten.nahkampf.id).toBe(grabenspaten.id);
    expect(mitSpaten.nahkampf.schaden).toBe(98);
    expect(mitDolch.nebenNachladeFaktor).toBeCloseTo(0.6, 9);
    expect(mitSpaten.nebenNachladeFaktor).toBeCloseTo(0.6, 9);

    // Spitzgeschoss gilt nur dem M98, nicht der P08.
    const spitz = simOptionen(
      kampfwerte({ upgrades: { pistole: 1, spitzgeschoss: 3 } }, M98_P08),
    );
    expect(spitz.nebenwaffe?.basisSchaden).toBe(34);
    expect(spitz.weapon?.basisSchaden).toBe(123);
  });

  it("Grabenkämpfer-Ausrüstung (P08, Dolch, Helm) ergibt Tempo 1,03", () => {
    const upgrades = { pistole: 1, grabendolch: 1, stahlhelm: 1 };
    const graben: Ausruestung = {
      langwaffe: null,
      nebenwaffe: { art: "gekauft", id: pistoleP08.id },
      nahkampf: { art: "gekauft", id: grabendolch.id },
      kopf: { art: "gekauft", id: stahlhelm.id },
    };
    const k = kampfwerte({ upgrades }, graben);
    expect(k.gewichtKg).toBeCloseTo(2.5, 6);
    expect(k.tempoFaktor).toBeCloseTo(1.025, 6);
    expect(Math.round(k.tempoFaktor * 100) / 100).toBe(1.03);
    expect(simOptionen(k).tempoFaktor).toBe(k.tempoFaktor);

    // Zum Vergleich: der Schütze voll (M98, P08, Dolch, Helm).
    const schuetze = kampfwerte(
      { upgrades },
      { ...graben, langwaffe: { art: "gekauft", id: langgewehrM98.id } },
    );
    expect(schuetze.tempoFaktor).toBeCloseTo(0.902, 6);
    expect(Math.round(schuetze.tempoFaktor * 100) / 100).toBe(0.9);
  });

  it("kampfwerte: nebenwaffe und nahkampf folgen der ausrüstung", () => {
    // Gekauft, aber abgelegt → keine Nebenwaffe.
    expect(kampfwerte({ upgrades: { pistole: 1 } }, M98).nebenwaffe).toBeNull();
    // Im Platz, aber nicht gekauft → keine Nebenwaffe.
    expect(kampfwerte({ upgrades: {} }, M98_P08).nebenwaffe).toBeNull();
    // Dolch im Platz ohne Kauf → Spaten.
    const ohneKauf = kampfwerte({ upgrades: {} }, M98_DOLCH).nahkampf;
    expect(ohneKauf.def).toBe(grabenspaten);
    expect(ohneKauf.risikoArt).toBe("spaten");
    // Dolch gekauft, aber Spaten im Platz → Spaten.
    const spaten = kampfwerte({ upgrades: { grabendolch: 1 } }, M98).nahkampf;
    expect(spaten.def).toBe(grabenspaten);
    expect(spaten.risikoArt).toBe("spaten");
    // Leerer Nahkampf-Platz → Fäuste (HL-43), schwächste Nahkampfwaffe.
    const faust = kampfwerte(
      { upgrades: {} },
      { ...M98, nahkampf: null },
    ).nahkampf;
    expect(faust.def).toBe(faeuste);
    expect(faust.risikoArt).toBe("faeuste");
    expect(NAHKAMPF_RISIKO.faeuste).toBeLessThan(NAHKAMPF_RISIKO.spaten);
    expect(faeuste.schaden / faeuste.intervall).toBeLessThan(
      Math.min(
        grabenspaten.schaden / grabenspaten.intervall,
        grabendolch.schaden / grabendolch.intervall,
      ),
    );
  });

  it("kaufe rüstet das gekaufte aus, wenn der platz frei ist", () => {
    // P08 in die leere Nebenwaffe.
    const p = kaufe(mitSold(40), "pistole");
    if (!p.ok) throw new Error("Kauf fehlgeschlagen");
    expect(p.f.sold).toBe(0);
    expect(p.f.ausruestung.nebenwaffe).toEqual({
      art: "gekauft",
      id: pistoleP08.id,
    });
    expect(kampfwerte(p.f, p.f.ausruestung).nebenwaffe?.def.id).toBe(
      pistoleP08.id,
    );

    // Belegte Nebenwaffe bleibt.
    const belegt: Fortschritt = {
      ...mitSold(40),
      ausruestung: {
        ...startAusruestung(),
        nebenwaffe: { art: "gekauft", id: "andere-pistole" },
      },
    };
    const p2 = kaufe(belegt, "pistole");
    if (!p2.ok) throw new Error("Kauf fehlgeschlagen");
    expect(p2.f.ausruestung.nebenwaffe).toEqual({
      art: "gekauft",
      id: "andere-pistole",
    });

    // Dolch ersetzt den Spaten …
    const d = kaufe(mitSold(50), "grabendolch");
    if (!d.ok) throw new Error("Kauf fehlgeschlagen");
    expect(d.f.ausruestung.nahkampf).toEqual({
      art: "gekauft",
      id: grabendolch.id,
    });
    // … und kommt in einen leeren Platz.
    const leer = ruesteGekauftesAus({ ...M98, nahkampf: null }, "grabendolch");
    expect(leer.nahkampf).toEqual({ art: "gekauft", id: grabendolch.id });
    // Liegt der Dolch schon dort, bleibt alles (dieselbe Referenz).
    expect(ruesteGekauftesAus(M98_DOLCH, "grabendolch")).toBe(M98_DOLCH);
    // Andere Waffe im Nahkampf-Platz bleibt.
    const fremd: Ausruestung = {
      ...M98,
      nahkampf: { art: "gekauft", id: "andere-klinge" },
    };
    expect(ruesteGekauftesAus(fremd, "grabendolch")).toBe(fremd);

    // Nichts zu tun → dieselbe Referenz.
    expect(ruesteGekauftesAus(M98, "spitzgeschoss")).toBe(M98);
    expect(ruesteGekauftesAus(M98_P08, "pistole")).toBe(M98_P08);
    expect(ruesteGekauftesAus(MIT_HELM, "stahlhelm")).toBe(MIT_HELM);
    // Helm wie in HL-11.
    expect(ruesteGekauftesAus(M98, "stahlhelm").kopf).toEqual({
      art: "gekauft",
      id: stahlhelm.id,
    });
  });

  it("simOptionen: Startstand → keine Nebenwaffe, Spaten", () => {
    const o = simOptionen(kampfwerte(neuerFortschritt(), startAusruestung()));
    expect(o.nebenwaffe).toBeNull();
    expect(o.nebenNachladeFaktor).toBe(1);
    expect(o.nahkampf).toBe(grabenspaten);
  });
});
