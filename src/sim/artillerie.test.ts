// #137: Artilleriefeuer – anfordern, Ziele im Vorfeld, Wirkung.
import { describe, expect, it } from "vitest";
import { abschnitt } from "../data/sektor";
import { brocken, laeufer, schlurfer } from "../data/gegner";
import {
  ARTILLERIE_GRANATEN,
  ARTILLERIE_MINDEST_M,
  ARTILLERIE_PREIS,
  ARTILLERIE_RADIUS_M,
  ARTILLERIE_TAKT_S,
  ARTILLERIE_VORLAUF_S,
  EINSCHLAG_SICHTBAR_S,
} from "../data/artillerie";
import { spawnEnemy } from "./enemies";
import { createRng } from "./rng";
import {
  artillerieNeueEtappe,
  artillerieTick,
  artillerieWeg,
  createArtillerie,
  fordereArtillerieAn,
  granatenSchaden,
  imVorfeld,
  waehleEinschlag,
} from "./artillerie";

const DT = 1 / 60;
const nischen = abschnitt.nischen;
// Spieler im Laufgang, Brüstung bei z 24,2 (Feldseite +z).
const SPIELER = { x: 0, y: -2.5, z: 18.2 };
const feld = (x: number, z: number) => ({ x, y: 0, z });

describe("Artilleriefeuer (#137) – Anruf", () => {
  it("kostet den Preis und geht nur einmal je Etappe", () => {
    const z = createArtillerie();
    expect(fordereArtillerieAn(z, 500)).toBeNull(); // vor der ersten Etappe
    artillerieNeueEtappe(z);
    expect(fordereArtillerieAn(z, 500)).toBe(500 - ARTILLERIE_PREIS);
    expect(z.offen).toBe(ARTILLERIE_GRANATEN);
    expect(fordereArtillerieAn(z, 500)).toBeNull();
    artillerieNeueEtappe(z);
    expect(fordereArtillerieAn(z, 500)).not.toBeNull();
  });

  it("geht nicht mit zu wenig Sold und verbraucht dann nichts", () => {
    const z = createArtillerie();
    artillerieNeueEtappe(z);
    expect(fordereArtillerieAn(z, ARTILLERIE_PREIS - 1)).toBeNull();
    expect(z.verfuegbar).toBe(true);
    expect(fordereArtillerieAn(z, ARTILLERIE_PREIS)).toBe(0);
  });

  it("erste Granate nach dem Vorlauf, danach im Takt, alle sechs", () => {
    const z = createArtillerie();
    artillerieNeueEtappe(z);
    fordereArtillerieAn(z, 999);
    const zeiten: number[] = [];
    let t = 0;
    for (let i = 0; i < 60 * 10; i += 1) {
      t += DT;
      const neu = artillerieTick(z, DT, () => feld(0, 40));
      for (let k = 0; k < neu.length; k += 1) zeiten.push(t);
    }
    expect(zeiten).toHaveLength(ARTILLERIE_GRANATEN);
    expect(zeiten[0]).toBeCloseTo(ARTILLERIE_VORLAUF_S, 1);
    expect(zeiten[1]! - zeiten[0]!).toBeCloseTo(ARTILLERIE_TAKT_S, 1);
    expect(z.offen).toBe(0);
  });

  it("Einschläge verblassen; Etappe vorbei lässt den Rest ausfallen", () => {
    const z = createArtillerie();
    artillerieNeueEtappe(z);
    fordereArtillerieAn(z, 999);
    artillerieTick(z, ARTILLERIE_VORLAUF_S, () => feld(0, 40));
    expect(z.einschlaege).toHaveLength(1);
    artillerieWeg(z);
    expect(artillerieTick(z, EINSCHLAG_SICHTBAR_S, () => feld(0, 40))).toEqual(
      [],
    );
    expect(z.einschlaege).toHaveLength(0);
    expect(z.offen).toBe(0);
  });
});

