import { describe, expect, it } from "vitest";
import { LAGER_PLAETZE } from "../data/funde";
import { abschnitt, sektorGreybox } from "../data/sektor";
import { pistoleP08 } from "../data/waffen";
import type { Fund } from "./funde";
import {
  neuerFortschritt,
  verbucheAbbruch,
  verbucheHeimkehr,
  verbucheTod,
  type Fortschritt,
  type LagerEintrag,
} from "./fortschritt";
import {
  einlagern,
  instandKosten,
  legeAb,
  legeAusBeutelAn,
  legeAusLagerAn,
  setzeInstand,
  verkaufe,
  verkaufErloes,
  zustandsFaktor,
} from "./lager";
import { createSim, type InputCommand } from "./index";
import { kampfwerte, simOptionen } from "./upgrades";

const p08 = (zustand: number): Fund => ({
  art: "pistole",
  name: "P08",
  zustand,
  wertSold: null,
});
const uhr: Fund = {
  art: "wertsache",
  name: "Taschenuhr",
  zustand: null,
  wertSold: 9,
};
const eintrag = (art: LagerEintrag["art"], zustand: number): LagerEintrag => ({
  art,
  zustand,
});
const fund = (e: LagerEintrag) => ({ art: "fund" as const, fund: e });

function mit(teil: Partial<Fortschritt>): Fortschritt {
  return { ...neuerFortschritt(), ...teil };
}

describe("lager — Formeln (§10)", () => {
  it("zustandsFaktor: 0,3 → 0,65; 0,7 → 0,85; gekauft (1,0) → 1,0", () => {
    expect(zustandsFaktor(0.3)).toBeCloseTo(0.65, 10);
    expect(zustandsFaktor(0.7)).toBeCloseTo(0.85, 10);
    expect(zustandsFaktor(1)).toBe(1);
  });

  it("instand setzen höchstens auf 90 %; P08 (40 Sold) von 50 % kostet 6,4 → gerundet", () => {
    expect(instandKosten(40, 0.5)).toBe(6);
    expect(instandKosten(100, 0.9)).toBe(0);
    expect(instandKosten(100, 0.95)).toBe(0);

    const f = mit({ sold: 10, lager: [eintrag("pistole", 0.5)] });
    const r = setzeInstand(f, 0);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.f.sold).toBe(4);
    expect(r.f.lager[0]!.zustand).toBeCloseTo(0.9, 10);
    expect(setzeInstand(r.f, 0)).toEqual({ ok: false, grund: "maximal" });
    expect(f.lager[0]!.zustand).toBe(0.5);
  });

  it("instand setzen lehnt ab bei zu wenig Sold; Sold nie negativ", () => {
    const f = mit({ sold: 5, lager: [eintrag("pistole", 0.5)] });
    expect(setzeInstand(f, 0)).toEqual({ ok: false, grund: "zu_wenig_sold" });
    expect(setzeInstand(f, 3)).toEqual({ ok: false, grund: "unbekannt" });
  });

  it("verkaufen: Helm (100 Sold) mit 48 % bringt 12", () => {
    expect(verkaufErloes(100, 0.48)).toBe(12);
    const f = mit({
      sold: 3,
      lager: [eintrag("pistole", 0.4), eintrag("stahlhelm", 0.48)],
    });
    const neu = verkaufe(f, 1);
    expect(neu.sold).toBe(15);
    expect(neu.lager).toEqual([eintrag("pistole", 0.4)]);
    expect(verkaufe(f, 7)).toBe(f);
  });
});

