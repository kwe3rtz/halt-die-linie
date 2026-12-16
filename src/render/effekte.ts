// Treffer-Effekte (HL-03, design.md §20 „Feinwerte"): reine Zeitverläufe ohne
// Babylon-Import, damit sie in Vitest prüfbar sind. `alterMs` = Millisekunden
// seit dem Auslöser (Schuss, Treffer, Tod). Vor dem Auslöser (alterMs < 0)
// und nach dem Verlauf liefern alle Funktionen ihren Ruhewert.
// Die Babylon-Seite (Licht, Splitter) liegt in `effekte-szene.ts`.
import type { RueckstossGefuehl } from "../data/schema";
import type { Hand } from "../data/mann";
import {
  alleSchusswaffen,
  grabendolch,
  langgewehrM98,
  pistoleP08,
} from "../data/waffen";
import type { Vec3 } from "../sim/math";

/** 0..1 auf [0, 1] begrenzt. */
function anteil(alterMs: number, dauerMs: number): number {
  return Math.max(0, Math.min(1, alterMs / dauerMs));
}

// --- Mündungslicht ----------------------------------------------------------

export const MUENDUNGSLICHT_MS = 70;
/** Spitzen-Intensität des Mündungslichts (Babylon-Einheiten, linearer Abfall). */
export const MUENDUNGSLICHT_INTENSITAET = 1.6;
/** Reichweite des Mündungslichts in Metern. */
export const MUENDUNGSLICHT_REICHWEITE = 12;
/** Warmes Pulverlicht, etwas gelber als die Laternen. */
export const MUENDUNGSLICHT_FARBE = [1, 0.78, 0.45] as const;

const GEFUEHL_JE_WAFFE = new Map(
  alleSchusswaffen.map((w) => [w.id, w.gefuehl]),
);

/**
 * Faktor auf Intensität und Reichweite des Mündungslichts je Waffe (HL-12):
 * `gefuehl.muendung`, Standard und unbekannte Waffe 1.
 */
export function muendungFuer(waffeId: string): number {
  return GEFUEHL_JE_WAFFE.get(waffeId)?.muendung ?? 1;
}

/** Intensität 0..1: voll beim Schuss, linear auf 0 bei `MUENDUNGSLICHT_MS`. */
export function muendungslicht(alterMs: number): number {
  if (alterMs < 0 || alterMs >= MUENDUNGSLICHT_MS) {
    return 0;
  }
  return 1 - alterMs / MUENDUNGSLICHT_MS;
}

// --- Kamerastoß (HL-04: je Waffe aus den Daten) ---------------------------

/** Spitze des Stoßes als Anteil der Dauer: schneller Anstieg. */
const STOSS_SPITZE_ANTEIL = 0.2;

/**
 * Normierter Stoßverlauf 0..1: linear auf 1 bei 20 % der Dauer, dann
 * quadratisch zurück auf 0 bei `dauerMs`. Vor dem Auslöser und danach 0.
 */
export function stossVerlauf(alterMs: number, dauerMs: number): number {
  if (alterMs <= 0 || alterMs >= dauerMs) {
    return 0;
  }
  const spitze = dauerMs * STOSS_SPITZE_ANTEIL;
  if (alterMs < spitze) {
    return alterMs / spitze;
  }
  const rest = 1 - anteil(alterMs - spitze, dauerMs - spitze);
  return rest * rest;
}

/**
 * Rückstoß-Werte zur Waffen-Id eines `schuss` (Langwaffen und P08, HL-12);
 * unbekannt → die des M98.
 */
export function rueckstossFuer(waffeId: string): RueckstossGefuehl {
  return (
    GEFUEHL_JE_WAFFE.get(waffeId)?.rueckstoss ??
    langgewehrM98.gefuehl.rueckstoss
  );
}

/** Ein laufender Kamerastoß (einer je Schuss). */
export interface AktiverStoss {
  /** Auslösezeit, ms (Render-Uhr). */
  start: number;
  /** Höhe dieses Stoßes nach oben, rad (schon gestreut). */
  rad: number;
  /** Seitlicher Anteil als Vielfaches von `rad`, − links … + rechts. */
  seit: number;
  dauerMs: number;
}

/**
 * Ein Stoß aus den Waffenwerten. `u1`, `u2` gleichverteilt in [0, 1) (im Client
 * aus `Math.random`): `u1` streut die Höhe um ± `streuung`, `u2` wählt die
 * Seite in ± `seit` (Spieltest 10.12.: „nicht immer der gleiche Rückstoß").
 */
