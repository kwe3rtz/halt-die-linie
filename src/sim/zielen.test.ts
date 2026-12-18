import { describe, expect, it } from "vitest";
import {
  ZIEL_STREUUNG,
  ZIEL_TEMPO,
  createZielState,
  blendeZielen,
  kannZielen,
  sichtfeldMinus,
  streuKegel,
  tempoMitZielen,
  aktualisiereZielen,
} from "./zielen";

const frei = { kann: true, abbruch: false };

describe("Zielen (HL-39)", () => {
  it("Halten: gedrückt = Zielen, loslassen = aus", () => {
    const z = createZielState();
    expect(
      aktualisiereZielen(z, { aim: true, umschalten: false, ...frei }),
    ).toBe(true);
    expect(
      aktualisiereZielen(z, { aim: false, umschalten: false, ...frei }),
    ).toBe(false);
  });

  it("Umschalten: ein Druck = rein, nächster Druck = raus, Halten ändert nichts", () => {
    const z = createZielState();
    const u = { umschalten: true, ...frei };
    expect(aktualisiereZielen(z, { aim: true, ...u })).toBe(true);
    expect(aktualisiereZielen(z, { aim: true, ...u })).toBe(true);
    expect(aktualisiereZielen(z, { aim: false, ...u })).toBe(true);
    expect(aktualisiereZielen(z, { aim: true, ...u })).toBe(false);
  });

  it("Abbruch (Sprint, Nachladen, Wechsel) beendet das Zielen auch im Umschalten", () => {
    const z = createZielState();
    aktualisiereZielen(z, { aim: true, umschalten: true, ...frei });
    aktualisiereZielen(z, { aim: false, umschalten: true, ...frei });
    expect(
      aktualisiereZielen(z, {
        aim: false,
        umschalten: true,
        kann: true,
        abbruch: true,
      }),
    ).toBe(false);
    expect(
      aktualisiereZielen(z, { aim: false, umschalten: true, ...frei }),
    ).toBe(false);
  });

  it("ohne Schusswaffe (kann = false) wird nicht gezielt", () => {
    const z = createZielState();
    expect(
      aktualisiereZielen(z, {
        aim: true,
        umschalten: false,
        kann: false,
        abbruch: false,
      }),
    ).toBe(false);
  });

  it("Einblenden dauert 0,2 s, Ausblenden auch", () => {
    let b = 0;
    b = blendeZielen(b, true, 0.1);
    expect(b).toBeCloseTo(0.5);
    b = blendeZielen(b, true, 0.5);
    expect(b).toBe(1);
    b = blendeZielen(b, false, 0.1);
    expect(b).toBeCloseTo(0.5);
    expect(blendeZielen(0, false, 1)).toBe(0);
  });

  it("kannZielen: Gewehr und Pistole ja, P08 mit Dolch zugleich und Nahkampf nein", () => {
    expect(kannZielen("langwaffe", true, false)).toBe(true);
    expect(kannZielen("nebenwaffe", true, false)).toBe(true);
    expect(kannZielen("nebenwaffe", true, true)).toBe(false);
    expect(kannZielen("nahkampf", false, false)).toBe(false);
    expect(kannZielen("langwaffe", false, false)).toBe(false);
  });

  it("Streuung ×0,4, Tempo ×0,6 und Sichtfeld −25 % / −15 % bei voller Blende", () => {
    expect(streuKegel(0.05, 1, 0.1)).toBeCloseTo(
      streuKegel(0.05, 0, 0.1) * ZIEL_STREUUNG,
    );
    expect(streuKegel(0.05, 0, 0.1)).toBeGreaterThan(0);
    expect(tempoMitZielen(1)).toBeCloseTo(ZIEL_TEMPO);
    expect(tempoMitZielen(0)).toBe(1);
    expect(sichtfeldMinus("langgewehr-m98")).toBe(0.25);
    expect(sichtfeldMinus("pistole-p08")).toBe(0.15);
    expect(sichtfeldMinus("unbekannt")).toBe(0);
  });
});
