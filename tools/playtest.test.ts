// Balance-Bot (#139): Kurzlauf, Determinismus, Ausgabeformen.
import { describe, expect, it } from "vitest";
import {
  PROFILE,
  spieleEinsatz,
  spieleProfil,
  tabelle,
  wertAus,
} from "./playtest-lauf";

const schuetze = PROFILE.find((p) => p.id === "schuetze")!;
const nahkaempfer = PROFILE.find((p) => p.id === "nahkaempfer")!;

describe("Balance-Bot", () => {
  it("spielt 10 Einsätze des Schützen mit Zahlen, die Sinn ergeben", () => {
    const a = spieleProfil(schuetze, 10, { maxEtappen: 1 });
    expect(a.einsaetze).toBe(10);
    expect(a.ueberlebenJeEtappe[0]?.begonnen).toBe(10);
    expect(a.ueberlebenJeEtappe[0]?.rate).toBeGreaterThanOrEqual(0);
    expect(a.ueberlebenJeEtappe[0]?.rate).toBeLessThanOrEqual(1);
    expect(a.soldDurchschnitt).toBeGreaterThan(0);
    expect(a.muniUebrigDurchschnitt).not.toBeNull();
    expect(a.leerGeschossenAnteil).not.toBeNull();
  }, 60_000);

  it("liefert mit gleichen Saaten exakt dieselben Zahlen", () => {
    const a = spieleProfil(schuetze, 4, { maxEtappen: 1 });
    const b = spieleProfil(schuetze, 4, { maxEtappen: 1 });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(spieleEinsatz(nahkaempfer, 3, { maxEtappen: 1 })).toEqual(
      spieleEinsatz(nahkaempfer, 3, { maxEtappen: 1 }),
    );
  }, 60_000);

  it("Nahkämpfer hat keine Munitionswerte", () => {
    const a = spieleProfil(nahkaempfer, 2, { maxEtappen: 1 });
    expect(a.muniUebrigDurchschnitt).toBeNull();
    expect(a.leerGeschossenAnteil).toBeNull();
  }, 60_000);

  it("Ausgabe ist JSON und Tabelle zugleich brauchbar", () => {
    const a = wertAus(schuetze, [
      spieleEinsatz(schuetze, 1, { maxEtappen: 1 }),
    ]);
    expect(JSON.parse(JSON.stringify(a))).toEqual(a);
    const t = tabelle([a]);
    expect(t).toContain("Vorsichtiger Schütze");
    expect(t).toContain("Häufigste Todesursache");
  }, 60_000);

  it("HL-71: --waffe tauscht die Langwaffe", () => {
    const mit = (langwaffe?: string) =>
      spieleEinsatz(schuetze, 1, { maxEtappen: 1, langwaffe });
    expect(mit("langgewehr-m98")).toEqual(mit());
    expect(mit("enfeld-mk3")).not.toEqual(mit());
    expect(() => mit("pistole-p08")).toThrow(/Unbekannte Langwaffe/);
  });
});
