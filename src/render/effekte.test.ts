import { describe, expect, it } from "vitest";
import {
  stossMuster,
  umfallRichtung,
  umfallTempo,
  kameraStoss,
  kippRichtung,
  muendungslicht,
  pitchMitStoss,
  MUENDUNGSLICHT_MS,
  STOSS_MS,
  STOSS_RAD,
  umfallWinkel,
  UMFALL_MS,
  ZUCK_MAX_M,
  ZUCK_MS,
  zucken,
} from "./effekte";

/** Abtastpunkte von deutlich vor bis deutlich nach dem Verlauf. */
function abtasten(dauer: number): number[] {
  const werte: number[] = [];
  for (let t = -50; t <= dauer * 3; t += 1) {
    werte.push(t);
  }
  return werte;
}

describe("Mündungslicht (HL-03)", () => {
  it("startet bei voller Intensität", () => {
    expect(muendungslicht(0)).toBe(1);
  });

  it("fällt linear: in der Mitte halb", () => {
    expect(muendungslicht(MUENDUNGSLICHT_MS / 2)).toBeCloseTo(0.5);
  });

  it("ist am Ende und danach aus", () => {
    expect(muendungslicht(MUENDUNGSLICHT_MS)).toBe(0);
    expect(muendungslicht(MUENDUNGSLICHT_MS + 500)).toBe(0);
  });

  it("ist vor dem Auslöser aus", () => {
    expect(muendungslicht(-10)).toBe(0);
  });

  it("bleibt immer zwischen 0 und 1", () => {
    for (const t of abtasten(MUENDUNGSLICHT_MS)) {
      const w = muendungslicht(t);
      expect(w).toBeGreaterThanOrEqual(0);
      expect(w).toBeLessThanOrEqual(1);
    }
  });
});

describe("Kamerastoß (HL-03)", () => {
  it("beginnt bei 0", () => {
    expect(kameraStoss(0)).toBe(0);
  });

  it("hat seine Spitze bei rund 30 ms mit STOSS_RAD", () => {
    expect(kameraStoss(30)).toBeCloseTo(STOSS_RAD);
    let spitzeBei = 0;
    let spitze = -1;
    for (let t = 0; t <= STOSS_MS; t += 1) {
      if (kameraStoss(t) > spitze) {
        spitze = kameraStoss(t);
        spitzeBei = t;
      }
    }
    expect(spitzeBei).toBeGreaterThanOrEqual(20);
    expect(spitzeBei).toBeLessThanOrEqual(40);
  });

  it("klingt in der zweiten Hälfte ab", () => {
    const mitte = kameraStoss(STOSS_MS / 2);
    expect(mitte).toBeGreaterThan(0);
    expect(mitte).toBeLessThan(STOSS_RAD);
  });

  it("ist bei STOSS_MS und danach 0", () => {
    expect(kameraStoss(STOSS_MS)).toBe(0);
    expect(kameraStoss(STOSS_MS + 300)).toBe(0);
  });

  it("ist vor dem Auslöser 0", () => {
    expect(kameraStoss(-5)).toBe(0);
  });

  it("ist nie negativ und nie über STOSS_RAD", () => {
    for (const t of abtasten(STOSS_MS)) {
      const w = kameraStoss(t);
      expect(w).toBeGreaterThanOrEqual(0);
      expect(w).toBeLessThanOrEqual(STOSS_RAD + 1e-12);
    }
  });
});

describe("Zucken (HL-03)", () => {
  it("springt sofort auf den vollen Versatz von 0,12 m", () => {
    expect(ZUCK_MAX_M).toBeCloseTo(0.12);
    expect(zucken(0)).toBeCloseTo(ZUCK_MAX_M);
  });

  it("klingt ab: in der Mitte kleiner als am Anfang", () => {
    const mitte = zucken(ZUCK_MS / 2);
    expect(mitte).toBeGreaterThan(0);
    expect(mitte).toBeLessThan(ZUCK_MAX_M);
  });

  it("ist bei ZUCK_MS und danach 0", () => {
    expect(zucken(ZUCK_MS)).toBe(0);
    expect(zucken(ZUCK_MS + 200)).toBe(0);
  });

  it("ist vor dem Auslöser 0", () => {
    expect(zucken(-1)).toBe(0);
  });

  it("fällt monoton und bleibt zwischen 0 und 0,12 m", () => {
    let vorher = Infinity;
    for (let t = 0; t <= ZUCK_MS * 2; t += 1) {
      const w = zucken(t);
      expect(w).toBeGreaterThanOrEqual(0);
      expect(w).toBeLessThanOrEqual(ZUCK_MAX_M);
      expect(w).toBeLessThanOrEqual(vorher);
      vorher = w;
    }
  });
});

describe("Umfallen (HL-03)", () => {
  it("steht zu Beginn aufrecht", () => {
    expect(umfallWinkel(0)).toBe(0);
    expect(umfallWinkel(-20)).toBe(0);
  });

  it("ist in der Mitte schon über die Hälfte gekippt (ease-out)", () => {
    const mitte = umfallWinkel(UMFALL_MS / 2);
    expect(mitte).toBeGreaterThan(Math.PI / 4);
    expect(mitte).toBeLessThan(Math.PI / 2);
  });

  it("liegt bei UMFALL_MS und danach flach (π/2)", () => {
    expect(umfallWinkel(UMFALL_MS)).toBeCloseTo(Math.PI / 2);
    expect(umfallWinkel(UMFALL_MS + 4000)).toBeCloseTo(Math.PI / 2);
  });

  it("steigt monoton und bleibt zwischen 0 und π/2", () => {
    let vorher = -Infinity;
    for (const t of abtasten(UMFALL_MS)) {
      const w = umfallWinkel(t);
      expect(w).toBeGreaterThanOrEqual(0);
      expect(w).toBeLessThanOrEqual(Math.PI / 2 + 1e-12);
      expect(w).toBeGreaterThanOrEqual(vorher);
      vorher = w;
    }
  });
});

