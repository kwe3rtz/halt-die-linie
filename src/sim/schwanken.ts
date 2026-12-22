// Zielen als Handwerk (HL-46, design.md §7): Beim Zielen schwankt der
// Zielpunkt (Atmung plus kleiner Zufall). Luft anhalten beruhigt ihn für ein
// paar Sekunden und kostet Ausdauer, danach zittert es kurz stärker. „Genauer
// hinschauen“ zoomt zusätzlich und kostet laufend Ausdauer. Alles läuft über
// `dt` und den injizierten `Rng`; die Darstellung zeigt nur `yaw`, `pitch`
// (Versatz des Zielpunkts, rad) und `genau` (0…1).
import type { Rng } from "./rng";
import type { AusdauerState } from "./ausdauer";

/** Größter Atmungsausschlag bei voller Ausdauer, rad [C]: ≈ 0,22° (15 cm auf 40 m). */
export const SCHWANKEN_RAD = 0.0038;
/** Langwaffen (M98) schwanken ×1,5 gegenüber diesem Stand (Rückmeldung Bündel 6, 22.12.) [C]; die Pistole bleibt, wie getestet. */
export const LANGWAFFE_FAKTOR = 1.5;
/** Atmung: Frequenzen von Yaw und Pitch, Hz [C] (verschieden → leichte Acht). */
export const ATMUNG_YAW_HZ = 0.27;
export const ATMUNG_PITCH_HZ = 0.41;
/** Pitch schwankt etwas weniger als Yaw [C]. */
export const ATMUNG_PITCH_ANTEIL = 0.8;
/** Zufallsanteil gegenüber der Atmung (Standardabweichung, 0…1) [C]. */
export const ZUFALL_ANTEIL = 0.35;
/** Der Zufall wandert weich zu einem neuen Zielwert; alle so viele s ein neuer [C]. */
export const ZUFALL_WECHSEL_S = 1.1;
/** Schwere Waffe: je kg über `GEWICHT_FREI_KG` mehr Schwanken [C]. */
export const GEWICHT_FREI_KG = 2;
export const GEWICHT_JE_KG = 0.06;
/** Bis zu diesem Ausdaueranteil bleibt es ruhig; darunter wächst es bis +100 % [C]. */
export const AUSDAUER_RUHIG_AB = 0.5;
/** Direkt nach dem Sprint bis +80 %, klingt in `NACH_SPRINT_S` ab [C]. */
export const NACH_SPRINT_S = 3;
export const NACH_SPRINT_PLUS = 0.8;
/** Gesamtdeckel auf alle Zuschläge [C]. */
export const SCHWANKEN_MAX_FAKTOR = 4;

/** Luft anhalten: höchstens so lange, s [C]. */
export const LUFT_MAX_S = 4;
/** Restschwanken beim Luftanhalten (Faktor) [C]. */
export const LUFT_FAKTOR = 0.08;
/** Ausdauer je Sekunde beim Luftanhalten [C]: 4 s kosten 28 %. */
export const LUFT_KOSTEN_JE_S = 0.07;
/** Mindestens so viel Ausdauer, um die Luft anzuhalten [C]. */
export const LUFT_MIN_ANTEIL = 0.1;
/** Danach Nachzittern: Dauer s und Zuschlag (+100 % am Anfang) [C]. */
export const NACHZITTERN_S = 1.5;
export const NACHZITTERN_PLUS = 1;

/** Genauer hinschauen: Ein- und Ausblenden s, Ausdauer je Sekunde [C]. */
export const GENAU_EINBLENDEN_S = 0.2;
export const GENAU_KOSTEN_JE_S = 0.05;

