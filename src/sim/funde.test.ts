// HL-15: Funde, Fundstellen, Brotbeutel (design.md §5, §9, §10).
import { describe, expect, it } from "vitest";
import {
  BROTBEUTEL_PLAETZE,
  FUNDSTELLEN_ARTEN,
  PLUENDERN_REICHWEITE_M,
  PLUENDERN_S,
  SELTENER_FUND,
} from "../data/funde";
import { abschnitt, sektorGreybox } from "../data/sektor";
import {
  langgewehrM98,
  pistoleP08,
  sturmMp18,
  tankgewehrM1918,
} from "../data/waffen";
import { createEinsatzState, heimkehren } from "./einsatz";
import {
  neuerFortschritt,
  verbucheAbbruch,
  verbucheHeimkehr,
} from "./fortschritt";
import {
  brockenFund,
  fundText,
  legeFundstellen,
  munitionsFund,
  pluendere,
  pluenderSchritt,
  wertsachenSold,
  wuerfleFund,
  type Fund,
  type FundeStand,
} from "./funde";
import { createSim, type InputCommand, type Sim } from "./index";
import { createRng } from "./rng";

const DT = 1 / 60;

const taschenuhr = (wertSold = 3): Fund => ({
  art: "wertsache",
  name: "Taschenuhr",
  zustand: null,
  wertSold,
});
const p08: Fund = {
  art: "pistole",
  name: "P08",
  zustand: 0.55,
  wertSold: null,
};

function stand(brotbeutel: Fund[] = []): FundeStand {
  return {
    brotbeutel,
    fundstellen: [
      {
        id: "f1-0",
        art: "tornister",
        pos: { x: 0, y: 0, z: 0 },
        fund: taschenuhr(),
        zeit: 0,
      },
    ],
  };
}

function cmd(interact: boolean): InputCommand {
  return {
    move: { x: 0, y: 0 },
    look: { dx: 0, dy: 0 },
    buttons: {
      fire: false,
      aim: false,
      sprint: false,
      interact,
      ability: false,
      jump: false,
      reload: false,
      nahkampf: false,
    },
  };
}

