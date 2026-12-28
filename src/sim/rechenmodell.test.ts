// Korridor-Test (design.md §16.4): Bricht eine Preis- oder Sold-Änderung das
// Tempo, wird die CI rot. Gerechnet wird mit Erwartungswerten, also
// deterministisch.
import { describe, expect, it } from "vitest";
import {
  NACHLADE_VERLUST_ANTEIL,
  REFERENZ_KOENNEN,
} from "../data/rechenmodell";
import { UPGRADES } from "../data/upgrades";
import { stahlhelm } from "../data/mann";
import {
  grabendolch,
  grabenkeule,
  langgewehrM98,
  pistoleP08,
  scharfspaten,
} from "../data/waffen";
import { neuerFortschritt, startAusruestung } from "./fortschritt";
import {
  bewerteEtappe,
  etappenTabelle,
  schussProS,
  simuliereReferenzspieler,
  tiefsteHaltbareEtappe,
} from "./rechenmodell";
import { kampfwerte, traegtGekauftes, vollausbau } from "./upgrades";

const M98 = {
  ...startAusruestung(),
  langwaffe: { art: "gekauft" as const, id: langgewehrM98.id },
};

function etappen(koennen: number): number {
  return simuliereReferenzspieler(koennen).etappenBisAllesGekauft;
}

describe("Rechenmodell: Korridor (design.md §16.4)", () => {
  it("Können 1,0: 20 bis 25 Etappen", () => {
    const e = etappen(1);
    expect(e).toBeGreaterThanOrEqual(20);
    expect(e).toBeLessThanOrEqual(25);
  });

  it("Können 0,8: höchstens 28", () => {
    expect(etappen(0.8)).toBeLessThanOrEqual(28);
  });

  // Entscheidung Maximilian (13.12.2026): strenge Monotonie geht mit Preisen
  // und Sold aus dem Design nicht auf; je Können-Schritt höchstens 3 Etappen mehr.
  it("mehr Können braucht höchstens 3 Etappen mehr", () => {
    let vorher = etappen(0.6);
    for (let j = 7; j <= 14; j++) {
      const jetzt = etappen(j / 10);
      expect(jetzt, `Können ${j / 10}`).toBeLessThanOrEqual(vorher + 3);
      vorher = jetzt;
    }
  });

  it("Spielweisen bei Vollausbau innerhalb ±1 Etappe", () => {
    // Wie der Referenzspieler: Er trägt, was er kauft.
    const voll = vollausbau();
    const uSchuetze = {
      ...voll,
      grabendolch: 0,
      grabenkeule: 0,
      scharfspaten: 0,
      nahkampfdrill: 0,
    };
    const schuetze = kampfwerte(
      { upgrades: uSchuetze },
      traegtGekauftes(uSchuetze, M98),
    );
    const uGraben = { ...voll, spitzgeschoss: 0, ladedrill: 0 };
    const graben = kampfwerte(
      { upgrades: uGraben },
      traegtGekauftes(uGraben, { ...startAusruestung(), langwaffe: null }),
    );
    const s = tiefsteHaltbareEtappe(schuetze, REFERENZ_KOENNEN);
    const g = tiefsteHaltbareEtappe(graben, REFERENZ_KOENNEN);
    expect(Math.abs(s - g)).toBeLessThanOrEqual(1);
  });

  it("Keule und Geschärfter Spaten ersetzen den Dolch bis auf ±1 Etappe (HL-72)", () => {
    const voll = { upgrades: vollausbau() };
    for (const langwaffe of [M98.langwaffe, null]) {
      const tiefe = (id: string) =>
        tiefsteHaltbareEtappe(
          kampfwerte(voll, {
            ...traegtGekauftes(voll.upgrades, M98),
            langwaffe,
            nahkampf: { art: "gekauft", id },
          }),
          REFERENZ_KOENNEN,
        );
      for (const w of [grabenkeule, scharfspaten]) {
        expect(
          Math.abs(tiefe(w.id) - tiefe(grabendolch.id)),
          w.name,
        ).toBeLessThanOrEqual(1);
      }
    }
  });

  it("traegtGekauftes: Vollausbau trägt M98, P08, Dolch und Helm", () => {
    expect(traegtGekauftes(vollausbau(), startAusruestung())).toEqual({
      langwaffe: { art: "gekauft", id: langgewehrM98.id },
      nebenwaffe: { art: "gekauft", id: pistoleP08.id },
      nahkampf: { art: "gekauft", id: grabendolch.id },
      kopf: { art: "gekauft", id: stahlhelm.id },
    });
    const start = startAusruestung();
    expect(traegtGekauftes({}, start)).toBe(start);
  });

  it("Startausrüstung hält Etappe 2, aber nicht 4", () => {
    const k = kampfwerte(neuerFortschritt(), M98);
    expect(bewerteEtappe(k, 2, REFERENZ_KOENNEN).haltbar).toBe(true);
    expect(bewerteEtappe(k, 4, REFERENZ_KOENNEN).haltbar).toBe(false);
  });
});