describe("lager — Plätze und Heimkehr (§9)", () => {
  it("lager hat 12 Plätze; ist es voll, bietet die Heimkehr überzählige Funde zum Sofortverkauf an", () => {
    expect(LAGER_PLAETZE).toBe(12);
    const voll = Array.from({ length: 11 }, () => eintrag("grabendolch", 0.5));
    const r = einlagern(voll, [uhr, p08(0.4), p08(0.6)]);
    expect(r.lager).toHaveLength(12);
    expect(r.lager[11]).toEqual(eintrag("pistole", 0.4));
    expect(r.verkauft).toEqual([
      { eintrag: eintrag("pistole", 0.6), erloes: verkaufErloes(40, 0.6) },
    ]);

    const f = mit({ sold: 0, lager: voll });
    const stand = {
      etappe: 2,
      einsatzSold: 50,
      gehalten: 1,
      brotbeutel: [uhr, p08(0.4), p08(0.6)],
    };
    const neu = verbucheHeimkehr(f, stand);
    expect(neu.lager).toHaveLength(12);
    expect(neu.sold).toBe(50 + 9 + verkaufErloes(40, 0.6));
  });

  it("getragener Fund ist nach Tod weg; gekaufte Ausrüstung nie", () => {
    const f = mit({
      upgrades: { stahlhelm: 1 },
      ausruestung: {
        ...neuerFortschritt().ausruestung,
        nebenwaffe: fund(eintrag("pistole", 0.5)),
        nahkampf: fund(eintrag("grabendolch", 0.5)),
        kopf: { art: "gekauft", id: "stahlhelm" },
      },
      lager: [eintrag("stahlhelm", 0.3)],
    });
    const tot = verbucheTod(f, {
      etappe: 2,
      einsatzSold: 10,
      gehalten: 1,
      brotbeutel: [],
    });
    expect(tot.ausruestung.nebenwaffe).toBeNull();
    expect(tot.ausruestung.nahkampf).toBeNull();
    expect(tot.ausruestung.kopf).toEqual({ art: "gekauft", id: "stahlhelm" });
    // Gefundener Helm über dem gekauften: nach dem Tod ist der gekaufte wieder auf.
    const helmTot = verbucheTod(
      {
        ...f,
        ausruestung: {
          ...f.ausruestung,
          kopf: fund(eintrag("stahlhelm", 0.4)),
        },
      },
      { etappe: 2, einsatzSold: 0, gehalten: 1, brotbeutel: [] },
    );
    expect(helmTot.ausruestung.kopf).toEqual({
      art: "gekauft",
      id: "stahlhelm",
    });
    expect(tot.ausruestung.langwaffe).toEqual(f.ausruestung.langwaffe);
    // Das Lager daheim bleibt.
    expect(tot.lager).toEqual(f.lager);

    const abbruch = verbucheAbbruch({
      ...f,
      laufenderEinsatz: {
        etappe: 2,
        einsatzSold: 10,
        gehalten: 1,
        brotbeutel: [p08(0.6)],
      },
    });
    expect(abbruch.ausruestung.nebenwaffe).toBeNull();
    expect(abbruch.lager).toEqual(f.lager);
  });

  it("heimkehr: getragene Funde bleiben angelegt", () => {
    const f = mit({
      ausruestung: {
        ...neuerFortschritt().ausruestung,
        nebenwaffe: fund(eintrag("pistole", 0.5)),
      },
    });
    const neu = verbucheHeimkehr(f, {
      etappe: 2,
      einsatzSold: 0,
      gehalten: 1,
      brotbeutel: [],
    });
    expect(neu.ausruestung.nebenwaffe).toEqual(fund(eintrag("pistole", 0.5)));
  });
});

describe("lager — Umrüsten", () => {
  it("am Stopp: Fund aus dem Brotbeutel anlegen; ein getragener Fund wandert zurück", () => {
    const a = neuerFortschritt().ausruestung;
    const r = legeAusBeutelAn(a, [uhr, p08(0.4)], 1);
    expect(r).not.toBeNull();
    expect(r!.ausruestung.nebenwaffe).toEqual(fund(eintrag("pistole", 0.4)));
    expect(r!.brotbeutel).toEqual([uhr]);

    const r2 = legeAusBeutelAn(r!.ausruestung, [p08(0.6)], 0);
    expect(r2!.ausruestung.nebenwaffe).toEqual(fund(eintrag("pistole", 0.6)));
    expect(r2!.brotbeutel).toEqual([p08(0.4)]);

    // Wertsachen und unbekannte Plätze lassen sich nicht anlegen.
    expect(legeAusBeutelAn(a, [uhr], 0)).toBeNull();
    expect(legeAusBeutelAn(a, [uhr], 4)).toBeNull();
  });

  it("im Unterstand: Fund aus dem Lager anlegen und ablegen", () => {
    const f = mit({ lager: [eintrag("grabendolch", 0.5)] });
    const an = legeAusLagerAn(f, 0);
    expect(an.ausruestung.nahkampf).toEqual(fund(eintrag("grabendolch", 0.5)));
    expect(an.lager).toEqual([]);

    const ab = legeAb(an, "nahkampf");
    expect(ab.ausruestung.nahkampf).toBeNull();
    expect(ab.lager).toEqual([eintrag("grabendolch", 0.5)]);

    // Volles Lager: ablegen geht nicht.
    const voll = {
      ...an,
      lager: Array.from({ length: 12 }, () => eintrag("pistole", 0.5)),
    };
    expect(legeAb(voll, "nahkampf")).toBe(voll);
    expect(legeAusLagerAn(f, 5)).toBe(f);
  });
});