describe("wuerfleFund (§10)", () => {
  it("HL-53: Anteile je Fundstelle wie in der Tabelle (±1,5 %)", () => {
    const soll = {
      leiche: [0.9, 0, 0.1],
      kiste: [0.35, 0.6, 0.05],
      tornister: [0.5, 0, 0.5],
    } as const;
    const rng = createRng(42);
    const n = 20_000;
    const ausruestung: Record<string, number> = {};
    for (const stelle of FUNDSTELLEN_ARTEN) {
      const z = { wertsache: 0, munition: 0, ausruestung: 0 };
      for (let i = 0; i < n; i += 1) {
        const f = wuerfleFund(rng, 1, stelle, true);
        if (f.art === "wertsache" || f.art === "munition") {
          z[f.art] += 1;
        } else {
          z.ausruestung += 1;
          ausruestung[f.art] = (ausruestung[f.art] ?? 0) + 1;
        }
      }
      const [w, m, a] = soll[stelle];
      expect(Math.abs(z.wertsache / n - w), stelle).toBeLessThan(0.015);
      expect(Math.abs(z.munition / n - m), stelle).toBeLessThan(0.015);
      expect(Math.abs(z.ausruestung / n - a), stelle).toBeLessThan(0.015);
      if (m === 0) expect(z.munition).toBe(0);
    }
    // P08 : Grabendolch : Stahlhelm = 15 : 10 : 15.
    const summe = Object.values(ausruestung).reduce((x, y) => x + y, 0);
    expect(ausruestung.pistole! / summe).toBeCloseTo(0.375, 1);
    expect(ausruestung.grabendolch! / summe).toBeCloseTo(0.25, 1);
    expect(ausruestung.stahlhelm! / summe).toBeCloseTo(0.375, 1);
  });

  it("HL-53: ohne Schusswaffe liegt statt Munition eine Wertsache", () => {
    const rng = createRng(42);
    const n = 10_000;
    let wertsachen = 0;
    for (let i = 0; i < n; i += 1) {
      const f = wuerfleFund(rng, 1, "kiste", false);
      expect(f.art).not.toBe("munition");
      if (f.art === "wertsache") wertsachen += 1;
    }
    expect(Math.abs(wertsachen / n - 0.95)).toBeLessThan(0.015);
  });

  it("HL-53: 5 % der Wertsachen sind die Goldene Taschenuhr, dreifacher Wert", () => {
    const rng = createRng(5);
    let wertsachen = 0;
    let selten = 0;
    for (let i = 0; i < 20_000; i += 1) {
      const f = wuerfleFund(rng, 8, "leiche", true);
      if (f.art !== "wertsache") continue;
      wertsachen += 1;
      if (f.name === SELTENER_FUND.name) {
        selten += 1;
        expect(f.wertSold! % 3).toBe(0);
        expect(f.wertSold).toBeGreaterThanOrEqual(3 * 23);
        expect(f.wertSold).toBeLessThanOrEqual(3 * 32);
      }
    }
    expect(Math.abs(selten / wertsachen - 0.05)).toBeLessThan(0.01);
  });

  it("HL-53: Munitionsfund je Waffe: M98 10, P08 8, sonst ein Fünftel", () => {
    expect(munitionsFund(langgewehrM98)).toBe(10);
    expect(munitionsFund(pistoleP08)).toBe(8);
    expect(munitionsFund(sturmMp18)).toBe(20); // 24 → ein Magazin
    expect(munitionsFund(tankgewehrM1918)).toBe(4);
  });

  it("wertsache Etappe 1: 2 bis 4 Sold (5–10 % von 40, gerundet)", () => {
    const rng = createRng(7);
    const werte = new Set<number>();
    for (let i = 0; i < 2000; i += 1) {
      const f = wuerfleFund(rng, 1, "leiche", true);
      if (f.art === "wertsache" && f.name !== SELTENER_FUND.name) {
        expect(f.zustand).toBeNull();
        expect(f.wertSold).toBeGreaterThanOrEqual(2);
        expect(f.wertSold).toBeLessThanOrEqual(4);
        werte.add(f.wertSold!);
      }
    }
    expect([...werte].sort()).toEqual([2, 3, 4]);
  });

  it("wertsache Etappe 8 (HL-31): 12–17 % von S(8)=191 → 23 bis 32 Sold", () => {
    const rng = createRng(11);
    let summe = 0;
    let anzahl = 0;
    for (let i = 0; i < 2000; i += 1) {
      const f = wuerfleFund(rng, 8, "leiche", true);
      if (f.art === "wertsache" && f.name !== SELTENER_FUND.name) {
        expect(f.wertSold).toBeGreaterThanOrEqual(23);
        expect(f.wertSold).toBeLessThanOrEqual(32);
        summe += f.wertSold!;
        anzahl += 1;
      }
    }
    // Früher 5–10 % (Ø 14 Sold), jetzt fast doppelt so viel.
    expect(summe / anzahl).toBeGreaterThan(26);
  });

  it("Ausrüstung hat Zustand 30–70 % und keinen Wert", () => {
    const rng = createRng(9);
    for (let i = 0; i < 2000; i += 1) {
      const f = wuerfleFund(rng, 3, "tornister", true);
      if (f.art !== "wertsache") {
        expect(f.wertSold).toBeNull();
        expect(f.zustand).toBeGreaterThanOrEqual(0.3);
        expect(f.zustand).toBeLessThanOrEqual(0.7);
      }
    }
  });

  it("fundText: Wertsache nur mit Namen, Ausrüstung mit Zustand", () => {
    expect(fundText(taschenuhr())).toBe("Taschenuhr");
    expect(fundText(p08)).toBe("P08 (55 %)");
  });
});

describe("brockenFund (§10)", () => {
  it("brocken lässt mit 5 % zusätzlich etwas fallen", () => {
    const rng = createRng(3);
    let treffer = 0;
    const n = 20_000;
    for (let i = 0; i < n; i += 1) {
      if (brockenFund(rng, 4, true) !== null) treffer += 1;
    }
    expect(Math.abs(treffer / n - 0.05)).toBeLessThan(0.01);
  });
});