describe("Kipprichtung (HL-03)", () => {
  it("nimmt die waagerechte Schussrichtung, normiert", () => {
    const r = kippRichtung(
      { x: 3, y: -2, z: 4 },
      { x: 0, y: 0, z: 0 },
      {
        x: 9,
        y: 0,
        z: 9,
      },
    );
    expect(r.x).toBeCloseTo(0.6);
    expect(r.y).toBe(0);
    expect(r.z).toBeCloseTo(0.8);
  });

  it("fällt ohne Schussrichtung auf „weg von der Kamera“ zurück", () => {
    const r = kippRichtung(null, { x: 0, y: 1.6, z: 0 }, { x: 0, y: 0, z: 5 });
    expect(r.x).toBeCloseTo(0);
    expect(r.y).toBe(0);
    expect(r.z).toBeCloseTo(1);
  });

  it("fällt bei senkrechtem Schuss ebenfalls auf die Kamera zurück", () => {
    const r = kippRichtung(
      { x: 0, y: -1, z: 0 },
      { x: 4, y: 1.6, z: 0 },
      {
        x: 0,
        y: 0,
        z: 0,
      },
    );
    expect(r.x).toBeCloseTo(-1);
    expect(r.z).toBeCloseTo(0);
  });

  it("liefert auch ohne jede Richtung einen gültigen Vektor", () => {
    const r = kippRichtung(null, { x: 1, y: 0, z: 1 }, { x: 1, y: 0, z: 1 });
    expect(Math.hypot(r.x, r.z)).toBeCloseTo(1);
  });
});

describe("pitchMitStoss", () => {
  const MAX = (89 * Math.PI) / 180;
  it("addiert den Stoß, solange das Limit nicht erreicht ist", () => {
    expect(pitchMitStoss(0.2, STOSS_RAD, MAX)).toBeCloseTo(0.2 + STOSS_RAD);
  });
  it("klemmt beim Blick senkrecht nach oben auf das Limit", () => {
    expect(pitchMitStoss(MAX, STOSS_RAD, MAX)).toBe(MAX);
  });
  it("klemmt auch nach unten", () => {
    expect(pitchMitStoss(-MAX, 0, MAX)).toBe(-MAX);
  });
});

describe("Rückstoß-Muster (Spieltest 10.12.)", () => {
  it("streut die Höhe zwischen 0,75 und 1,25 und die Seite um ±0,45", () => {
    expect(stossMuster(0, 0.5)).toEqual({ hoch: 0.75, seit: 0 });
    expect(stossMuster(0.5, 0).hoch).toBeCloseTo(1, 6);
    expect(stossMuster(0.5, 0).seit).toBeCloseTo(-0.45, 6);
    const oben = stossMuster(0.999999, 0.999999);
    expect(oben.hoch).toBeLessThanOrEqual(1.25);
    expect(oben.seit).toBeLessThanOrEqual(0.45);
  });

  it("zwei verschiedene Zufallswerte geben verschiedene Stöße", () => {
    expect(stossMuster(0.1, 0.2)).not.toEqual(stossMuster(0.7, 0.9));
  });
});

describe("Umfallrichtung (Spieltest 10.12.)", () => {
  const weg = { x: 0, y: 0, z: 1 };
  const winkel = (r: { x: number; z: number }): number =>
    (Math.atan2(r.x, r.z) * 180) / Math.PI;

  it("meist weg vom Schützen, höchstens 35° daneben", () => {
    for (const u2 of [0, 0.25, 0.5, 0.75, 0.999]) {
      const r = umfallRichtung(weg, 0.3, u2);
      expect(Math.abs(winkel(r))).toBeLessThanOrEqual(35 + 1e-9);
      expect(Math.hypot(r.x, r.z)).toBeCloseTo(1, 9);
      expect(r.y).toBe(0);
    }
  });

  it("manchmal zur Seite (60° bis 110°, links oder rechts)", () => {
    const links = umfallRichtung(weg, 0.7, 0.1);
    const rechts = umfallRichtung(weg, 0.7, 0.9);
    for (const r of [links, rechts]) {
      expect(Math.abs(winkel(r))).toBeGreaterThanOrEqual(60 - 1e-9);
      expect(Math.abs(winkel(r))).toBeLessThanOrEqual(110 + 1e-9);
    }
    expect(Math.sign(winkel(links))).not.toBe(Math.sign(winkel(rechts)));
  });

  it("selten auf den Schützen zu (150° bis 210°)", () => {
    for (const u2 of [0, 0.5, 0.999]) {
      const w = Math.abs(winkel(umfallRichtung(weg, 0.95, u2)));
      expect(w).toBeGreaterThanOrEqual(150 - 1e-9);
    }
  });

  it("Fallgeschwindigkeit streut zwischen 0,8 und 1,3", () => {
    expect(umfallTempo(0)).toBeCloseTo(0.8, 9);
    expect(umfallTempo(0.999999)).toBeLessThanOrEqual(1.3);
    expect(umfallTempo(0.5)).toBeCloseTo(1.05, 9);
  });
});
