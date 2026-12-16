// HL-15: Funde, Fundstellen, Brotbeutel (design.md §5, §9, §10).
import { describe, expect, it } from "vitest";
import {
  BROTBEUTEL_PLAETZE,
  PLUENDERN_REICHWEITE_M,
  PLUENDERN_S,
} from "../data/funde";
import { abschnitt, sektorGreybox } from "../data/sektor";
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
  it("über 10.000 Ziehungen: Anteile 60/15/10/15 ±2 %", () => {
    const rng = createRng(42);
    const n = 10_000;
    const zaehler: Record<string, number> = {};
    for (let i = 0; i < n; i += 1) {
      const f = wuerfleFund(rng, 1);
      zaehler[f.art] = (zaehler[f.art] ?? 0) + 1;
    }
    expect((zaehler.wertsache ?? 0) / n).toBeCloseTo(0.6, 1);
    expect(Math.abs((zaehler.wertsache ?? 0) / n - 0.6)).toBeLessThan(0.02);
    expect(Math.abs((zaehler.pistole ?? 0) / n - 0.15)).toBeLessThan(0.02);
    expect(Math.abs((zaehler.grabendolch ?? 0) / n - 0.1)).toBeLessThan(0.02);
    expect(Math.abs((zaehler.stahlhelm ?? 0) / n - 0.15)).toBeLessThan(0.02);
  });

  it("wertsache Etappe 1: 2 bis 4 Sold (5–10 % von 40, gerundet)", () => {
    const rng = createRng(7);
    const werte = new Set<number>();
    for (let i = 0; i < 2000; i += 1) {
      const f = wuerfleFund(rng, 1);
      if (f.art === "wertsache") {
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
      const f = wuerfleFund(rng, 8);
      if (f.art === "wertsache") {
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
      const f = wuerfleFund(rng, 3);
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
      if (brockenFund(rng, 4) !== null) treffer += 1;
    }
    expect(Math.abs(treffer / n - 0.05)).toBeLessThan(0.01);
  });
});

describe("Fundstellen je Etappe", () => {
  it("3 Fundstellen je Etappe aus den Kandidaten, deterministisch aus dem Seed", () => {
    const a = createSim(5, sektorGreybox, {
      waves: true,
      abschnitt,
    }).getState();
    const b = createSim(5, sektorGreybox, {
      waves: true,
      abschnitt,
    }).getState();
    expect(a.fundstellen).toHaveLength(3);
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
    expect(ids.size).toBe(3);
  });

  it("legeFundstellen: gleicher Seed → gleiche Stellen, Ids je Abschnitt", () => {
    const plaetze = abschnitt.fundKandidaten.slice(0, 3);
    const x = legeFundstellen(plaetze, 2, 4, createRng(11));
    const y = legeFundstellen(plaetze, 2, 4, createRng(11));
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
    expect(s.fundstellen).toHaveLength(3);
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