export function erzeugeStoss(
  g: RueckstossGefuehl,
  start: number,
  u1: number,
  u2: number,
): AktiverStoss {
  return {
    start,
    rad: g.rad * (1 + (u1 * 2 - 1) * g.streuung),
    seit: (u2 * 2 - 1) * g.seit,
    dauerMs: g.dauerMs,
  };
}

/**
 * Summe aller laufenden Stöße in rad: `pitch` nach oben, `yaw` seitlich.
 * Überlappende Stöße addieren sich – Dauerfeuer klettert von allein.
 */
export function summiereStoesse(
  stoesse: readonly AktiverStoss[],
  now: number,
): { pitch: number; yaw: number } {
  let pitch = 0;
  let yaw = 0;
  for (const s of stoesse) {
    const v = stossVerlauf(now - s.start, s.dauerMs);
    pitch += s.rad * v;
    yaw += s.rad * s.seit * v;
  }
  return { pitch, yaw };
}

/**
 * Klettern im Dauerfeuer (HL-04): Rest-Versatz, der je Schuss um
 * `klettern` wächst und nach dem letzten Schuss über `kletternAbklingMs`
 * auf 0 zurückgeht. Abklingen mit (1 − u²): anfangs langsam – zwischen
 * schnellen Schüssen bleibt fast alles stehen, nach dem Loslassen ist er in
 * `kletternAbklingMs` sicher weg.
 */
export interface KletterZustand {
  /** Versatz direkt nach dem letzten Schuss, rad (nach oben). */
  pitch: number;
  /** Seitlicher Versatz direkt nach dem letzten Schuss, rad. */
  yaw: number;
  /** Zeit des letzten Schusses, ms (Render-Uhr). */
  seit: number;
  abklingMs: number;
}

export const KLETTERN_RUHE: KletterZustand = {
  pitch: 0,
  yaw: 0,
  seit: 0,
  abklingMs: 1,
};

function kletterRest(z: KletterZustand, now: number): number {
  const u = anteil(now - z.seit, z.abklingMs);
  return 1 - u * u;
}

/** Versatz zum Zeitpunkt `now`. */
export function kletterVersatz(
  z: KletterZustand,
  now: number,
): { pitch: number; yaw: number } {
  const rest = kletterRest(z, now);
  return { pitch: z.pitch * rest, yaw: z.yaw * rest };
}

/**
 * Neuer Zustand nach einem Schuss zur Zeit `now`: der aktuelle Rest plus
 * `klettern` nach oben und eine Seitendrift ± `seit` × `klettern`
 * (`u` gleichverteilt in [0, 1), im Client aus `Math.random`).
 */
export function kletternNachSchuss(
  z: KletterZustand,
  g: RueckstossGefuehl,
  now: number,
  u: number,
): KletterZustand {
  const jetzt = kletterVersatz(z, now);
  return {
    pitch: jetzt.pitch + g.klettern,
    yaw: jetzt.yaw + (u * 2 - 1) * g.seit * g.klettern,
    seit: now,
    abklingMs: g.kletternAbklingMs,
  };
}

/**
 * Sim-Pitch plus Kamerastoß, geklemmt auf ±`max` — beim Blick senkrecht nach
 * oben schösse die Kamera sonst über den Zenit.
 */
export function pitchMitStoss(
  pitch: number,
  stoss: number,
  max: number,
): number {
  return Math.max(-max, Math.min(max, pitch + stoss));
}

// --- Spaten (HL-04) ---------------------------------------------------------

export const SPATEN_SCHWUNG_MS = 260;
/** Spitze des Schwungs als Anteil: schnell ausholen, langsamer zurück. */
const SCHWUNG_SPITZE_ANTEIL = 0.35;

/** Viewmodel-Schwung 0..1..0 über `SPATEN_SCHWUNG_MS` (Sinus-Flanken). */
export function spatenSchwung(alterMs: number): number {
  if (alterMs <= 0 || alterMs >= SPATEN_SCHWUNG_MS) {
    return 0;
  }
  const u = alterMs / SPATEN_SCHWUNG_MS;
  if (u < SCHWUNG_SPITZE_ANTEIL) {
    return Math.sin((Math.PI / 2) * (u / SCHWUNG_SPITZE_ANTEIL));
  }
  const r = (u - SCHWUNG_SPITZE_ANTEIL) / (1 - SCHWUNG_SPITZE_ANTEIL);
  return Math.max(0, Math.cos((Math.PI / 2) * r));
}

// --- Viewmodel je Waffe, Ziehen, Dolch (HL-12) ------------------------------

/** Maße der Viewmodel-Box (Kamera-Raum, m) und ihr Platz vor der Kamera. */
export interface ViewmodelMass {
  breite: number;
  hoehe: number;
  tiefe: number;
  x: number;
  z: number;
}

