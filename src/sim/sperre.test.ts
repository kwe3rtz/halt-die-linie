// #138: Selbst gebaute Sperre im Graben – Platz, Bauen, Schaden.
import { describe, expect, it } from "vitest";
import { createCollisionWorld } from "./collision";
import { spawnEnemy, updateEnemies } from "./enemies";
import { schlurfer } from "../data/gegner";
import {
  abstandZurSperre,
  baueSperre,
  beruehrt,
  createSperrenZustand,
  haltAnSperre,
  schadeSperre,
  sperreNeueEtappe,
  sperrenPlatz,
  sperreWeg,
} from "./sperre";
import {
  SPERRE_BAU_S,
  SPERRE_BREITE_MAX_M,
  SPERRE_HOEHE_M,
  SPERRE_HP,
} from "../data/sperre";

const DT = 1 / 60;

// Ein gerader Graben entlang x: Boden bei y 0, Wände bei z ±1,2.
const graben = createCollisionWorld({
  boxes: [
    { center: { x: 0, y: -0.5, z: 0 }, size: { x: 100, y: 1, z: 100 } },
    { center: { x: 0, y: 1.5, z: 1.7 }, size: { x: 100, y: 3, z: 1 } },
    { center: { x: 0, y: 1.5, z: -1.7 }, size: { x: 100, y: 3, z: 1 } },
  ],
  spawnPoints: [{ x: 0, y: 0, z: 0 }],
});
const FUSS = { x: 0, y: 0, z: 0 };
const NACH_X = Math.PI / 2; // yaw: Blick nach +x, den Graben entlang

function bauFertig(z = createSperrenZustand(2)) {
  const platz = sperrenPlatz(FUSS, NACH_X, graben);
  let fertig = false;
  for (let t = 0; t < SPERRE_BAU_S + 0.1 && !fertig; t += DT) {
    fertig = baueSperre(z, true, true, false, platz, DT);
  }
  return { z, fertig };
}