describe("Fundstellen je Etappe", () => {
  it("2 Fundstellen zu Beginn je Etappe aus den Kandidaten, deterministisch aus dem Seed", () => {
    const a = createSim(5, sektorGreybox, {
      waves: true,
      abschnitt,
    }).getState();
    const b = createSim(5, sektorGreybox, {
      waves: true,
      abschnitt,
    }).getState();
    expect(a.fundstellen).toHaveLength(2);
    expect(a.fundstellen).toEqual(b.fundstellen);
    for (const f of a.fundstellen) {
      expect(f.gefuellt).toBe(true);
      expect(
        abschnitt.fundKandidaten.some(
          (k) => k.x === f.pos.x && k.y === f.pos.y && k.z === f.pos.z,
        ),
      ).toBe(true);
    }
    const ids = new Set(a.fundstellen.map((f) => f.id));
    expect(ids.size).toBe(2);
  });

  it("legeFundstellen: gleicher Seed → gleiche Stellen, Ids je Abschnitt", () => {
    const plaetze = abschnitt.fundKandidaten.slice(0, 3);
    const x = legeFundstellen(plaetze, 2, 4, createRng(11), true);
    const y = legeFundstellen(plaetze, 2, 4, createRng(11), true);
    expect(x).toEqual(y);
    expect(x.map((s) => s.id)).toEqual(["f4-0", "f4-1", "f4-2"]);
  });

  it("vorrücken legt neue Fundstellen, der Brotbeutel bleibt", () => {
    const sim = createSim(1, sektorGreybox, { waves: true, abschnitt });
    plündereErste(sim);
    expect(sim.getState().einsatz.brotbeutel).toHaveLength(1);
    sim._brichWelle();
    sim.tick(cmd(false), DT);
    const vorher = sim.getState().fundstellen;
    sim.vorruecken();
    sim.tick(cmd(false), DT);
    const s = sim.getState();
    expect(s.fundstellen).toHaveLength(2);
    expect(s.fundstellen.every((f) => f.gefuellt)).toBe(true);
    expect(s.fundstellen.map((f) => f.id)).not.toEqual(vorher.map((f) => f.id));
    expect(s.einsatz.brotbeutel).toHaveLength(1);
  });
});

describe("pluendere", () => {
  it("E 1 s halten legt den Fund in den Brotbeutel", () => {
    const e = stand();
    let r = pluendere(e, "f1-0", PLUENDERN_S / 2);
    expect(r).toBe("laeuft");
    expect(e.brotbeutel).toHaveLength(0);
    r = pluendere(e, "f1-0", PLUENDERN_S / 2);
    expect(r).toBe("fertig");
    expect(e.brotbeutel).toEqual([taschenuhr()]);
    expect(e.fundstellen[0]!.fund).toBeNull();
  });

  it("voller Brotbeutel lässt Fund liegen", () => {
    const voll = Array.from({ length: BROTBEUTEL_PLAETZE }, () => p08);
    const e = stand([...voll]);
    expect(pluendere(e, "f1-0", 2)).toBe("brotbeutel_voll");
    expect(e.brotbeutel).toHaveLength(BROTBEUTEL_PLAETZE);
    expect(e.fundstellen[0]!.fund).not.toBeNull();
    expect(e.fundstellen[0]!.zeit).toBe(0);
    const schritt = pluenderSchritt(e, { x: 0, y: 0, z: 0 }, true, DT);
    expect(schritt.status?.voll).toBe(true);
    expect(schritt.gefunden).toBeNull();
  });

  it("HL-53: Munition geht auch bei vollem Brotbeutel und belegt keinen Platz", () => {
    const e = stand(Array.from({ length: BROTBEUTEL_PLAETZE }, () => p08));
    e.fundstellen[0]!.fund = {
      art: "munition",
      name: "Munition",
      zustand: null,
      wertSold: null,
    };
    const pos = { x: 0, y: 0, z: 0 };
    expect(pluenderSchritt(e, pos, false, DT).status?.voll).toBe(false);
    const r = pluenderSchritt(e, pos, true, PLUENDERN_S);
    expect(r.gefunden?.fund.art).toBe("munition");
    expect(e.brotbeutel).toHaveLength(BROTBEUTEL_PLAETZE);
    expect(e.fundstellen[0]!.fund).toBeNull();
  });

  it("loslassen oder weggehen setzt den Fortschritt zurück", () => {
    const e = stand();
    pluenderSchritt(e, { x: 0, y: 0, z: 0 }, true, 0.5);
    expect(e.fundstellen[0]!.zeit).toBeCloseTo(0.5);
    pluenderSchritt(e, { x: 0, y: 0, z: 0 }, false, DT);
    expect(e.fundstellen[0]!.zeit).toBe(0);
    pluenderSchritt(e, { x: 0, y: 0, z: 0 }, true, 0.5);
    const weg = pluenderSchritt(
      e,
      { x: PLUENDERN_REICHWEITE_M + 0.1, y: 0, z: 0 },
      true,
      DT,
    );
    expect(weg.status).toBeNull();
    expect(e.fundstellen[0]!.zeit).toBe(0);
  });
});

