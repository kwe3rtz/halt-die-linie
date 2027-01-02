/// <reference types="vite/client" />
// Direktionales Audio (AP4-05, minimal) — reiner Client, **außerhalb der Sim**.
// Darf `window` / `AudioContext` benutzen, importiert aus `src/sim` nur Typen und
// liest den State. Reagiert auf strategische Sim-Ereignisse:
//   - Welle 1 beginnt  → Pfiff (HL-05, über das Ereignis `welleStart`)
//   - Welle bricht     → Signalhorn (HL-05, über das Ereignis `welleBricht`)
//   - Segment offen    → Einbruch (HL-06, `segmentOffen`)
//   - Lage gelegt      → Sandsack (HL-06, `segmentGeflickt`)
//   - Vorrücken        → Pfiff (HL-08, `uebergangStart`)
//   - Leuchtrakete     → Abschuss und Zischen (HL-14, `leuchtrakete`)
//   - Feldtelefon      → Kurbelklingeln (#137, `artillerieAngefordert`)
//   - Granate          → Pfeifen und dumpfer Einschlag (#137, `einschlag`)
// HL-47: echte, nachgeladene Geräusche, mit Oszillatoren als Rückfall.
// Stummschaltbar (Taste `T`), getrennte Effekt- und Umgebungslautstärke.
// Echte VO / Funk / Musik (mit einer Callout-Grammatik über die realen Linien-
// und Zonennamen) ist ein späteres Paket (AP7).
import {
  grabenflinteM97,
  enfeldMk3,
  karabinerM98,
  webbleyMk6,
} from "../data/neue-waffen";
import { bauart, grabendolch, pistoleP08 } from "../data/waffen";
import { TON_TASTE } from "../input";
import type { SimState, SimEreignis } from "../sim";
import {
  dateiKlaenge,
  erzeugeDateiPuffer,
  fastLeer,
  istSchlagwaffe,
  klangKontext,
  type DateiGruppe,
} from "./dateien";
import { dateiMischung, mischePcm } from "./mischung";
import { erzeugeSzenenklang } from "./szenenklang";
import { erzeugeVerletzungsTakt } from "./verletzungsgeraeusche";

/** Relativer Peilwinkel Spieler→Ziel, [-π, π]. 0 = geradeaus, + = rechts. */
export function relPeilung(
  from: { x: number; z: number },
  yaw: number,
  to: { x: number; z: number },
): number {
  let rel = Math.atan2(to.x - from.x, to.z - from.z) - yaw;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  return rel;
}

/** Peilwinkel → Stereo-Pan [-1, 1]. Rechts vom Spieler = +. */
export function panFuerPeilung(rel: number): number {
  return Math.max(-1, Math.min(1, Math.sin(rel)));
}

export type KlangId =
  | "schuss"
  | "nachladen"
  | "leer"
  | "treffer"
  | "kopftreffer"
  | "pfiff"
  | "signalhorn"
  | "schwung"
  | "wucht"
  | "heulen"
  | "holzschlag"
  | "einbruch"
  | "sandsack"
  | "ziehen"
  | "leuchtrakete"
  | "telefon"
  | "einschlag";

/**
 * Ordnet ein Sim-Ereignis einem Klang zu (rein). `kill` → null: der Treffer-Ton
 * im selben Tick reicht.
 */
export function klangFuer(
  e: SimEreignis,
): { klang: KlangId; waffe?: string } | null {
  switch (e.art) {
    case "schuss":
    case "nachladen":
    case "leer":
      return { klang: e.art, waffe: e.waffe };
    case "treffer":
      return { klang: e.kopf ? "kopftreffer" : "treffer" };
    // Der Pfiff eröffnet die Etappe (Welle 1); spätere Wellen bleiben still.
    case "welleStart":
      return e.welle === 1 ? { klang: "pfiff" } : null;
    case "welleBricht":
      return { klang: "signalhorn" };
    // Vorrücken (HL-08): der Pfiff schickt den Mann in den Verbindungsgraben.
    case "uebergangStart":
      return { klang: "pfiff" };
    case "stossBeginn":
      return { klang: "heulen" };
    case "segmentSchlag":
      return { klang: "holzschlag" };
    case "nebel":
      return null;
    case "kill":
      return null;
    // Waffenwechsel (HL-12): kurzer Metallklick beim Ziehen.
    case "ziehen":
      return { klang: "ziehen", waffe: e.waffe };
    // Brüstung (HL-06): ein Segment bricht ein, eine Lage Sandsäcke liegt.
    case "segmentOffen":
      return { klang: "einbruch" };
    case "segmentGeflickt":
      return { klang: "sandsack" };
    // Spaten (HL-04): jeder Schlag rauscht durch die Luft, ein überlebender
    // Gegner bekommt den dumpfen Wucht-Ton dazu. Der Dolch (HL-12) zischt
    // kürzer und heller, deshalb trägt der Schwung die Waffe mit.
    case "schlag":
      return { klang: "schwung", waffe: e.waffe };
    case "wucht":
      return { klang: "wucht" };
    // Leuchtrakete (HL-14): dumpfer Abschuss, Zischen beim Aufstieg.
    case "leuchtrakete":
      return { klang: "leuchtrakete" };
    // Plündern (HL-15): kurzer Klick, wenn der Fund im Brotbeutel ist.
    case "fund":
      return { klang: "ziehen" };
    // Artilleriefeuer (#137): Klingeln am Feldtelefon, dann die Granaten.
    case "artillerieAngefordert":
      return { klang: "telefon" };
    case "einschlag":
      return { klang: "einschlag" };
  }
}