describe("Sperre im Graben (#138)", () => {
  it("steht quer im Graben vor dem Spieler, von Wand zu Wand", () => {
    const { box, ok } = sperrenPlatz(FUSS, NACH_X, graben);
    expect(ok).toBe(true);
    expect((box.minX + box.maxX) / 2).toBeCloseTo(1.4, 6);
    expect(box.minZ).toBeCloseTo(-1.2, 6);
    expect(box.maxZ).toBeCloseTo(1.2, 6);
    expect(box.maxY - box.minY).toBeCloseTo(SPERRE_HOEHE_M, 6);
  });

  it("im offenen Feld höchstens so breit wie erlaubt", () => {
    const feld = createCollisionWorld({
      boxes: [
        { center: { x: 0, y: -0.5, z: 0 }, size: { x: 100, y: 1, z: 100 } },
      ],
      spawnPoints: [{ x: 0, y: 0, z: 0 }],
    });
    const { box } = sperrenPlatz(FUSS, 0, feld); // Blick nach +z
    expect(box.maxX - box.minX).toBeCloseTo(SPERRE_BREITE_MAX_M, 6);
  });

  it("nicht in eine Wand und nicht auf einen Toten", () => {
    // Blick quer in die Wand: die Mitte läge in der Wand.
    expect(sperrenPlatz(FUSS, 0, graben).ok).toBe(false);
    const toter = { pos: { x: 1.4, y: 0, z: 0.5 }, radius: 0.35 };
    expect(sperrenPlatz(FUSS, NACH_X, graben, [toter]).ok).toBe(false);
  });

  it("baut nach 3 s Halten ohne Bewegung, einmal je Etappe", () => {
    const { z, fertig } = bauFertig();
    expect(fertig).toBe(true);
    expect(z.steht?.hp).toBe(SPERRE_HP);
    expect(z.verfuegbar).toBe(false);
    // Eine zweite in derselben Etappe geht nicht.
    const platz = sperrenPlatz(FUSS, NACH_X, graben);
    for (let t = 0; t < SPERRE_BAU_S + 1; t += DT) {
      expect(baueSperre(z, true, true, false, platz, DT)).toBe(false);
    }
  });

  it("loslassen oder bewegen fängt von vorn an; Etappe 1 nie", () => {
    const z = createSperrenZustand(2);
    const platz = sperrenPlatz(FUSS, NACH_X, graben);
    for (let t = 0; t < 2; t += DT) baueSperre(z, true, true, false, platz, DT);
    expect(z.bau).toBeGreaterThan(1.9);
    expect(z.vorschau).not.toBeNull();
    baueSperre(z, true, true, true, platz, DT); // bewegt
    expect(z.bau).toBe(0);
    for (let t = 0; t < 2; t += DT) baueSperre(z, true, true, false, platz, DT);
    baueSperre(z, false, true, false, platz, DT); // losgelassen
    expect(z.bau).toBe(0);
    expect(z.vorschau).toBeNull();

    const erste = createSperrenZustand(1);
    for (let t = 0; t < SPERRE_BAU_S + 1; t += DT) {
      expect(baueSperre(erste, true, true, false, platz, DT)).toBe(false);
    }
    expect(erste.vorschau).toBeNull();
  });

  it("hält 200 Schaden, dann fällt sie", () => {
    const { z } = bauFertig();
    expect(schadeSperre(z, SPERRE_HP - 1)).toBe(false);
    expect(z.steht?.hp).toBe(1);
    expect(schadeSperre(z, 5)).toBe(true);
    expect(z.steht).toBeNull();
  });

  it("verschwindet am Ende der Etappe, in der nächsten gibt es eine neue", () => {
    const { z } = bauFertig();
    sperreWeg(z);
    expect(z.steht).toBeNull();
    sperreNeueEtappe(z, 3);
    expect(z.verfuegbar).toBe(true);
  });

  it("berühren und Abstand", () => {
    const { z } = bauFertig();
    const box = z.steht!.box;
    expect(beruehrt(box, { x: 0.9, y: 0, z: 0 }, 0.35)).toBe(true);
    expect(beruehrt(box, { x: 0.5, y: 0, z: 0 }, 0.35)).toBe(false);
    expect(abstandZurSperre(box, { x: 0.1, y: 0, z: 0 })).toBeCloseTo(1, 6);
  });
});

describe("Die Toten an der Sperre (#138)", () => {
  function lage() {
    const z = createSperrenZustand(2);
    const platz = sperrenPlatz(FUSS, NACH_X, graben); // Mitte x 1,4
    for (let t = 0; t < SPERRE_BAU_S + 0.1; t += DT) {
      baueSperre(z, true, true, false, platz, DT);
    }
    const e = spawnEnemy(schlurfer, 1, { x: 8, y: 0, z: 0 }, 1, -1);
    e.drinnen = true;
    e.zustand = "im_graben";
    const kontext = {
      nischen: [],
      segmente: [],
      spielerAmSegment: [],
      sperre: z,
    };
    const schritt = () =>
      updateEnemies(
        [e],
        graben,
        { x: -3, y: 0, z: 0 },
        true,
        () => {},
        DT,
        undefined,
        kontext,
      );
    return { z, e, schritt };
  }

  it("ein Toter bleibt hängen und schlägt sie, bis sie fällt; dann geht er weiter", () => {
    const { z, e, schritt } = lage();
    for (let t = 0; t < 8; t += DT) schritt();
    // Steht vor der Sperre (Ostseite x 1,7 + Radius), kommt nicht durch.
    expect(e.pos.x).toBeGreaterThan(1.7);
    expect(z.steht).not.toBeNull();
    expect(z.steht!.hp).toBeLessThan(SPERRE_HP);
    for (let t = 0; t < 15; t += DT) schritt();
    expect(z.steht).toBeNull();
    expect(e.pos.x).toBeLessThan(1.1);
  });

  it("davor läuft er langsamer", () => {
    const frei = spawnEnemy(schlurfer, 2, { x: 3.3, y: 0, z: 0 }, 1, -1);
    frei.drinnen = true;
    frei.zustand = "im_graben";
    const { e, z } = lage();
    e.pos = { x: 3.3, y: 0, z: 0 }; // 1,6 m vor der Ostkante: in der Bremszone
    const ohne = { nischen: [], segmente: [], spielerAmSegment: [] };
    const mit = { ...ohne, sperre: z };
    // Eine Viertelsekunde, beide gleich weit vor der Sperre (Ostkante x 1,7).
    for (let t = 0; t < 0.25; t += DT) {
      updateEnemies(
        [frei],
        graben,
        { x: -3, y: 0, z: 0 },
        true,
        () => {},
        DT,
        undefined,
        ohne,
      );
      updateEnemies(
        [e],
        graben,
        { x: -3, y: 0, z: 0 },
        true,
        () => {},
        DT,
        undefined,
        mit,
      );
    }
    const wegFrei = 3.3 - frei.pos.x;
    const wegMit = 3.3 - e.pos.x;
    expect(wegMit).toBeGreaterThan(0);
    expect(wegMit).toBeLessThan(wegFrei * 0.6);
  });
});

