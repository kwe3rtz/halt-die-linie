// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  beobachteEreignisse,
  createAudio,
  klangFuer,
  panFuerPeilung,
  relPeilung,
  type Audio,
} from "./index";
import type { SimEreignis, SimState } from "../sim";

type Zust = "stabil" | "bedraengt" | "gebrochen" | "verloren";
const st = (
  front: [string, Zust][],
  phase: SimState["einsatz"]["phase"] = "laeuft",
): SimState =>
  ({
    front: front.map(([id, zustand]) => ({
      id,
      zustand,
      breschenOffen: 0,
      breschen: [],
    })),
    einsatz: { phase },
  }) as unknown as SimState;

describe("audio — reine Helfer", () => {
  it("relPeilung: 0 geradeaus, + rechts, - links, dreht mit yaw", () => {
    expect(relPeilung({ x: 0, z: 0 }, 0, { x: 0, z: 10 })).toBeCloseTo(0, 5);
    expect(relPeilung({ x: 0, z: 0 }, 0, { x: 5, z: 0 })).toBeCloseTo(
      Math.PI / 2,
      5,
    );
    expect(relPeilung({ x: 0, z: 0 }, Math.PI / 2, { x: 5, z: 0 })).toBeCloseTo(
      0,
      5,
    );
  });

  it("panFuerPeilung: Vorzeichen folgt der Peilung, geklemmt auf [-1,1]", () => {
    expect(panFuerPeilung(0)).toBeCloseTo(0, 5);
    expect(panFuerPeilung(Math.PI / 2)).toBeCloseTo(1, 5);
    expect(panFuerPeilung(-Math.PI / 2)).toBeCloseTo(-1, 5);
    expect(panFuerPeilung(Math.PI)).toBeGreaterThanOrEqual(-1);
  });
});

describe("audio — beobachteEreignisse", () => {
  it("erster Frame (prev undefined) meldet nichts", () => {
    expect(beobachteEreignisse(undefined, st([["front", "stabil"]]))).toEqual(
      [],
    );
  });

  it("Frontlinie → verloren meldet ein Ereignis (einmalig)", () => {
    const a = st([["front", "gebrochen"]]);
    const b = st([["front", "verloren"]]);
    expect(beobachteEreignisse(a, b)).toEqual([
      { typ: "linie-verloren", id: "front" },
    ]);
    // schon verloren → kein erneutes Ereignis
    expect(beobachteEreignisse(b, b)).toEqual([]);
  });

  it("'gehalten' kommt über das Ereignis welleBricht, nicht über den State-Vergleich", () => {
    const a = st([], "laeuft");
    const b = st([], "gehalten");
    expect(beobachteEreignisse(a, b)).toEqual([]);
  });
});

// --- WebAudio-Mock -----------------------------------------------------------
const panners: { pan: { value: number } }[] = [];
let ctxCount = 0;
let quellen: { onended: (() => void) | null; disconnected: boolean }[] = [];
let puffer = 0;
// Welche Knotenarten sich direkt mit `destination` verbinden; Startzeiten der Rauschquellen.
const DEST = { ziel: "destination" };
let anDestination: string[] = [];
// Alle Gain-Knoten; der Bus ist der, der in den Kompressor führt.
let gains: { ziel: unknown; gain: { value: number } }[] = [];
const busGain = (): number | undefined =>
  gains.find((g) => (g.ziel as { art?: string } | null)?.art === "kompressor")
    ?.gain.value;
let startZeiten: number[] = [];
const verbinde = (art: string, n: unknown): unknown => {
  if (n === DEST) {
    anDestination.push(art);
  }
  return n;
};
class MockCtx {
  currentTime = 1;
  state = "running";
  destination = DEST;
  createDynamicsCompressor() {
    return {
      art: "kompressor",
      connect: (n: unknown) => verbinde("kompressor", n),
      disconnect() {},
    };
  }
  createOscillator() {
    return {
      type: "",
      frequency: {
        value: 0,
        setValueAtTime() {},
        exponentialRampToValueAtTime() {},
      },
      onended: null as (() => void) | null,
      connect(n: unknown) {
        return verbinde("oszillator", n);
      },
      disconnect() {},
      start() {},
      stop() {},
    };
  }
  createGain() {
    const g = {
      ziel: null as unknown,
      gain: {
        value: 1,
        setValueAtTime() {},
        linearRampToValueAtTime() {},
        exponentialRampToValueAtTime() {},
      },
      connect(n: unknown) {
        g.ziel = n;
        return verbinde("gain", n);
      },
      disconnect() {},
    };
    gains.push(g);
    return g;
  }
  createBuffer(_k: number, laenge: number) {
    puffer += 1;
    return { getChannelData: () => new Float32Array(laenge) };
  }
  createBufferSource() {
    const q = {
      buffer: null as unknown,
      onended: null as (() => void) | null,
      disconnected: false,
      connect(n: unknown) {
        return n;
      },
      disconnect() {
        q.disconnected = true;
      },
      start(zeit?: number) {
        startZeiten.push(zeit ?? 0);
      },
      stop() {},
    };
    quellen.push(q);
    return q;
  }
  createBiquadFilter() {
    return {
      type: "",
      frequency: {
        value: 0,
        setValueAtTime() {},
        exponentialRampToValueAtTime() {},
      },
      Q: { value: 0 },
      connect(n: unknown) {
        return n;
      },
      disconnect() {},
    };
  }
  createStereoPanner() {
    const p = {
      pan: { value: 0 },
      connect: (n: unknown) => verbinde("panner", n),
    };
    panners.push(p);
    return p;
  }
  resume() {}
  close() {}
  constructor() {
    ctxCount += 1;
  }
}

