// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createAudio,
  klangFuer,
  panFuerPeilung,
  relPeilung,
  schussKlangFuer,
  type Audio,
} from "./index";
import { createSim, type SimEreignis } from "../sim";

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

// --- WebAudio-Mock -----------------------------------------------------------
const panners: { pan: { value: number } }[] = [];
let ctxCount = 0;
let quellen: {
  onended: (() => void) | null;
  disconnected: boolean;
  buffer: unknown;
  loop: boolean;
  gestoppt: boolean;
}[] = [];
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
  static aktuell: MockCtx;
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
      loop: false,
      playbackRate: { value: 1 },
      gestoppt: false,
      connect(n: unknown) {
        return n;
      },
      disconnect() {
        q.disconnected = true;
      },
      start(zeit?: number) {
        startZeiten.push(zeit ?? 0);
      },
      stop() {
        q.gestoppt = true;
      },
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
      disconnect() {},
    };
    panners.push(p);
    return p;
  }
  resume() {}
  close() {}
  constructor() {
    MockCtx.aktuell = this;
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

  it("Kulisse nutzt den gemeinsamen Bus und stapelt keine Stimmen pro Frame", () => {
    const sim = createSim(1);
    const { x, y, z } = sim.getState().player.pos;
    sim.spawnEnemy("brocken", { x: x - 3, y, z });
    sim.spawnEnemy("laeufer", { x: x + 6, y, z });
    const state = sim.getState();
    audio.setStumm(true);
    audio.umgebung(state);
    expect(ctxCount).toBe(0);
    audio.setStumm(false);
    audio.umgebung(state);
    expect(panners).toHaveLength(1); // zuerst nur Wind
    MockCtx.aktuell.currentTime += 0.81;
    audio.umgebung(state);
    expect(panners.slice(1).map((p) => p.pan.value)).toEqual([-1]);
    expect(anDestination).toEqual(["kompressor"]);
    audio.umgebung(state);
    expect(panners.length).toBe(2);
    audio.umgebung(null);
    audio.umgebung(state);
    expect(panners.length).toBe(3); // beim Fortsetzen keine sofortige Stimme
  });
  it("welleBricht: Signalhorn (2 Töne) genau einmal", () => {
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
    audio.ereignisse([{ art: "welleBricht", etappe: 1 }]);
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
    expect(
      klangFuer({ art: "nachladen", waffe: "langgewehr-m98", dauerS: 1.6 }),
    ).toEqual({
      klang: "nachladen",
      waffe: "langgewehr-m98",
    });
    expect(klangFuer({ art: "leer", waffe: "langgewehr-m98" })).toEqual({
      klang: "leer",
      waffe: "langgewehr-m98",
    });
    expect(klangFuer(treffer(false))).toEqual({ klang: "treffer" });
    expect(klangFuer(treffer(true))).toEqual({ klang: "kopftreffer" });
    expect(
      klangFuer({ art: "ziehen", hand: "nebenwaffe", waffe: "pistole-p08" }),
    ).toEqual({ klang: "ziehen", waffe: "pistole-p08" });
  });

  it("P08 klingt kürzer und leiser als das M98 (HL-12)", () => {
    const m98 = schussKlangFuer("langgewehr-m98");
    const p08 = schussKlangFuer("pistole-p08");
    expect(p08.rauschDauer).toBeLessThan(m98.rauschDauer);
    expect(p08.knallDauer).toBeLessThan(m98.knallDauer);
    expect(p08.knallGain).toBeLessThan(m98.knallGain);
    expect(schussKlangFuer("gibt-es-nicht")).toEqual(m98);
  });

  it("klangFuer: uebergangStart → pfiff", () => {
    expect(klangFuer({ art: "uebergangStart", etappe: 2 })).toEqual({
      klang: "pfiff",
    });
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
    expect(
      klangFuer({ art: "schlag", waffe: "grabenspaten", ausholenS: 0.1 }),
    ).toEqual({
      klang: "schwung",
      waffe: "grabenspaten",
    });
    expect(
      klangFuer({ art: "schlag", waffe: "grabendolch", ausholenS: 0.1 }),
    ).toEqual({
      klang: "schwung",
      waffe: "grabendolch",
    });
    expect(
      klangFuer({ art: "wucht", gegnerId: 3, pos: V, richtung: V }),
    ).toEqual({ klang: "wucht" });
  });

  it("klangFuer: segmentOffen → einbruch, segmentGeflickt → sandsack", () => {
    expect(
      klangFuer({ art: "segmentOffen", segment: "nische-1", pos: V }),
    ).toEqual({ klang: "einbruch" });
    expect(
      klangFuer({
        art: "segmentGeflickt",
        segment: "nische-1",
        hp: 60,
        pos: V,
      }),
    ).toEqual({ klang: "sandsack" });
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
      { art: "nachladen", waffe: "langgewehr-m98", dauerS: 1.6 },
      { art: "leer", waffe: "langgewehr-m98" },
      treffer(false),
      treffer(true),
      { art: "welleBricht", etappe: 1 },
    ]);
    expect(anDestination).toEqual(["kompressor"]);
  });

  it("Spaten: Schwung und Wucht spielen je Rauschen über den Bus (HL-04)", () => {
    audio.ereignisse([
      { art: "schlag", waffe: "grabenspaten", ausholenS: 0.1 },
      { art: "wucht", gegnerId: 1, pos: V, richtung: V },
    ]);
    expect(quellen.length).toBe(2);
    expect(anDestination).toEqual(["kompressor"]);
  });

  it("ziehen und Dolch-Schwung spielen über den Bus (HL-12)", () => {
    audio.ereignisse([
      { art: "ziehen", hand: "nebenwaffe", waffe: "pistole-p08" },
      { art: "schlag", waffe: "grabendolch", ausholenS: 0.1 },
    ]);
    expect(quellen.length).toBe(2);
    expect(anDestination).toEqual(["kompressor"]);
  });

  it("Brüstung (HL-06): Einbruch und Sandsack spielen über den Bus", () => {
    audio.ereignisse([
      { art: "segmentOffen", segment: "nische-1", pos: V },
      { art: "segmentGeflickt", segment: "nische-1", hp: 60, pos: V },
    ]);
    expect(quellen.length).toBeGreaterThanOrEqual(2);
    expect(anDestination).toEqual(["kompressor"]);
  });

  it("zweiter Nachladeklick liegt auf der Audio-Uhr (currentTime + 0,22)", () => {
    audio.ereignisse([
      { art: "nachladen", waffe: "langgewehr-m98", dauerS: 1.6 },
    ]);
    expect(startZeiten).toHaveLength(2);
    expect(startZeiten[0]).toBeCloseTo(1, 5);
    expect(startZeiten[1]).toBeCloseTo(1.22, 5);
  });
});

