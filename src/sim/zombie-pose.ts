// Skelett, Maße und Bewegungen der Toten (HL-07, HL-33): eine Quelle für das
// Modell-Skript (`tools/zombie-modelle.ts`), die Sim (Trefferkörper) und den
// Renderer (Gelenke je Bild). Rein und deterministisch, ohne Babylon.
// Koordinaten wie im Modell: blickt entlang +z, links ist +x, y oben.
import { KRIECH_TEMPO, type Gliedmasse } from "../data/kriecher";
import { KLETTERN_S } from "../data/wirtschaft";
import type { Glied } from "../data/trefferkoerper-typen";

export type ZombieArt = "schlurfer" | "laeufer" | "brocken";
export const ZOMBIE_ARTEN: readonly ZombieArt[] = [
  "schlurfer",
  "laeufer",
  "brocken",
];

// ── Animationen: Namen, Längen, Tempo ────────────────────────────────────────
export const ZOMBIE_ANIMATIONEN = [
  "gehen",
  "rennen",
  "schlagen",
  "klettern",
  "zucken",
  "sterben",
  "sterbenVorn",
  "sterbenKopf",
  "kriechen",
  "kriechSchlag",
] as const;

export type ZombieAnimation = (typeof ZOMBIE_ANIMATIONEN)[number];

/** Treffer-Zucken (HL-13): so lange liegt die Zuck-Schicht über der Bewegung. */
export const ZUCKEN_S = 0.25;

/**
 * Länge je Animation in Sekunden (Schlagen = Schlagtakt der Sim, 1,1 s;
 * Klettern = Kletterzeit der Sim, damit Griff und Sprung zur Bahn passen).
 */
export const ZOMBIE_DAUER_S: Readonly<Record<ZombieAnimation, number>> = {
  gehen: 0.8,
  rennen: 0.6,
  schlagen: 1.1,
  klettern: KLETTERN_S,
  zucken: ZUCKEN_S,
  sterben: 1.0,
  sterbenVorn: 0.9,
  sterbenKopf: 0.8,
  kriechen: 1.4,
  kriechSchlag: 1.1,
};

/** HL-55a: Abweichende Längen je Art; Schlagen und Klettern gibt die Sim vor. */
const DAUER_JE_ART: Readonly<
  Record<ZombieArt, Partial<Record<ZombieAnimation, number>>>
> = {
  schlurfer: { gehen: 0.68 },
  laeufer: {
    rennen: 0.52,
    kriechen: 1,
    sterben: 0.9,
    sterbenVorn: 0.8,
    sterbenKopf: 0.7,
  },
  brocken: {
    gehen: 0.88,
    kriechen: 1.8,
    sterben: 1.3,
    sterbenVorn: 1.2,
    sterbenKopf: 1.05,
  },
};

/** Länge der Animation dieser Art in Sekunden. */
export function zombieDauer(art: ZombieArt, anim: ZombieAnimation): number {
  return DAUER_JE_ART[art][anim] ?? ZOMBIE_DAUER_S[anim];
}

/** Läuft in Schleife (sonst einmal und bleibt im letzten Bild stehen). */
export const ZOMBIE_SCHLEIFE: Readonly<Record<ZombieAnimation, boolean>> = {
  gehen: true,
  rennen: true,
  schlagen: true,
  klettern: false,
  zucken: false,
  sterben: false,
  sterbenVorn: false,
  sterbenKopf: false,
  kriechen: true,
  kriechSchlag: true,
};

/**
 * Marschtempo je Art (m/s): Dazu passt die Schrittlänge bei Abspieltempo 1
 * (`BASIS_TEMPO` × `tempo` aus `data/gegner.ts`, HL-55a).
 */
const MARSCH_TEMPO: Readonly<Record<ZombieArt, number>> = {
  schlurfer: 2.6,
  laeufer: 3.9,
  brocken: 1.69,
};

/** Tempo, auf das eine Lauf-Animation gebaut ist; `null`: läuft im eigenen Takt. */
export function zombieSollTempo(
  art: ZombieArt,
  anim: ZombieAnimation,
): number | null {
  if (anim === "gehen" || anim === "rennen") return MARSCH_TEMPO[art];
  // HL-34: Kriecher.
  return anim === "kriechen" ? MARSCH_TEMPO[art] * KRIECH_TEMPO : null;
}

/** Abspieltempo der Lauf-Animation: echtes Tempo / Tempo, auf das sie gebaut ist. */
export function tempoFaktor(istMProS: number, sollMProS: number): number {
  if (sollMProS <= 0) return 1;
  return Math.min(1.6, Math.max(0.6, istMProS / sollMProS));
}

/**
 * Stärke des Rucks (HL-13), 0..1: steigt im ersten Viertel von `ZUCKEN_S`
 * weich auf 1 und klingt bis `ZUCKEN_S` auf 0 ab (wie die Zuck-Pose im
 * Modell-Skript).
 */
export function zuckRuck(alterS: number): number {
  if (!(alterS > 0) || alterS >= ZUCKEN_S) return 0;
  const t = alterS / ZUCKEN_S;
  const glatt = (a: number): number => a * a * (3 - 2 * a);
  return t <= 0.25 ? glatt(t / 0.25) : 1 - glatt((t - 0.25) / 0.75);
}

/**
 * Zuck-Schicht (HL-13): Zusatzdrehung je Gelenk bei vollem Ruck, in Grad
 * (x, y, z wie im Modell-Skript). Der Renderer legt sie auf die fertig
 * berechnete Bewegung, die darunter weiterläuft.
 */
export const ZUCK_SCHICHT: Readonly<
  Record<string, readonly [number, number, number]>
> = {
  huefte: [-8, 0, 0],
  rumpf: [-28, 0, 6],
  kopf: [-30, 0, 10],
  oberarmL: [30, 0, 20],
  oberarmR: [20, 0, -20],
};

// ── Skelett ──────────────────────────────────────────────────────────────────
export const GELENKE = [
  "huefte",
  "rumpf",
  "kopf",
  "oberarmL",
  "unterarmL",
  "oberarmR",
  "unterarmR",
  "oberschenkelL",
  "unterschenkelL",
  "oberschenkelR",
  "unterschenkelR",
] as const;
export type Gelenk = (typeof GELENKE)[number];
export const ELTERN: Record<Gelenk, Gelenk | null> = {
  huefte: null,
  rumpf: "huefte",
  kopf: "rumpf",
  oberarmL: "rumpf",
  unterarmL: "oberarmL",
  oberarmR: "rumpf",
  unterarmR: "oberarmR",
  oberschenkelL: "huefte",
  unterschenkelL: "oberschenkelL",
  oberschenkelR: "huefte",
  unterschenkelR: "oberschenkelR",
};

