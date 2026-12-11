// HL-08, Task 3: Vorrücken durch den Verbindungsgraben-Stummel — Pfiff,
// Nachzügler aus dem Laufgang, nach 20 bis 30 s Etappe n+1 im neu
// gewürfelten Abschnitt. Alles in der echten Sektor-Sim.
import { describe, expect, it } from "vitest";
import { createSim, type InputCommand, type Sim, type SimState } from "./index";
import { abschnitt, sektorGreybox } from "../data/sektor";
import { BRUESTUNG_SEGMENT_HP } from "../data/wirtschaft";

const DT = 1 / 60;
const ENDE = abschnitt.uebergangStrecke.at(-1)!;

const RUHE: InputCommand = {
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

/** Sektor-Sim mit Wellen und Abschnitt, die erste Welle sofort gebrochen. */
function imStopp(seed = 1): Sim {
  const sim = createSim(seed, sektorGreybox, { waves: true, abschnitt });
  sim._brichWelle();
  sim.tick(RUHE, DT);
  expect(sim.getState().einsatz.phase).toBe("stopp");
  return sim;
}

function abstandXZ(
  a: { x: number; z: number },
  b: { x: number; z: number },
): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

type Gegner = SimState["enemies"][number];
const nachzuegler = (s: Readonly<SimState>): Gegner[] =>
  s.enemies.filter((e) => e.nachzuegler);

describe("Übergang durch den Verbindungsgraben (HL-08)", () => {
  it("vorrücken: Übergang 20 bis 30 s, 3 bis 5 Schlurfer, danach Etappe n+1 mit vollen Segmenten", () => {
    const sim = imStopp();
    sim._setSegmentHp(1, 0);
    const alt = sim.getState().abschnitt;
    expect(alt?.nummer).toBe(1);

    sim.vorruecken();
    let s = sim.getState();
    expect(s.enemies).toEqual([]);
    expect(s.abschnitt).not.toBe(alt);
    expect(s.abschnitt?.nummer).toBe(2);
    expect(abstandXZ(s.player.pos, ENDE)).toBeLessThan(1e-9);
    expect(s.player.yaw).toBe(0);
    expect(s.player.pitch).toBe(0);

    sim.tick(RUHE, DT);
    s = sim.getState();
    expect(s.ereignisse[0]).toEqual({ art: "uebergangStart", etappe: 2 });
    expect(s.einsatz.phase).toBe("uebergang");
    expect(abstandXZ(s.player.pos, ENDE)).toBeLessThan(0.05);

    // Der Spieler steht still und schießt nicht. Wer ihm zu nahe kommt, fällt
    // per Testeingang — sonst überlebt er die Nachzügler nicht.
    const gesehen = new Map<number, Gegner>();
    let ticks = 1;
    while (s.einsatz.phase === "uebergang" && ticks < 40 * 60) {
      for (const e of s.enemies) {
        gesehen.set(e.id, e);
        if (e.zustand !== "tot" && abstandXZ(e.pos, s.player.pos) <= 2) {
          sim._schadeGegner(e.id, 1e6);
        }
      }
      sim.tick(RUHE, DT);
      ticks += 1;
      s = sim.getState();
    }
    const dauer = ticks * DT;
    expect(dauer).toBeGreaterThanOrEqual(20);
    expect(dauer).toBeLessThanOrEqual(30 + DT);
    expect(s.player.tot).toBe(false);

    expect(gesehen.size).toBeGreaterThanOrEqual(3);
    expect(gesehen.size).toBeLessThanOrEqual(5);
    for (const e of gesehen.values()) {
      expect(e.defId).toBe("schlurfer");
      expect(e.nachzuegler).toBe(true);
    }

    expect(s.einsatz.phase).toBe("etappe");
    expect(s.einsatz.etappe).toBe(2);
    expect(s.wave.etappe).toBe(2);
    expect(s.wave.phase).toBe("aufbau");
    expect(s.bruestung).toHaveLength(4);
    for (const sg of s.bruestung) {
      expect(sg.hp).toBe(BRUESTUNG_SEGMENT_HP);
      expect(sg.offen).toBe(false);
    }
  });

  it("etappe n+1 beginnt mit frischen Wellen und kehrt nicht sofort in den stopp zurück", () => {
    const sim = imStopp();
    sim.vorruecken();
    let s = sim.getState();
    // Im Übergang zeigt `wave` noch die gebrochene Etappe 1.
    let ticks = 0;
    while (s.einsatz.phase === "uebergang" && ticks < 31 * 60) {
      for (const e of s.enemies) {
        if (e.zustand !== "tot") sim._schadeGegner(e.id, 1e6);
      }
      sim.tick(RUHE, DT);
      ticks += 1;
      s = sim.getState();
    }
    expect(s.einsatz.phase).toBe("etappe");
    expect(s.wave).toEqual({
      etappe: 2,
      welle: 0,
      wellenAnzahl: 4,
      phase: "aufbau",
      verbleibend: 30,
      nachzuegler: nachzuegler(s).filter((e) => e.zustand !== "tot").length,
    });
    // Aufbau (5 s), dann Welle 1 von Etappe 2 mit Pfiff — kein Stopp dazwischen.
    let welleStart = false;
    for (let i = 0; i < 6 * 60 && !welleStart; i += 1) {
      sim.tick(RUHE, DT);
      s = sim.getState();
      expect(s.einsatz.phase).toBe("etappe");
      expect(s.wave.phase).not.toBe("gebrochen");
      welleStart = s.ereignisse.some(
        (e) => e.art === "welleStart" && e.etappe === 2 && e.welle === 1,
      );
    }
    expect(welleStart).toBe(true);
  });

  it("nachzügler kommen durch den Laufgang zum Spieler im Stummel", () => {
    const sim = imStopp();
    sim.vorruecken();
    const letzte = new Map<number, { x: number; z: number }>();
    let angekommen = false;
    for (let i = 0; i < 25 * 60 && !angekommen; i += 1) {
      sim.tick(RUHE, DT);
      const s = sim.getState();
      expect(s.player.tot).toBe(false);
      for (const e of nachzuegler(s)) {
        const vorher = letzte.get(e.id);
        if (vorher) {
          expect(abstandXZ(e.pos, vorher), `Nachzügler ${e.id}`).toBeLessThan(
            1,
          );
        }
        letzte.set(e.id, { x: e.pos.x, z: e.pos.z });
        if (abstandXZ(e.pos, s.player.pos) <= 2) {
          angekommen = true;
        }
      }
    }
    expect(angekommen).toBe(true);
  });

  it("tod im Übergang wendet Verlustregel an", () => {
    const sim = imStopp();
    const sold = sim.getState().einsatz.einsatzSold;
    expect(sold).toBeGreaterThan(0);
    sim.vorruecken();
    for (let i = 0; i < 60; i += 1) sim.tick(RUHE, DT);
    expect(sim.getState().einsatz.phase).toBe("uebergang");
    sim.applyDamage(1000);
    sim.tick(RUHE, DT);
    expect(sim.getState().einsatz.phase).toBe("gefallen");
    const stand = sim.heimkehren();
    expect(stand.einsatzSold).toBe(Math.floor(sold / 2));
    expect(stand.gehalten).toBe(1);
  });

  it("zweites vorruecken ändert nichts", () => {
    const sim = imStopp();
    sim.vorruecken();
    sim.tick(RUHE, DT);
    for (let i = 0; i < 30; i += 1) sim.tick(RUHE, DT);
    const vorher = sim.getState();
    expect(vorher.einsatz.phase).toBe("uebergang");

    sim.vorruecken();
    const nachher = sim.getState();
    expect(nachher.einsatz.uebergangRest).toBe(vorher.einsatz.uebergangRest);
    expect(nachher.player.pos).toEqual(vorher.player.pos);
    expect(nachher.abschnitt).toBe(vorher.abschnitt);
    expect(nachher.enemies.map((e) => e.id)).toEqual(
      vorher.enemies.map((e) => e.id),
    );

    for (let i = 0; i < 60; i += 1) {
      sim.tick(RUHE, DT);
      expect(
        sim.getState().ereignisse.some((e) => e.art === "uebergangStart"),
      ).toBe(false);
    }
    expect(sim.getState().abschnitt).toBe(vorher.abschnitt);
  });

  it("nachzügler überleben den Übergang; festgefahrene werden entfernt, dann bricht die Welle", () => {
    const sim = imStopp();
    sim.vorruecken();
    // Außer Reichweite im Niemandsland versteckt.
    sim._setSpielerPos({ x: 0, y: 0, z: 40 });
    const letzte = new Map<number, { x: number; z: number }>();
    const pruefe = (s: Readonly<SimState>): void => {
      for (const e of nachzuegler(s)) {
        expect(e.drinnen, `Nachzügler ${e.id}`).toBe(true);
        const vorher = letzte.get(e.id);
        if (vorher) {
          expect(abstandXZ(e.pos, vorher), `Nachzügler ${e.id}`).toBeLessThan(
            1,
          );
        }
        letzte.set(e.id, { x: e.pos.x, z: e.pos.z });
      }
    };

    let ticks = 0;
    let s = sim.getState();
    while (s.einsatz.phase !== "etappe" && ticks < 31 * 60) {
      sim.tick(RUHE, DT);
      ticks += 1;
      s = sim.getState();
      pruefe(s);
    }
    expect(s.einsatz.phase).toBe("etappe");
    expect(ticks * DT).toBeGreaterThanOrEqual(20);
    expect(ticks * DT).toBeLessThanOrEqual(30 + DT);
    const beimWechsel = nachzuegler(s);
    expect(beimWechsel.length).toBeGreaterThanOrEqual(3);
    for (const e of beimWechsel) {
      expect(e.zustand).not.toBe("tot");
      expect(e.drinnen).toBe(true);
    }
    expect(s.wave.verbleibend).toBe(30);
    // Die Nachzügler zählt das HUD-Feld getrennt (Fix nach der Prüfung).
    expect(s.wave.nachzuegler).toBe(beimWechsel.length);

    // Etappe 2: jeden Wellen-Gegner sofort töten, die Nachzügler leben lassen.
    // Der Spieler steht unerreichbar im Niemandsland: die Nachzügler kommen
    // nicht weiter, der Watchdog plant sie neu und entfernt sie dann (nie nach
    // draußen versetzt, Fix nach der Abschlussprüfung — vorher hing die Etappe
    // hier für immer). Solange einer lebt, bricht die Welle nicht.
    let wellenEnde = false;
    for (let i = 0; i < 300 * 60 && s.einsatz.phase === "etappe"; i += 1) {
      for (const e of s.enemies) {
        if (!e.nachzuegler && e.zustand !== "tot") {
          sim._schadeGegner(e.id, 1e6);
        }
      }
      sim.tick(RUHE, DT);
      s = sim.getState();
      pruefe(s);
      const lebend = nachzuegler(s).filter((e) => e.zustand !== "tot");
      if (s.wave.phase === "gebrochen") {
        expect(lebend).toEqual([]);
      }
      if (s.wave.welle === 4 && s.wave.verbleibend === 0) wellenEnde = true;
    }
    expect(wellenEnde).toBe(true);
    expect(s.player.tot).toBe(false);
    expect(nachzuegler(s).filter((e) => e.zustand !== "tot")).toEqual([]);
    expect(s.einsatz.phase).toBe("stopp");
  });
});
