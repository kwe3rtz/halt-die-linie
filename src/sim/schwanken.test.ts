import { describe, expect, it } from "vitest";
import {
  advanceSchwanken,
  createSchwankenState,
  LANGWAFFE_FAKTOR,
  NACHZITTERN_S,
  type SchwankenEingabe,
  type SchwankenState,
} from "./schwanken";
import { createAusdauer, type AusdauerState } from "./ausdauer";
import { createRng } from "./rng";

const DT = 1 / 60;

function eingabe(
  ausdauer: AusdauerState,
  e: Partial<SchwankenEingabe> = {},
): SchwankenEingabe {
  return {
    zielt: true,
    zielAnteil: 1,
    luftTaste: false,
    sprintet: false,
    gewichtKg: 4.1,
    daempfung: 1,
    ausdauer,
    ...e,
  };
}

/** Größter Ausschlag (rad) über `sekunden`, nach `vorlauf` Sekunden. */
function ausschlag(
  s: SchwankenState,
  e: SchwankenEingabe,
  sekunden: number,
  rng = createRng(7),
): number {
  let max = 0;
  for (let t = 0; t < sekunden - 1e-9; t += DT) {
    advanceSchwanken(s, e, DT, rng);
    max = Math.max(max, Math.hypot(s.yaw, s.pitch));
  }
  return max;
}

describe("schwanken (HL-46): Zielpunkt", () => {
  it("schwankt beim Zielen, aus der Hüfte nicht", () => {
    const a = createAusdauer();
    expect(ausschlag(createSchwankenState(), eingabe(a), 6)).toBeGreaterThan(
      0.001,
    );
    const huefte = createSchwankenState();
    expect(
      ausschlag(huefte, eingabe(a, { zielt: false, zielAnteil: 0 }), 6),
    ).toBe(0);
  });

  it("ist deterministisch bei gleichem Rng-Seed", () => {
    const a = createAusdauer();
    const s1 = createSchwankenState();
    const s2 = createSchwankenState();
    ausschlag(s1, eingabe(a), 3, createRng(5));
    ausschlag(s2, eingabe(a), 3, createRng(5));
    expect(s1.yaw).toBe(s2.yaw);
    expect(s1.pitch).toBe(s2.pitch);
  });

  it("zieht keine Zufallszahl, solange nicht gezielt wird", () => {
    const a = createAusdauer();
    const rng = createRng(3);
    const erste = createRng(3).next();
    advanceSchwanken(
      createSchwankenState(),
      eingabe(a, { zielt: false, zielAnteil: 0 }),
      DT,
      rng,
    );
    expect(rng.next()).toBe(erste);
  });

  it("schwankt mehr mit wenig Ausdauer, nach dem Sprint und mit schwerer Waffe", () => {
    const voll = createAusdauer();
    const normal = ausschlag(createSchwankenState(), eingabe(voll), 8);
    const leer = { anteil: 0.1, erschoepft: false };
    expect(ausschlag(createSchwankenState(), eingabe(leer), 8)).toBeGreaterThan(
      normal * 1.3,
    );
    expect(
      ausschlag(createSchwankenState(), eingabe(voll, { gewichtKg: 15.9 }), 8),
    ).toBeGreaterThan(normal * 1.3);
    // Nach dem Sprint: erst Sprint-Tick, dann Zielen.
    const nach = createSchwankenState();
    advanceSchwanken(
      nach,
      eingabe(voll, { sprintet: true, zielt: false, zielAnteil: 0 }),
      DT,
      createRng(7),
    );
    expect(ausschlag(nach, eingabe(voll), 1.5)).toBeGreaterThan(
      ausschlag(createSchwankenState(), eingabe(voll), 1.5) * 1.2,
    );
  });

  it("das Ausdauer-Upgrade dämpft das Schwanken", () => {
    const a = createAusdauer();
    const ohne = ausschlag(createSchwankenState(), eingabe(a), 8);
    const mit = ausschlag(
      createSchwankenState(),
      eingabe(a, { daempfung: 0.7 }),
      8,
    );
    expect(mit).toBeLessThan(ohne * 0.85);
  });
});

describe("schwanken: weich (Rückmeldung 21.12.)", () => {
  it("springt von Tick zu Tick höchstens winzig (kein Zittern)", () => {
    const a = createAusdauer();
    const s = createSchwankenState();
    const rng = createRng(11);
    let letzt = 0;
    let maxSchritt = 0;
    let maxAusschlag = 0;
    for (let i = 0; i < 60 * 30; i++) {
      advanceSchwanken(s, eingabe(a), DT, rng);
      if (i > 0) maxSchritt = Math.max(maxSchritt, Math.abs(s.yaw - letzt));
      letzt = s.yaw;
      maxAusschlag = Math.max(maxAusschlag, Math.abs(s.yaw));
    }
    // Höchstens 3,5 % des Ausschlags je Tick (die Atmung allein macht ≈ 3 %, das alte Zufallsrauschen allein ≈ 8 %).
    expect(maxSchritt).toBeLessThan(maxAusschlag * 0.035);
  });
});

describe("schwanken: Langwaffe (Rückmeldung 22.12.)", () => {
  it("Langwaffe schwankt etwa ×1,5 gegenüber der Pistole", () => {
    const a = createAusdauer();
    const pistole = ausschlag(
      createSchwankenState(),
      eingabe(a, { gewichtKg: 0.9 }),
      20,
    );
    const lang = ausschlag(
      createSchwankenState(),
      eingabe(a, { gewichtKg: 0.9, waffenFaktor: LANGWAFFE_FAKTOR }),
      20,
    );
    expect(lang / pistole).toBeCloseTo(LANGWAFFE_FAKTOR, 5);
  });
});

