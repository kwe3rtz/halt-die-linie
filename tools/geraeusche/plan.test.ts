import { readFileSync } from "node:fs";
import {
  anfrage,
  dateienFuer,
  fehlend,
  fehlerInListe,
  imBudget,
  kosten,
  type Geraeusch,
} from "./plan";

const liste = (
  JSON.parse(
    readFileSync(new URL("./liste.json", import.meta.url), "utf8"),
  ) as { geraeusche: Geraeusch[] }
).geraeusche;

const g = (id: string, dauer = 1, varianten = 1): Geraeusch => ({
  id,
  wofuer: "",
  prompt: "x",
  dauer,
  varianten,
});

describe("Geräuscheliste", () => {
  it("ist fehlerfrei", () => {
    expect(fehlerInListe(liste)).toEqual([]);
  });

  it("passt komplett in ein kostenloses Monatskontingent (10.000 Credits)", () => {
    const summe = fehlend(liste, new Set()).reduce((s, a) => s + kosten(a), 0);
    expect(summe).toBeLessThanOrEqual(8000);
  });
});

describe("Plan", () => {
  it("nummeriert Varianten", () => {
    expect(dateienFuer(g("schuss", 1, 3))).toEqual([
      "schuss-1.mp3",
      "schuss-2.mp3",
      "schuss-3.mp3",
    ]);
  });

  it("erzeugt nur, was fehlt, und auf Wunsch nur bestimmte IDs", () => {
    const l = [g("a", 1, 2), g("b")];
    expect(fehlend(l, new Set(["a-1.mp3"])).map((a) => a.datei)).toEqual([
      "a-2.mp3",
      "b-1.mp3",
    ]);
    expect(fehlend(l, new Set(), ["b"]).map((a) => a.datei)).toEqual([
      "b-1.mp3",
    ]);
  });

  it("rechnet 40 Credits pro Sekunde und hält das Budget", () => {
    expect(kosten({ geraeusch: g("a", 1.5), datei: "a-1.mp3" })).toBe(60);
    const a = fehlend([g("a", 1, 3)], new Set());
    expect(imBudget(a, 100)).toHaveLength(2);
  });

  it("findet Fehler in der Liste", () => {
    expect(fehlerInListe([g("a"), g("a"), g("B", 31)])).toHaveLength(3);
  });

  it("baut die Anfrage mit fester Dauer und Standardmodell", () => {
    expect(anfrage(g("a", 2))).toMatchObject({
      duration_seconds: 2,
      loop: false,
      model_id: "eleven_text_to_sound_v3",
    });
  });
});
