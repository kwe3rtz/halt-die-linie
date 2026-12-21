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
// Platzhalter-Töne (Oszillatoren), stummschaltbar (Taste `T`), Default leise.
// Echte VO / Funk / Musik (mit einer Callout-Grammatik über die realen Linien-
// und Zonennamen) ist ein späteres Paket (AP7).
import { grabendolch, pistoleP08 } from "../data/waffen";
import type { SimState, SimEreignis } from "../sim";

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
    .slice(0, 4);
}

export interface Audio {
  umgebung(state: Readonly<SimState> | null): void;
  /** Pro Frame: Sim-Ereignisse (Schuss, Treffer, Nachladen …) hörbar machen. */
  ereignisse(liste: readonly SimEreignis[]): void;
  setStumm(stumm: boolean): void;
  /**
   * Gesamtlautstärke 0..1 (#38): Bus-Gain = `BUS_GAIN · wert`. Wird gemerkt
   * und gilt auch für einen Bus, der erst beim ersten Ton entsteht.
   */
  setLautstaerke(wert: number): void;
  dispose(): void;
}

/** Lautstärke des gemeinsamen Busses (vor dem Kompressor). */
const BUS_GAIN = 0.8;
/** Spitzenpegel der Platzhalter-Töne vor dem Bus; ergibt wie bisher ~0,22. */
const TON_PEAK = 0.22 / BUS_GAIN;
type AudioCtor = new () => AudioContext;

export function createAudio(parent: HTMLElement = document.body): Audio {
  const doc = parent.ownerDocument;
  const win = doc.defaultView ?? window;

  let ctx: AudioContext | null = null;
  let stumm = false;
  let lautstaerke = 1;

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
    if (stumm || !ctor) {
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
      void ctx.resume();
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

  // Gemeinsamer Lautstärke-Bus je Kontext: Gain → Kompressor → Ausgang.
  // Fängt Spitzen ab, wenn Schuss und Kopftreffer im selben Tick klingen.
  let bus: GainNode | null = null;
  let busCtx: AudioContext | null = null;
  const holeBus = (ac: AudioContext): AudioNode => {
    if (!bus || busCtx !== ac) {
      const gain = ac.createGain();
      gain.gain.value = BUS_GAIN * lautstaerke;
      const kompressor = ac.createDynamicsCompressor();
      gain.connect(kompressor).connect(ac.destination);
      bus = gain;
      busCtx = ac;
    }
    return bus;
  };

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
    quelle.connect(f).connect(g).connect(holeBus(ac));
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
  ): void => {
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.4, now + dauer);
    const g = ac.createGain();
    g.gain.setValueAtTime(peak, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dauer);
    osc.connect(g).connect(holeBus(ac));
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
  ): void => {
    switch (klang) {
      case "schuss": {
        const k = schussKlangFuer(waffe ?? "");
        rauschen(ac, "bandpass", k.rauschFreq, k.rauschDauer, k.rauschGain);
        schlag(ac, k.knallFreq, k.knallDauer, k.knallGain);
        break;
      }
      case "nachladen": {
        // Zwei metallische Klicks (Verschluss auf, zu).
        rauschen(ac, "highpass", 4500, 0.03, 0.14);
        // Zweiter Klick auf der Audio-Uhr, kein Timer.
        rauschen(ac, "highpass", 3200, 0.04, 0.16, 0.22);
        break;
      }
      case "leer":
        rauschen(ac, "highpass", 5000, 0.025, 0.12);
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
      case "einbruch":
        // Brüstung bricht: tiefes Poltern, rutschende Erde hinterher.
        schlag(ac, 60, 0.45, 0.34);
        rauschen(ac, "lowpass", 260, 0.5, 0.22);
        rauschen(ac, "lowpass", 480, 0.3, 0.12, 0.12);
        break;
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

  // Kurze Böen überlappen sich. Beim Pausieren trennt sich nur die Kulisse
  // vom Bus, damit Pfiffe und andere einmalige Signale ausklingen können.
  let kulisse: GainNode | null = null;
  let windAb = 0,
    donnerAb = 0,
    stimmenAb = 0;
  const ruhe = () => {
    kulisse?.disconnect();
    kulisse = null;
  };
  const umgebung = (state: Readonly<SimState> | null) => {
    if (!state || stumm || lautstaerke === 0) {
      ruhe();
      return;
    }
    const ac = sicherCtx();
    if (!ac || ac.state !== "running") return;
    const jetzt = ac.currentTime;
    if (!kulisse) {
      kulisse = ac.createGain();
      kulisse.connect(holeBus(ac));
      windAb = stimmenAb = jetzt;
      donnerAb = jetzt + 4;
    }
    if (jetzt < Math.min(windAb, donnerAb, stimmenAb)) return;
    const ausgang = kulisse;
    function laut(
      kontext: AudioContext,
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
        ton.start(start);
        ton.stop(start + dauer);
      } else {
        const quelle = kontext.createBufferSource();
        quelle.buffer = holeRauschen(kontext);
        quelle.loop = true;
        quelle.connect(filter);
        quelle.start(start);
        quelle.stop(start + dauer);
      }
    }
    if (jetzt >= windAb) {
      laut(
        ac,
        "wind",
        Math.random() - 0.5,
        0.085,
        4,
        430 + Math.random() * 240,
      );
      windAb = jetzt + 1.6;
    }
    if (jetzt >= donnerAb) {
      laut(ac, "donner", Math.random() * 2 - 1, 0.85, 2.4, 140);
      donnerAb = jetzt + 8 + Math.random() * 12;
    }
    if (jetzt >= stimmenAb) {
      const stimmen = naechsteLaute(state.player, state.enemies);
      stimmen.forEach(({ distanz, pan, defId }, i) => {
        const g = 0.22 / (1 + distanz / 9);
        const start = i * 0.11;
        if (defId === "laeufer") {
          for (const t of [0, 0.28])
            laut(ac, "atem", pan, g * 2, 0.24, 1450, start + t);
        } else if (defId === "brocken")
          laut(ac, "bruellen", pan, g * 1.6, 1.3, 172, start);
        else laut(ac, "stimme", pan, g, 0.95, 285, start);
      });
      // Die längste Stimme endet nach 1,63 s, vor der nächsten Gruppe.
      stimmenAb = jetzt + (stimmen.length ? 2 + Math.random() * 1.3 : 0.25);
    }
  };
  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.code === "KeyT") {
      stumm = !stumm;
      badge.hidden = !stumm;
      if (stumm) ruhe();
    }
  };
  win.addEventListener("keydown", onKeyDown);

  return {
    umgebung,
    ereignisse: (liste) => {
      let n = 0;
      for (const e of liste) {
        const k = klangFuer(e);
        if (!k) {
          continue;
        }
        if (n >= MAX_KLAENGE_PRO_FRAME) {
          break;
        }
        const ac = sicherCtx();
        if (!ac) {
          return;
        }
        spieleKlang(ac, k.klang, k.waffe);
        n += 1;
      }
    },
    setStumm: (next) => {
      stumm = next;
      badge.hidden = !next;
      if (next) ruhe();
    },
    setLautstaerke: (wert) => {
      lautstaerke = Number.isFinite(wert) ? Math.max(0, Math.min(1, wert)) : 1;
      if (bus) {
        bus.gain.value = BUS_GAIN * lautstaerke;
      }
    },
    dispose: () => {
      win.removeEventListener("keydown", onKeyDown);
      ruhe();
      badge.remove();
      void ctx?.close();
      ctx = null;
    },
  };
}