/** Langwaffen (M98, MP 18): wie bisher eine lange, schmale Box. */
const VIEWMODEL_LANG: ViewmodelMass = {
  breite: 0.035,
  hoehe: 0.045,
  tiefe: 0.34,
  x: 0.17,
  z: 0.95,
};
const VIEWMODEL_JE_WAFFE: ReadonlyMap<string, ViewmodelMass> = new Map([
  [pistoleP08.id, { breite: 0.03, hoehe: 0.06, tiefe: 0.16, x: 0.15, z: 0.6 }],
]);

/** Viewmodel-Maße zur Def-Id der Schusswaffe in der Hand; unbekannt → M98. */
export function viewmodelMass(defId: string): ViewmodelMass {
  return VIEWMODEL_JE_WAFFE.get(defId) ?? VIEWMODEL_LANG;
}

/**
 * Versatz nach unten beim Ziehen 1 → 0 über `dauerMs` (das Viewmodel taucht
 * von unten auf, quadratisches Ease-out). Die Dauer ist die echte Ziehzeit der
 * Hand (`ZIEHEN_S`), damit die Waffe sichtbar bereit ist, wenn die Sim feuert.
 * Beim Wechsel selbst (alterMs 0) ist der Versatz 1, davor und danach 0.
 */
export function ziehenVersatz(alterMs: number, dauerMs: number): number {
  if (alterMs < 0 || alterMs >= dauerMs) {
    return 0;
  }
  const rest = 1 - alterMs / dauerMs;
  return rest * rest;
}

export const DOLCH_STICH_MS = 160;
/** Spitze des Stichs als Anteil: schnell vor, etwas langsamer zurück. */
const STICH_SPITZE_ANTEIL = 0.35;

/** Dolchstich nach vorn 0..1..0 über `DOLCH_STICH_MS` (wie `spatenSchwung`). */
export function dolchStich(alterMs: number): number {
  if (alterMs <= 0 || alterMs >= DOLCH_STICH_MS) {
    return 0;
  }
  const u = alterMs / DOLCH_STICH_MS;
  if (u < STICH_SPITZE_ANTEIL) {
    return Math.sin((Math.PI / 2) * (u / STICH_SPITZE_ANTEIL));
  }
  const r = (u - STICH_SPITZE_ANTEIL) / (1 - STICH_SPITZE_ANTEIL);
  return Math.max(0, Math.cos((Math.PI / 2) * r));
}

export const RUCK_MS = 120;
export const RUCK_RAD = 0.025;

/**
 * Bildschirmruck bei `wucht` in rad (Kamera-Rollen): anderthalb Schwingungen,
 * quadratisch abklingend auf 0 bei `RUCK_MS`. Nie über `RUCK_RAD`.
 */
export function bildschirmRuck(alterMs: number): number {
  if (alterMs <= 0 || alterMs >= RUCK_MS) {
    return 0;
  }
  const u = alterMs / RUCK_MS;
  const rest = 1 - u;
  return RUCK_RAD * Math.sin(Math.PI * 3 * u) * rest * rest;
}

/** Ausschlag des Taumelns eines betäubten Gegners, rad. */
export const TAUMEL_RAD = 0.18;
/** Periode einer Taumel-Schwingung, ms. */
export const TAUMEL_PERIODE_MS = 220;

/** So lange blendet das Taumeln ein bzw. aus, ms. */
export const TAUMEL_BLENDE_MS = 80;

/**
 * Seitliches Kippen (Rollen) eines betäubten Gegners (`EnemyView.betaeubt`):
 * schwingt mit `TAUMEL_PERIODE_MS` um ± `TAUMEL_RAD`. `zeitMs` = Zeit seit
 * Beginn der Betäubung (je Gegner eigene Phase, startet bei 0).
 */
export function taumelWinkel(zeitMs: number): number {
  return TAUMEL_RAD * Math.sin((2 * Math.PI * zeitMs) / TAUMEL_PERIODE_MS);
}

/**
 * Stärke des Taumelns 0..1 für den nächsten Frame: linear zu 1, solange
 * betäubt, sonst zu 0, über `TAUMEL_BLENDE_MS` – kein Sprung beim Anfang
 * oder Ende der Betäubung.
 */
export function naechsteTaumelStaerke(
  staerke: number,
  betaeubt: boolean,
  dtMs: number,
): number {
  const schritt = Math.max(0, dtMs) / TAUMEL_BLENDE_MS;
  const ziel = betaeubt ? 1 : 0;
  return ziel > staerke
    ? Math.min(ziel, staerke + schritt)
    : Math.max(ziel, staerke - schritt);
}

