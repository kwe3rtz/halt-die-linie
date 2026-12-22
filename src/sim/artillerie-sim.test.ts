// #137: Artilleriefeuer in der echten Sim – E am Feldtelefon, Sold, Wirkung.
import { describe, expect, it } from "vitest";
import { abschnitt, sektorGreybox } from "../data/sektor";
import {
  ARTILLERIE_GRANATEN,
  ARTILLERIE_PREIS,
  ARTILLERIE_TAKT_S,
  ARTILLERIE_VORLAUF_S,
} from "../data/artillerie";
import { createSim, type InputCommand, type Sim } from "./index";

const DT = 1 / 60;

function cmd(interact = false): InputCommand {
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

/** Am Feldtelefon, draußen eine Gruppe Schlurfer und ein Brocken. */
function amTelefon(): Sim {
  const s = createSim(1, sektorGreybox, {
    waves: false,
    abschnitt,
    enemies: [
      { defId: "schlurfer", pos: { x: 0, y: 0, z: 45 } },
      { defId: "schlurfer", pos: { x: 1, y: 0, z: 45.5 } },
      { defId: "laeufer", pos: { x: -1, y: 0, z: 44.5 } },
      { defId: "brocken", pos: { x: 0.5, y: 0, z: 46 } },
    ],
  });
  const t = abschnitt.feldtelefon;
  s._setSpielerPos({ x: t.x, y: t.y, z: t.z + 0.4 });
  for (let i = 0; i < 10; i++) s.tick(cmd(), DT);
  return s;
}

function druckeE(s: Sim) {
  s.tick(cmd(true), DT);
  s.tick(cmd(), DT);
}

const sekunden = (s: Sim, t: number) => {
  const art: string[] = [];
  for (let x = 0; x < t; x += DT) {
    s.tick(cmd(), DT);
    for (const e of s.getState().ereignisse) art.push(e.art);
  }
  return art;
};

describe("Artilleriefeuer in der Sim (#137)", () => {
  it("am Telefon in Reichweite; ohne Sold passiert nichts", () => {
    const s = amTelefon();
    const a = s.getState().artillerie;
    expect(a.inReichweite).toBe(true);
    expect(a.verfuegbar).toBe(true);
    expect(a.preis).toBe(ARTILLERIE_PREIS);
    druckeE(s);
    expect(s.getState().artillerie.laeuft).toBe(false);
    expect(s.getState().artillerie.verfuegbar).toBe(true);
  });

  it("E kostet den Sold, nach dem Vorlauf fallen sechs Granaten im Vorfeld", () => {
    const s = amTelefon();
    s._gibEinsatzSold(ARTILLERIE_PREIS + 20);
    const vorher = s.getState().einsatz.einsatzSold;
    druckeE(s);
    const st = s.getState();
    expect(st.einsatz.einsatzSold).toBe(vorher - ARTILLERIE_PREIS);
    expect(st.artillerie.laeuft).toBe(true);
    expect(st.artillerie.verfuegbar).toBe(false);

    const arten = sekunden(
      s,
      ARTILLERIE_VORLAUF_S + ARTILLERIE_GRANATEN * ARTILLERIE_TAKT_S + 0.2,
    );
    expect(arten.filter((a) => a === "einschlag")).toHaveLength(
      ARTILLERIE_GRANATEN,
    );
    expect(s.getState().artillerie.laeuft).toBe(false);
    // Die Gruppe ist weg: Schlurfer und Läufer tot, der Brocken nach zwei
    // Treffern (2 × 60 %) auch.
    const lebend = s.getState().enemies.filter((e) => e.zustand !== "tot");
    expect(lebend).toHaveLength(0);
    // Kill-Sold kam dazu (wie beim Draht).
    expect(s.getState().einsatz.einsatzSold).toBeGreaterThan(
      vorher - ARTILLERIE_PREIS,
    );
  });

  it("nur einmal je Etappe", () => {
    const s = amTelefon();
    s._gibEinsatzSold(ARTILLERIE_PREIS * 3);
    druckeE(s);
    sekunden(s, ARTILLERIE_VORLAUF_S + 3);
    const sold = s.getState().einsatz.einsatzSold;
    druckeE(s);
    expect(s.getState().einsatz.einsatzSold).toBe(sold);
    expect(s.getState().artillerie.laeuft).toBe(false);
  });

  it("weg vom Telefon: E ruft nicht an", () => {
    const s = amTelefon();
    s._gibEinsatzSold(ARTILLERIE_PREIS);
    const t = abschnitt.feldtelefon;
    s._setSpielerPos({ x: t.x + 6, y: t.y, z: t.z + 0.4 });
    s.tick(cmd(), DT);
    expect(s.getState().artillerie.inReichweite).toBe(false);
    druckeE(s);
    expect(s.getState().artillerie.laeuft).toBe(false);
  });

  it("bricht eine Granate die Welle, bleibt kein Einschlag im Stopp stehen", () => {
    const s = createSim(1, sektorGreybox, {
      waves: true,
      abschnitt,
      enemies: [{ defId: "schlurfer", pos: { x: 0, y: 0, z: 45 } }],
    });
    const t = abschnitt.feldtelefon;
    s._setSpielerPos({ x: t.x, y: t.y, z: t.z + 0.4 });
    s._gibEinsatzSold(ARTILLERIE_PREIS);
    s.tick(cmd(), DT);
    druckeE(s);
    // Erst einschlagen lassen, dann bricht die Welle (wie beim letzten Toten).
    for (
      let i = 0;
      i < 600 && s.getState().artillerie.einschlaege.length === 0;
      i++
    ) {
      s.tick(cmd(), DT);
    }
    expect(s.getState().artillerie.einschlaege.length).toBeGreaterThan(0);
    s._brichWelle();
    for (let i = 0; i < 600 && s.getState().einsatz.phase === "etappe"; i++) {
      s.tick(cmd(), DT);
    }
    expect(s.getState().einsatz.phase).toBe("stopp");
    expect(s.getState().artillerie.einschlaege).toHaveLength(0);
    expect(s.getState().artillerie.laeuft).toBe(false);
  });

  it("Brocken lassen auch durch Granaten mit 5 % etwas fallen (§10)", () => {
    const s = amTelefon();
    s._gibEinsatzSold(ARTILLERIE_PREIS);
    druckeE(s);
    for (let i = 0; i < 100; i += 1) {
      s.spawnEnemy("brocken", { x: (i % 5) * 0.5, y: 0, z: 46 }, 2);
      const e = s.getState().enemies.at(-1)!;
      s._schadeGegner(e.id, e.hp - 1);
    }
    const vorher = s.getState().fundstellen.length;
    sekunden(s, ARTILLERIE_VORLAUF_S + 0.1);
    const beute = s.getState().fundstellen.length - vorher;
    expect(beute).toBeGreaterThan(0);
    expect(beute).toBeLessThan(20);
  });
});