/**
 * Schuss-Klangwerte je Waffe: M98 lauter/tiefer, MP 18 kürzer/heller, P08
 * (HL-12) noch kürzer, heller und leiser.
 */
export interface SchussKlang {
  rauschDauer: number;
  rauschFreq: number;
  rauschGain: number;
  knallFreq: number;
  knallDauer: number;
  knallGain: number;
}
const SCHUSS_M98: SchussKlang = {
  rauschDauer: 0.09,
  rauschFreq: 1800,
  rauschGain: 0.26,
  knallFreq: 110,
  knallDauer: 0.14,
  knallGain: 0.3,
};
const SCHUSS_KLANG: Record<string, SchussKlang> = {
  "langgewehr-m98": SCHUSS_M98,
  [grabenflinteM97.id]: {
    ...SCHUSS_M98,
    knallFreq: 78,
    knallDauer: 0.24,
    rauschFreq: 1250,
    rauschDauer: 0.17,
  },
  "sturm-mp-18": {
    rauschDauer: 0.05,
    rauschFreq: 3200,
    rauschGain: 0.16,
    knallFreq: 170,
    knallDauer: 0.07,
    knallGain: 0.17,
  },
  [pistoleP08.id]: {
    rauschDauer: 0.04,
    rauschFreq: 3800,
    rauschGain: 0.14,
    knallFreq: 210,
    knallDauer: 0.06,
    knallGain: 0.14,
  },
  // HL-71: Enfeld etwas heller als das M98, der kurze Karabiner knallt
  // schärfer, der Webbley tiefer und satter als die P08.
  [enfeldMk3.id]: { ...SCHUSS_M98, rauschFreq: 2000, knallFreq: 120 },
  [karabinerM98.id]: {
    ...SCHUSS_M98,
    rauschFreq: 2300,
    rauschGain: 0.28,
    knallFreq: 130,
  },
  [webbleyMk6.id]: {
    rauschDauer: 0.06,
    rauschFreq: 2800,
    rauschGain: 0.18,
    knallFreq: 150,
    knallDauer: 0.09,
    knallGain: 0.2,
  },
};

/** Schuss-Klangwerte zur Waffen-Id; unbekannt → M98. */
export function schussKlangFuer(waffe: string): SchussKlang {
  return SCHUSS_KLANG[waffe] ?? SCHUSS_M98;
}

/** Höchstens so viele Klänge je Frame (Dauerfeuer, Mehrfachticks). */
const MAX_KLAENGE_PRO_FRAME = 8;

type Ort = { x: number; z: number };
export function naechsteLaute(
  spieler: { pos: Ort; yaw: number },
  gegner: readonly { pos: Ort; zustand: string; defId: string }[],
) {
  return gegner
    .filter((e) => e.zustand !== "tot")
    .map((e) => ({
      defId: e.defId,
      distanz: Math.hypot(e.pos.x - spieler.pos.x, e.pos.z - spieler.pos.z),
      pan: panFuerPeilung(relPeilung(spieler.pos, spieler.yaw, e.pos)),
    }))
    .sort((a, b) => a.distanz - b.distanz)
    .filter((e) => e.distanz <= 18)
    .slice(0, 1);
}

export interface Audio {
  umgebung(state: Readonly<SimState> | null): void;
  /** Pro Frame: Sim-Ereignisse (Schuss, Treffer, Nachladen …) hörbar machen. */
  ereignisse(
    liste: readonly SimEreignis[],
    spieler?: {
      pos: Ort;
      yaw: number;
      /** Wechsel auf `true`: der tödliche Treffer wird hörbar. */
      tot?: boolean;
      /** `reloading: false` vor der Zeit beendet das Ladegeräusch. */
      weapon?: { defId: string; imLauf: number; reloading?: boolean } | null;
    },
  ): void;
  setStumm(stumm: boolean): void;
  /**
   * Effektlautstärke 0..1 (#38): Bus-Gain = `BUS_GAIN · wert`. Wird gemerkt
   * und gilt auch für einen Bus, der erst beim ersten Ton entsteht.
   */
  setLautstaerke(wert: number): void;
  setUmgebungsLautstaerke(wert: number): void;
  dispose(): void;
}

/** Lautstärke des gemeinsamen Busses (vor dem Kompressor). */
const BUS_GAIN = 0.8;
/** Spitzenpegel der Platzhalter-Töne vor dem Bus; ergibt wie bisher ~0,22. */
const TON_PEAK = 0.22 / BUS_GAIN;
type AudioCtor = new () => AudioContext;