describe("Heimkehr und Tod", () => {
  it("EinsatzStand.brotbeutel wird am Stopp gespeichert", () => {
    const e = createEinsatzState();
    e.brotbeutel.push(taschenuhr(4), p08);
    e.phase = "stopp";
    const s = heimkehren(e);
    expect(s.brotbeutel).toEqual([taschenuhr(4), p08]);
    expect(s.brotbeutel[0]).not.toBe(e.brotbeutel[0]);
  });

  it("heimkehr wandelt Wertsachen in Sold; tod verliert alle", () => {
    const f = { ...neuerFortschritt(), sold: 10 };
    const heim = verbucheHeimkehr(f, {
      etappe: 2,
      einsatzSold: 50,
      gehalten: 2,
      brotbeutel: [taschenuhr(3), taschenuhr(4), p08],
    });
    expect(heim.sold).toBe(10 + 50 + 7);

    const e = createEinsatzState();
    e.einsatzSold = 50;
    e.brotbeutel.push(taschenuhr(3));
    e.phase = "gefallen";
    const tod = heimkehren(e);
    expect(tod.brotbeutel).toEqual([]);
    expect(verbucheHeimkehr(f, tod).sold).toBe(10 + 25);

    const abbruch = verbucheAbbruch({
      ...f,
      laufenderEinsatz: {
        etappe: 2,
        einsatzSold: 50,
        gehalten: 1,
        brotbeutel: [taschenuhr(4)],
      },
    });
    expect(abbruch.sold).toBe(10 + 25);
  });

  it("wertsachenSold zählt nur Wertsachen", () => {
    expect(wertsachenSold([taschenuhr(3), p08, taschenuhr(2)])).toBe(5);
    expect(wertsachenSold([])).toBe(0);
  });
});

/** Stellt den Spieler auf die erste Fundstelle und hält E, bis sie leer ist. */
function plündereErste(sim: Sim): void {
  const stelle = sim.getState().fundstellen[0]!;
  sim._setSpielerPos(stelle.pos);
  for (let i = 0; i < 30; i += 1) sim.tick(cmd(false), DT);
  let fund = false;
  for (let i = 0; i < 90 && !fund; i += 1) {
    sim.tick(cmd(true), DT);
    fund = sim.getState().ereignisse.some((e) => e.art === "fund");
  }
  expect(fund).toBe(true);
}

describe("Plündern in der Sim", () => {
  it("in Reichweite zeigt der Spieler-Stand die Fundstelle, E 1 s plündert", () => {
    const sim = createSim(1, sektorGreybox, { waves: true, abschnitt });
    const stelle = sim.getState().fundstellen[0]!;
    sim._setSpielerPos(stelle.pos);
    for (let i = 0; i < 30; i += 1) sim.tick(cmd(false), DT);
    expect(sim.getState().player.pluendern?.stelle).toBe(stelle.id);
    expect(sim.getState().player.pluendern?.anteil).toBe(0);
    for (let i = 0; i < 30; i += 1) sim.tick(cmd(true), DT);
    const halb = sim.getState().player.pluendern;
    expect(halb?.anteil).toBeGreaterThan(0.4);
    expect(halb?.anteil).toBeLessThan(0.6);
    expect(sim.getState().einsatz.brotbeutel).toHaveLength(0);
    plündereErste(sim);
    const s = sim.getState();
    expect(s.einsatz.brotbeutel).toHaveLength(1);
    expect(s.fundstellen.find((f) => f.id === stelle.id)?.gefuellt).toBe(false);
    expect(s.player.pluendern).toBeNull();
  });
});