describe("Artilleriefeuer (#137) – Vorfeld", () => {
  it("nie näher als der Mindestabstand an der Brüstung", () => {
    const N2 = {
      x: nischen[1]!.kletterPunkt.x,
      z: nischen[1]!.bruestungsLinie.a.z,
    };
    expect(
      imVorfeld(
        feld(N2.x, N2.z + ARTILLERIE_MINDEST_M + 0.5),
        nischen,
        SPIELER,
      ),
    ).toBe(true);
    expect(
      imVorfeld(
        feld(N2.x, N2.z + ARTILLERIE_MINDEST_M - 0.5),
        nischen,
        SPIELER,
      ),
    ).toBe(false);
  });

  it("nie im Graben oder dahinter", () => {
    expect(imVorfeld(feld(-7, 18.2), nischen, feld(-7, 60))).toBe(false);
    expect(imVorfeld(feld(-7, 5), nischen, feld(-7, 60))).toBe(false);
  });

  it("nie näher als der Mindestabstand am Spieler, auch draußen", () => {
    const draussenSpieler = feld(0, 45);
    expect(imVorfeld(feld(0, 40), nischen, draussenSpieler)).toBe(false);
    expect(imVorfeld(feld(0, 55), nischen, draussenSpieler)).toBe(true);
  });
});

describe("Artilleriefeuer (#137) – Ziel und Wirkung", () => {
  it("zielt auf die dichteste Gruppe draußen", () => {
    const einzel = spawnEnemy(schlurfer, 1, feld(-20, 40));
    const gruppe = [2, 3, 4].map((i) =>
      spawnEnemy(schlurfer, i, feld(15 + i * 0.5, 45)),
    );
    const p = waehleEinschlag(
      [einzel, ...gruppe],
      nischen,
      SPIELER,
      abschnitt.spawnPunkte,
      createRng(7),
    );
    expect(p).not.toBeNull();
    expect(Math.hypot(p!.x - 16.5, p!.z - 45)).toBeLessThan(3);
  });

  it("Tote zu nah an der Brüstung oder im Graben sind kein Ziel", () => {
    const nah = spawnEnemy(schlurfer, 1, feld(-7, 27));
    const drin = spawnEnemy(schlurfer, 2, { x: 7, y: -2.5, z: 20 });
    drin.drinnen = true;
    const p = waehleEinschlag(
      [nah, drin],
      nischen,
      SPIELER,
      abschnitt.spawnPunkte,
      createRng(3),
    );
    // Ersatz: am Anmarsch (z 61,5), weit weg von beiden.
    expect(p).not.toBeNull();
    expect(p!.z).toBeGreaterThan(55);
  });

  it("tötet Schlurfer und Läufer im Radius, Brocken verlieren 60 %", () => {
    const s = spawnEnemy(schlurfer, 1, feld(0, 40));
    const l = spawnEnemy(laeufer, 2, feld(ARTILLERIE_RADIUS_M - 0.5, 40));
    const b = spawnEnemy(brocken, 3, feld(0, 42));
    const weit = spawnEnemy(schlurfer, 4, feld(ARTILLERIE_RADIUS_M + 0.5, 40));
    const drin = spawnEnemy(schlurfer, 5, feld(1, 40));
    drin.drinnen = true;
    const t = granatenSchaden([s, l, b, weit, drin], feld(0, 40));
    const nach = new Map(t.map((x) => [x.gegner.id, x.menge]));
    expect(nach.get(1)).toBe(s.hp);
    expect(nach.get(2)).toBe(l.hp);
    expect(nach.get(3)).toBeCloseTo(b.maxHp * 0.6);
    expect(nach.has(4)).toBe(false);
    expect(nach.has(5)).toBe(false);
  });

  it("gleicher Seed, gleicher Einschlag", () => {
    const g = [spawnEnemy(schlurfer, 1, feld(3, 40))];
    const a = waehleEinschlag(
      g,
      nischen,
      SPIELER,
      abschnitt.spawnPunkte,
      createRng(11),
    );
    const b = waehleEinschlag(
      g,
      nischen,
      SPIELER,
      abschnitt.spawnPunkte,
      createRng(11),
    );
    expect(a).toEqual(b);
  });
});