import { naechsteLaute } from "./index";
it("HL-17: nur die nächste lebende Stimme mit Richtung", () => {
  const ziele = [8, -1, 0, 4, 3, 2].map((x, i) => ({
    pos: { x, z: 0 },
    zustand: x === 0 ? "tot" : "lauf",
    defId: ["schlurfer", "brocken", "laeufer"][i % 3]!,
  }));
  const stimmen = naechsteLaute({ pos: { x: 0, z: 0 }, yaw: 0 }, ziele);
  expect(stimmen).toEqual([{ distanz: 1, defId: "brocken", pan: -1 }]);
  expect(naechsteLaute({ pos: { x: 50, z: 0 }, yaw: 0 }, ziele)).toEqual([]);
  expect(
    naechsteLaute({ pos: { x: 0, z: 0 }, yaw: Math.PI }, ziele)[0]?.pan,
  ).toBeCloseTo(1);
});

describe("HL-47: echte Wiedergabe im Audio-System", () => {
  let audio: Audio;
  const echt = {
    duration: 1.5,
    sampleRate: 100,
    numberOfChannels: 1,
    getChannelData: () =>
      Float32Array.from({ length: 150 }, (_, i) => (i === 1 ? 0.1 : 0.001)),
  };
  let dekodiert = 0;
  let fehlt = false;
  const audioContext = window.AudioContext;
  const fetchAlt = window.fetch;
  const uhren: { currentTime: number }[] = [];
  class DateiCtx extends MockCtx {
    constructor() {
      super();
      uhren.push(this);
    }
    decodeAudioData() {
      dekodiert++;
      return Promise.resolve(echt);
    }
  }
  const lade = vi.fn(
    async () =>
      ({
        ok: !fehlt,
        arrayBuffer: async () => new ArrayBuffer(16),
      }) as Response,
  );
  beforeEach(() => {
    quellen = [];
    startZeiten = [];
    gains = [];
    panners.length = 0;
    ctxCount = 0;
    puffer = 0;
    anDestination = [];
    fehlt = false;
    dekodiert = 0;
    lade.mockClear();
    window.fetch = lade;
    (window as unknown as { AudioContext: unknown }).AudioContext = DateiCtx;
    audio = createAudio();
  });
  afterEach(() => {
    audio.dispose();
    window.fetch = fetchAlt;
    window.AudioContext = audioContext;
  });
  it("ersetzt Oszillatoren durch geladene Samples und spielt Repetieren verzögert", async () => {
    expect(lade).not.toHaveBeenCalled();
    audio.ereignisse([schuss("langgewehr-m98")]); // sofortiger alter Ton, solange Dateien laden
    await vi.waitFor(() => expect(dekodiert).toBe(5));
    quellen = [];
    startZeiten = [];
    audio.ereignisse([schuss("langgewehr-m98")]);
    expect(quellen.map((q) => q.buffer)).toEqual([echt, echt]);
    expect(startZeiten[0]).toBeCloseTo(1);
    expect(startZeiten[1]).toBeCloseTo(1.29);
    expect(lade).toHaveBeenCalledTimes(5);
    quellen[0]?.onended?.();
    expect(quellen[0]?.disconnected).toBe(true);
  });
  it("der Fast-leer-Hinweis ertönt einmal nach dem passenden Schuss und nicht beim nächsten Frame", async () => {
    const player = {
      pos: { x: 0, z: 0 },
      yaw: 0,
      weapon: { defId: "pistole-p08", imLauf: 1 },
    };
    audio.ereignisse([schuss("pistole-p08")]);
    await vi.waitFor(() => expect(dekodiert).toBe(3));
    quellen = [];
    startZeiten = [];
    audio.ereignisse([schuss("pistole-p08")], player);
    expect(quellen.map((q) => q.buffer === echt)).toEqual([true, false, false]);
    expect(startZeiten[1]).toBeCloseTo(1.18);
    expect(startZeiten[2]).toBeCloseTo(1.245);
    audio.ereignisse([], player);
    expect(quellen).toHaveLength(3);
    audio.ereignisse([schuss("pistole-p08")], {
      ...player,
      weapon: { ...player.weapon, imLauf: 0 },
    });
    expect(quellen).toHaveLength(4);
  });
  describe("Ladegeräusch", () => {
    const stand = (reloading: boolean, defId = "langgewehr-m98") => ({
      pos: { x: 0, z: 0 },
      yaw: 0,
      weapon: { defId, imLauf: 5, reloading },
    });
    const start = {
      art: "nachladen",
      waffe: "langgewehr-m98",
      dauerS: 1.6,
    } as const;
    async function laden() {
      audio.ereignisse([start]);
      await vi.waitFor(() => expect(dekodiert).toBe(1));
      quellen = [];
      audio.ereignisse([start], stand(true));
      expect(quellen).toHaveLength(1);
      uhren.at(-1)!.currentTime += 0.3;
      audio.ereignisse([], stand(true));
      expect(quellen[0]!.gestoppt).toBe(false);
      return quellen[0]!;
    }
    it("verstummt, wenn Sprint das Nachladen abbricht", async () => {
      const q = await laden();
      audio.ereignisse([], stand(false));
      expect(q.gestoppt).toBe(true);
    });
    it("verstummt beim Wechsel zu Nahkampf oder anderer Waffe", async () => {
      const q = await laden();
      audio.ereignisse([], { ...stand(false), weapon: null });
      expect(q.gestoppt).toBe(true);
      audio.ereignisse([start], stand(true));
      audio.ereignisse([], stand(true, "pistole-p08"));
      expect(quellen[1]!.gestoppt).toBe(true);
    });
    it("verstummt in der Pause und beim Tod (umgebung(null))", async () => {
      const q = await laden();
      audio.umgebung(null);
      expect(q.gestoppt).toBe(true);
    });
    it("klingt nach fertigem Nachladen aus", async () => {
      const q = await laden();
      uhren.at(-1)!.currentTime = 1 + 1.6;
      audio.ereignisse([], stand(false));
      audio.ereignisse([], { ...stand(false), weapon: null });
      expect(q.gestoppt).toBe(false);
    });
  });
  it("macht den tödlichen Treffer genau einmal hörbar, auch wenn die Kulisse schweigt", async () => {
    const state = createSim(1).getState();
    audio.umgebung(state);
    audio.umgebung(state);
    await vi.waitFor(() => expect(dekodiert).toBeGreaterThan(40));
    quellen = [];
    const spieler = { pos: { x: 0, z: 0 }, yaw: 0, tot: false };
    audio.ereignisse([], spieler);
    expect(quellen).toHaveLength(0);
    for (let i = 0; i < 3; i++) {
      audio.ereignisse([], { ...spieler, tot: true });
      audio.umgebung(null);
    }
    expect(quellen).toHaveLength(1);
    expect(quellen[0]!.gestoppt).toBe(false);
  });
  it("setzt den Warnton beim M98 hinter den lauten Schussausklang", async () => {
    audio.ereignisse([schuss("langgewehr-m98")]);
    await vi.waitFor(() => expect(dekodiert).toBe(5));
    startZeiten = [];
    audio.ereignisse([schuss("langgewehr-m98")], {
      pos: { x: 0, z: 0 },
      yaw: 0,
      weapon: { defId: "langgewehr-m98", imLauf: 1 },
    });
    // Schuss, Repetieren, zwei Warnklicks vor dem nächsten möglichen Schuss.
    expect(startZeiten).toHaveLength(4);
    expect(startZeiten[2]).toBeGreaterThanOrEqual(1.35);
    expect(startZeiten[3]).toBeLessThan(1 + 60 / 50 - 0.2);
  });
  it("T wechselt nur einmal, auch wenn die Taste gehalten wird", () => {
    const badge = [...document.querySelectorAll("div")].find((d) =>
      d.textContent?.includes("Ton aus"),
    )!;
    const taste = (repeat: boolean) =>
      window.dispatchEvent(
        new KeyboardEvent("keydown", { code: "KeyT", repeat }),
      );
    taste(false);
    expect(badge.hidden).toBe(false);
    taste(true);
    expect(badge.hidden).toBe(false);
    taste(false);
    expect(badge.hidden).toBe(true);
  });
  it("fehlende Samples fallen zurück, ohne jedes Mal erneut anzufragen", async () => {
    fehlt = true;
    audio.ereignisse([schuss("pistole-p08")]);
    await vi.waitFor(() => expect(lade).toHaveBeenCalledTimes(3));
    await Promise.resolve();
    quellen = [];
    audio.ereignisse([schuss("pistole-p08")]);
    expect(quellen).toHaveLength(1);
    expect(quellen[0]?.buffer).not.toBe(echt);
    expect(lade).toHaveBeenCalledTimes(3);
  });
  it("startet drei echte Hintergrund-Loops, trennt Pegel und stoppt sie in der Pause", async () => {
    audio.setUmgebungsLautstaerke(0.65);
    const state = createSim(1).getState();
    audio.umgebung(state);
    await vi.waitFor(() => expect(dekodiert).toBeGreaterThanOrEqual(13));
    audio.umgebung(state);
    const loops = quellen.filter((q) => q.loop && q.buffer === echt);
    expect(loops).toHaveLength(3);
    audio.umgebung(state);
    expect(quellen.filter((q) => q.loop && q.buffer === echt)).toHaveLength(3);
    const busse = gains.filter(
      (g) => (g.ziel as { art?: string } | null)?.art === "kompressor",
    );
    expect(busse.map((g) => g.gain.value)).toEqual([0.8 * 0.65, 0.8]);
    audio.setLautstaerke(0.2);
    expect(busse.map((g) => g.gain.value)).toEqual([0.8 * 0.65, 0.8 * 0.2]);
    audio.umgebung(null);
    expect(loops.every((q) => q.gestoppt)).toBe(true);
    audio.setStumm(true);
    expect(busse.map((g) => g.gain.value)).toEqual([0, 0]);
  });
});
