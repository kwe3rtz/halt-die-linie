// Zielen als Handwerk (HL-46, design.md §7): Beim Zielen schwankt der
// Zielpunkt (Atmung plus kleiner Zufall). Ruhig zielen (HL-65, Umschalt beim
// Zielen) nimmt das Schwanken weg und holt das Ziel näher heran; es kostet
// Ausdauer wie der Sprint (`advanceAusdauer`). Läuft sie dabei leer, zittert
// es kurz stärker. Alles läuft über `dt` und den injizierten `Rng`; die
// Darstellung zeigt nur `yaw`, `pitch` (Versatz des Zielpunkts, rad) und
// `genau` (0…1).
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

/** Ruhig zielen: Ein- und Ausblenden, s [M]. */
export const RUHIG_EINBLENDEN_S = 0.2;
/** Mindestens so viel Ausdauer zum Beginnen [C]. */
export const RUHIG_MIN_ANTEIL = 0.1;
/** Nachzittern, wenn die Ausdauer dabei leer lief: Dauer s, Zuschlag am Anfang [C]. */
export const NACHZITTERN_S = 1.5;
export const NACHZITTERN_PLUS = 1;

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
  /** Zielt gerade ruhig, mit angehaltener Luft (kostet Ausdauer wie der Sprint). */
  luft: boolean;
  /** Taste gehalten, aber keine Ausdauer: erst nach Loslassen wieder. */
  luftGesperrt: boolean;
  /** Restzeit des Nachzitterns, s. */
  nachzittern: number;
  /** Restzeit des Zuschlags nach dem Sprint, s. */
  nachSprint: number;
  /** Wie weit ruhig gezielt wird, 0…1 (weich ein/aus): Ruhe und Zusatz-Zoom. */
  genau: number;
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
    luftGesperrt: false,
    nachzittern: 0,
    nachSprint: 0,
    genau: 0,
  };
}

export interface SchwankenEingabe {
  /** Zielen gewollt und möglich (`ZielState.zielt`). */
  zielt: boolean;
  /** 0 = Hüfte, 1 = voll gezielt (`ZielState.anteil`). */
  zielAnteil: number;
  /** Taste für ruhiges Zielen gehalten. */
  luftTaste: boolean;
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

/** Zuschlag der schweren Waffe auf das Schwanken. */
function gewichtFaktor(gewichtKg: number): number {
  return 1 + GEWICHT_JE_KG * Math.max(0, gewichtKg - GEWICHT_FREI_KG);
}

/**
 * Größter Ausschlag der Atmung zur Seite, rad: voll gezielt, ausgeruht, ohne
 * Zufall. Für die Zahlen im Unterstand (HL-73).
 */
export function ausschlagInRuhe(
  e: Pick<SchwankenEingabe, "gewichtKg" | "waffenFaktor" | "daempfung">,
): number {
  return (
    SCHWANKEN_RAD *
    gewichtFaktor(e.gewichtKg) *
    (e.waffenFaktor ?? 1) *
    e.daempfung
  );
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

  // Ruhig zielen: solange die Taste beim Zielen gehalten wird, auch wenn sie
  // vom Sprint her schon gedrückt war. Fehlt die Ausdauer oder läuft sie leer,
  // bleibt es bis zum Loslassen aus.
  s.nachzittern = Math.max(0, s.nachzittern - dt);
  if (!e.luftTaste) {
    s.luftGesperrt = false;
  } else if (
    aktiv &&
    (!ausdauerDa || (!s.luft && e.ausdauer.anteil < RUHIG_MIN_ANTEIL))
  ) {
    if (s.luft) s.nachzittern = NACHZITTERN_S;
    s.luftGesperrt = true;
  }
  s.luft = aktiv && e.luftTaste && !s.luftGesperrt;
  const schritt = dt / RUHIG_EINBLENDEN_S;
  s.genau = s.luft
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

  const gewicht = gewichtFaktor(e.gewichtKg);
  const muede =
    1 + (1 - Math.min(1, Math.max(0, e.ausdauer.anteil / AUSDAUER_RUHIG_AB)));
  const nachSprint = 1 + NACH_SPRINT_PLUS * (s.nachSprint / NACH_SPRINT_S);
  const zuschlag =
    Math.min(SCHWANKEN_MAX_FAKTOR, gewicht * muede * nachSprint) *
    (e.waffenFaktor ?? 1);
  // Weich (Smoothstep) zwischen Schwanken und ganz ruhig.
  const unruhe =
    (1 - s.genau * s.genau * (3 - 2 * s.genau)) *
    (1 + NACHZITTERN_PLUS * (s.nachzittern / NACHZITTERN_S));
  const betrag = SCHWANKEN_RAD * e.zielAnteil * zuschlag * unruhe * e.daempfung;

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
