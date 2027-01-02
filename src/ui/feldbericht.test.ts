// HL-88: Der Feldbericht nennt nur, was die Sim als Ereignis gemeldet hat.
import { describe, expect, it } from "vitest";
import { createBerichtsammler, feldbericht } from "./feldbericht";
import type { SimEreignis } from "../sim";

const pos = { x: 0, y: 0, z: 0 };
const welle = (n: number): SimEreignis => ({
  art: "welleStart",
  etappe: 1,
  welle: n,
});
const kill = (nahkampf = false, kopf = false): SimEreignis => ({
  art: "kill",
  gegnerId: 1,
  kopf,
  nahkampf,
  pos,
});
const offen = (segment: string): SimEreignis => ({
  art: "segmentOffen",
  segment,
  pos,
});
const geflickt = (segment: string): SimEreignis => ({
  art: "segmentGeflickt",
  segment,
  hp: 50,
  pos,
});

function bericht(ereignisse: SimEreignis[], lp: number | null = 90): string {
  const s = createBerichtsammler();
  s.aufnehmen(ereignisse);
  return feldbericht(s.stand(), 1, lp);
}

/** Jede Fassung einmal: Die Zahl der Toten verschiebt die Auswahl. */
function alle(ereignisse: SimEreignis[], lp: number | null = 90): string[] {
  return [0, 1, 2, 3, 4, 5].map((n) =>
    bericht(
      [
        welle(1),
        ...Array.from({ length: 10 + n }, () => kill()),
        ...ereignisse,
      ],
      lp,
    ),
  );
}

describe("Feldbericht (HL-88)", () => {
  it("ein Durchbruch: nennt Ort und Welle und ob die Lücke zu ist", () => {
    for (const t of alle([welle(3), offen("nische-1"), geflickt("nische-1")])) {
      expect(t.toLowerCase()).toContain("ganz links");
      expect(t).toContain("dritten Welle");
      expect(t).toMatch(/wieder geschlossen|neue Säcke/);
    }
    for (const t of alle([welle(2), offen("nische-4")])) {
      expect(t.toLowerCase()).toContain("ganz rechts");
      expect(t).toMatch(/klafft noch|noch offen/);
    }
  });

  it("nach dem Flicken wieder gebrochen: die Lücke gilt als offen", () => {
    const e = [offen("nische-2"), geflickt("nische-2"), offen("nische-2")];
    for (const t of alle(e)) expect(t).toMatch(/klafft noch|noch offen/);
  });

  it("mehrere Durchbrüche: nennt ihre Zahl", () => {
    for (const t of alle([offen("nische-1"), offen("nische-3")]))
      expect(t).toMatch(/zwei (Stellen|Lücken)/);
  });

  it("ohne Ereignis keine Behauptung: kein Durchbruch, kein Flicken, kein Nahkampf", () => {
    for (const t of alle([]))
      expect(t).not.toMatch(/durchgebrochen|geflickt|Nahkampf|Artillerie/);
  });

  it("Nahkampf und knappes Überleben kommen vor, wenn sie stimmen", () => {
    const t = bericht([welle(1), kill(true), kill(true), kill()], 12);
    expect(t).toMatch(/2 (von 3 Toten|Tote im Nahkampf)/);
    expect(t).toMatch(/Beinen|Noch ein Schlag/);
  });

  it("Welle 1 beginnt eine neue Etappe: Altes zählt nicht mehr", () => {
    const t = bericht([welle(1), offen("nische-1"), welle(1), kill()]);
    expect(t).not.toContain("durchgebrochen");
  });

  it("wechselt die Fassung, bleibt für dieselbe Etappe aber gleich", () => {
    expect(new Set(alle([])).size).toBeGreaterThan(2);
    expect(alle([])).toEqual(alle([]));
  });
});