describe("Nachbesserung aus dem Review (#138)", () => {
  const box = {
    minX: 1.1,
    maxX: 1.7,
    minY: 0,
    maxY: 1.2,
    minZ: -1.2,
    maxZ: 1.2,
  };
  const spieler = { x: -3, y: 0, z: 0 };

  it("wer drinsteht, kommt auf der Feindseite heraus und schlägt", () => {
    const h = haltAnSperre(
      box,
      { x: 1.4, y: 0, z: 0 },
      { x: 1.35, y: 0, z: 0 },
      0.35,
      spieler,
    );
    expect(h.schlaegt).toBe(true);
    expect(h.pos.x).toBeCloseTo(1.7 + 0.35, 6);
  });

  it("wer nur die Kante streift, gleitet vorbei", () => {
    // Läuft fast längs (z) an der Ostkante entlang, mit etwas Zug nach Westen.
    const von = { x: 2.06, y: 0, z: 0.5 };
    const nach = { x: 2.04, y: 0, z: 0.6 };
    const h = haltAnSperre(box, von, nach, 0.35, spieler);
    expect(h.schlaegt).toBe(false);
    expect(h.pos.z).toBeCloseTo(0.6, 6);
    expect(h.pos.x).toBeCloseTo(2.06, 6);
  });

  it("wer direkt drauf zuläuft, bleibt stehen und schlägt", () => {
    const h = haltAnSperre(
      box,
      { x: 2.06, y: 0, z: 0 },
      { x: 2.0, y: 0, z: 0.01 },
      0.35,
      spieler,
    );
    expect(h.schlaegt).toBe(true);
    expect(h.pos.x).toBeCloseTo(2.06, 6);
  });

  it("nicht auf Stufen", () => {
    const stufe = createCollisionWorld({
      boxes: [
        { center: { x: 0, y: -0.5, z: 0 }, size: { x: 100, y: 1, z: 100 } },
        { center: { x: 0, y: 1.5, z: 1.7 }, size: { x: 100, y: 3, z: 1 } },
        { center: { x: 0, y: 1.5, z: -1.7 }, size: { x: 100, y: 3, z: 1 } },
        // Eine Stufe (0,4 m) unter dem Nordteil des Platzes.
        { center: { x: 1.4, y: 0.2, z: 0.8 }, size: { x: 2, y: 0.4, z: 0.8 } },
      ],
      spawnPoints: [{ x: 0, y: 0, z: 0 }],
    });
    expect(sperrenPlatz(FUSS, NACH_X, stufe).ok).toBe(false);
  });

  it("nach dem Ende der Etappe keine Sperre mehr angeboten", () => {
    const z = createSperrenZustand(2);
    sperreWeg(z);
    expect(z.verfuegbar).toBe(false);
  });
});
