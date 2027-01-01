import { ANGRIFF_UEBER_BRUESTUNG_M } from "../data/wirtschaft";
import { grabenspaten } from "../data/waffen";
import { describe, expect, it } from "vitest";
import {
  abstandZurLinie,
  createBruestung,
  flicke,
  fuelleBruestung,
  istUnterDruck,
  naechstePunktAufLinie,
  schadeSegment,
  segmentAmSpieler,
  type DruckGegner,
} from "./bruestung";
import type { NischeDef } from "./sektor";

const v = (x: number, y: number, z: number) => ({ x, y, z });

function nische(id: string, x: number): NischeDef {
  const krone = 2;
  return {
    id,
    bruestungsLinie: { a: v(x - 3.5, krone, 24.2), b: v(x + 3.5, krone, 24.2) },
    angriffsLinie: { a: v(x - 3.5, 0, 26), b: v(x + 3.5, 0, 26) },
    kroneAussen: { a: v(x - 3.5, krone, 25.4), b: v(x + 3.5, krone, 25.4) },
    kletterPunkt: v(x, 0, 27),
    landePunkt: v(x, 1, 23.7),
    vorKnoten: "",
    grabenKnoten: "",
  };
}
const NISCHEN = [-21, -7, 7, 21].map((x, i) => nische(`nische-${i + 1}`, x));

describe("Brüstung", () => {
  it("createBruestung: vier Segmente à 300, zu, Ids der Nischen; hpFaktor 1,3 → 390", () => {
    const s = createBruestung(NISCHEN, 1);
    expect(s.map((x) => x.id)).toEqual(NISCHEN.map((n) => n.id));
    expect(s.length).toBe(4);
    for (const x of s) {
      expect(x.hp).toBe(300);
      expect(x.maxHp).toBe(300);
      expect(x.offen).toBe(false);
      expect(x.flickZeit).toBe(0);
    }
    expect(createBruestung(NISCHEN, 1.3)[0]!.maxHp).toBeCloseTo(390, 9);
    // Gerundet (Plan): 300 × 1,234 = 370,2 → 370.
    expect(createBruestung(NISCHEN, 1.234)[0]!.maxHp).toBe(370);
  });

  it("segment hat 300 Haltepunkte; ein Toter nimmt 20 pro Sekunde", () => {
    const s = createBruestung(NISCHEN, 1)[0]!;
    for (let i = 0; i < 899; i++) {
      schadeSegment(s, 20 / 60);
    }
    expect(s.offen).toBe(false);
    schadeSegment(s, 20 / 60);
    expect(s.hp).toBeCloseTo(0, 6);
    expect(s.offen).toBe(true);
  });

  it("schadeSegment: hp nie negativ, menge ≤ 0 ändert nichts", () => {
    const s = createBruestung(NISCHEN, 1)[0]!;
    schadeSegment(s, 0);
    schadeSegment(s, -50);
    expect(s.hp).toBe(300);
    schadeSegment(s, 1000);
    expect(s.hp).toBe(0);
    expect(s.offen).toBe(true);
  });

  it("E halten: alle 1,2 s +60, höchstens bis max", () => {
    const s = createBruestung(NISCHEN, 1)[0]!;
    s.hp = 100;
    let summe = 0;
    let lagen = 0;
    const tick = () => {
      const r = flicke(s, 1 / 60, false);
      summe += r;
      if (r > 0) {
        lagen += 1;
      }
    };
    for (let i = 0; i < 71; i++) {
      tick();
    }
    expect(s.hp).toBe(100);
    tick();
    expect(s.hp).toBe(160);
    expect(summe).toBe(60);
    expect(lagen).toBe(1);

    const t = createBruestung(NISCHEN, 1)[0]!;
    t.hp = 280;
    expect(flicke(t, 1.2, false)).toBe(20);
    expect(t.hp).toBe(300);
  });

  it("flicken schließt ein offenes Segment mit der ersten Lage", () => {
    const s = createBruestung(NISCHEN, 1)[0]!;
    schadeSegment(s, 1000);
    expect(s.offen).toBe(true);
    expect(flicke(s, 1.2, false)).toBe(60);
    expect(s.offen).toBe(false);
    expect(s.hp).toBe(60);
  });

  it("unter Druck kein Fortschritt; die Lagen-Uhr fängt danach von vorn an", () => {
    const s = createBruestung(NISCHEN, 1)[0]!;
    s.hp = 100;
    expect(flicke(s, 1.0, false)).toBe(0);
    expect(flicke(s, 1 / 60, true)).toBe(0);
    expect(s.flickZeit).toBe(0);
    expect(flicke(s, 1.19, false)).toBe(0);
    expect(s.hp).toBe(100);
  });

  it("fuelleBruestung: alle Segmente voll, zu, flickZeit 0", () => {
    const seg = createBruestung(NISCHEN, 1);
    schadeSegment(seg[1]!, 1000);
    seg[2]!.flickZeit = 0.7;
    fuelleBruestung(seg);
    for (const s of seg) {
      expect(s.hp).toBe(s.maxHp);
      expect(s.offen).toBe(false);
      expect(s.flickZeit).toBe(0);
    }
  });

  it("abstandZurLinie / segmentAmSpieler: Feuertritt an der Wand 0,35 m → Index; 2,05 m → −1; Spieler über der Krone → −1", () => {
    const l = NISCHEN[1]!.bruestungsLinie;
    expect(abstandZurLinie(v(-7, 1, 23.85), l)).toBeCloseTo(0.35, 9);
    // Geklemmt am Ende der Strecke.
    expect(abstandZurLinie(v(-3.5 + 3, 0, 24.2), l)).toBeCloseTo(3, 9);
    expect(naechstePunktAufLinie(v(0, 5, 20), l)).toEqual(v(-3.5, 2, 24.2));
    expect(segmentAmSpieler(NISCHEN, v(-7, 1, 23.85))).toBe(1);
    expect(segmentAmSpieler(NISCHEN, v(-7, 1, 22.15))).toBe(-1);
    expect(segmentAmSpieler(NISCHEN, v(-7, 2.5, 23.85))).toBe(-1);
    // Abschlussprüfung: von außen (Feld, an der Außenkante) wird nicht geflickt.
    expect(segmentAmSpieler(NISCHEN, v(-7, 0, 25.75))).toBe(-1);
  });

  it("istUnterDruck: Toter an diesem Segment → true; an anderem Segment 5 m weg → false; beliebiger Toter in 4 m → true; Leichen zählen nicht", () => {
    const spieler = v(0, 0, 0);
    const g = (
      x: number,
      nischeIdx: number,
      zustand: DruckGegner["zustand"] = "an_bruestung",
    ): DruckGegner => ({ pos: v(x, 0, 0), zustand, nische: nischeIdx });
    expect(istUnterDruck(1, spieler, [g(30, 1)])).toBe(true);
    expect(istUnterDruck(1, spieler, [g(5, 2)])).toBe(false);
    expect(istUnterDruck(1, spieler, [g(4, 2, "angriff")])).toBe(true);
    expect(istUnterDruck(1, spieler, [g(1, 1, "tot"), g(2, 2, "tot")])).toBe(
      false,
    );
  });

  it("der Spaten reicht mindestens so weit wie der Angriff über die Brüstung", () => {
    expect(grabenspaten.reichweite).toBeGreaterThanOrEqual(
      ANGRIFF_UEBER_BRUESTUNG_M,
    );
  });
});