describe("lager — Kampfwerte mit Zustand", () => {
  it("upgrade auf Waffentyp gilt für gefundene P08", () => {
    const a = {
      ...neuerFortschritt().ausruestung,
      nebenwaffe: fund(eintrag("pistole", 0.3)),
    };
    // Ohne Kauf trotzdem da, mit Schaden × 0,65.
    const k = kampfwerte({ upgrades: {} }, a);
    expect(k.nebenwaffe).not.toBeNull();
    expect(k.nebenwaffe!.def.basisSchaden).toBe(
      Math.round(pistoleP08.basisSchaden * 0.65),
    );
    expect(k.nebenwaffe!.nachladeFaktor).toBe(1);
    const mitDrill = kampfwerte({ upgrades: { nahkampfdrill: 1 } }, a);
    expect(mitDrill.nebenwaffe!.nachladeFaktor).toBeLessThan(1);
  });

  it("gefundener Dolch und Helm wirken mit dem Zustand", () => {
    const a = {
      ...neuerFortschritt().ausruestung,
      nahkampf: fund(eintrag("grabendolch", 0.7)),
      kopf: fund(eintrag("stahlhelm", 0.3)),
    };
    const k = kampfwerte({ upgrades: {} }, a);
    expect(k.nahkampf.risikoArt).toBe("dolch");
    const gekauft = kampfwerte(
      { upgrades: { grabendolch: 1, stahlhelm: 1 } },
      {
        ...a,
        nahkampf: { art: "gekauft", id: "grabendolch" },
        kopf: { art: "gekauft", id: "stahlhelm" },
      },
    );
    expect(k.nahkampf.def.schaden).toBe(
      Math.round(gekauft.nahkampf.def.schaden * 0.85),
    );
    // Schutz 25 % × 0,65.
    expect(k.erlittenFaktor).toBeCloseTo(1 - 0.25 * 0.65, 10);
    expect(gekauft.erlittenFaktor).toBeCloseTo(0.75, 10);
    expect(k.gewichtKg).toBe(gekauft.gewichtKg);
  });
});

describe("lager — Umrüsten in der laufenden Sim", () => {
  const leer: InputCommand = {
    move: { x: 0, y: 0 },
    look: { dx: 0, dy: 0 },
    buttons: {
      fire: false,
      aim: false,
      sprint: false,
      interact: false,
      ability: false,
      jump: false,
      reload: false,
      nahkampf: false,
    },
  };

  it("am Stopp: neue Ausrüstung und Brotbeutel; sonst nichts", () => {
    const sim = createSim(1, sektorGreybox, { waves: true, abschnitt });
    const k = kampfwerte(
      { upgrades: {} },
      {
        ...neuerFortschritt().ausruestung,
        nebenwaffe: fund(eintrag("pistole", 0.3)),
      },
    );
    expect(sim.ruesteUm(simOptionen(k), [uhr])).toBe(false);
    sim._brichWelle();
    sim.tick(leer, 1 / 60);
    expect(sim.getState().einsatz.phase).toBe("stopp");
    expect(sim.getState().player.haende.map((h) => h.hand)).toEqual([
      "langwaffe",
      "nahkampf",
    ]);
    expect(sim.ruesteUm(simOptionen(k), [uhr])).toBe(true);
    const s = sim.getState();
    expect(s.player.haende.map((h) => h.hand)).toEqual([
      "langwaffe",
      "nebenwaffe",
      "nahkampf",
    ]);
    expect(s.einsatz.brotbeutel).toEqual([uhr]);
    expect(sim.heimkehren().brotbeutel).toEqual([uhr]);

    // Langwaffe abgelegt, P08 in der Hand.
    const ohneLang = kampfwerte(
      { upgrades: {} },
      { ...k.ausruestung, langwaffe: null },
    );
    expect(sim.ruesteUm(simOptionen(ohneLang), [])).toBe(true);
    expect(sim.getState().player.hand).toBe("nebenwaffe");
    expect(sim.getState().player.weapon?.defId).toBe(pistoleP08.id);
  });
});