/**
 * Abschießbare Glieder (HL-34) und ihre Gelenke; das erste ist der Ansatz am
 * Körper (Schulter bzw. Hüfte).
 */
export const GLIED_GELENKE: Readonly<
  Record<Gliedmasse, readonly [Gelenk, Gelenk]>
> = {
  armL: ["oberarmL", "unterarmL"],
  armR: ["oberarmR", "unterarmR"],
  beinL: ["oberschenkelL", "unterschenkelL"],
  beinR: ["oberschenkelR", "unterschenkelR"],
};

/** Maße in Metern; das Modell schaut entlang +z, links ist +x. */
export interface Bau {
  hueftHoehe: number;
  rumpf: number;
  schulter: number;
  hueftBreite: number;
  oberarm: number;
  unterarm: number;
  oberschenkel: number;
  /** Dicke von Rumpf und Gliedern (1 = Schlurfer). */
  dicke: number;
  hand: number;
  /** Vorbeugen des Rumpfs in Grad. */
  haltung: number;
}

export const BAU: Record<ZombieArt, Bau> = {
  schlurfer: {
    hueftHoehe: 0.95,
    rumpf: 0.5,
    schulter: 0.21,
    hueftBreite: 0.1,
    oberarm: 0.3,
    unterarm: 0.27,
    oberschenkel: 0.43,
    dicke: 1,
    hand: 1,
    haltung: 15,
  },
  laeufer: {
    hueftHoehe: 0.97,
    rumpf: 0.49,
    schulter: 0.19,
    hueftBreite: 0.09,
    oberarm: 0.31,
    unterarm: 0.28,
    oberschenkel: 0.45,
    dicke: 0.78,
    hand: 0.9,
    haltung: 12,
  },
  brocken: {
    hueftHoehe: 0.94,
    rumpf: 0.52,
    schulter: 0.33,
    hueftBreite: 0.14,
    oberarm: 0.33,
    unterarm: 0.31,
    oberschenkel: 0.45,
    dicke: 1.5,
    hand: 1.6,
    haltung: 14,
  },
};

export type V3 = [number, number, number];

export function gelenkVersatz(b: Bau): Record<Gelenk, V3> {
  const unten = -0.04;
  return {
    huefte: [0, b.hueftHoehe, 0],
    rumpf: [0, 0.08, 0],
    kopf: [0, b.rumpf + 0.06, 0.02],
    oberarmL: [b.schulter, b.rumpf - 0.05, 0],
    unterarmL: [0, -b.oberarm, 0],
    oberarmR: [-b.schulter, b.rumpf - 0.05, 0],
    unterarmR: [0, -b.oberarm, 0],
    oberschenkelL: [b.hueftBreite, unten, 0],
    unterschenkelL: [0, -b.oberschenkel, 0],
    oberschenkelR: [-b.hueftBreite, unten, 0],
    unterschenkelR: [0, -b.oberschenkel, 0],
  };
}

export function weltLage(b: Bau): Record<Gelenk, V3> {
  const v = gelenkVersatz(b);
  const out = {} as Record<Gelenk, V3>;
  for (const g of GELENKE) {
    const e = ELTERN[g];
    const p = e ? out[e] : ([0, 0, 0] as V3);
    out[g] = [p[0] + v[g][0], p[1] + v[g][1], p[2] + v[g][2]];
  }
  return out;
}

/**
 * Kopfmitte in der Gehen-Pose zum Zeitpunkt t (0–1), relativ zum Fuß:
 * Höhe y und Abstand z vor der Körperachse. Die Sim trifft den Kopf in einer
 * Säule (Radius 0,35 m) zwischen 1,55 und 1,80 m (HL-07, Rückmeldung #80).
 */
export function kopfMitteGehen(
  art: ZombieArt,
  t: number,
): { y: number; z: number } {
  const kopf = gelenkLagen(
    art,
    gelenkStand(art, "gehen", t * zombieDauer(art, "gehen")),
  ).kopf;
  // Kopfmitte liegt 7 cm über und 2 cm vor dem Kopfgelenk.
  const m = dreheVektor(kopf.dreh, [0, 0.07, 0.02]);
  return { y: kopf.ort[1] + m[1], z: kopf.ort[2] + m[2] };
}

/** Unterschenkel samt Stiefel bis zum Boden. */
export const unterschenkelLaenge = (b: Bau): number =>
  b.hueftHoehe - 0.04 - b.oberschenkel;

// ── Animationen ──────────────────────────────────────────────────────────────
export type Euler = V3; // Grad, Reihenfolge Y·X·Z
export interface Pose {
  rot: Partial<Record<Gelenk, Euler>>;
  /** Versatz der Hüfte gegenüber der Ruhelage. */
  huefte?: V3;
}

const sin = (rad: number): number => Math.sin(rad);
const TAU = Math.PI * 2;

/** Stückweise linear durch (Zeit, Wert)-Paare, Zeit 0..1. */
export function kurve(
  t: number,
  punkte: readonly (readonly [number, number])[],
): number {
  for (let i = 0; i + 1 < punkte.length; i++) {
    const [t0, w0] = punkte[i] as readonly [number, number];
    const [t1, w1] = punkte[i + 1] as readonly [number, number];
    if (t <= t1) {
      const a = t1 > t0 ? (t - t0) / (t1 - t0) : 1;
      const glatt = a * a * (3 - 2 * a);
      return w0 + (w1 - w0) * glatt;
    }
  }
  return (punkte[punkte.length - 1] as readonly [number, number])[1];
}

const GRAD = 180 / Math.PI;
const klemme = (x: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, x));

/** Fallen: beschleunigt von 0 (bei `von`) auf 1 (bei `bis`). */
function fall(t: number, von: number, bis: number): number {
  const a = klemme((t - von) / (bis - von), 0, 1);
  return a * a;
}

/**
 * HL-55a: Fuß im Schritt, Phase 0..1 ab dem Aufsetzen. Bis `stand` steht er
 * und wandert gleichmäßig von `vorn` nach `-hinten` (so rutscht er nicht),
 * danach schwingt er mit Hub `hub` wieder nach vorn.
 */
interface Gang {
  stand: number;
  vorn: number;
  hinten: number;
  hub: number;
}