describe("Rechenmodell: Empfehlung (design.md §11)", () => {
  it("empfehlung erscheint für Etappe 5 mit Startausrüstung", () => {
    const k = kampfwerte(neuerFortschritt(), M98);
    const b = bewerteEtappe(k, 5, REFERENZ_KOENNEN);
    expect(b.haltbar).toBe(false);
    expect(b.empfehlung).not.toBeNull();
    const def = UPGRADES.find((u) => u.id === b.empfehlung);
    expect(def?.imSpiel).toBe(true);
  });

  it("haltbare Etappe 2 → empfehlung null", () => {
    const k = kampfwerte(neuerFortschritt(), M98);
    expect(bewerteEtappe(k, 2, REFERENZ_KOENNEN).empfehlung).toBeNull();
  });

  it("alles imSpiel voll und nicht haltbar → empfehlung null", () => {
    const upgrades: Record<string, number> = {};
    for (const u of UPGRADES) {
      if (u.imSpiel) upgrades[u.id] = u.preise.length;
    }
    const k = kampfwerte({ upgrades }, M98);
    const b = bewerteEtappe(k, 30, REFERENZ_KOENNEN);
    expect(b.haltbar).toBe(false);
    expect(b.empfehlung).toBeNull();
  });

  it("knapp heißt haltbar mit L/D unter 1,2", () => {
    const k = kampfwerte(neuerFortschritt(), M98);
    for (let n = 1; n <= 6; n++) {
      const b = bewerteEtappe(k, n, REFERENZ_KOENNEN);
      expect(b.haltbar).toBe(b.ld >= 1);
      expect(b.knapp).toBe(b.ld >= 1 && b.ld < 1.2);
    }
  });
});

describe("Rechenmodell: Etappen-Tabelle (design.md §16.3)", () => {
  it("etappenTabelle Etappe 1: 24 Gegner, Sold 79, Start-L/D 1,68 ±0,02", () => {
    const [z] = etappenTabelle(REFERENZ_KOENNEN, 1);
    expect(z?.etappe).toBe(1);
    expect(z?.gegner).toBe(24);
    expect(z?.sold).toBe(79);
    expect(z?.start.ld).toBeGreaterThanOrEqual(1.66);
    expect(z?.start.ld).toBeLessThanOrEqual(1.7);
  });

  it("Dauer entfällt nur bei nicht haltbaren Etappen (§16.3)", () => {
    const zeilen = etappenTabelle(REFERENZ_KOENNEN, 12);
    expect(zeilen).toHaveLength(12);
    expect(zeilen.some((z) => z.voll.ld < 1)).toBe(true);
    expect(Math.round(zeilen[0]?.start.dauerS ?? 0)).toBe(147);
    expect(zeilen[0]?.voll.dauerS).toBe(135);
    for (const z of zeilen) {
      expect(z.start.dauerS === null).toBe(z.start.ld < 1);
      expect(z.voll.dauerS === null).toBe(z.voll.ld < 1);
    }
  });
});

describe("Rechenmodell: Nachladeverlust (HL-21)", () => {
  it("Verlustanteil 0,05 senkt die Schuss/s des M98 gegenüber 0", () => {
    expect(NACHLADE_VERLUST_ANTEIL).toBe(0.05);
    const ohne = schussProS(langgewehrM98, 1.6, 0);
    const mit = schussProS(langgewehrM98, 1.6, NACHLADE_VERLUST_ANTEIL);
    expect(mit).toBeLessThan(ohne);
  });

  it("folgt der Formel: Schuss je Zyklus = Magazin x (1 - Anteil)", () => {
    const je = langgewehrM98.magazin * 0.95;
    const zyklus = je / (langgewehrM98.kadenz / 60) + 1.6;
    expect(schussProS(langgewehrM98, 1.6, 0.05)).toBeCloseTo(je / zyklus, 10);
  });
});