describe("audio — createAudio (gemocktes WebAudio)", () => {
  let audio: Audio;
  beforeEach(() => {
    panners.length = 0;
    ctxCount = 0;
    quellen = [];
    puffer = 0;
    anDestination = [];
    startZeiten = [];
    gains = [];
    (window as unknown as { AudioContext: unknown }).AudioContext = MockCtx;
    audio = createAudio();
  });
  afterEach(() => {
    audio.dispose();
    delete (window as unknown as { AudioContext?: unknown }).AudioContext;
  });

  const spieler = { x: 0, z: 13 };
  const kiste = { x: 0, z: -20 }; // genau hinter dem Spieler (yaw 0)

  it("spielt bei Abschnittsverlust ein Signal, gepannt Richtung Munitionskiste", () => {
    const prev = st([["front", "gebrochen"]]);
    const next = st([["front", "verloren"]]);
    // yaw = π/2: Spieler blickt nach +X (Ost), Kiste liegt südlich → rechts → pan +.
    audio.beobachte(prev, next, spieler, Math.PI / 2, kiste);
    expect(panners.length).toBeGreaterThan(0);
    expect(panners[0]?.pan.value).toBeGreaterThan(0);

    panners.length = 0;
    // yaw = -π/2: Spieler blickt nach -X (West), Kiste südlich → links → pan −.
    audio.beobachte(prev, next, spieler, -Math.PI / 2, kiste);
    expect(panners[0]?.pan.value).toBeLessThan(0);
  });

  it("welleBricht: Signalhorn (2 Töne) genau einmal, auch bei Phasenwechsel", () => {
    audio.beobachte(st([], "laeuft"), st([], "gehalten"), spieler, 0, kiste);
    expect(panners.length).toBe(0); // State-Diff spielt nichts doppelt
    audio.ereignisse([{ art: "welleBricht", etappe: 1 }]);
    expect(panners.length).toBe(2);
  });

  it("welleStart Welle 1: Pfiff über den Bus", () => {
    audio.ereignisse([{ art: "welleStart", etappe: 1, welle: 1 }]);
    expect(anDestination.length).toBe(1); // nur der Kompressor des Busses
    expect(gains.length).toBeGreaterThan(1);
    expect(busGain()).toBeCloseTo(0.8, 6);
  });

  it("welleStart späterer Wellen bleibt stumm", () => {
    audio.ereignisse([{ art: "welleStart", etappe: 1, welle: 2 }]);
    expect(gains.length).toBe(0);
  });

  it("stummgeschaltet erzeugt keinen AudioContext / kein Signal", () => {
    audio.setStumm(true);
    audio.beobachte(
      st([["front", "gebrochen"]]),
      st([["front", "verloren"]]),
      spieler,
      0,
      kiste,
    );
    expect(ctxCount).toBe(0);
    expect(panners.length).toBe(0);
  });

  it("setLautstaerke vor dem ersten Ton: Bus-Gain = 0,8 · Wert", () => {
    audio.setLautstaerke(0.5);
    audio.ereignisse([treffer(false)]);
    expect(busGain()).toBeCloseTo(0.4, 6);
  });

  it("setLautstaerke wirkt auch auf einen schon bestehenden Bus", () => {
    audio.ereignisse([treffer(false)]);
    expect(busGain()).toBeCloseTo(0.8, 6);
    audio.setLautstaerke(0.25);
    expect(busGain()).toBeCloseTo(0.2, 6);
    audio.setLautstaerke(7);
    expect(busGain()).toBeCloseTo(0.8, 6);
  });

  it("Taste T schaltet stumm und zeigt den Indikator", () => {
    const badge = document.body.querySelector("div:last-child") as HTMLElement;
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyT" }));
    expect(badge.hidden).toBe(false);
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyT" }));
    expect(badge.hidden).toBe(true);
  });
});

const V = { x: 0, y: 0, z: 0 };
const schuss = (waffe: string): SimEreignis => ({
  art: "schuss",
  waffe,
  pos: V,
  richtung: V,
  nach: V,
});
const treffer = (kopf: boolean): SimEreignis => ({
  art: "treffer",
  gegnerId: 1,
  kopf,
  pos: V,
  schaden: 10,
});