function fussWeg(phase: number, g: Gang): { z: number; y: number } {
  const ph = phase - Math.floor(phase);
  if (ph < g.stand) {
    return { z: g.vorn - ((g.vorn + g.hinten) * ph) / g.stand, y: 0 };
  }
  const u = (ph - g.stand) / (1 - g.stand);
  const glatt = u * u * (3 - 2 * u);
  return {
    z: -g.hinten + (g.vorn + g.hinten) * glatt,
    y: g.hub * sin(Math.PI * u),
  };
}

/** Von der Ferse bis zur Stiefelspitze (m). */
const FUSS = 0.14;

/**
 * HL-55a: Hüft- und Kniewinkel (Grad), damit der Fuß bei (`fussY`, `fussZ`)
 * steht; `hueftY`/`hueftZ` = Versatz der Hüfte, `neigung` = ihre Drehung um x.
 * Kippt der Unterschenkel nach vorn, rollt der Fuß über die Spitze ab, statt
 * sie in den Boden zu drücken. Reicht das Bein nicht, streckt es sich.
 */
function beinZu(
  b: Bau,
  fussZ: number,
  fussY: number,
  hueftY: number,
  hueftZ: number,
  neigung: number,
): { ober: number; unter: number } {
  const l1 = b.oberschenkel;
  const l2 = unterschenkelLaenge(b);
  let kippt = 0; // Unterschenkel gegen die Senkrechte, rad
  let ober = 0;
  let unter = 0;
  for (let i = 0; i < 6; i++) {
    const dz = fussZ + FUSS * (1 - Math.cos(kippt)) - hueftZ;
    const dy = l1 + l2 + hueftY - fussY - FUSS * sin(kippt);
    const d = klemme(Math.hypot(dz, dy), 0.3, (l1 + l2) * 0.995);
    const huefte = Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d));
    ober = -(Math.atan2(dz, dy) + huefte);
    unter = Math.PI - Math.acos((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2));
    kippt = (kippt + Math.max(0, ober + unter)) / 2;
  }
  return { ober: ober * GRAD - neigung, unter: unter * GRAD };
}

/**
 * HL-55a: Hüfthöhe über dem Boden, bei der Knie, Sohle und Spitze beider
 * Beine nicht einsinken. Winkel in Grad gegen die Senkrechte (nicht relativ).
 */
function hoeheUeberBoden(
  b: Bau,
  beine: readonly (readonly [ober: number, unter: number])[],
): number {
  let hoehe = 0.13 * b.dicke;
  for (const [ober, unter] of beine) {
    const o = ober / GRAD;
    const u = unter / GRAD;
    const knie = 0.04 + b.oberschenkel * Math.cos(o);
    const sohle = knie + unterschenkelLaenge(b) * Math.cos(u);
    hoehe = Math.max(
      hoehe,
      knie + 0.075 * b.dicke,
      sohle,
      sohle + FUSS * sin(u),
    );
  }
  return hoehe;
}

/** Gang im Anmarsch je Art (HL-55a, alles Setzungen). */
const GEHEN: Record<ZombieArt, { links: Gang; rechts: Gang; tief: number }> = {
  // Kurzer Schritt links, das rechte Bein schleift nach.
  schlurfer: {
    links: { stand: 0.52, vorn: 0.36, hinten: 0.56, hub: 0.09 },
    rechts: { stand: 0.5, vorn: 0.28, hinten: 0.6, hub: 0.015 },
    tief: -0.015,
  },
  laeufer: {
    links: { stand: 0.5, vorn: 0.4, hinten: 0.5, hub: 0.12 },
    rechts: { stand: 0.5, vorn: 0.4, hinten: 0.5, hub: 0.12 },
    tief: -0.03,
  },
  // Breit und schwer: hebt die Füße hoch und stampft.
  brocken: {
    links: { stand: 0.58, vorn: 0.38, hinten: 0.48, hub: 0.15 },
    rechts: { stand: 0.58, vorn: 0.38, hinten: 0.48, hub: 0.15 },
    tief: -0.025,
  },
};

const RENNEN: Gang = { stand: 0.37, vorn: 0.28, hinten: 0.46, hub: 0.34 };

export function pose(
  anim: ZombieAnimation,
  art: ZombieArt,
  b: Bau,
  t: number,
): Pose {
  switch (anim) {
    case "gehen":
      return gehPose(art, b, t);
    case "rennen":
      return rennPose(b, t);
    case "schlagen":
      return schlagPose(art, b, t);
    case "klettern":
      return kletterPose(art, b, t);
    case "zucken":
      return zuckPose(b, t);
    case "sterben":
      return sterbePose(b, t);
    case "sterbenVorn":
      return sterbeVornPose(b, t);
    case "sterbenKopf":
      return sterbeKopfPose(b, t);
    case "kriechen":
      return kriechPose(art, b, t);
    case "kriechSchlag":
      return kriechSchlagPose(b, t);
  }
}

/**
 * Gehen (HL-55a). t = 0: linker Fuß setzt vorn auf, t = 0,5: der rechte.
 * Schlurfer: hinkt, ein Arm greift nach vorn, der Kopf hängt schief.
 * Brocken: wankt breitbeinig von einem Fuß auf den anderen, die Arme pendeln.
 */
function gehPose(art: ZombieArt, b: Bau, t: number): Pose {
  const p = t * TAU;
  const s = sin(p); // > 0: Gewicht links
  const c = Math.cos(p); // > 0: linker Fuß vorn
  const g = GEHEN[art];
  const greift = art === "schlurfer";
  const schwer = art === "brocken";
  const wanken = schwer ? 8 : greift ? 5 : 3;
  const seit = (schwer ? 0.05 : 0.025) * s;
  // Tief beim Aufsetzen, hoch über dem Standbein; der Schlurfer sackt rechts.
  const hy = g.tief - 0.02 * Math.cos(2 * p) + (greift ? 0.012 * s : 0) - 0.005;
  const fl = fussWeg(t, g.links);
  const fr = fussWeg(t + 0.5, g.rechts);
  const l = beinZu(b, fl.z, fl.y, hy, 0, 0);
  const r = beinZu(b, fr.z, fr.y, hy, 0, 0);
  const breit = schwer ? 5 : 1.5;
  const zurueck = Math.atan2(seit, b.hueftHoehe) * GRAD;
  const armL: Euler = greift
    ? [-74 + 7 * Math.cos(2 * p), 6 * s, 8]
    : [(schwer ? 20 : 16) * c - 6, 0, schwer ? 20 - 4 * s : 6];
  return {
    huefte: [seit, hy, 0],
    rot: {
      huefte: [0, -6 * c, 0],
      rumpf: [
        b.haltung - 1 + 2 * Math.cos(2 * p),
        (schwer ? 11 : 8) * c,
        -wanken * s + (greift ? 4 : 0),
      ],
      kopf: [
        -b.haltung * 0.6 + 4 * Math.cos(2 * p + 0.8),
        -3 * c,
        greift ? 14 + 4 * sin(p + 0.7) : wanken * 0.6 * s,
      ],
      oberschenkelL: [l.ober, 0, breit - zurueck],
      unterschenkelL: [l.unter, 0, 0],
      oberschenkelR: [r.ober, 0, -breit - zurueck],
      unterschenkelR: [r.unter, 0, 0],
      oberarmL: armL,
      unterarmL: [greift ? -14 - 6 * s : schwer ? -28 : -22, 0, 0],
      // Beim Schlurfer hängt der rechte Arm schlaff und schwingt kaum.
      oberarmR: [
        greift ? -5 * c - 12 : -(schwer ? 20 : 16) * c - 6,
        0,
        schwer ? -20 - 4 * s : greift ? -3 + 3 * s : -6,
      ],
      unterarmR: [schwer ? -28 : greift ? -8 : -20, 0, 0],
    },
  };
}