export interface SchwankenState {
  /** Atmungsuhr, s. */
  zeit: number;
  /** Zufallsanteil, −1…1 je Achse. */
  zufallX: number;
  zufallY: number;
  /** Weicher Zufall: von … nach …, Fortschritt 0…1. */
  zufallVonX: number;
  zufallVonY: number;
  zufallNachX: number;
  zufallNachY: number;
  zufallT: number;
  /** Versatz des Zielpunkts, rad (positiv wie `yaw`/`pitch` der Sim). */
  yaw: number;
  pitch: number;
  /** Luft wird gerade angehalten. */
  luft: boolean;
  /** Restzeit der Luft, s. */
  luftRest: number;
  /** Restzeit des Nachzitterns, s. */
  nachzittern: number;
  luftTastePrev: boolean;
  /** Restzeit des Zuschlags nach dem Sprint, s. */
  nachSprint: number;
  /** Zusatz-Zoom 0…1 (weich ein/aus). */
  genau: number;
  /** Zoom ist gewollt und erlaubt (kostet Ausdauer). */
  genauAn: boolean;
  /** Ausdauer war beim Zoomen leer: erst nach Loslassen der Taste wieder. */
  genauGesperrt: boolean;
}

export function createSchwankenState(): SchwankenState {
  return {
    zeit: 0,
    zufallX: 0,
    zufallY: 0,
    zufallVonX: 0,
    zufallVonY: 0,
    zufallNachX: 0,
    zufallNachY: 0,
    zufallT: 1,
    yaw: 0,
    pitch: 0,
    luft: false,
    luftRest: 0,
    nachzittern: 0,
    luftTastePrev: false,
    nachSprint: 0,
    genau: 0,
    genauAn: false,
    genauGesperrt: false,
  };
}

export interface SchwankenEingabe {
  /** Zielen gewollt und möglich (`ZielState.zielt`). */
  zielt: boolean;
  /** 0 = Hüfte, 1 = voll gezielt (`ZielState.anteil`). */
  zielAnteil: number;
  luftTaste: boolean;
  genauTaste: boolean;
  /** Sprintet in diesem Tick. */
  sprintet: boolean;
  /** Gewicht der Waffe in der Hand, kg. */
  gewichtKg: number;
  /** Faktor je Waffenart (Langwaffe `LANGWAFFE_FAKTOR`, Pistole 1). Fehlt = 1. */
  waffenFaktor?: number;
  /** Faktor aus dem Ausdauer-Upgrade: 1 = keins, kleiner = ruhiger. */
  daempfung: number;
  ausdauer: Readonly<AusdauerState>;
}

/** Ausdauer je Sekunde, die Luftanhalten und Zoom gerade kosten. */
export function schwankenVerbrauch(s: Readonly<SchwankenState>): number {
  return (s.luft ? LUFT_KOSTEN_JE_S : 0) + (s.genauAn ? GENAU_KOSTEN_JE_S : 0);
}

/** Dämpfung aus der Sprintdauer: +40 % Dauer je Stufe → ruhiger, mindestens 0,5. */
export function schwankenDaempfung(sprintS: number, basisSprintS: number) {
  return Math.min(1, Math.max(0.5, basisSprintS / sprintS));
}

/**
 * Ein Tick. Mutiert `s`. Der Rng wird nur gezogen, solange etwas gezielt wird,
 * damit er sonst unberührt bleibt.
 */