describe("Munition in der Sim (HL-53)", () => {
  const optionen = { waves: true, abschnitt, nebenwaffe: pistoleP08 };
  const kiste = sektorGreybox.meta.frontLinie.depot;

  /** Erste Sim, deren erster Fund Munition ist (deterministisch gesucht). */
  function pluendereMunition(): { sim: Sim; name: string } {
    for (let seed = 1; seed < 200; seed += 1) {
      const sim = createSim(seed, sektorGreybox, optionen);
      if (sim.getState().fundstellen[0]?.art !== "kiste") continue;
      sim._setSpielerPos(sim.getState().fundstellen[0]!.pos);
      for (let i = 0; i < 90; i += 1) {
        sim.tick(cmd(true), DT);
        for (const e of sim.getState().ereignisse) {
          if (e.art === "fund" && e.fundArt === "munition") {
            return { sim, name: e.name };
          }
        }
      }
    }
    throw new Error("kein Munitionsfund");
  }

  /** Tickt am Platz der Kiste ohne E; der Spieler bleibt am Leben. */
  function anDieKiste(sim: Sim): void {
    sim._setUnverwundbar(true);
    sim._setSpielerPos(kiste);
    sim.tick(cmd(false), DT);
    expect(sim.getState().player.depotInReichweite).toBe("front");
  }

  it("landet sofort in der Reserve, über das Maximum hinaus, nicht im Brotbeutel", () => {
    const { sim, name } = pluendereMunition();
    const s = sim.getState();
    expect(s.player.weapon?.reserve).toBe(langgewehrM98.reserve + 10);
    expect(s.einsatz.brotbeutel).toHaveLength(0);
    expect(name).toBe("10 Schuss Langgewehr M98 und 8 Schuss Pistole P08");
    // Die Kiste nimmt den Überschuss nicht weg und bleibt dabei voll.
    anDieKiste(sim);
    expect(sim.getState().player.munitionskiste).toBe("reserveVoll");
    sim.tick(cmd(true), DT);
    expect(sim.getState().player.weapon?.reserve).toBe(55);
    expect(sim.getState().player.munitionskiste).toBe("reserveVoll");
  });

  it("Plündern neben der Munitionskiste verbraucht deren Füllung nicht", () => {
    const sim = createSim(1, sektorGreybox, {
      ...optionen,
      abschnitt: { ...abschnitt, fundKandidaten: [kiste, kiste, kiste] },
    });
    anDieKiste(sim);
    sim._setReserve(0);
    sim.tick(cmd(false), DT);
    expect(sim.getState().player.pluendern).not.toBeNull();
    sim.tick(cmd(true), DT);
    expect(sim.getState().player.munitionskiste).toBe("bereit");
    expect(sim.getState().player.weapon?.reserve).toBe(0);
  });

  it("die Munitionskiste füllt einmal je Welle, die nächste Welle macht sie voll", () => {
    const sim = createSim(1, sektorGreybox, optionen);
    anDieKiste(sim);
    const druecke = (): number | undefined => {
      sim._setReserve(0);
      sim.tick(cmd(false), DT);
      sim.tick(cmd(true), DT);
      return sim.getState().player.weapon?.reserve;
    };
    const bisWelle = (nr: number): void => {
      for (let i = 0; i < 60 * 60; i += 1) {
        sim.tick(cmd(false), DT);
        if (sim.getState().wave.welle === nr) return;
      }
      throw new Error(`Welle ${nr} kam nicht`);
    };
    bisWelle(1);
    sim._setSpielerPos(kiste);
    expect(druecke()).toBe(langgewehrM98.reserve);
    expect(sim.getState().player.munitionskiste).toBe("leer");
    expect(druecke()).toBe(0);
    bisWelle(2);
    expect(sim.getState().player.munitionskiste).toBe("bereit");
    sim._setSpielerPos(kiste);
    sim.tick(cmd(false), DT);
    expect(druecke()).toBe(langgewehrM98.reserve);
    expect(druecke()).toBe(0);
  });
});
