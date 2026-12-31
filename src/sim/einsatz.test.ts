import { describe, expect, it } from "vitest";
import {
  createEinsatzState,
  heimkehren,
  rekordNach,
  schreibeKillGut,
  updateEinsatz,
  vorruecken,
  type EinsatzKontext,
  type EinsatzState,
} from "./einsatz";
import { createRng, type Rng } from "./rng";

const DT = 1 / 60;

function ctx(over: Partial<EinsatzKontext> = {}): EinsatzKontext {
  return {
    wavePhase: "welle",
    spielerTot: false,
    dt: DT,
    spawneNachzuegler: () => {},
    ...over,
  };
}

/** Rng, der seine Züge zählt. */
function zaehlRng(seed = 1): { rng: Rng; zuege: () => number } {
  const basis = createRng(seed);
  let n = 0;
  return {
    rng: {
      next: () => {
        n += 1;
        return basis.next();
      },
      range: (a, b) => {
        n += 1;
        return basis.range(a, b);
      },
      int: (a, b) => {
        n += 1;
        return basis.int(a, b);
      },
    },
    zuege: () => n,
  };
}

/** Bricht die Welle: ein Tick mit `gebrochen`. */
function halte(e: EinsatzState): void {
  updateEinsatz(e, ctx({ wavePhase: "gebrochen" }));
}

/** Läuft den ganzen Übergang durch; liefert die Zahl der Ticks. */
function laufeUebergang(e: EinsatzState, spawne = (): void => {}): number {
  let ticks = 0;
  while (e.phase === "uebergang" && ticks < 10_000) {
    updateEinsatz(e, ctx({ spawneNachzuegler: spawne }));
    ticks += 1;
  }
  return ticks;
}