/**
 * Rennen (HL-55a): gehetzt und weit vorgebeugt, die Knie hoch, dazwischen
 * kurz in der Luft. Links krallt er nach vorn, rechts schlenkert der Arm.
 */
function rennPose(b: Bau, t: number): Pose {
  const p = t * TAU;
  const s = sin(p);
  const c = Math.cos(p);
  // Tief in der Mitte des Standbeins, hoch im Flug.
  const phase = 2 * TAU * (t - RENNEN.stand / 2);
  const hy = -0.065 - 0.035 * Math.cos(phase);
  const neigung = 8;
  const fl = fussWeg(t, RENNEN);
  const fr = fussWeg(t + 0.5, RENNEN);
  const l = beinZu(b, fl.z, fl.y, hy, 0, neigung);
  const r = beinZu(b, fr.z, fr.y, hy, 0, neigung);
  return {
    huefte: [0.015 * s, hy, 0],
    rot: {
      huefte: [neigung, -10 * c, 0],
      rumpf: [b.haltung + 17 + 3 * Math.cos(phase), 18 * c, -4 * s],
      kopf: [-b.haltung - 20 - 4 * Math.cos(phase), -8 * c, 5 * s],
      oberschenkelL: [l.ober, 0, 1],
      unterschenkelL: [l.unter, 0, 0],
      oberschenkelR: [r.ober, 0, -1],
      unterschenkelR: [r.unter, 0, 0],
      oberarmL: [-68 + 26 * c, 0, 14],
      unterarmL: [-48 + 22 * c, 0, 0],
      oberarmR: [12 - 44 * c, 0, -22],
      unterarmR: [-30 - 20 * c, 0, 0],
    },
  };
}

/**
 * Schlagen, einmal je 1,1 s (Schlagtakt der Sim), Treffer bei etwa 0,5
 * (HL-55a). Schlurfer: der rechte Arm hackt, der linke hält fest. Läufer:
 * zwei schnelle Krallenhiebe. Brocken: beide Fäuste von oben.
 */
function schlagPose(art: ZombieArt, b: Bau, t: number): Pose {
  const h = b.haltung;
  const hieb = (
    vorher: number,
    hoch: number,
    unten: number,
    tHoch: number,
    tUnten: number,
  ): number =>
    kurve(t, [
      [0, vorher],
      [tHoch, hoch],
      [tUnten, unten],
      [Math.min(0.98, tUnten + 0.12), unten],
      [1, vorher],
    ]);
  // Die Arme schlagen außen an der Brust vorbei und die Hüfte bleibt oben:
  // Wer sich beim Hieb hinter die Brüstung duckt, ist merklich schwerer zu
  // treffen (Balance-Bot, HL-55a).
  let hz: number;
  let hy: number;
  let rumpf: Euler;
  let kopf: Euler;
  let armL: Euler;
  let armR: Euler;
  let ellL: number;
  let ellR: number;
  let vorn = 0.2;
  let hinten = -0.2;
  let breit = 4;
  if (art === "brocken") {
    hz = hieb(0, -0.03, 0.06, 0.34, 0.5);
    hy = hieb(-0.015, -0.01, -0.045, 0.34, 0.5);
    rumpf = [hieb(h, h - 20, h + 26, 0.34, 0.5), 0, 0];
    kopf = [hieb(-h * 0.6, 4, -h - 14, 0.34, 0.5), 0, 0];
    const arm = hieb(-45, -168, -48, 0.34, 0.5);
    armL = [arm, 0, 10];
    armR = [arm, 0, -10];
    ellL = ellR = hieb(-45, -62, -12, 0.34, 0.5);
    breit = 8;
  } else if (art === "laeufer") {
    hz = hieb(0.01, -0.01, 0.07, 0.18, 0.5);
    hy = hieb(-0.025, -0.02, -0.045, 0.18, 0.5);
    const dreh = kurve(t, [
      [0, 0],
      [0.14, 14],
      [0.32, -14],
      [0.52, 14],
      [0.7, 8],
      [1, 0],
    ]);
    rumpf = [hieb(h + 8, h + 2, h + 24, 0.18, 0.5), dreh, 0];
    kopf = [hieb(-h - 8, -h, -h - 22, 0.18, 0.5), -dreh * 0.7, 0];
    armL = [
      kurve(t, [
        [0, -60],
        [0.14, -140],
        [0.32, -45],
        [0.6, -70],
        [1, -60],
      ]),
      0,
      kurve(t, [
        [0, 14],
        [0.14, 34],
        [0.32, 12],
        [1, 14],
      ]),
    ];
    armR = [
      kurve(t, [
        [0, -60],
        [0.34, -145],
        [0.52, -45],
        [0.64, -45],
        [1, -60],
      ]),
      0,
      kurve(t, [
        [0, -14],
        [0.34, -34],
        [0.52, -12],
        [1, -14],
      ]),
    ];
    ellL = kurve(t, [
      [0, -60],
      [0.14, -80],
      [0.32, -12],
      [1, -60],
    ]);
    ellR = kurve(t, [
      [0, -60],
      [0.34, -80],
      [0.52, -12],
      [1, -60],
    ]);
    vorn = 0.3;
    hinten = -0.3;
  } else {
    hz = hieb(0, -0.025, 0.05, 0.36, 0.52);
    hy = hieb(-0.015, -0.015, -0.033, 0.36, 0.52);
    const dreh = hieb(0, 12, -10, 0.36, 0.52);
    rumpf = [hieb(h, h - 8, h + 20, 0.36, 0.52), dreh, 3];
    kopf = [hieb(-h * 0.6, 2, -h - 8, 0.36, 0.52), -dreh * 0.6, 12];
    armL = [hieb(-72, -66, -82, 0.36, 0.52), 0, 16];
    armR = [
      hieb(-40, -158, -38, 0.36, 0.52),
      0,
      hieb(-16, -22, -14, 0.36, 0.52),
    ];
    ellL = hieb(-18, -40, -30, 0.36, 0.52);
    ellR = hieb(-35, -70, -8, 0.36, 0.52);
  }
  const l = beinZu(b, vorn, 0, hy, hz, 0);
  const r = beinZu(b, hinten, 0, hy, hz, 0);
  return {
    huefte: [0, hy, hz],
    rot: {
      rumpf,
      kopf,
      oberschenkelL: [l.ober, 0, breit],
      unterschenkelL: [l.unter, 0, 0],
      oberschenkelR: [r.ober, 0, -breit],
      unterschenkelR: [r.unter, 0, 0],
      oberarmL: armL,
      unterarmL: [ellL, 0, 0],
      oberarmR: armR,
      unterarmR: [ellR, 0, 0],
    },
  };
}

