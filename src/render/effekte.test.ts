import { describe, expect, it } from "vitest";
import { langgewehrM98, schusswaffen, sturmMp18 } from "../data/waffen";
import {
  bildschirmRuck,
  erzeugeStoss,
  rueckstossFuer,
  RUCK_MS,
  RUCK_RAD,
  SPATEN_SCHWUNG_MS,
  spatenSchwung,
  stossVerlauf,
  summiereStoesse,
  naechsteTaumelStaerke,
  TAUMEL_BLENDE_MS,
  TAUMEL_PERIODE_MS,
  TAUMEL_RAD,
  taumelWinkel,
  umfallRichtung,
  umfallTempo,
  kippRichtung,
  muendungslicht,
  pitchMitStoss,
  MUENDUNGSLICHT_MS,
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

describe("Stoßverlauf (HL-04)", () => {
  const DAUER = 200;

  it("ist 0 bei 0, vor dem Auslöser und ab der Dauer", () => {
    expect(stossVerlauf(0, DAUER)).toBe(0);
    expect(stossVerlauf(-5, DAUER)).toBe(0);
    expect(stossVerlauf(DAUER, DAUER)).toBe(0);
    expect(stossVerlauf(DAUER + 300, DAUER)).toBe(0);
  });

  it("hat seine Spitze 1 bei 20 % der Dauer", () => {
    expect(stossVerlauf(0.2 * DAUER, DAUER)).toBeCloseTo(1);
    let spitze = -1;
    let spitzeBei = 0;
    for (let t = 0; t <= DAUER; t += 1) {
      if (stossVerlauf(t, DAUER) > spitze) {
        spitze = stossVerlauf(t, DAUER);
        spitzeBei = t;
      }
    }
    expect(spitzeBei).toBe(0.2 * DAUER);
  });

  it("klingt danach ab und ist nie < 0 oder > 1", () => {
    const mitte = stossVerlauf(0.6 * DAUER, DAUER);
    expect(mitte).toBeGreaterThan(0);
    expect(mitte).toBeLessThan(1);
    for (const t of abtasten(DAUER)) {
      const w = stossVerlauf(t, DAUER);
      expect(w).toBeGreaterThanOrEqual(0);
      expect(w).toBeLessThanOrEqual(1 + 1e-12);
    }
  });
});

describe("Rückstoß je Waffe (HL-04)", () => {
  it("großes Kaliber stößt stärker: M98-rad > MP-18-rad", () => {
    expect(langgewehrM98.gefuehl.rueckstoss.rad).toBeGreaterThan(
      sturmMp18.gefuehl.rueckstoss.rad,
    );
  });

  it("MP-18-Stoß dauert länger als der Schussabstand (Stöße überlappen)", () => {
    expect(sturmMp18.gefuehl.rueckstoss.dauerMs).toBeGreaterThan(
      60000 / sturmMp18.kadenz,
    );
  });

  it("MP 18 klettert im Dauerfeuer: nach dem 5. Schuss höher als nach dem 1.", () => {
    const g = sturmMp18.gefuehl.rueckstoss;
    const ABSTAND = 133;
    const stoesse = [];
    let nachErstem = 0;
    for (let i = 0; i < 5; i++) {
      stoesse.push(erzeugeStoss(g, i * ABSTAND, 0.5, 0.5));
      // Kurz nach dem Schuss, an der Spitze des neuen Stoßes.
      const spitze = i * ABSTAND + 0.2 * g.dauerMs;
      const pitch = summiereStoesse(stoesse, spitze).pitch;
      if (i === 0) nachErstem = pitch;
      if (i === 4) expect(pitch).toBeGreaterThan(nachErstem);
    }
  });

  it("jede Schusswaffe der Liste findet ihr eigenes Gefühl", () => {
    expect(schusswaffen.length).toBeGreaterThanOrEqual(2);
    for (const w of schusswaffen) {
      expect(rueckstossFuer(w.id)).toBe(w.gefuehl.rueckstoss);
    }
  });

  it("findet die Werte über die Waffen-Id, sonst die des M98", () => {
    expect(rueckstossFuer("sturm-mp-18")).toBe(sturmMp18.gefuehl.rueckstoss);
    expect(rueckstossFuer("langgewehr-m98")).toBe(
      langgewehrM98.gefuehl.rueckstoss,
    );
    expect(rueckstossFuer("gibt-es-nicht")).toBe(
      langgewehrM98.gefuehl.rueckstoss,
    );
  });

  it("streut die Höhe um ± streuung und die Seite um ± seit", () => {
    const g = { rad: 0.1, dauerMs: 100, seit: 0.4, streuung: 0.25 };
    const tief = erzeugeStoss(g, 0, 0, 0);
    expect(tief.rad).toBeCloseTo(0.075);
    expect(tief.seit).toBeCloseTo(-0.4);
    const mitte = erzeugeStoss(g, 0, 0.5, 0.5);
    expect(mitte.rad).toBeCloseTo(0.1);
    expect(mitte.seit).toBeCloseTo(0);
    const hoch = erzeugeStoss(g, 0, 0.999999, 0.999999);
    expect(hoch.rad).toBeLessThanOrEqual(0.125);
    expect(hoch.seit).toBeLessThanOrEqual(0.4);
    expect(erzeugeStoss(g, 7, 0.5, 0.5).dauerMs).toBe(100);
    expect(erzeugeStoss(g, 7, 0.5, 0.5).start).toBe(7);
  });

  it("summiert überlappende Stöße – zwei stoßen höher als einer", () => {
    const g = { rad: 0.05, dauerMs: 200, seit: 0.3, streuung: 0.25 };
    const a = erzeugeStoss(g, 0, 0.5, 0.999);
    const b = erzeugeStoss(g, 30, 0.5, 0.999);
    const einer = summiereStoesse([a], 50);
    const zwei = summiereStoesse([a, b], 50);
    expect(zwei.pitch).toBeGreaterThan(einer.pitch);
    expect(zwei.yaw).toBeGreaterThan(einer.yaw);
    expect(einer.pitch).toBeCloseTo(0.05 * stossVerlauf(50, 200));
  });

  it("ohne Stöße oder nach Ablauf ist alles 0", () => {
    expect(summiereStoesse([], 10)).toEqual({ pitch: 0, yaw: 0 });
    const g = { rad: 0.05, dauerMs: 200, seit: 0.3, streuung: 0.25 };
    const s = erzeugeStoss(g, 0, 0.5, 0.5);
    expect(summiereStoesse([s], 200)).toEqual({ pitch: 0, yaw: 0 });
  });
});

describe("Spatenschwung (HL-04)", () => {
  it("geht von 0 über 1 zurück auf 0", () => {
    expect(spatenSchwung(0)).toBe(0);
    expect(spatenSchwung(-10)).toBe(0);
    expect(spatenSchwung(SPATEN_SCHWUNG_MS)).toBe(0);
    expect(spatenSchwung(SPATEN_SCHWUNG_MS + 100)).toBe(0);
    let spitze = 0;
    for (let t = 0; t <= SPATEN_SCHWUNG_MS; t += 1) {
      spitze = Math.max(spitze, spatenSchwung(t));
    }
    expect(spitze).toBeCloseTo(1, 2);
  });

  it("bleibt zwischen 0 und 1", () => {
    for (const t of abtasten(SPATEN_SCHWUNG_MS)) {
      const w = spatenSchwung(t);
      expect(w).toBeGreaterThanOrEqual(0);
      expect(w).toBeLessThanOrEqual(1 + 1e-12);
    }
  });
});

describe("Bildschirmruck (HL-04)", () => {
  it("ist vor dem Auslöser und ab RUCK_MS 0", () => {
    expect(bildschirmRuck(-1)).toBe(0);
    expect(bildschirmRuck(RUCK_MS)).toBe(0);
    expect(bildschirmRuck(RUCK_MS + 50)).toBe(0);
  });

  it("schlägt kurz aus und klingt ab, nie über RUCK_RAD", () => {
    let spitze = 0;
    for (const t of abtasten(RUCK_MS)) {
      const w = Math.abs(bildschirmRuck(t));
      expect(w).toBeLessThanOrEqual(RUCK_RAD + 1e-12);
      spitze = Math.max(spitze, w);
    }
    expect(spitze).toBeGreaterThan(RUCK_RAD * 0.5);
    // Abklingend: in der zweiten Hälfte kleiner als die Spitze.
    let spaet = 0;
    for (let t = RUCK_MS * 0.6; t < RUCK_MS; t += 1) {
      spaet = Math.max(spaet, Math.abs(bildschirmRuck(t)));
    }
    expect(spaet).toBeLessThan(spitze);
  });
});

describe("Taumeln (HL-04)", () => {
  it("schwingt um ± TAUMEL_RAD", () => {
    expect(taumelWinkel(0)).toBeCloseTo(0);
    expect(taumelWinkel(TAUMEL_PERIODE_MS / 4)).toBeCloseTo(TAUMEL_RAD);
    expect(taumelWinkel((3 * TAUMEL_PERIODE_MS) / 4)).toBeCloseTo(-TAUMEL_RAD);
    for (let t = 0; t < 1000; t += 7) {
      expect(Math.abs(taumelWinkel(t))).toBeLessThanOrEqual(TAUMEL_RAD + 1e-12);
    }
  });
});

describe("Taumel-Überblendung (HL-04)", () => {
  it("blendet linear ein und aus, geklemmt auf 0..1", () => {
    expect(naechsteTaumelStaerke(0, true, TAUMEL_BLENDE_MS / 2)).toBeCloseTo(
      0.5,
    );
    expect(naechsteTaumelStaerke(0.5, true, TAUMEL_BLENDE_MS)).toBe(1);
    expect(naechsteTaumelStaerke(1, false, TAUMEL_BLENDE_MS / 4)).toBeCloseTo(
      0.75,
    );
    expect(naechsteTaumelStaerke(0.2, false, TAUMEL_BLENDE_MS)).toBe(0);
  });

  it("springt nicht: ein Frame ändert die Stärke höchstens um dt/Blende", () => {
    expect(naechsteTaumelStaerke(0, true, 16)).toBeLessThanOrEqual(
      16 / TAUMEL_BLENDE_MS + 1e-12,
    );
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
  const STOSS = 0.05;
  it("addiert den Stoß, solange das Limit nicht erreicht ist", () => {
    expect(pitchMitStoss(0.2, STOSS, MAX)).toBeCloseTo(0.2 + STOSS);
  });
  it("klemmt beim Blick senkrecht nach oben auf das Limit", () => {
    expect(pitchMitStoss(MAX, STOSS, MAX)).toBe(MAX);
  });
  it("klemmt auch nach unten", () => {
    expect(pitchMitStoss(-MAX, 0, MAX)).toBe(-MAX);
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