describe("audio — klangFuer", () => {
  it("ordnet alle Ereignisarten einem Klang zu", () => {
    expect(klangFuer(schuss("sturm-mp-18"))).toEqual({
      klang: "schuss",
      waffe: "sturm-mp-18",
    });
    expect(klangFuer({ art: "nachladen", waffe: "langgewehr-m98" })).toEqual({
      klang: "nachladen",
      waffe: "langgewehr-m98",
    });
    expect(klangFuer({ art: "leer", waffe: "langgewehr-m98" })).toEqual({
      klang: "leer",
      waffe: "langgewehr-m98",
    });
    expect(klangFuer(treffer(false))).toEqual({ klang: "treffer" });
    expect(klangFuer(treffer(true))).toEqual({ klang: "kopftreffer" });
  });

  it("welleStart nur für Welle 1 → Pfiff, welleBricht → Signalhorn", () => {
    expect(klangFuer({ art: "welleStart", etappe: 1, welle: 1 })).toEqual({
      klang: "pfiff",
    });
    expect(klangFuer({ art: "welleStart", etappe: 1, welle: 2 })).toBeNull();
    expect(klangFuer({ art: "welleBricht", etappe: 1 })).toEqual({
      klang: "signalhorn",
    });
  });

  it("Spaten (HL-04): schlag → schwung, wucht → wucht", () => {
    expect(klangFuer({ art: "schlag", waffe: "grabenspaten" })).toEqual({
      klang: "schwung",
    });
    expect(
      klangFuer({ art: "wucht", gegnerId: 3, pos: V, richtung: V }),
    ).toEqual({ klang: "wucht" });
  });

  it("kill hat keinen eigenen Klang", () => {
    expect(
      klangFuer({
        art: "kill",
        gegnerId: 1,
        kopf: true,
        nahkampf: false,
        pos: V,
      }),
    ).toBeNull();
  });
});

describe("audio — ereignisse (gemocktes WebAudio)", () => {
  let audio: Audio;
  beforeEach(() => {
    ctxCount = 0;
    quellen = [];
    puffer = 0;
    anDestination = [];
    startZeiten = [];
    (window as unknown as { AudioContext: unknown }).AudioContext = MockCtx;
    audio = createAudio();
  });
  afterEach(() => {
    audio.dispose();
    delete (window as unknown as { AudioContext?: unknown }).AudioContext;
  });

  it("leere Liste spielt nichts und legt keinen Kontext an", () => {
    audio.ereignisse([]);
    expect(ctxCount).toBe(0);
    expect(quellen.length).toBe(0);
  });

  it("stumm legt keinen AudioContext an", () => {
    audio.setStumm(true);
    audio.ereignisse([schuss("langgewehr-m98"), treffer(true)]);
    expect(ctxCount).toBe(0);
  });

  it("Schuss spielt Rauschstoß; Rauschpuffer nur einmal je Kontext", () => {
    audio.ereignisse([schuss("langgewehr-m98"), schuss("sturm-mp-18")]);
    audio.ereignisse([schuss("unbekannt")]);
    expect(ctxCount).toBe(1);
    expect(quellen.length).toBe(3);
    expect(puffer).toBe(1);
  });

  it("kill allein bleibt stumm", () => {
    audio.ereignisse([
      { art: "kill", gegnerId: 1, kopf: false, nahkampf: false, pos: V },
    ]);
    expect(quellen.length).toBe(0);
  });

  it("Knoten werden nach dem Abspielen getrennt (kein Aufbau)", () => {
    audio.ereignisse([schuss("sturm-mp-18")]);
    const q = quellen[0];
    expect(q?.disconnected).toBe(false);
    q?.onended?.();
    expect(q?.disconnected).toBe(true);
  });

  it("Dauerfeuer wird pro Frame begrenzt", () => {
    audio.ereignisse(Array.from({ length: 40 }, () => schuss("sturm-mp-18")));
    expect(quellen.length).toBeLessThanOrEqual(8);
  });

  it("alle Klänge laufen über den Bus, nur der Kompressor hängt am Ausgang", () => {
    audio.ereignisse([
      schuss("langgewehr-m98"),
      { art: "nachladen", waffe: "langgewehr-m98" },
      { art: "leer", waffe: "langgewehr-m98" },
      treffer(false),
      treffer(true),
    ]);
    audio.beobachte(
      st([["front", "gebrochen"]]),
      st([["front", "verloren"]]),
      { x: 0, z: 0 },
      0,
      { x: 0, z: 5 },
    );
    expect(anDestination).toEqual(["kompressor"]);
  });

  it("Spaten: Schwung und Wucht spielen je Rauschen über den Bus (HL-04)", () => {
    audio.ereignisse([
      { art: "schlag", waffe: "grabenspaten" },
      { art: "wucht", gegnerId: 1, pos: V, richtung: V },
    ]);
    expect(quellen.length).toBe(2);
    expect(anDestination).toEqual(["kompressor"]);
  });

  it("zweiter Nachladeklick liegt auf der Audio-Uhr (currentTime + 0,22)", () => {
    audio.ereignisse([{ art: "nachladen", waffe: "langgewehr-m98" }]);
    expect(startZeiten).toHaveLength(2);
    expect(startZeiten[0]).toBeCloseTo(1, 5);
    expect(startZeiten[1]).toBeCloseTo(1.22, 5);
  });
});