// --- Zucken -----------------------------------------------------------------

export const ZUCK_MS = 120;
/** Größter Versatz eines getroffenen Gegners weg vom Schützen. */
export const ZUCK_MAX_M = 0.12;

/** Versatz in m: sofort voll, quadratisch abklingend auf 0 bei `ZUCK_MS`. */
export function zucken(alterMs: number): number {
  if (alterMs < 0 || alterMs >= ZUCK_MS) {
    return 0;
  }
  const rest = 1 - alterMs / ZUCK_MS;
  return ZUCK_MAX_M * rest * rest;
}

// --- Umfallen ---------------------------------------------------------------

export const UMFALL_MS = 450;

/** Kippwinkel in rad: 0 → π/2 mit kubischem Ease-out, danach liegend. */
export function umfallWinkel(alterMs: number): number {
  const u = anteil(alterMs, UMFALL_MS);
  const rest = 1 - u;
  return (Math.PI / 2) * (1 - rest * rest * rest);
}

/**
 * Fallrichtung eines Toten (Spieltest 10.12.: nicht immer nur weg vom
 * Schützen). `basis` = waagerechte Schussrichtung, `u1` wählt die Art, `u2`
 * die Seite bzw. den Winkel (beide gleichverteilt in [0, 1)):
 * - 60 %: weg vom Schützen, bis 35° daneben
 * - 25 %: zur Seite, 60° bis 110° links oder rechts
 * - 15 %: auf den Schützen zu, 150° bis 210°
 */
export function umfallRichtung(basis: Vec3, u1: number, u2: number): Vec3 {
  const grad = Math.PI / 180;
  let w: number;
  if (u1 < 0.6) {
    w = (u2 * 2 - 1) * 35 * grad;
  } else if (u1 < 0.85) {
    const seite = u2 < 0.5 ? -1 : 1;
    const t = u2 < 0.5 ? u2 * 2 : (u2 - 0.5) * 2;
    w = seite * (60 + 50 * t) * grad;
  } else {
    w = (180 + (u2 * 2 - 1) * 30) * grad;
  }
  // Drehung um die Hochachse (Winkel wie atan2(x, z): + = im Uhrzeigersinn
  // von oben, also nach rechts, wenn man in Basisrichtung schaut).
  const c = Math.cos(w);
  const sn = Math.sin(w);
  const x = basis.x * c + basis.z * sn;
  const z = -basis.x * sn + basis.z * c;
  const l = Math.hypot(x, z) || 1;
  return { x: x / l, y: 0, z: z / l };
}

/** Faktor auf die Fallgeschwindigkeit, 0,8 (träge) … 1,3 (schlägt hin). */
export function umfallTempo(u: number): number {
  return 0.8 + 0.5 * u;
}

// --- Kopftreffer-Splitter ---------------------------------------------------

export const SPLITTER_MS = 300;
export const SPLITTER_ANZAHL = 8;

// --- Richtung ---------------------------------------------------------------

/**
 * Waagerechte, normierte Richtung, in die ein Gegner zuckt bzw. kippt: die
 * Schussrichtung, sonst (kein Schuss bekannt oder senkrecht) weg von der
 * Kamera, zuletzt +z.
 */
export function kippRichtung(
  schussRichtung: Vec3 | null,
  kamera: Vec3,
  gegner: Vec3,
): Vec3 {
  const kandidaten: [number, number][] = [];
  if (schussRichtung) {
    kandidaten.push([schussRichtung.x, schussRichtung.z]);
  }
  kandidaten.push([gegner.x - kamera.x, gegner.z - kamera.z]);
  for (const [x, z] of kandidaten) {
    const laenge = Math.hypot(x, z);
    if (laenge > 1e-6) {
      return { x: x / laenge, y: 0, z: z / laenge };
    }
  }
  return { x: 0, y: 0, z: 1 };
}

/** HL-23: Die linke Hand kann schon beim Ziehen der P08 zustechen. */
export function handhaltung(
  hand: Hand,
  waffenId: string | undefined,
  nahId: string,
  stich: number,
  zieh: number,
  schwung = 0,
) {
  const dolch = nahId === grabendolch.id;
  const beide = dolch && hand === "nebenwaffe" && waffenId === pistoleP08.id;
  const senkungBeimSchlag = 0.14;
  return {
    dolchSichtbar: stich > 0 || beide || (hand === "nahkampf" && dolch),
    dolchSenkung: beide ? 0 : zieh,
    schusswaffenSenkung:
      zieh + senkungBeimSchlag * Math.max(schwung, beide ? 0 : stich),
  };
}