/**
 * Einmal über die Brüstung, so lang wie die Bahn der Sim (HL-13): greifen und
 * hochziehen (bis ~0,35), Knie auf die Krone und hinüber (bis ~0,7), hinab
 * auf den Feuertritt und abfangen. HL-55a je Art: Der Schlurfer zieht das
 * rechte Bein nach und plumpst, der Läufer hockt flink darüber, der Brocken
 * wälzt sich mit beiden Armen zugleich hinüber.
 */
const KLETTERN: Record<
  ZombieArt,
  {
    armNach: number;
    beinNach: number;
    vor: number;
    hocke: number;
    roll: number;
  }
> = {
  schlurfer: { armNach: 0.1, beinNach: 0.13, vor: 1, hocke: 0.95, roll: 12 },
  laeufer: { armNach: 0.03, beinNach: 0.05, vor: 0.8, hocke: 1.12, roll: 4 },
  brocken: { armNach: 0, beinNach: 0.1, vor: 1.2, hocke: 0.9, roll: 16 },
};

function kletterPose(art: ZombieArt, b: Bau, t: number): Pose {
  const w = KLETTERN[art];
  const arm = (v: number): number =>
    kurve(v, [
      [0, -60],
      [0.12, -165],
      [0.4, -55],
      [0.6, -15],
      [0.8, -70],
      [1, -45],
    ]);
  const ell = (v: number): number =>
    kurve(v, [
      [0, -30],
      [0.12, -10],
      [0.4, -95],
      [0.6, -20],
      [1, -35],
    ]);
  const bein = (v: number): number =>
    w.hocke *
    kurve(v, [
      [0, -10],
      [0.3, -25],
      [0.5, -105],
      [0.7, -55],
      [0.88, -35],
      [1, -12],
    ]);
  const knie = (v: number): number =>
    w.hocke *
    kurve(v, [
      [0, 15],
      [0.3, 40],
      [0.5, 115],
      [0.7, 70],
      [0.88, 75],
      [1, 20],
    ]);
  // Die rechte Seite folgt später, ist am Ende aber auch unten.
  const spaeter = (um: number): number => t - um * sin(Math.PI * t);
  const armR = spaeter(w.armNach);
  const beinR = spaeter(w.beinNach);
  return {
    huefte: [
      0,
      kurve(t, [
        [0, -0.02],
        [0.45, -0.14],
        [0.88, -0.22],
        [1, -0.04],
      ]),
      0,
    ],
    rot: {
      huefte: [
        kurve(t, [
          [0, 5],
          [0.5, 25],
          [1, 5],
        ]),
        0,
        kurve(t, [
          [0, 0],
          [0.5, w.roll],
          [1, 0],
        ]),
      ],
      rumpf: [
        b.haltung +
          w.vor *
            kurve(t, [
              [0, 5],
              [0.4, 30],
              [0.6, 42],
              [0.88, 20],
              [1, 0],
            ]),
        0,
        0,
      ],
      kopf: [
        kurve(t, [
          [0, -35],
          [0.5, -20],
          [1, -b.haltung * 0.6],
        ]),
        0,
        0,
      ],
      oberarmL: [arm(t), 0, 12],
      unterarmL: [ell(t), 0, 0],
      oberarmR: [arm(armR), 0, -12],
      unterarmR: [ell(armR), 0, 0],
      oberschenkelL: [bein(t), 0, 4],
      unterschenkelL: [knie(t), 0, 0],
      oberschenkelR: [bein(beinR), 0, -4],
      unterschenkelR: [knie(beinR), 0, 0],
    },
  };
}

function zuckPose(b: Bau, t: number): Pose {
  const h = b.haltung;
  const ruck = kurve(t, [
    [0, 0],
    [0.25, 1],
    [1, 0],
  ]);
  return {
    huefte: [0, 0, -0.05 * ruck],
    rot: {
      huefte: [-8 * ruck, 0, 0],
      rumpf: [h - 28 * ruck, 0, 6 * ruck],
      kopf: [-h * 0.6 - 30 * ruck, 0, 10 * ruck],
      oberschenkelL: [-6, 0, 0],
      unterschenkelL: [10, 0, 0],
      oberschenkelR: [4, 0, 0],
      unterschenkelR: [10, 0, 0],
      oberarmL: [-40 + 30 * ruck, 0, 14 + 20 * ruck],
      unterarmL: [-25, 0, 0],
      oberarmR: [-20 + 20 * ruck, 0, -14 - 20 * ruck],
      unterarmR: [-25, 0, 0],
    },
  };
}

/** Beine eines Stürzenden aus Winkeln gegen die Senkrechte (HL-55a). */
function sturzBeine(
  b: Bau,
  kipp: number,
  links: readonly [number, number],
  rechts: readonly [number, number],
  spreiz: number,
): { hy: number; rot: Pick<Pose["rot"], Gelenk> } {
  return {
    hy: hoeheUeberBoden(b, [links, rechts]) - b.hueftHoehe,
    rot: {
      oberschenkelL: [links[0] - kipp, 0, spreiz],
      unterschenkelL: [links[1] - links[0], 0, 0],
      oberschenkelR: [rechts[0] - kipp, 0, -spreiz],
      unterschenkelR: [rechts[1] - rechts[0], 0, 0],
    },
  };
}

