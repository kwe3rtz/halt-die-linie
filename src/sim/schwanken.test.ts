import { describe, expect, it } from "vitest";
import {
  advanceSchwanken,
  createSchwankenState,
  schwankenVerbrauch,
  LANGWAFFE_FAKTOR,
  LUFT_MAX_S,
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
    genauTaste: false,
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

describe("luft anhalten (HL-46)", () => {
  /** Zielt eine Sekunde ein, damit das Schwanken läuft. */
  function eingezielt() {
    const a = createAusdauer();
    const s = createSchwankenState();
    const rng = createRng(7);
    for (let i = 0; i < 60; i++) advanceSchwanken(s, eingabe(a), DT, rng);
    return { a, s, rng };
  }

  it("schwankt beim Luftanhalten fast nicht mehr", () => {
    const { a, s, rng } = eingezielt();
    const normal = ausschlag(createSchwankenState(), eingabe(a), 6);
    advanceSchwanken(s, eingabe(a, { luftTaste: true }), DT, rng);
    expect(s.luft).toBe(true);
    let max = 0;
    for (let t = 0; t < 2; t += DT) {
      advanceSchwanken(s, eingabe(a, { luftTaste: true }), DT, rng);
      max = Math.max(max, Math.hypot(s.yaw, s.pitch));
    }
    expect(max).toBeLessThan(normal * 0.15);
  });

  it("verbraucht Ausdauer, solange die Luft angehalten wird", () => {
    const { s } = eingezielt();
    expect(schwankenVerbrauch(s)).toBe(0);
    advanceSchwanken(
      s,
      eingabe(createAusdauer(), { luftTaste: true }),
      DT,
      createRng(1),
    );
    expect(schwankenVerbrauch(s)).toBeGreaterThan(0);
  });

  it("endet nach der Höchstdauer, danach Nachzittern und keine neue Luft", () => {
    const { a, s, rng } = eingezielt();
    for (let t = 0; t < LUFT_MAX_S + 0.2; t += DT) {
      advanceSchwanken(s, eingabe(a, { luftTaste: true }), DT, rng);
    }
    expect(s.luft).toBe(false);
    expect(s.nachzittern).toBeGreaterThan(0);
    // Taste loslassen und gleich wieder drücken: im Nachzittern keine Luft.
    advanceSchwanken(s, eingabe(a), DT, rng);
    advanceSchwanken(s, eingabe(a, { luftTaste: true }), DT, rng);
    expect(s.luft).toBe(false);
    // Nach dem Nachzittern geht es wieder.
    for (let t = 0; t < NACHZITTERN_S + 0.1; t += DT) {
      advanceSchwanken(s, eingabe(a), DT, rng);
    }
    advanceSchwanken(s, eingabe(a, { luftTaste: true }), DT, rng);
    expect(s.luft).toBe(true);
  });

  it("Nachzittern schwankt stärker als normal", () => {
    const { a, s, rng } = eingezielt();
    const normal = ausschlag(createSchwankenState(), eingabe(a), 6);
    for (let t = 0; t < LUFT_MAX_S + 0.1; t += DT) {
      advanceSchwanken(s, eingabe(a, { luftTaste: true }), DT, rng);
    }
    expect(ausschlag(s, eingabe(a), 0.5, rng)).toBeGreaterThan(normal * 0.9);
  });

  it("endet bei leerer Ausdauer", () => {
    const { s, rng } = eingezielt();
    const a: AusdauerState = { anteil: 0.5, erschoepft: false };
    advanceSchwanken(s, eingabe(a, { luftTaste: true }), DT, rng);
    expect(s.luft).toBe(true);
    a.anteil = 0;
    a.erschoepft = true;
    advanceSchwanken(s, eingabe(a, { luftTaste: true }), DT, rng);
    expect(s.luft).toBe(false);
  });

  it("fängt nicht an, wenn die Ausdauer fast leer oder erschöpft ist", () => {
    const { s, rng } = eingezielt();
    advanceSchwanken(
      s,
      eingabe({ anteil: 0.02, erschoepft: false }, { luftTaste: true }),
      DT,
      rng,
    );
    expect(s.luft).toBe(false);
  });

  it("Loslassen oder Aufhören mit Zielen beendet sie ohne Nachzittern", () => {
    const { a, s, rng } = eingezielt();
    advanceSchwanken(s, eingabe(a, { luftTaste: true }), DT, rng);
    advanceSchwanken(s, eingabe(a), DT, rng);
    expect(s.luft).toBe(false);
    expect(s.nachzittern).toBe(0);
    advanceSchwanken(s, eingabe(a, { luftTaste: true }), DT, rng);
    expect(s.luft).toBe(true);
    advanceSchwanken(
      s,
      eingabe(a, { luftTaste: true, zielt: false, zielAnteil: 0 }),
      DT,
      rng,
    );
    expect(s.luft).toBe(false);
  });

  it("Sprint beendet die Luft", () => {
    const { a, s, rng } = eingezielt();
    advanceSchwanken(s, eingabe(a, { luftTaste: true }), DT, rng);
    advanceSchwanken(
      s,
      eingabe(a, { luftTaste: true, sprintet: true }),
      DT,
      rng,
    );
    expect(s.luft).toBe(false);
  });
});

describe("genauer hinschauen (HL-46)", () => {
  it("zoomt weich ein, kostet laufend Ausdauer und blendet wieder aus", () => {
    const a = createAusdauer();
    const s = createSchwankenState();
    const rng = createRng(2);
    for (let i = 0; i < 30; i++) {
      advanceSchwanken(s, eingabe(a, { genauTaste: true }), DT, rng);
    }
    expect(s.genau).toBe(1);
    expect(schwankenVerbrauch(s)).toBeGreaterThan(0);
    for (let i = 0; i < 30; i++) {
      advanceSchwanken(s, eingabe(a), DT, rng);
    }
    expect(s.genau).toBe(0);
    expect(schwankenVerbrauch(s)).toBe(0);
  });

  it("endet bei leerer Ausdauer", () => {
    const s = createSchwankenState();
    const rng = createRng(2);
    const a: AusdauerState = { anteil: 0.5, erschoepft: false };
    for (let i = 0; i < 30; i++) {
      advanceSchwanken(s, eingabe(a, { genauTaste: true }), DT, rng);
    }
    a.anteil = 0;
    a.erschoepft = true;
    advanceSchwanken(s, eingabe(a, { genauTaste: true }), DT, rng);
    expect(schwankenVerbrauch(s)).toBe(0);
    for (let i = 0; i < 30; i++) {
      advanceSchwanken(s, eingabe(a, { genauTaste: true }), DT, rng);
    }
    expect(s.genau).toBe(0);
  });

  it("geht nur beim Zielen", () => {
    const a = createAusdauer();
    const s = createSchwankenState();
    advanceSchwanken(
      s,
      eingabe(a, { genauTaste: true, zielt: false, zielAnteil: 0 }),
      DT,
      createRng(1),
    );
    expect(schwankenVerbrauch(s)).toBe(0);
    expect(s.genau).toBe(0);
  });
});