describe("einsatz — etappe / stopp / uebergang / gefallen (HL-08)", () => {
  it("startet in Phase etappe, ohne Sold", () => {
    const e = createEinsatzState();
    expect(e).toEqual({
      phase: "etappe",
      etappe: 1,
      einsatzSold: 0,
      etappenSold: 0,
      gehalten: 0,
      atempause: null,
      uebergangRest: 0,
      linie: { gehalten: 0, gesamt: 0, sold: 0 },
      nachzueglerOffen: 0,
      nachzueglerTimer: 0,
      brotbeutel: [],
      fundstellen: [],
    });
    expect(createEinsatzState(4).etappe).toBe(4);
  });

  it("etappe → stopp bei gebrochener Welle: Grundsold gutgeschrieben, gehalten = etappe", () => {
    const e = createEinsatzState(1);
    for (const p of ["aufbau", "welle", "pause"] as const) {
      updateEinsatz(e, ctx({ wavePhase: p }));
      expect(e.phase).toBe("etappe");
    }
    for (let i = 0; i < 10; i++) {
      schreibeKillGut(e, "koerper");
    }
    halte(e);
    expect(e.phase).toBe("stopp");
    expect(e.einsatzSold).toBe(50);
    expect(e.etappenSold).toBe(50);
    expect(e.gehalten).toBe(1);

    const e4 = createEinsatzState(4);
    for (let i = 0; i < 10; i++) {
      schreibeKillGut(e4, "koerper");
    }
    halte(e4);
    expect(e4.einsatzSold).toBe(10 + 78);
    expect(e4.etappenSold).toBe(10 + 78);
    expect(e4.gehalten).toBe(4);
    // Im Stopp passiert nichts mehr, auch kein zweiter Grundsold.
    halte(e4);
    expect(e4.einsatzSold).toBe(88);
  });

  it("Tod geht vor: Tod und Bruch im selben Tick → gefallen, kein Grundsold", () => {
    const e = createEinsatzState(2);
    schreibeKillGut(e, "kopf");
    updateEinsatz(e, ctx({ wavePhase: "gebrochen", spielerTot: true }));
    expect(e.phase).toBe("gefallen");
    expect(e.einsatzSold).toBe(2);
    expect(e.gehalten).toBe(0);
    // Endgültig.
    halte(e);
    expect(e.phase).toBe("gefallen");
    expect(e.einsatzSold).toBe(2);
  });

  it("vorruecken nur aus stopp", () => {
    // etappe: No-op, kein Zug.
    const z1 = zaehlRng();
    const e = createEinsatzState();
    vorruecken(e, z1.rng);
    expect(e.phase).toBe("etappe");
    expect(z1.zuege()).toBe(0);

    // gefallen: No-op, kein Zug.
    const z2 = zaehlRng();
    const g = createEinsatzState();
    updateEinsatz(g, ctx({ spielerTot: true }));
    const vorG = { ...g };
    vorruecken(g, z2.rng);
    expect(g).toEqual(vorG);
    expect(z2.zuege()).toBe(0);

    // stopp: einmal ziehen; der zweite Aufruf (jetzt uebergang) zieht nichts.
    const z3 = zaehlRng();
    const s = createEinsatzState();
    halte(s);
    vorruecken(s, z3.rng);
    expect(s.phase).toBe("uebergang");
    const zuegeNachErstem = z3.zuege();
    expect(zuegeNachErstem).toBe(2);
    const nachErstem = { ...s };
    vorruecken(s, z3.rng);
    expect(s).toEqual(nachErstem);
    expect(z3.zuege()).toBe(zuegeNachErstem);
  });

  it("vorrücken: Übergang 20 bis 30 s, 3 bis 5 Schlurfer", () => {
    const anzahlen = new Set<number>();
    for (let seed = 1; seed <= 200; seed++) {
      const e = createEinsatzState(2);
      schreibeKillGut(e, "koerper");
      halte(e);
      e.atempause = { vorher: 64, nachher: 94 };
      vorruecken(e, createRng(seed));
      expect(e.phase).toBe("uebergang");
      expect(e.etappenSold).toBe(0);
      expect(e.atempause).toBeNull();
      expect(e.nachzueglerTimer).toBe(0);
      expect(e.uebergangRest).toBeGreaterThanOrEqual(20);
      expect(e.uebergangRest).toBeLessThanOrEqual(30);
      expect([3, 4, 5]).toContain(e.nachzueglerOffen);
      anzahlen.add(e.nachzueglerOffen);

      const offen = e.nachzueglerOffen;
      const rest = e.uebergangRest;
      let gerufen = 0;
      const spawne = (): void => {
        gerufen += 1;
      };
      // Der erste Nachzügler kommt im ersten Tick.
      updateEinsatz(e, ctx({ spawneNachzuegler: spawne }));
      expect(gerufen).toBe(1);
      const ticks = 1 + laufeUebergang(e, spawne);
      expect(Math.abs(ticks - rest / DT)).toBeLessThanOrEqual(1);
      expect(e.phase).toBe("etappe");
      expect(e.etappe).toBe(3);
      expect(e.uebergangRest).toBe(0);
      expect(e.nachzueglerOffen).toBe(0);
      expect(gerufen).toBe(offen);
    }
    expect([...anzahlen].sort()).toEqual([3, 4, 5]);
  });

  it("Nachzügler werden nur im Übergang gerufen", () => {
    let gerufen = 0;
    const spawne = (): void => {
      gerufen += 1;
    };
    const e = createEinsatzState();
    updateEinsatz(e, ctx({ spawneNachzuegler: spawne }));
    halte(e);
    updateEinsatz(e, ctx({ spawneNachzuegler: spawne }));
    expect(gerufen).toBe(0);
  });

  it("Nahkampf-Kill schreibt 3 gut (HL-22)", () => {
    const e = createEinsatzState();
    schreibeKillGut(e, "nahkampf");
    expect(e.einsatzSold).toBe(3);
    expect(e.etappenSold).toBe(3);
  });

  it("kill-Sold zählt in etappe und uebergang, nicht in stopp/gefallen", () => {
    const e = createEinsatzState();
    schreibeKillGut(e, "koerper");
    schreibeKillGut(e, "kopf");
    expect(e.einsatzSold).toBe(3);
    expect(e.etappenSold).toBe(3);
    halte(e); // +40
    schreibeKillGut(e, "kopf");
    expect(e.einsatzSold).toBe(43);
    expect(e.etappenSold).toBe(43);
    vorruecken(e, createRng(7));
    schreibeKillGut(e, "kopf");
    expect(e.einsatzSold).toBe(45);
    // Kills im Übergang zählen zur folgenden Etappe.
    expect(e.etappenSold).toBe(2);
    updateEinsatz(e, ctx({ spielerTot: true }));
    expect(e.phase).toBe("gefallen");
    schreibeKillGut(e, "koerper");
    expect(e.einsatzSold).toBe(45);
    expect(e.etappenSold).toBe(2);
  });

  it("tod im Übergang wendet Verlustregel an", () => {
    const e = createEinsatzState(3);
    e.einsatzSold = 291 - 63; // Grundsold Etappe 3 = 63
    halte(e);
    expect(e.einsatzSold).toBe(291);
    expect(e.gehalten).toBe(3);
    vorruecken(e, createRng(3));
    updateEinsatz(e, ctx({ spielerTot: true }));
    expect(e.phase).toBe("gefallen");
    expect(heimkehren(e)).toEqual({
      etappe: 3,
      einsatzSold: 145,
      gehalten: 3,
      brotbeutel: [],
    });
  });

  it("tod in Etappe 1 mit 0 Sold ergibt 0, nie negativ", () => {
    const e = createEinsatzState();
    updateEinsatz(e, ctx({ spielerTot: true }));
    expect(e.phase).toBe("gefallen");
    const stand = heimkehren(e);
    expect(stand).toEqual({
      etappe: 1,
      einsatzSold: 0,
      gehalten: 0,
      brotbeutel: [],
    });
    expect(rekordNach(0, stand)).toBe(0);
  });

  it("tod: Phase gefallen, Verlust = 50 % des Einsatz-Solds", () => {
    const e = createEinsatzState(2);
    e.einsatzSold = 291;
    updateEinsatz(e, ctx({ wavePhase: "pause", spielerTot: true }));
    expect(e.phase).toBe("gefallen");
    expect(heimkehren(e).einsatzSold).toBe(145);
  });

  it("heimkehren am Stopp liefert den vollen Sold; in etappe/uebergang wirft es", () => {
    const e = createEinsatzState();
    expect(() => heimkehren(e)).toThrow();
    for (let i = 0; i < 7; i++) {
      schreibeKillGut(e, "koerper");
    }
    halte(e);
    expect(heimkehren(e)).toEqual({
      etappe: 1,
      einsatzSold: 47,
      gehalten: 1,
      brotbeutel: [],
    });
    vorruecken(e, createRng(1));
    expect(() => heimkehren(e)).toThrow();
  });

  it("rekord = tiefste gehaltene Etappe (gehalten), nicht die erreichte", () => {
    const e = createEinsatzState(3);
    halte(e);
    vorruecken(e, createRng(5));
    laufeUebergang(e);
    expect(e.phase).toBe("etappe");
    expect(e.etappe).toBe(4);
    updateEinsatz(e, ctx({ spielerTot: true }));
    const stand = heimkehren(e);
    expect(stand.etappe).toBe(4);
    expect(stand.gehalten).toBe(3);
    expect(rekordNach(0, stand)).toBe(3);
    expect(rekordNach(5, stand)).toBe(5);
  });
});