/** Rücklings um: Die Knie geben nach, er setzt sich, schlägt hin, federt. */
function sterbePose(b: Bau, t: number): Pose {
  const ein = fall(t, 0, 0.3);
  const um = fall(t, 0.12, 0.68);
  const liegt = fall(t, 0.6, 0.85);
  const feder = t > 0.68 ? sin(((t - 0.68) / 0.32) * Math.PI) * (1 - t) : 0;
  const kipp = -8 * ein - 80 * um + 14 * feder;
  const beine = sturzBeine(
    b,
    kipp,
    [-24 * ein - 88 * um, 30 * ein - 78 * um],
    [-10 * ein - 78 * um - 3 * liegt, 22 * ein - 110 * um],
    2 + 9 * um,
  );
  return {
    huefte: [0, beine.hy, -0.5 * um],
    rot: {
      ...beine.rot,
      huefte: [kipp, 0, 0],
      rumpf: [b.haltung * (1 - um) - 14 * ein * (1 - um), 0, 5 * um],
      kopf: [26 * ein * (1 - um) - 20 * um + 18 * liegt, 24 * liegt, 0],
      oberarmL: [-85 * ein * (1 - um) - 20 * um, 0, 12 * ein + 60 * um],
      unterarmL: [-30 * ein, 0, 0],
      oberarmR: [-60 * ein * (1 - um) - 8 * um, 0, -12 * ein - 48 * um],
      unterarmR: [-25 * ein * (1 - um) - 8 * um, 0, 0],
    },
  };
}

/** Aufs Gesicht (HL-13): erst auf die Knie, dann schlägt der Körper vor. */
function sterbeVornPose(b: Bau, t: number): Pose {
  const knien = fall(t, 0, 0.42);
  const um = fall(t, 0.3, 0.76);
  const liegt = fall(t, 0.7, 0.92);
  const feder = t > 0.76 ? sin(((t - 0.76) / 0.24) * Math.PI) * (1 - t) : 0;
  const kipp = 6 * knien + 82 * um - 10 * feder;
  const beine = sturzBeine(
    b,
    kipp,
    [-22 * knien * (1 - um) + 86 * um, 82 * knien + 6 * um],
    [-6 * knien * (1 - um) + 82 * um, 78 * knien + 16 * um],
    2 + 6 * um,
  );
  return {
    huefte: [0, beine.hy, 0.1 * knien + 0.38 * um],
    rot: {
      ...beine.rot,
      huefte: [kipp, 0, 0],
      rumpf: [b.haltung * (1 - um) + 8 * knien * (1 - um), 0, 4 * um],
      kopf: [22 * knien * (1 - um) - 12 * liegt, -50 * um, 0],
      oberarmL: [-20 * knien - 125 * um, 0, 8 + 22 * um],
      unterarmL: [-15 * knien - 40 * um, 0, 0],
      oberarmR: [10 * knien - 18 * um, 0, -8 - 14 * um],
      unterarmR: [-10 * knien, 0, 0],
    },
  };
}

/** Kopftreffer (HL-13): Alles wird zugleich schlaff, er sackt auf der Stelle. */
function sterbeKopfPose(b: Bau, t: number): Pose {
  const sackt = fall(t, 0.06, 0.55);
  const kippt = fall(t, 0.4, 0.86);
  const kipp = 4 * sackt + 34 * kippt;
  const beine = sturzBeine(
    b,
    kipp,
    [-66 * sackt, 86 * sackt],
    [-58 * sackt - 12 * kippt, 84 * sackt + 6 * kippt],
    4 + 14 * sackt,
  );
  return {
    huefte: [0, beine.hy, -0.12 * sackt + 0.06 * kippt],
    rot: {
      ...beine.rot,
      huefte: [kipp, 0, 0],
      rumpf: [b.haltung * (1 - sackt) + 22 * sackt + 38 * kippt, 12 * kippt, 0],
      kopf: [
        kurve(t, [
          [0, 0],
          [0.1, -34],
          [0.45, 34],
          [0.86, 6],
          [1, 10],
        ]),
        22 * kippt,
        10 * sackt,
      ],
      oberarmL: [-10 * sackt - 20 * kippt, 0, 6 + 22 * kippt],
      unterarmL: [-12 * sackt, 0, 0],
      oberarmR: [-6 * sackt - 14 * kippt, 0, -6 - 30 * kippt],
      unterarmR: [-8 * sackt, 0, 0],
    },
  };
}

/**
 * Kriecher (HL-34): bäuchlings, die Brust etwas angehoben, der Kopf schaut
 * nach vorn. Die Arme greifen abwechselnd vor und ziehen den Körper nach, die
 * Beine schleifen. HL-55a: Der Läufer windet sich hektisch, der Brocken wirft
 * beide Arme zugleich vor. Alles bleibt unter `KRIECH_HOEHE_M`.
 */
function kriechPose(art: ZombieArt, b: Bau, t: number): Pose {
  const p = t * TAU;
  const s = sin(p);
  const zugleich = art === "brocken";
  const greifen = zugleich ? 11 : 20;
  const vor = zugleich ? -153 : -154;
  const winden = art === "laeufer" ? 1.8 : zugleich ? 0.4 : 1;
  const sr = zugleich ? s : -s;
  const cr = zugleich ? Math.cos(p) : -Math.cos(p);
  const zug = zugleich ? 0.05 * Math.cos(p) : 0.02 * Math.cos(2 * p);
  return {
    huefte: [0, kriechHuefte(b), -0.12 + zug],
    rot: {
      huefte: [84, 5 * winden * s, 4 * winden * s],
      rumpf: [-6 - (zugleich ? 2 * s : 0), -7 * winden * s, 0],
      kopf: [-62, 6 * winden * s, 8 * s],
      oberarmL: [vor - greifen * s, 0, 14],
      unterarmL: [-20 - 22 * Math.max(0, Math.cos(p)), 0, 0],
      oberarmR: [vor - greifen * sr, 0, -14],
      unterarmR: [-20 - 22 * Math.max(0, cr), 0, 0],
      oberschenkelL: [4 + 6 * s, 0, 7],
      unterschenkelL: [10 + 12 * Math.max(0, s), 0, 0],
      oberschenkelR: [4 - 6 * s, 0, -7],
      unterschenkelR: [10 + 12 * Math.max(0, -s), 0, 0],
    },
  };
}

/** Hüfte knapp über dem Boden; der Versatz nach hinten hält ihn überm Fußpunkt. */
const kriechHuefte = (b: Bau): number => 0.12 + 0.03 * b.dicke - b.hueftHoehe;

