import { describe, expect, it, vi } from "vitest";
import liste from "../../tools/geraeusche/liste.json";
import {
  dateiKlaenge,
  klangKontext,
  fastLeer,
  DATEI_VARIANTEN,
  dateiName,
  erzeugeDateiPuffer,
} from "./dateien";
import type { SimEreignis } from "../sim";

const V = { x: 0, y: 0, z: 0 };
const schuss = (waffe: string): SimEreignis => ({
  art: "schuss",
  waffe,
  pos: V,
  richtung: V,
  nach: V,
});
const buffer = {} as AudioBuffer;
describe("HL-47: echte Dateien", () => {
  it("verwendet exakt die Dateinamen und Variantenzahl des Geräusche-Auftrags", () => {
    expect(DATEI_VARIANTEN).toEqual(
      Object.fromEntries(liste.geraeusche.map((g) => [g.id, g.varianten])),
    );
    expect(dateiName("p08-schuss", 3, "/halt-die-linie/pr-1/")).toBe(
      "/halt-die-linie/pr-1/assets/geraeusche/p08-schuss-3.mp3",
    );
  });
  it("ordnet Waffen, Nachladen, Treffer, Tod und Signale eindeutig zu", () => {
    expect(dateiKlaenge(schuss("langgewehr-m98")).map((k) => k.gruppe)).toEqual(
      ["m98-schuss", "m98-repetieren"],
    );
    expect(dateiKlaenge(schuss("pistole-p08")).map((k) => k.gruppe)).toEqual([
      "p08-schuss",
    ]);
    expect(dateiKlaenge(schuss("sturm-mp-18"))).toEqual([]);
    // HL-71: gleiche Aufnahmen je Bauart, eigene Tonhöhe.
    for (const [neu, alt] of [
      ["enfeld-mk3", "langgewehr-m98"],
      ["karabiner-m98", "langgewehr-m98"],
      ["webbley-mk6", "pistole-p08"],
    ] as const) {
      const [a, b] = [dateiKlaenge(schuss(neu)), dateiKlaenge(schuss(alt))];
      expect(a.map((k) => k.gruppe)).toEqual(b.map((k) => k.gruppe));
      expect(a[0]?.tempo).not.toBe(b[0]?.tempo);
    }
    expect(
      dateiKlaenge({ art: "nachladen", waffe: "webbley-mk6", dauerS: 0.5 })[0]
        ?.gruppe,
    ).toBe("leer");
    expect(
      dateiKlaenge({ art: "nachladen", waffe: "pistole-p08", dauerS: 1.6 })[0]
        ?.gruppe,
    ).toBe("p08-nachladen");
    expect(
      dateiKlaenge({
        art: "nachladen",
        waffe: "langgewehr-m98",
        dauerS: 1.6,
      })[0]?.gruppe,
    ).toBe("m98-ladestreifen");
    expect(
      dateiKlaenge({
        art: "treffer",
        gegnerId: 1,
        kopf: true,
        schaden: 10,
        pos: V,
      })[0]?.gruppe,
    ).toBe("tote-kopftreffer");
    expect(
      dateiKlaenge({
        art: "kill",
        gegnerId: 1,
        kopf: true,
        nahkampf: false,
        pos: V,
      })[0]?.gruppe,
    ).toBe("tote-sterben");
    expect(dateiKlaenge({ art: "welleStart", etappe: 1, welle: 2 })).toEqual(
      [],
    );
    expect(
      dateiKlaenge({ art: "welleStart", etappe: 1, welle: 1 })[0]?.gruppe,
    ).toBe("pfiff");
    expect(dateiKlaenge({ art: "welleBricht", etappe: 1 })[0]?.gruppe).toBe(
      "signalhorn",
    );
    expect(
      dateiKlaenge({ art: "schlag", waffe: "grabendolch", ausholenS: 0.05 })[0]
        ?.gruppe,
    ).toBe("spaten-schwung");
  });
  it("trennt den Luftzug vom wirklichen Nahkampftreffer, auch beim tödlichen Treffer", () => {
    const dolch: SimEreignis = {
      art: "schlag",
      waffe: "grabendolch",
      ausholenS: 0.05,
    };
    const spaten: SimEreignis = {
      art: "schlag",
      waffe: "grabenspaten",
      ausholenS: 0.15,
    };
    const treffer: SimEreignis = {
      art: "treffer",
      gegnerId: 7,
      kopf: false,
      schaden: 10,
      pos: V,
    };
    const wucht: SimEreignis = {
      art: "wucht",
      gegnerId: 7,
      pos: V,
      richtung: V,
    };
    expect(dateiKlaenge(dolch).map((k) => k.gruppe)).toEqual([
      "spaten-schwung",
    ]);
    expect(dateiKlaenge(spaten).map((k) => k.gruppe)).toEqual([
      "spaten-schwung",
    ]);
    const liste = [
      dolch,
      { ...treffer, nahkampf: "grabendolch" },
      spaten,
      { ...treffer, nahkampf: "grabenspaten" },
      wucht,
      dolch,
      schuss("pistole-p08"),
      treffer,
    ];
    expect(klangKontext(liste, 1).nahkampf).toBe("grabendolch");
    expect(
      dateiKlaenge(treffer, klangKontext(liste, 1).nahkampf)[0]?.gruppe,
    ).toBe("dolch-stich");
    expect(
      dateiKlaenge(treffer, klangKontext(liste, 3).nahkampf)[0]?.gruppe,
    ).toBe("spaten-treffer");
    expect(klangKontext(liste, 4).wuchtBereitsVertont).toBe(true);
    expect(klangKontext(liste, 7).nahkampf).toBeUndefined();
    expect(dateiKlaenge(treffer)[0]?.gruppe).toBe("tote-treffer");
  });
  it.each(["grabenkeule", "scharfspaten"])(
    "%s (HL-72): klingt mit den Spaten-Dateien, Wucht nicht doppelt",
    (waffe) => {
      const schwung: SimEreignis = { art: "schlag", waffe, ausholenS: 0.1 };
      expect(dateiKlaenge(schwung)[0]?.gruppe).toBe("spaten-schwung");
      const treffer: SimEreignis = {
        art: "treffer",
        gegnerId: 7,
        kopf: false,
        schaden: 10,
        pos: V,
        nahkampf: waffe,
      };
      expect(dateiKlaenge(treffer, waffe)[0]?.gruppe).toBe("spaten-treffer");
      const wucht: SimEreignis = {
        art: "wucht",
        gegnerId: 7,
        pos: V,
        richtung: V,
      };
      expect(
        klangKontext([schwung, treffer, wucht], 2).wuchtBereitsVertont,
      ).toBe(true);
    },
  );
  it("warnt nur beim echten Schuss, nach dem noch genau eine Patrone bleibt", () => {
    const m98 = { defId: "langgewehr-m98", imLauf: 1 };
    expect(fastLeer([schuss(m98.defId)], m98)).toBe(true);
    expect(fastLeer([], m98)).toBe(false);
    expect(
      fastLeer([{ art: "nachladen", waffe: m98.defId, dauerS: 1.6 }], m98),
    ).toBe(false);
    expect(fastLeer([schuss("pistole-p08")], m98)).toBe(false);
    expect(fastLeer([schuss(m98.defId)], { ...m98, imLauf: 0 })).toBe(false);
    expect(fastLeer([schuss(m98.defId)], { ...m98, imLauf: 2 })).toBe(false);
  });
  it("spielt das Ladegeräusch mit Drill entsprechend schneller", () => {
    for (const waffe of ["langgewehr-m98", "pistole-p08"]) {
      const tempo = (dauerS: number) =>
        dateiKlaenge({ art: "nachladen", waffe, dauerS })[0]?.tempo;
      expect(tempo(1.6)).toBeCloseTo(1);
      expect(tempo(0.96)).toBeCloseTo(1.6 / 0.96);
    }
  });
  it("lädt erst bei Bedarf, speichert Erfolg und 404 und wählt verfügbare Varianten", async () => {
    const b1 = { duration: 1 } as AudioBuffer;
    const b3 = { duration: 3 } as AudioBuffer;
    const lade = vi.fn(async (url: string) => {
      if (url.endsWith("-2.mp3")) throw Error("404");
      return url.endsWith("-1.mp3") ? b1 : b3;
    });
    let zufall = 0;
    const p = erzeugeDateiPuffer(lade, "/", () => zufall);
    expect(lade).not.toHaveBeenCalled();
    expect(p.hole("m98-schuss")).toBeNull();
    await p.fertig();
    expect(lade).toHaveBeenCalledTimes(3);
    expect(p.hole("m98-schuss")).toBe(b1);
    zufall = 0.99;
    expect(p.hole("m98-schuss")).toBe(b3);
    await p.fertig();
    expect(lade).toHaveBeenCalledTimes(3);
    p.dispose();
  });
  it("bei komplett fehlender oder kaputter Datei dauerhaft Platzhalter wählen", async () => {
    const lade = vi.fn(async () => {
      throw Error("kaputte MP3");
    });
    const p = erzeugeDateiPuffer(lade, "/");
    expect(p.hole("pfiff")).toBeNull();
    await p.fertig();
    expect(p.hole("pfiff")).toBeNull();
    expect(lade).toHaveBeenCalledTimes(1);
    p.dispose();
  });
  it("lädt höchstens vier Dateien gleichzeitig und bricht die Warteschlange beim Dispose ab", async () => {
    let aktiv = 0;
    let spitze = 0;
    const warten: (() => void)[] = [];
    const p = erzeugeDateiPuffer(async () => {
      aktiv++;
      spitze = Math.max(aktiv, spitze);
      await new Promise<void>((resolve) => warten.push(resolve));
      aktiv--;
      return buffer;
    }, "/");
    p.vorladen(["m98-schuss", "p08-schuss", "huelse"]);
    expect(spitze).toBe(4);
    p.dispose();
    warten.forEach((fn) => fn());
    await p.fertig();
    expect(p.hole("pfiff")).toBeNull();
    expect(aktiv).toBe(0);
    expect(spitze).toBe(4);
  });
});

it("M97: ein tiefer Schuss mit Pumpen, kurzer Ladeklick und eigener Leerklick", () => {
  const waffe = "grabenflinte-m97";
  const [knall, pumpe] = dateiKlaenge(schuss(waffe));
  expect(knall?.tempo).toBeLessThan(1);
  expect(pumpe?.gruppe).toBe("m98-repetieren");
  expect(pumpe?.versatz).toBeGreaterThan(0);
  expect(dateiKlaenge({ art: "nachladen", waffe, dauerS: 0.6 })).toHaveLength(
    1,
  );
  expect(dateiKlaenge({ art: "leer", waffe })[0]?.tempo).toBeLessThan(1);
});