describe("ruhig zielen (HL-65)", () => {
  const RUHIG = { luftTaste: true };

  /** Zielt eine Sekunde ein, damit das Schwanken läuft. */
  function eingezielt(a: AusdauerState = createAusdauer()) {
    const s = createSchwankenState();
    const rng = createRng(7);
    for (let i = 0; i < 60; i++) advanceSchwanken(s, eingabe(a), DT, rng);
    return { a, s, rng };
  }

  function ticks(
    s: SchwankenState,
    e: SchwankenEingabe,
    n: number,
    rng = createRng(1),
  ) {
    for (let i = 0; i < n; i++) advanceSchwanken(s, e, DT, rng);
  }

  it("Schwanken ganz weg und Zoom voll, ohne Zeitgrenze", () => {
    const { a, s, rng } = eingezielt();
    ticks(s, eingabe(a, RUHIG), 13, rng);
    expect(s.genau).toBe(1);
    for (let i = 0; i < 60 * 20; i++) {
      advanceSchwanken(s, eingabe(a, RUHIG), DT, rng);
      expect(s.luft).toBe(true);
      expect(Math.hypot(s.yaw, s.pitch)).toBe(0);
    }
  });

  it("weich hinein und in 0,2 s zurück, ohne Sprung des Zielpunkts", () => {
    const { a, s, rng } = eingezielt();
    let groesster = 0;
    const lauf = (e: SchwankenEingabe, n: number) => {
      for (let i = 0; i < n; i++) {
        const { yaw, pitch } = s;
        advanceSchwanken(s, e, DT, rng);
        groesster = Math.max(
          groesster,
          Math.hypot(s.yaw - yaw, s.pitch - pitch),
        );
      }
    };
    lauf(eingabe(a, RUHIG), 6);
    expect(s.genau).toBeCloseTo(0.5, 5);
    lauf(eingabe(a, RUHIG), 30);
    lauf(eingabe(a), 6);
    expect(s.luft).toBe(false);
    expect(s.genau).toBeCloseTo(0.5, 5);
    lauf(eingabe(a), 7);
    expect(s.genau).toBe(0);
    expect(s.nachzittern).toBe(0);
    // Ausschlag bis ≈ 0,005 rad; ein Sprung wäre auf einmal so groß.
    expect(groesster).toBeLessThan(0.001);
  });

  it("leer: endet mit Nachzittern und bleibt aus, bis die Taste los war", () => {
    const { s, rng, a } = eingezielt({ anteil: 0.5, erschoepft: false });
    ticks(s, eingabe(a, RUHIG), 20, rng);
    a.anteil = 0;
    a.erschoepft = true;
    advanceSchwanken(s, eingabe(a, RUHIG), DT, rng);
    expect(s.luft).toBe(false);
    expect(s.nachzittern).toBeCloseTo(NACHZITTERN_S, 5);
    // Der Zielpunkt springt auch hier nicht weg.
    expect(Math.hypot(s.yaw, s.pitch)).toBeLessThan(0.001);
    // Wieder voll, Taste noch gehalten: bleibt aus.
    a.anteil = 1;
    a.erschoepft = false;
    ticks(s, eingabe(a, RUHIG), 120, rng);
    expect(s.luft).toBe(false);
    expect(s.genau).toBe(0);
    advanceSchwanken(s, eingabe(a), DT, rng);
    advanceSchwanken(s, eingabe(a, RUHIG), DT, rng);
    expect(s.luft).toBe(true);
  });

  it("Nachzittern schwankt stärker als normal", () => {
    const a = createAusdauer();
    const normal = createSchwankenState();
    const zittert = createSchwankenState();
    zittert.nachzittern = NACHZITTERN_S;
    expect(ausschlag(zittert, eingabe(a), 0.5)).toBeGreaterThan(
      ausschlag(normal, eingabe(a), 0.5) * 1.3,
    );
  });

  it("beginnt nicht erschöpft oder fast leer, auch nicht später von selbst", () => {
    for (const a of [
      { anteil: 0.02, erschoepft: false },
      { anteil: 0.2, erschoepft: true },
    ]) {
      const { s, rng } = eingezielt(a);
      ticks(s, eingabe(a, RUHIG), 5, rng);
      expect(s.luft).toBe(false);
      expect(s.nachzittern).toBe(0);
      a.anteil = 1;
      a.erschoepft = false;
      ticks(s, eingabe(a, RUHIG), 5, rng);
      expect(s.luft).toBe(false);
    }
  });

  it("Taste schon vor dem Zielen gehalten: greift sofort", () => {
    const a = createAusdauer();
    const s = createSchwankenState();
    const huefte = { ...RUHIG, zielt: false, zielAnteil: 0 };
    ticks(s, eingabe(a, { ...huefte, sprintet: true }), 30);
    expect(s.luft).toBe(false);
    expect(s.genau).toBe(0);
    ticks(s, eingabe(a, RUHIG), 1);
    expect(s.luft).toBe(true);
    // Zielen vorbei: endet ohne Nachzittern.
    ticks(s, eingabe(a, huefte), 1);
    expect(s.luft).toBe(false);
    expect(s.nachzittern).toBe(0);
  });
});