/** Schlag vom Boden aus: stützt sich links auf, rechts hackt der Arm vor. */
function kriechSchlagPose(b: Bau, t: number): Pose {
  const hack = (ruhe: number, aus: number, vor: number): number =>
    kurve(t, [
      [0, ruhe],
      [0.35, aus],
      [0.52, vor],
      [0.64, vor],
      [1, ruhe],
    ]);
  return {
    huefte: [0, kriechHuefte(b), hack(-0.12, -0.16, -0.06)],
    rot: {
      huefte: [84, 0, 0],
      rumpf: [hack(-6, -8, -4), hack(0, 5, -5), 4],
      kopf: [-62, 0, hack(0, -8, 6)],
      oberarmL: [-152, 0, 14],
      unterarmL: [-30, 0, 0],
      oberarmR: [hack(-152, -160, -146), 0, hack(-14, -24, -4)],
      unterarmR: [hack(-25, -58, -8), 0, 0],
      oberschenkelL: [4, 0, 7],
      unterschenkelL: [10, 0, 0],
      oberschenkelR: [4, 0, -7],
      unterschenkelR: [10, 0, 0],
    },
  };
}

export function quatAusEuler([x, y, z]: Euler): [
  number,
  number,
  number,
  number,
] {
  const r = Math.PI / 180;
  const [sx, cx] = [Math.sin((x * r) / 2), Math.cos((x * r) / 2)];
  const [sy, cy] = [Math.sin((y * r) / 2), Math.cos((y * r) / 2)];
  const [sz, cz] = [Math.sin((z * r) / 2), Math.cos((z * r) / 2)];
  // q = qY · qX · qZ
  return [
    cy * sx * cz + sy * cx * sz,
    sy * cx * cz - cy * sx * sz,
    cy * cx * sz - sy * sx * cz,
    cy * cx * cz + sy * sx * sz,
  ];
}

// ── Vorwärtsrechnung (HL-33) ─────────────────────────────────────────────────
export type Quat = [number, number, number, number];

export function quatMal(a: Quat, b: Quat): Quat {
  const [ax, ay, az, aw] = a;
  const [bx, by, bz, bw] = b;
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
}

export function dreheVektor(q: Quat, v: V3): V3 {
  const [x, y, z, w] = q;
  // v' = v + 2w(q×v) + 2 q×(q×v)
  const tx = 2 * (y * v[2] - z * v[1]);
  const ty = 2 * (z * v[0] - x * v[2]);
  const tz = 2 * (x * v[1] - y * v[0]);
  return [
    v[0] + w * tx + (y * tz - z * ty),
    v[1] + w * ty + (z * tx - x * tz),
    v[2] + w * tz + (x * ty - y * tx),
  ];
}

/**
 * Stand aller Gelenke in einem Bild: Drehung je Gelenk (Quaternion x, y, z, w
 * wie im glTF) und Ort der Hüfte relativ zum Fuß. Genau das setzt der
 * Renderer auf die Knoten des Modells.
 */
export interface GelenkStand {
  rot: Record<Gelenk, Quat>;
  huefte: V3;
}

/** Gelenkstand einer Animation nach `zeitS` Sekunden (Schleife oder Ende halten). */
export function gelenkStand(
  art: ZombieArt,
  anim: ZombieAnimation,
  zeitS: number,
): GelenkStand {
  const b = BAU[art];
  const anteil = zeitS / zombieDauer(art, anim);
  const t = ZOMBIE_SCHLEIFE[anim]
    ? anteil - Math.floor(anteil)
    : Math.min(1, Math.max(0, anteil));
  const ps = pose(anim, art, b, t);
  const v = gelenkVersatz(b);
  const rot = {} as Record<Gelenk, Quat>;
  for (const g of GELENKE) rot[g] = quatAusEuler(ps.rot[g] ?? [0, 0, 0]);
  return {
    rot,
    huefte: [
      v.huefte[0] + (ps.huefte?.[0] ?? 0),
      v.huefte[1] + (ps.huefte?.[1] ?? 0),
      v.huefte[2] + (ps.huefte?.[2] ?? 0),
    ],
  };
}

/** Kugel-lineare Mischung zweier Drehungen (kürzester Weg). */
export function quatMisch(a: Quat, b: Quat, w: number): Quat {
  let [bx, by, bz, bw] = b;
  let cos = a[0] * bx + a[1] * by + a[2] * bz + a[3] * bw;
  if (cos < 0) {
    cos = -cos;
    bx = -bx;
    by = -by;
    bz = -bz;
    bw = -bw;
  }
  let ka = 1 - w;
  let kb = w;
  if (cos < 0.9999) {
    const winkel = Math.acos(cos);
    const sin = Math.sin(winkel);
    ka = Math.sin((1 - w) * winkel) / sin;
    kb = Math.sin(w * winkel) / sin;
  }
  return [
    ka * a[0] + kb * bx,
    ka * a[1] + kb * by,
    ka * a[2] + kb * bz,
    ka * a[3] + kb * bw,
  ];
}

/** Überblendung von `von` nach `nach` mit Gewicht `w` (0 = `von`, 1 = `nach`). */
export function mischeStand(
  von: GelenkStand,
  nach: GelenkStand,
  w: number,
): GelenkStand {
  if (w >= 1) return nach;
  const rot = {} as Record<Gelenk, Quat>;
  for (const g of GELENKE) rot[g] = quatMisch(von.rot[g], nach.rot[g], w);
  return {
    rot,
    huefte: [
      von.huefte[0] + (nach.huefte[0] - von.huefte[0]) * w,
      von.huefte[1] + (nach.huefte[1] - von.huefte[1]) * w,
      von.huefte[2] + (nach.huefte[2] - von.huefte[2]) * w,
    ],
  };
}

/** Zuck-Schicht (HL-13) mit Stärke `ruck` 0..1 auf den Stand legen. */
export function mitZuck(stand: GelenkStand, ruck: number): GelenkStand {
  if (ruck <= 0) return stand;
  const rot = { ...stand.rot };
  for (const g of GELENKE) {
    const w = ZUCK_SCHICHT[g];
    if (!w) continue;
    rot[g] = quatMal(
      rot[g],
      quatAusEuler([w[0] * ruck, w[1] * ruck, w[2] * ruck]),
    );
  }
  return { rot, huefte: stand.huefte };
}