export function advanceSchwanken(
  s: SchwankenState,
  e: SchwankenEingabe,
  dt: number,
  rng: Rng,
): void {
  s.zeit += dt;
  s.nachSprint = e.sprintet ? NACH_SPRINT_S : Math.max(0, s.nachSprint - dt);
  const aktiv = e.zielt && !e.sprintet;
  const ausdauerDa = e.ausdauer.anteil > 0 && !e.ausdauer.erschoepft;

  // Luft anhalten: Taste neu drücken, nicht im Nachzittern, mit Ausdauer.
  const flanke = e.luftTaste && !s.luftTastePrev;
  s.luftTastePrev = e.luftTaste;
  if (s.luft) {
    s.luftRest -= dt;
    if (!aktiv || !e.luftTaste) {
      s.luft = false;
    } else if (s.luftRest <= 0 || !ausdauerDa) {
      s.luft = false;
      s.nachzittern = NACHZITTERN_S;
    }
  } else {
    s.nachzittern = Math.max(0, s.nachzittern - dt);
    if (
      aktiv &&
      flanke &&
      s.nachzittern <= 0 &&
      ausdauerDa &&
      e.ausdauer.anteil >= LUFT_MIN_ANTEIL
    ) {
      s.luft = true;
      s.luftRest = LUFT_MAX_S;
    }
  }

  // Genauer hinschauen: nur beim Zielen, endet bei leerer Ausdauer.
  if (!e.genauTaste) {
    s.genauGesperrt = false;
  } else if (s.genauAn && !ausdauerDa) {
    s.genauGesperrt = true;
  }
  s.genauAn = aktiv && e.genauTaste && ausdauerDa && !s.genauGesperrt;
  const schritt = dt / GENAU_EINBLENDEN_S;
  s.genau = s.genauAn
    ? Math.min(1, s.genau + schritt)
    : Math.max(0, s.genau - schritt);

  // Zielpunkt: Atmung plus Zufall, nur wenn (auch nur teilweise) gezielt wird.
  if (e.zielAnteil <= 0) {
    s.yaw = 0;
    s.pitch = 0;
    s.zufallX = 0;
    s.zufallY = 0;
    s.zufallVonX = 0;
    s.zufallVonY = 0;
    s.zufallNachX = 0;
    s.zufallNachY = 0;
    s.zufallT = 1;
    return;
  }
  // Zufall: weich (Smoothstep) von einem Zielwert zum nächsten, kein Zittern
  // von Tick zu Tick. Der Rng wird nur bei einem neuen Zielwert gezogen.
  s.zufallT += dt / ZUFALL_WECHSEL_S;
  if (s.zufallT >= 1) {
    s.zufallT -= 1;
    s.zufallVonX = s.zufallNachX;
    s.zufallVonY = s.zufallNachY;
    s.zufallNachX = clamp1((rng.next() * 2 - 1) * ZUFALL_ANTEIL * Math.sqrt(3));
    s.zufallNachY = clamp1((rng.next() * 2 - 1) * ZUFALL_ANTEIL * Math.sqrt(3));
  }
  const w = s.zufallT * s.zufallT * (3 - 2 * s.zufallT);
  s.zufallX = s.zufallVonX + (s.zufallNachX - s.zufallVonX) * w;
  s.zufallY = s.zufallVonY + (s.zufallNachY - s.zufallVonY) * w;

  const gewicht =
    1 + GEWICHT_JE_KG * Math.max(0, e.gewichtKg - GEWICHT_FREI_KG);
  const muede =
    1 + (1 - Math.min(1, Math.max(0, e.ausdauer.anteil / AUSDAUER_RUHIG_AB)));
  const nachSprint = 1 + NACH_SPRINT_PLUS * (s.nachSprint / NACH_SPRINT_S);
  const zuschlag =
    Math.min(SCHWANKEN_MAX_FAKTOR, gewicht * muede * nachSprint) *
    (e.waffenFaktor ?? 1);
  const luft = s.luft
    ? LUFT_FAKTOR
    : 1 + NACHZITTERN_PLUS * (s.nachzittern / NACHZITTERN_S);
  const betrag = SCHWANKEN_RAD * e.zielAnteil * zuschlag * luft * e.daempfung;

  s.yaw = betrag * (Math.sin(2 * Math.PI * ATMUNG_YAW_HZ * s.zeit) + s.zufallX);
  s.pitch =
    betrag *
    (ATMUNG_PITCH_ANTEIL *
      Math.sin(2 * Math.PI * ATMUNG_PITCH_HZ * s.zeit + 1.1) +
      s.zufallY);
}

function clamp1(v: number): number {
  return Math.min(1, Math.max(-1, v));
}