/**
 * Zwei kurze, helle Metall-Klicks nach dem vorletzten Schuss: [Hz, Dauer s,
 * Spitze, Verzögerung s]. Beim M98 später und kräftiger, sonst gingen sie im
 * lauten Schussausklang unter.
 */
const WARNTON = [
  [5800, 0.037, 0.21, 0.18],
  [6900, 0.024, 0.16, 0.245],
] as const;
const WARNTON_M98 = [
  [5800, 0.09, 0.3, 0.38],
  [6900, 0.07, 0.3, 0.48],
] as const;
/** So kurz vor dem Ende gilt das Nachladen als fertig (Bild- und Audio-Uhr). */
const LADEN_TOLERANZ_S = 0.1;

export function createAudio(parent: HTMLElement = document.body): Audio {
  const doc = parent.ownerDocument;
  const win = doc.defaultView ?? window;

  let ctx: AudioContext | null = null;
  let stumm = false;
  let lautstaerke = 1;
  let umgebungsLautstaerke = 1;
  let beendet = false;

  // Kleiner Stumm-Indikator (nur sichtbar wenn stumm).
  const badge = doc.createElement("div");
  badge.textContent = "🔇 Ton aus (T)";
  badge.style.cssText =
    "position:fixed;right:14px;top:10px;z-index:2147483645;pointer-events:none;" +
    "font:11px/1 ui-sans-serif,system-ui,sans-serif;color:#e6ece0;opacity:0.75;" +
    "text-shadow:0 1px 2px rgba(0,0,0,0.8)";
  badge.hidden = true;
  parent.appendChild(badge);

  const ctor = (win as unknown as { AudioContext?: AudioCtor }).AudioContext;

  const sicherCtx = (): AudioContext | null => {
    if (beendet || stumm || !ctor) {
      return null;
    }
    if (!ctx) {
      try {
        ctx = new ctor();
      } catch {
        ctx = null;
        return null;
      }
    }
    if (ctx.state === "suspended") {
      void ctx.resume()?.catch(() => undefined);
    }
    return ctx;
  };

  const ton = (
    freq: number,
    dauer: number,
    pan: number,
    typ: OscillatorType,
  ): void => {
    const ac = sicherCtx();
    if (!ac) {
      return;
    }
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    osc.type = typ;
    osc.frequency.value = freq;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(TON_PEAK, now + 0.02);
    gain.gain.linearRampToValueAtTime(0, now + dauer);
    const panner = ac.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    osc.connect(gain).connect(panner).connect(holeBus(ac));
    osc.start(now);
    osc.stop(now + dauer + 0.05);
  };

  // Zwei getrennte Gain-Busse, aber weiterhin nur ein gemeinsamer
  // Kompressor am Ausgang. T setzt beide Busse sofort auf Null.
  let bus: GainNode | null = null;
  let umgebungsBus: GainNode | null = null;
  let kompressor: DynamicsCompressorNode | null = null;
  let busCtx: AudioContext | null = null;
  const busPegel = (wert: number) => (stumm ? 0 : BUS_GAIN * wert);
  const holeBus = (ac: AudioContext, umgebung = false): AudioNode => {
    if (!kompressor || busCtx !== ac) {
      kompressor = ac.createDynamicsCompressor();
      kompressor.connect(ac.destination);
      busCtx = ac;
      bus = umgebungsBus = null;
    }
    let aus = umgebung ? umgebungsBus : bus;
    if (!aus) {
      aus = ac.createGain();
      aus.gain.value = busPegel(umgebung ? umgebungsLautstaerke : lautstaerke);
      aus.connect(kompressor);
      if (umgebung) umgebungsBus = aus;
      else bus = aus;
    }
    return aus;
  };
  const busAbgleichen = () => {
    if (bus) bus.gain.value = busPegel(lautstaerke);
    if (umgebungsBus) umgebungsBus.gain.value = busPegel(umgebungsLautstaerke);
  };
  const begrenze = (wert: number) =>
    Number.isFinite(wert) ? Math.max(0, Math.min(1, wert)) : 1;

  // Die MP3s liegen im public-Ordner. Erst nach dem ersten Hörereignis bzw.
  // dem Betreten des Grabens asynchron laden, nicht beim App-Start.
  let dateiPuffer: ReturnType<typeof erzeugeDateiPuffer> | null = null;
  const holeDateien = (ac: AudioContext) => {
    if (!win.fetch || typeof ac.decodeAudioData !== "function") return null;
    dateiPuffer ??= erzeugeDateiPuffer(
      async (url, signal, gruppe) => {
        const antwort = await win.fetch(url, { signal });
        if (!antwort.ok) throw new Error("Geräusch fehlt");
        const puffer = await ac.decodeAudioData(await antwort.arrayBuffer());
        if (dateiMischung(gruppe)) {
          const kanaele = Array.from(
            { length: puffer.numberOfChannels },
            (_, i) => puffer.getChannelData(i),
          );
          if (!mischePcm(kanaele, puffer.sampleRate, gruppe))
            throw new Error("Geräusch zu leise");
        }
        return puffer;
      },
      import.meta.env.BASE_URL,
    );
    return dateiPuffer;
  };
  const aktiveDateien = new Set<AudioBufferSourceNode>();
  const MAX_DATEIEN_GLEICHZEITIG = 28;
  function starteDatei(
    ac: AudioContext,
    puffer: AudioBuffer,
    ausgang: AudioNode,
    pegel: number,
    pan: number,
    versatz = 0,
    loop = false,
    tempo = 1,
    maxDauer?: number,
    ab = 0,
  ) {
    const quelle = ac.createBufferSource();
    quelle.buffer = puffer;
    quelle.loop = loop;
    quelle.playbackRate.value = tempo;
    const gain = ac.createGain();
    gain.gain.value = pegel;
    const ort = ac.createStereoPanner();
    ort.pan.value = pan;
    quelle.connect(gain).connect(ort).connect(ausgang);
    aktiveDateien.add(quelle);
    quelle.onended = () => {
      aktiveDateien.delete(quelle);
      quelle.disconnect();
      gain.disconnect();
      ort.disconnect();
    };
    if (!loop && maxDauer !== undefined)
      quelle.start(
        ac.currentTime + versatz,
        ab,
        Math.min(puffer.duration - ab, maxDauer),
      );
    else quelle.start(ac.currentTime + versatz);
    return quelle;
  }
  function spieleDatei(
    ac: AudioContext,
    gruppe: DateiGruppe,
    pegel: number,
    pan: number,
    ausgang: AudioNode,
    versatz = 0,
    tempo = 1,
    ausschnitt?: { ab: number; dauer: number },
  ): AudioBufferSourceNode | "voll" | null {
    const p = holeDateien(ac)?.hole(gruppe);
    if (!p) return null;
    // Bei Last lieber einen einzelnen Klang weglassen, als Quellen stapeln.
    if (aktiveDateien.size >= MAX_DATEIEN_GLEICHZEITIG) return "voll";
    return starteDatei(
      ac,
      p,
      ausgang,
      pegel,
      pan,
      versatz,
      false,
      tempo,
      ausschnitt?.dauer ?? dateiMischung(gruppe)?.dauer,
      ausschnitt?.ab,
    );
  }

  // Das laufende Ladegeräusch; `bis` = wann das Nachladen fertig wäre.
  let laden: {
    quelle: AudioBufferSourceNode;
    waffe: string;
    bis: number;
  } | null = null;
  const stoppeLaden = () => {
    laden?.quelle.stop();
    laden = null;
  };
  /** Abgebrochen (Sprint, Klick, Wechsel) → still; fertig → ausklingen. */
  const pruefeLaden = (
    waffe: { defId: string; reloading?: boolean } | null | undefined,
  ) => {
    if (!laden) return;
    if (ctx && ctx.currentTime >= laden.bis - LADEN_TOLERANZ_S) laden = null;
    else if (waffe?.defId !== laden.waffe || waffe.reloading === false)
      stoppeLaden();
  };
  let warTot = true;

  // Rauschpuffer einmal je Kontext (0,25 s Weißrauschen).
  let rauschPuffer: AudioBuffer | null = null;
  let rauschCtx: AudioContext | null = null;
  const holeRauschen = (ac: AudioContext): AudioBuffer => {
    if (!rauschPuffer || rauschCtx !== ac) {
      const len = Math.floor(ac.sampleRate * 0.25) || 11025;
      const buf = ac.createBuffer(1, len, ac.sampleRate || 44100);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) {
        d[i] = Math.random() * 2 - 1;
      }
      rauschPuffer = buf;
      rauschCtx = ac;
    }
    return rauschPuffer;
  };

  /** Gefilterter Rauschstoß mit schnellem exponentiellem Abklingen. */
  const rauschen = (
    ac: AudioContext,
    filter: BiquadFilterType,
    freq: number,
    dauer: number,
    peak: number,
    verzoegerung = 0,
    ausgang: AudioNode = holeBus(ac),
  ): void => {
    const now = ac.currentTime + verzoegerung;
    const quelle = ac.createBufferSource();
    quelle.buffer = holeRauschen(ac);
    const f = ac.createBiquadFilter();
    f.type = filter;
    f.frequency.value = freq;
    f.Q.value = 0.8;
    const g = ac.createGain();
    g.gain.setValueAtTime(peak, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dauer);
    quelle.connect(f).connect(g).connect(ausgang);
    quelle.onended = () => {
      quelle.disconnect();
      f.disconnect();
      g.disconnect();
    };
    quelle.start(now);
    quelle.stop(now + dauer + 0.02);
  };

  /** Tiefer Schlag: Sinus mit fallender Tonhöhe, schnelles Abklingen. */
  const schlag = (
    ac: AudioContext,
    freq: number,
    dauer: number,
    peak: number,
    verzoegerung = 0,
    ausgang: AudioNode = holeBus(ac),
  ): void => {
    const now = ac.currentTime + verzoegerung;
    const osc = ac.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.4, now + dauer);
    const g = ac.createGain();
    g.gain.setValueAtTime(peak, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dauer);
    osc.connect(g).connect(ausgang);
    osc.onended = () => {
      osc.disconnect();
      g.disconnect();
    };
    osc.start(now);
    osc.stop(now + dauer + 0.02);
  };

  /** Trillerpfeife: hoher Sinus, zwei kurze Stöße mit Tonhöhen-Hub. */
  const pfiff = (ac: AudioContext): void => {
    for (const [start, dauer] of [
      [0, 0.18],
      [0.24, 0.32],
    ] as const) {
      const now = ac.currentTime + start;
      const osc = ac.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(2300, now);
      osc.frequency.exponentialRampToValueAtTime(2700, now + dauer);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.16, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dauer);
      osc.connect(g).connect(holeBus(ac));
      osc.onended = () => {
        osc.disconnect();
        g.disconnect();
      };
      osc.start(now);
      osc.stop(now + dauer + 0.02);
    }
  };

  /**
   * Luftzug: Bandpass-Rauschen, dessen Mittenfrequenz in `dauer` von `von`
   * nach `nach` gleitet, mit weichem Ein- und Ausblenden.
   */
  const rauschSweep = (
    ac: AudioContext,
    von: number,
    nach: number,
    dauer: number,
    peak: number,
  ): void => {
    const now = ac.currentTime;
    const quelle = ac.createBufferSource();
    quelle.buffer = holeRauschen(ac);
    const f = ac.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = 1.2;
    f.frequency.setValueAtTime(von, now);
    f.frequency.exponentialRampToValueAtTime(nach, now + dauer);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(peak, now + dauer * 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dauer);
    quelle.connect(f).connect(g).connect(holeBus(ac));
    quelle.onended = () => {
      quelle.disconnect();
      f.disconnect();
      g.disconnect();
    };
    quelle.start(now);
    quelle.stop(now + dauer + 0.02);
  };

  const spieleKlang = (
    ac: AudioContext,
    klang: KlangId,
    waffe: string | undefined,
    pan: number,
  ): void => {
    switch (klang) {
      case "schuss": {
        const k = schussKlangFuer(waffe ?? "");
        rauschen(ac, "bandpass", k.rauschFreq, k.rauschDauer, k.rauschGain);
        schlag(ac, k.knallFreq, k.knallDauer, k.knallGain);
        break;
      }
      case "nachladen": {
        if (waffe === grabenflinteM97.id) {
          rauschen(ac, "bandpass", 1800, 0.08, 0.2, 0.13);
          break;
        }
        // Zwei metallische Klicks (Verschluss auf, zu).
        rauschen(ac, "highpass", 4500, 0.03, 0.14);
        // Zweiter Klick auf der Audio-Uhr, kein Timer.
        rauschen(ac, "highpass", 3200, 0.04, 0.16, 0.22);
        break;
      }
      case "leer":
        rauschen(
          ac,
          "highpass",
          waffe === grabenflinteM97.id ? 3100 : 5000,
          0.025,
          0.12,
        );
        break;
      case "treffer":
        schlag(ac, 150, 0.08, 0.2);
        rauschen(ac, "lowpass", 600, 0.06, 0.12);
        break;
      case "kopftreffer":
        rauschen(ac, "highpass", 2500, 0.05, 0.2);
        schlag(ac, 190, 0.09, 0.22);
        break;
      case "pfiff":
        pfiff(ac);
        break;
      case "signalhorn":
        signalhorn(0);
        break;
      case "schwung":
        if (waffe === grabendolch.id) {
          // Dolch (HL-12): kurzer, heller Zischer.
          rauschSweep(ac, 4200, 1600, 0.09, 0.1);
        } else {
          // Spaten zischt durch die Luft: Rauschen, hell → dunkel.
          rauschSweep(ac, 2600, 700, 0.18, 0.14);
        }
        break;
      case "ziehen":
        // Waffe gezogen (HL-12): ein kurzer, heller Metallklick.
        rauschen(ac, "highpass", 3800, 0.035, 0.13);
        break;
      case "wucht":
        // Dumpfer, tiefer Aufprall: tiefer Sinus plus gedämpftes Rauschen.
        schlag(ac, 85, 0.16, 0.3);
        rauschen(ac, "lowpass", 320, 0.09, 0.16);
        break;
      case "heulen":
      case "holzschlag":
      case "einbruch": {
        // Warnungen ohne Entfernungsabfall und unabhängig vom Limit für Nebengeräusche.
        const bus = holeBus(ac);
        if (klang === "heulen") {
          const ruf = holeDateien(ac)?.hole("tote-schrei");
          if (ruf) {
            starteDatei(ac, ruf, bus, 0.62, pan);
            break;
          }
        }
        const ort = ac.createStereoPanner();
        ort.pan.value = pan;
        ort.connect(bus);
        if (klang === "heulen") {
          // Solange die Aufnahme nachlädt, ersetzt ein fallender Ruf das Heulen.
          schlag(ac, 620, 0.95, 0.27, 0, ort);
          rauschen(ac, "bandpass", 720, 0.65, 0.32, 0, ort);
        } else if (klang === "holzschlag") {
          schlag(ac, 155, 0.21, 0.55, 0, ort);
          rauschen(ac, "lowpass", 750, 0.14, 0.47, 0, ort);
        } else {
          schlag(ac, 60, 0.45, 0.48, 0, ort);
          rauschen(ac, "bandpass", 1750, 0.16, 0.55, 0, ort);
          rauschen(ac, "lowpass", 480, 0.3, 0.4, 0.12, ort);
        }
        break;
      }
      case "sandsack":
        // Ein Sack plumpst auf die Lage: kurzer dumpfer Klopfer mit Sandrieseln.
        schlag(ac, 110, 0.1, 0.22);
        rauschen(ac, "bandpass", 900, 0.12, 0.1);
        break;
      case "leuchtrakete":
        // Dumpfer Abschuss, dann zischt die Rakete hoch und ploppt auf.
        schlag(ac, 90, 0.12, 0.26);
        rauschen(ac, "highpass", 2400, 0.9, 0.08, 0.05);
        rauschen(ac, "bandpass", 700, 0.25, 0.1, 1.0);
        break;
      case "telefon":
        // Kurbel-Feldtelefon: zwei kurze, schnarrende Klingelstöße.
        ton(880, 0.12, 0, "square");
        rauschen(ac, "bandpass", 2200, 0.15, 0.06, 0.2);
        break;
      case "einschlag":
        // Schwerer, dumpfer Einschlag, danach rieselt Erde.
        schlag(ac, 45, 0.7, 0.42);
        rauschen(ac, "lowpass", 300, 0.9, 0.3, 0.05);
        break;
    }
  };

  const signalhorn = (pan: number): void => {
    ton(196, 0.5, pan, "sawtooth");
    ton(262, 0.45, pan, "sawtooth");
  };

  // Hintergrundschleifen teilen sich den eigenen Umgebungsbus; die Stimmen
  // und Schritte sind Effekte. Bei Pause/Nicht-Einsatz die Kulisse stoppen.
  let kulisse: GainNode | null = null;
  let stimmenKulisse: GainNode | null = null;
  let windAb = 0,
    donnerAb = 0,
    stimmenAb = 0;
  let vorgeladen = false;
  const loops = new Map<DateiGruppe, AudioBufferSourceNode>();
  const szenenklang = erzeugeSzenenklang();
  const loopGruppen = [
    ["umgebung-wind", 0.14],
    ["umgebung-artillerie", 0.1],
    ["umgebung-regen", 0.08],
  ] as const;
  const stoppeUmgebung = () => {
    for (const q of loops.values()) {
      q.stop();
      aktiveDateien.delete(q);
    }
    loops.clear();
    kulisse?.disconnect();
    kulisse = null;
  };
  // Eigener Abzweig am Effektbus: bei Heilung oder Pause wird auch ein
  // gerade laufender Atemzug bzw. der zweite Pulsschlag sofort still.
  const verletzungsTakt = erzeugeVerletzungsTakt();
  let verletzungsBus: GainNode | null = null;
  const stoppeVerletzung = () => {
    verletzungsBus?.disconnect();
    verletzungsBus = null;
    verletzungsTakt.zuruecksetzen();
  };
  const ruhe = () => {
    stoppeVerletzung();
    stoppeUmgebung();
    stoppeLaden();
    stimmenKulisse?.disconnect();
    stimmenKulisse = null;
    szenenklang.zuruecksetzen();
  };
  const umgebung = (state: Readonly<SimState> | null) => {
    if (!state || stumm || (lautstaerke === 0 && umgebungsLautstaerke === 0)) {
      ruhe();
      return;
    }
    const ac = sicherCtx();
    if (!ac || ac.state !== "running") return;
    const jetzt = ac.currentTime;
    const dateien = holeDateien(ac);
    // Erst im Einsatz, begrenzte parallele Hintergrund-Abrufe.
    if (!vorgeladen && dateien) {
      vorgeladen = true;
      dateien.vorladen([
        ...(["pistole", "revolver"].includes(
          bauart(state.player.weapon?.defId) ?? "",
        )
          ? (["p08-schuss", "m98-schuss"] as const)
          : (["m98-schuss", "p08-schuss"] as const)),
        "tote-schrei",
        "m98-repetieren",
        "m98-ladestreifen",
        "p08-nachladen",
        ...loopGruppen.map(([gruppe]) => gruppe),
        "leer",
        "tote-stoehnen",
        "spieler-schritte",
        "tote-schritte",
        "tote-treffer",
        "tote-kopftreffer",
        "tote-sterben",
        "pfiff",
        "signalhorn",
        "spaten-schwung",
        "spaten-treffer",
        "dolch-stich",
        "stacheldraht",
        "tote-angriff",
        "tote-klettern",
        "spieler-getroffen",
        "spieler-atmen",
        "luft-anhalten",
        "leuchtrakete",
        "sandsack",
      ]);
    }
    const stille = state.wave.welle === 3 && state.wave.phase === "pause";
    if (umgebungsLautstaerke > 0) {
      if (!kulisse) {
        kulisse = ac.createGain();
        kulisse.connect(holeBus(ac, true));
        windAb = jetzt;
        donnerAb = jetzt + 4;
      }
      for (const [gruppe, pegel] of loopGruppen) {
        if (stille && gruppe === "umgebung-wind") {
          loops.get(gruppe)?.stop();
          loops.delete(gruppe);
          continue;
        }
        if (loops.has(gruppe)) continue;
        const p = dateien?.hole(gruppe);
        if (p)
          loops.set(gruppe, starteDatei(ac, p, kulisse, pegel, 0, 0, true));
      }
    } else stoppeUmgebung();
    if (lautstaerke > 0 && !stimmenKulisse) {
      stimmenKulisse = ac.createGain();
      stimmenKulisse.connect(holeBus(ac));
      stimmenAb = jetzt + 0.8;
    } else if (lautstaerke === 0 && stimmenKulisse) {
      stimmenKulisse.disconnect();
      stimmenKulisse = null;
    }
    function laut(
      kontext: AudioContext,
      ausgang: AudioNode,
      art: "wind" | "donner" | "atem" | "stimme" | "bruellen",
      pan: number,
      pegel: number,
      dauer: number,
      hz: number,
      versatz = 0,
    ) {
      const start = jetzt + versatz;
      const filter = kontext.createBiquadFilter();
      filter.type = art === "donner" ? "lowpass" : "bandpass";
      filter.frequency.setValueAtTime(hz, start);
      filter.frequency.exponentialRampToValueAtTime(hz * 0.56, start + dauer);
      const gain = kontext.createGain();
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(
        pegel,
        start + dauer * (art === "wind" ? 0.45 : 0.09),
      );
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dauer);
      const ort = kontext.createStereoPanner();
      ort.pan.value = pan;
      filter.connect(gain).connect(ort).connect(ausgang);
      if (art === "stimme" || art === "bruellen") {
        const ton = kontext.createOscillator();
        ton.type = art === "bruellen" ? "sawtooth" : "triangle";
        ton.frequency.setValueAtTime(hz / 2, start);
        ton.frequency.exponentialRampToValueAtTime(hz * 0.31, start + dauer);
        ton.connect(filter);
        ton.onended = () => {
          ton.disconnect();
          filter.disconnect();
          gain.disconnect();
          ort.disconnect();
        };
        ton.start(start);
        ton.stop(start + dauer);
      } else {
        const quelle = kontext.createBufferSource();
        quelle.buffer = holeRauschen(kontext);
        quelle.loop = true;
        quelle.connect(filter);
        quelle.onended = () => {
          quelle.disconnect();
          filter.disconnect();
          gain.disconnect();
          ort.disconnect();
        };
        quelle.start(start);
        quelle.stop(start + dauer);
      }
    }
    if (state.player.tot || lautstaerke === 0) stoppeVerletzung();
    else {
      const takt = verletzungsTakt.schritt(state.player.hp, jetzt);
      if (takt.wechsel) {
        verletzungsBus?.disconnect();
        verletzungsBus = null;
      }
      if (takt.stufe >= 2 && !verletzungsBus) {
        verletzungsBus = ac.createGain();
        verletzungsBus.connect(holeBus(ac));
      }
      if (verletzungsBus && takt.atem) {
        const pegel = takt.stufe === 3 ? 0.15 : 0.1;
        if (
          !spieleDatei(ac, "spieler-atmen", pegel, 0, verletzungsBus, 0, 1, {
            ab: 0,
            dauer: takt.stufe === 3 ? 0.95 : 1.3,
          })
        ) {
          laut(ac, verletzungsBus, "atem", 0, pegel * 0.6, 0.42, 950);
          laut(ac, verletzungsBus, "atem", 0, pegel * 0.4, 0.36, 720, 0.47);
        }
      }
      if (verletzungsBus && takt.herz) {
        schlag(ac, 75, 0.13, 0.14, 0, verletzungsBus);
        schlag(ac, 62, 0.12, 0.09, 0.15, verletzungsBus);
      }
    }
    // Fehlende echte Hintergrunddateien: die bisherigen leisen Platzhalter.
    if (!stille && kulisse && !loops.has("umgebung-wind") && jetzt >= windAb) {
      laut(
        ac,
        kulisse,
        "wind",
        Math.random() - 0.5,
        0.085,
        4,
        430 + Math.random() * 240,
      );
      windAb = jetzt + 1.6;
    }
    if (kulisse && !loops.has("umgebung-artillerie") && jetzt >= donnerAb) {
      laut(ac, kulisse, "donner", Math.random() * 2 - 1, 0.85, 2.4, 140);
      donnerAb = jetzt + 8 + Math.random() * 12;
    }
    const neue = szenenklang.abgleichen(state);
    if (!stimmenKulisse) return;
    for (const k of neue) {
      const pan = k.pos
        ? panFuerPeilung(relPeilung(state.player.pos, state.player.yaw, k.pos))
        : 0;
      const tempo =
        k.gruppe === "spieler-schritte" || k.gruppe === "tote-schritte"
          ? 0.94 + Math.random() * 0.13
          : 1;
      spieleDatei(
        ac,
        k.gruppe,
        k.pegel,
        pan,
        stimmenKulisse,
        0,
        tempo,
        k.ausschnitt,
      );
    }
    if (jetzt >= stimmenAb) {
      // Keine versetzte Gruppe aus vier Stimmen. Der nächste lebende Tote
      // gibt die Richtung vor, die Aufnahme kann vollständig ausklingen.
      const stimmen = naechsteLaute(state.player, state.enemies);
      const ausgang = stimmenKulisse;
      stimmen.forEach(({ distanz, pan, defId }) => {
        const g = 0.17 / (1 + distanz / 7);

        const tempo =
          defId === "brocken" ? 0.82 : defId === "laeufer" ? 1.12 : 1;
        if (spieleDatei(ac, "tote-stoehnen", g, pan, ausgang, 0, tempo)) return;
        // Für fehlende MP3 dieselben richtungsabhängigen Platzhalter wie bisher.
        if (defId === "laeufer") {
          for (const t of [0, 0.28])
            laut(ac, ausgang, "atem", pan, g * 2, 0.24, 1450, t);
        } else if (defId === "brocken")
          laut(ac, ausgang, "bruellen", pan, g * 1.6, 1.3, 172);
        else laut(ac, ausgang, "stimme", pan, g, 0.95, 285);
      });
      stimmenAb =
        jetzt + (stimmen.length ? 3.2 + stimmen[0]!.distanz * 0.09 : 0.25);
    }
  };
  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.code === TON_TASTE && !e.repeat) {
      stumm = !stumm;
      badge.hidden = !stumm;
      busAbgleichen();
      if (stumm) ruhe();
    }
  };
  win.addEventListener("keydown", onKeyDown);

  return {
    umgebung,
    ereignisse: (liste, spieler) => {
      if (lautstaerke === 0) return;
      let n = 0;
      for (let i = 0; i < liste.length; i++) {
        const e = liste[i]!;
        const kontext = klangKontext(liste, i);
        if (kontext.wuchtBereitsVertont) continue;
        const k = klangFuer(e);
        const dateien = dateiKlaenge(e, kontext.nahkampf);
        if (!k && !dateien.length) continue;
        if (
          n >= MAX_KLAENGE_PRO_FRAME &&
          e.art !== "segmentOffen" &&
          e.art !== "segmentSchlag" &&
          e.art !== "stossBeginn"
        )
          continue;
        const ac = sicherCtx();
        if (!ac) return;
        const pan =
          spieler && "pos" in e && e.art !== "schuss"
            ? panFuerPeilung(relPeilung(spieler.pos, spieler.yaw, e.pos))
            : 0;
        const haupt = dateien[0];
        const echt =
          haupt &&
          spieleDatei(
            ac,
            haupt.gruppe,
            haupt.pegel,
            pan,
            holeBus(ac),
            haupt.versatz,
            haupt.tempo,
          );
        if (e.art === "nachladen") {
          stoppeLaden();
          if (echt && echt !== "voll")
            laden = {
              quelle: echt,
              waffe: e.waffe,
              bis: ac.currentTime + e.dauerS,
            };
        }
        if (!echt && k)
          spieleKlang(
            ac,
            istSchlagwaffe(kontext.nahkampf) ? "wucht" : k.klang,
            k.waffe,
            pan,
          );
        for (const zusatz of dateien.slice(1))
          spieleDatei(
            ac,
            zusatz.gruppe,
            zusatz.pegel,
            pan,
            holeBus(ac),
            zusatz.versatz,
            zusatz.tempo,
          );
        n++;
      }
      if (spieler) pruefeLaden(spieler.weapon);
      // Mit dem Tod schweigt die Kulisse im selben Bild; der letzte Treffer
      // kommt deshalb von hier.
      if (spieler?.tot && !warTot) {
        const ac = sicherCtx();
        if (ac) spieleDatei(ac, "spieler-getroffen", 0.5, 0, holeBus(ac));
      }
      if (spieler) warTot = spieler.tot === true;
      // Keine Meldung durch Waffenwechsel, Nachladen, Stillstand, Leer-Klick.
      if (fastLeer(liste, spieler?.weapon)) {
        const ac = sicherCtx();
        if (ac) {
          const toene =
            bauart(spieler?.weapon?.defId) === "gewehr" ? WARNTON_M98 : WARNTON;
          for (const [hz, dauer, spitze, ab] of toene)
            rauschen(ac, "highpass", hz, dauer, spitze, ab);
        }
      }
    },
    setStumm: (next) => {
      stumm = next;
      badge.hidden = !next;
      busAbgleichen();
      if (next) ruhe();
    },
    setLautstaerke: (wert) => {
      lautstaerke = begrenze(wert);
      busAbgleichen();
      if (lautstaerke === 0) stoppeVerletzung();
    },
    setUmgebungsLautstaerke: (wert) => {
      umgebungsLautstaerke = begrenze(wert);
      busAbgleichen();
      if (umgebungsLautstaerke === 0) stoppeUmgebung();
    },
    dispose: () => {
      beendet = true;
      win.removeEventListener("keydown", onKeyDown);
      ruhe();
      dateiPuffer?.dispose();
      for (const q of aktiveDateien) {
        q.stop();
      }
      aktiveDateien.clear();
      badge.remove();
      void ctx?.close();
      ctx = null;
    },
  };
}
