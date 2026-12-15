import { describe, expect, it } from "vitest";
import { stahlhelm } from "../data/mann";
import {
  grabendolch,
  grabenspaten,
  langgewehrM98,
  pistoleP08,
} from "../data/waffen";
import {
  kopfDef,
  nahkampfDef,
  nebenwaffeDef,
  startAusruestung,
  type Ausruestung,
} from "./fortschritt";
import { gewicht, tempoFaktor } from "./gewicht";

const gekauft = (id: string) => ({ art: "gekauft" as const, id });

describe("gewicht — tempoFaktor (design.md §7)", () => {
  it("tempoFaktor: 5,5 kg → 0,94; 6,6 kg → 0,90; 2,5 kg → 1,03; 0 kg → 1,10; 20 kg → 0,80", () => {
    expect(tempoFaktor(5.5)).toBeCloseTo(0.935, 6);
    expect(tempoFaktor(6.6)).toBeCloseTo(0.902, 6);
    expect(tempoFaktor(2.5)).toBeCloseTo(1.025, 6);
    expect(tempoFaktor(0)).toBeCloseTo(1.1, 6);
    expect(tempoFaktor(20)).toBeCloseTo(0.8, 6);
    // Anzeige auf zwei Stellen gerundet.
    const anzeige = (kg: number) => Math.round(tempoFaktor(kg) * 100) / 100;
    expect(anzeige(5.5)).toBe(0.94);
    expect(anzeige(6.6)).toBe(0.9);
    expect(anzeige(2.5)).toBe(1.03);
  });
});

describe("gewicht — getragene Ausrüstung", () => {
  it("gewicht: Start 5,5; Schütze voll 6,6; Grabenkämpfer 2,5", () => {
    expect(gewicht(startAusruestung())).toBeCloseTo(5.5, 6);
    const schuetze: Ausruestung = {
      langwaffe: gekauft(langgewehrM98.id),
      nebenwaffe: gekauft(pistoleP08.id),
      nahkampf: gekauft(grabendolch.id),
      kopf: gekauft(stahlhelm.id),
    };
    expect(gewicht(schuetze)).toBeCloseTo(6.6, 6);
    expect(gewicht({ ...schuetze, langwaffe: null })).toBeCloseTo(2.5, 6);
  });

  it("jeder Platz darf leer sein; leerer Nahkampf-Platz = Spaten", () => {
    const leer: Ausruestung = {
      langwaffe: null,
      nebenwaffe: null,
      nahkampf: null,
      kopf: null,
    };
    expect(gewicht(leer)).toBeCloseTo(1.4, 6);
    expect(nahkampfDef(leer)).toBe(grabenspaten);
    expect(nebenwaffeDef(leer)).toBeNull();
    expect(kopfDef(leer)).toBeNull();
  });

  it("Funde wiegen wie das Gekaufte (HL-16)", () => {
    const fund = (art: "pistole" | "grabendolch" | "stahlhelm") => ({
      art: "fund" as const,
      fund: { art, zustand: 0.4 },
    });
    const a: Ausruestung = {
      langwaffe: null,
      nebenwaffe: fund("pistole"),
      nahkampf: fund("grabendolch"),
      kopf: fund("stahlhelm"),
    };
    expect(nebenwaffeDef(a)).toBe(pistoleP08);
    expect(kopfDef(a)).toBe(stahlhelm);
    expect(nahkampfDef(a)).toBe(grabendolch);
    expect(gewicht(a)).toBeCloseTo(
      pistoleP08.gewichtKg + grabendolch.gewichtKg + stahlhelm.gewichtKg,
      6,
    );
  });
});