/** Lage (Ort und Drehung) jedes Gelenks, relativ zum Fuß (Modell-Koordinaten). */
export function gelenkLagen(
  art: ZombieArt,
  stand: GelenkStand,
): Record<Gelenk, { ort: V3; dreh: Quat }> {
  const v = gelenkVersatz(BAU[art]);
  const out = {} as Record<Gelenk, { ort: V3; dreh: Quat }>;
  for (const g of GELENKE) {
    const e = ELTERN[g];
    const lokal: V3 = g === "huefte" ? stand.huefte : v[g];
    const eigen = stand.rot[g];
    if (!e) {
      out[g] = { ort: lokal, dreh: eigen };
      continue;
    }
    const p = out[e];
    const d = dreheVektor(p.dreh, lokal);
    out[g] = {
      ort: [p.ort[0] + d[0], p.ort[1] + d[1], p.ort[2] + d[2]],
      dreh: quatMal(p.dreh, eigen),
    };
  }
  return out;
}

/** Kopfkapsel je Art (Gelenk-Koordinaten): deckt Helm, Haar bzw. Maske. */
/** HL-44: Rumpf aus zwei Kapseln (Abstand zur Mitte und Radius, × Dicke). */
const RUMPF_VERSATZ = 0.06;
const RUMPF_R = 0.12;
/** HL-44: Radius der Schulterkapsel (× Dicke). */
const SCHULTER_R = 0.09;

const KOPF_KAPSEL: Record<ZombieArt, { von: number; bis: number; r: number }> =
  {
    schlurfer: { von: 0.05, bis: 0.19, r: 0.13 },
    laeufer: { von: 0.05, bis: 0.18, r: 0.11 },
    brocken: { von: 0.03, bis: 0.18, r: 0.115 },
  };

/** Kapsel in Modell-Koordinaten (relativ zum Fuß, vor der Spiegelung). */
export interface ModellKapsel {
  glied: Glied;
  a: V3;
  b: V3;
  r: number;
  /**
   * HL-44: Teil des Uniformrocks über dem Bein. Fehlt das Bein (HL-34), bleibt
   * der Rock sichtbar – die Kapsel zählt dann als Rumpf statt zu verschwinden.
   */
  rock?: true;
}

/**
 * Trefferkörper (HL-33) zu einem Gelenkstand: Kopf, Rumpf und je zwei Kapseln
 * für Arme und Beine, aus den Maßen des Modells.
 */
export function kapselnImModell(
  art: ZombieArt,
  stand: GelenkStand,
): ModellKapsel[] {
  const b = BAU[art];
  const d = b.dicke;
  const lagen = gelenkLagen(art, stand);
  const welt = (g: Gelenk, p: V3): V3 => {
    const l = lagen[g];
    const q = dreheVektor(l.dreh, p);
    return [l.ort[0] + q[0], l.ort[1] + q[1], l.ort[2] + q[2]];
  };
  const kapsel = (
    glied: Glied,
    gelenk: Gelenk,
    von: V3,
    bis: V3,
    r: number,
  ): ModellKapsel => ({ glied, a: welt(gelenk, von), b: welt(gelenk, bis), r });
  const k = KOPF_KAPSEL[art];
  const us = unterschenkelLaenge(b);
  const schulterBis =
    (b.schulter + 0.03) * (art === "brocken" ? 1.04 : 1) - SCHULTER_R * d;
  // HL-44: Krempe des Stahlhelms (Schlurfer) quer und längs,
  // Rüssel der Gasmaske (Brocken). Uniformrock an der Hüfte (nicht beim
  // Läufer, der trägt Hose): liegt über den Oberschenkeln, zählt also je
  // Seite als Bein (links ist +x).
  const zusatz: ModellKapsel[] = [
    ...(art === "schlurfer"
      ? [
          kapsel("kopf", "kopf", [-0.12, 0.11, 0], [0.12, 0.11, 0], 0.05),
          kapsel("kopf", "kopf", [0, 0.11, -0.13], [0, 0.11, 0.13], 0.05),
        ]
      : []),
    ...(art === "brocken"
      ? [kapsel("kopf", "kopf", [0, 0.02, 0.1], [0, 0.02, 0.2], 0.045)]
      : []),
    ...(art === "laeufer"
      ? []
      : [-1, 1].map((s): ModellKapsel => ({
          ...kapsel(
            s > 0 ? "beinL" : "beinR",
            "huefte",
            [s * 0.07 * d, -0.24, 0],
            [s * 0.07 * d, -0.02, 0],
            0.13 * d,
          ),
          rock: true,
        }))),
  ];
  const out: ModellKapsel[] = [
    kapsel("kopf", "kopf", [0, k.von, 0.015], [0, k.bis, 0.015], k.r),
    // HL-44: Der Rumpf ist breiter als tief (Modell: Ellipse ≈ 0,18 × 0,12 m
    // je Seite) – zwei Kapseln nebeneinander statt einer runden.
    ...[-1, 1].map((s) =>
      kapsel(
        "rumpf",
        "rumpf",
        [s * RUMPF_VERSATZ * d, -0.02, 0],
        [s * RUMPF_VERSATZ * d, b.rumpf - 0.08, 0],
        RUMPF_R * d,
      ),
    ),
    // Schultern: quer von Seite zu Seite (Brocken mit Polstern breiter).
    kapsel(
      "rumpf",
      "rumpf",
      [-schulterBis, b.rumpf - SCHULTER_R * d * 0.6, 0],
      [schulterBis, b.rumpf - SCHULTER_R * d * 0.6, 0],
      SCHULTER_R * d,
    ),
  ];
  for (const s of ["L", "R"] as const) {
    out.push(
      kapsel(
        `arm${s}`,
        `oberarm${s}`,
        [0, 0, 0],
        [0, -b.oberarm, 0],
        0.055 * d,
      ),
      kapsel(
        `arm${s}`,
        `unterarm${s}`,
        [0, 0, 0],
        [0, -b.unterarm - 0.08 * b.hand, 0],
        0.05 * d,
      ),
    );
  }
  for (const s of ["L", "R"] as const) {
    out.push(
      kapsel(
        `bein${s}`,
        `oberschenkel${s}`,
        [0, 0, 0],
        [0, -b.oberschenkel, 0],
        0.09 * d,
      ),
      kapsel(
        `bein${s}`,
        `unterschenkel${s}`,
        [0, 0, 0],
        [0, -us + 0.05, 0],
        0.065 * d,
      ),
      // HL-44: der Stiefel, nach vorn liegend.
      kapsel(
        `bein${s}`,
        `unterschenkel${s}`,
        [0, -us + 0.04, -0.02],
        [0, -us + 0.04, 0.12 + 0.02 * d],
        0.045,
      ),
    );
  }
  // HL-44: Zusätze hinten anhängen, die Reihenfolge der Grundkapseln bleibt.
  out.push(...zusatz);
  return out;
}
