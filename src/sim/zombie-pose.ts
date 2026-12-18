// Skelett, Maße und Bewegungen der Toten (HL-07, HL-33): eine Quelle für das
// Modell-Skript (`tools/zombie-modelle.ts`), die Sim (Trefferkörper) und den
// Renderer (Gelenke je Bild). Rein und deterministisch, ohne Babylon.
// Koordinaten wie im Modell: blickt entlang +z, links ist +x, y oben.
import type { Gliedmasse } from "../data/kriecher";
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
 * Tempo, zu dem die Schrittlänge bei Abspieltempo 1 passt (m/s): Gehen für
 * den Schlurfer (2,6), Rennen für den Läufer (2,6 × 1,5).
 */
export const ZOMBIE_SOLL_TEMPO: Readonly<
  Partial<Record<ZombieAnimation, number>>
> = {
  gehen: 2.6,
  rennen: 3.9,
  // HL-34: Ein kriechender Schlurfer (2,6 × 0,35).
  kriechen: 0.91,
};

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
  const b = BAU[art];
  const v = gelenkVersatz(b);
  const senken = -0.03 * (1 - Math.cos(2 * t * Math.PI * 2)) * 0.5;
  const ly = v.kopf[1] + 0.07; // Kopfmitte liegt 7 cm über dem Kopfgelenk
  const lz = v.kopf[2] + 0.02;
  const a = (b.haltung * Math.PI) / 180;
  return {
    y: b.hueftHoehe + senken + v.rumpf[1] + ly * Math.cos(a) - lz * Math.sin(a),
    z: ly * Math.sin(a) + lz * Math.cos(a),
  };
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

export function pose(
  anim: ZombieAnimation,
  art: ZombieArt,
  b: Bau,
  t: number,
): Pose {
  const p = t * TAU;
  const h = b.haltung;
  const greift = art === "schlurfer"; // ein Arm nach vorn gestreckt
  const schwer = art === "brocken";
  switch (anim) {
    case "gehen": {
      const schritt = schwer ? 26 : 32;
      return {
        huefte: [0, -0.03 * (1 - Math.cos(2 * p)) * 0.5, 0],
        rot: {
          huefte: [0, 7 * sin(p), 4 * sin(p)],
          rumpf: [h, -5 * sin(p), -3 * sin(p) + (greift ? 4 : 0)],
          kopf: [-h * 0.6, 0, greift ? 14 : 4 * sin(p)],
          oberschenkelL: [-schritt * sin(p) - 4, 0, 0],
          unterschenkelL: [8 + 30 * Math.max(0, -Math.cos(p)), 0, 0],
          oberschenkelR: [schritt * sin(p) - 4, 0, 0],
          unterschenkelR: [8 + 30 * Math.max(0, Math.cos(p)), 0, 0],
          oberarmL: greift
            ? [-75 + 6 * sin(p), 0, 10]
            : [18 * sin(p) - 8, 0, schwer ? 14 : 6],
          unterarmL: [greift ? -12 : -22, 0, 0],
          oberarmR: [-18 * sin(p) - 8, 0, schwer ? -14 : -6],
          unterarmR: [-20, 0, 0],
        },
      };
    }
    case "rennen":
      return {
        huefte: [0, -0.05 * (1 - Math.cos(2 * p)) * 0.5 - 0.03, 0],
        rot: {
          huefte: [6, 10 * sin(p), 0],
          rumpf: [h + 16, -12 * sin(p), 0],
          kopf: [-h - 12, 0, 0],
          oberschenkelL: [-48 * sin(p) - 12, 0, 0],
          unterschenkelL: [20 + 70 * Math.max(0, -Math.cos(p)), 0, 0],
          oberschenkelR: [48 * sin(p) - 12, 0, 0],
          unterschenkelR: [20 + 70 * Math.max(0, Math.cos(p)), 0, 0],
          oberarmL: [50 * sin(p) - 10, 0, 10],
          unterarmL: [-75, 0, 0],
          oberarmR: [-50 * sin(p) - 10, 0, -10],
          unterarmR: [-75, 0, 0],
        },
      };
    case "schlagen": {
      // Ausholen, zuschlagen, zurück — einmal je 1,1 s (Schlagtakt der Sim).
      const arm = kurve(t, [
        [0, -55],
        [0.35, -150],
        [0.55, -25],
        [1, -55],
      ]);
      const ell = kurve(t, [
        [0, -35],
        [0.35, -70],
        [0.55, -5],
        [1, -35],
      ]);
      const vor = kurve(t, [
        [0, h],
        [0.35, h - 12],
        [0.55, h + 22],
        [1, h],
      ]);
      const versatz = schwer ? 0 : 0.12;
      const arm2 = kurve((t + versatz) % 1, [
        [0, -55],
        [0.35, -150],
        [0.55, -25],
        [1, -55],
      ]);
      return {
        rot: {
          huefte: [0, 0, 0],
          rumpf: [vor, 0, 0],
          kopf: [-vor * 0.6, 0, 0],
          oberschenkelL: [-14, 0, 4],
          unterschenkelL: [16, 0, 0],
          oberschenkelR: [8, 0, -4],
          unterschenkelR: [10, 0, 0],
          oberarmL: [arm, 0, 16],
          unterarmL: [ell, 0, 0],
          oberarmR: [arm2, 0, -16],
          unterarmR: [ell, 0, 0],
        },
      };
    }
    case "klettern": {
      // Einmal über die Brüstung, so lang wie die Bahn der Sim (HL-13):
      // greifen und hochziehen (bis ~0,35), Knie auf die Krone und hinüber
      // (bis ~0,7), hinab auf den Feuertritt und abfangen.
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
        kurve(v, [
          [0, -10],
          [0.3, -25],
          [0.5, -105],
          [0.7, -55],
          [0.88, -35],
          [1, -12],
        ]);
      const knie = (v: number): number =>
        kurve(v, [
          [0, 15],
          [0.3, 40],
          [0.5, 115],
          [0.7, 70],
          [0.88, 75],
          [1, 20],
        ]);
      const nach = Math.max(0, t - 0.08); // rechte Seite folgt etwas später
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
              [0.5, 10],
              [1, 0],
            ]),
          ],
          rumpf: [
            h +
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
              [1, -h * 0.6],
            ]),
            0,
            0,
          ],
          oberarmL: [arm(t), 0, 12],
          unterarmL: [ell(t), 0, 0],
          oberarmR: [arm(nach), 0, -12],
          unterarmR: [ell(nach), 0, 0],
          oberschenkelL: [bein(t), 0, 4],
          unterschenkelL: [knie(t), 0, 0],
          oberschenkelR: [bein(nach), 0, -4],
          unterschenkelR: [knie(nach), 0, 0],
        },
      };
    }
    case "zucken": {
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
    case "sterben": {
      // Rücklings um: Hüfte kippt nach hinten und sinkt, Glieder fallen schlaff.
      const kipp = kurve(t, [
        [0, 0],
        [0.2, -12],
        [0.7, -82],
        [1, -88],
      ]);
      const sinkt = kurve(t, [
        [0, 0],
        [0.2, -0.12],
        [0.7, -0.78],
        [1, -0.82],
      ]);
      const rueck = kurve(t, [
        [0, 0],
        [0.7, -0.45],
        [1, -0.5],
      ]);
      const schlaff = kurve(t, [
        [0, 0],
        [0.6, 0.6],
        [1, 1],
      ]);
      return {
        huefte: [0, sinkt * (b.hueftHoehe / 0.95), rueck],
        rot: {
          huefte: [kipp, 0, 0],
          rumpf: [h * (1 - schlaff) - 6 * schlaff, 0, 0],
          kopf: [25 * schlaff, 18 * schlaff, 0],
          oberschenkelL: [-25 * schlaff - 10, 0, 10 * schlaff],
          unterschenkelL: [
            kurve(t, [
              [0, 0],
              [0.3, 45],
              [1, 15],
            ]),
            0,
            0,
          ],
          oberschenkelR: [-5 * schlaff, 0, -14 * schlaff],
          unterschenkelR: [
            kurve(t, [
              [0, 0],
              [0.3, 30],
              [1, 8],
            ]),
            0,
            0,
          ],
          oberarmL: [-60 * schlaff, 0, 50 * schlaff],
          unterarmL: [-30 * schlaff, 0, 0],
          oberarmR: [-20 * schlaff, 0, -65 * schlaff],
          unterarmR: [-10 * schlaff, 0, 0],
        },
      };
    }
    case "sterbenVorn": {
      // Aufs Gesicht (HL-13): Knie geben nach, Oberkörper kippt nach vorn,
      // die Arme fangen den Sturz halb ab.
      const kipp = kurve(t, [
        [0, 0],
        [0.25, 10],
        [0.75, 80],
        [1, 86],
      ]);
      const sinkt = kurve(t, [
        [0, 0],
        [0.25, -0.15],
        [0.75, -0.78],
        [1, -0.84],
      ]);
      const vor = kurve(t, [
        [0, 0],
        [0.75, 0.42],
        [1, 0.48],
      ]);
      const schlaff = kurve(t, [
        [0, 0],
        [0.7, 0.6],
        [1, 1],
      ]);
      return {
        huefte: [0, sinkt * (b.hueftHoehe / 0.95), vor],
        rot: {
          huefte: [kipp, 0, 6 * schlaff],
          rumpf: [h * (1 - schlaff) + 8 * schlaff, 0, 0],
          kopf: [-20 * schlaff, -25 * schlaff, 0],
          oberschenkelL: [
            kurve(t, [
              [0, 0],
              [0.3, -30],
              [1, -4],
            ]),
            0,
            6 * schlaff,
          ],
          unterschenkelL: [
            kurve(t, [
              [0, 0],
              [0.3, 60],
              [1, 8],
            ]),
            0,
            0,
          ],
          oberschenkelR: [
            kurve(t, [
              [0, 0],
              [0.35, -15],
              [1, -10],
            ]),
            0,
            -10 * schlaff,
          ],
          unterschenkelR: [
            kurve(t, [
              [0, 0],
              [0.35, 45],
              [1, 25],
            ]),
            0,
            0,
          ],
          oberarmL: [-100 * schlaff, 0, 30 * schlaff],
          unterarmL: [-40 * schlaff, 0, 0],
          oberarmR: [-140 * schlaff, 0, -20 * schlaff],
          unterarmR: [-20 * schlaff, 0, 0],
        },
      };
    }
    case "sterbenKopf": {
      // Kopftreffer (HL-13): sackt auf der Stelle in sich zusammen — Knie
      // knicken ein, der Oberkörper fällt schlaff nach vorn auf die Knie.
      const sinkt = kurve(t, [
        [0, 0],
        [0.15, -0.05],
        [0.55, -0.55],
        [1, -0.82],
      ]);
      const knick = kurve(t, [
        [0, 0],
        [0.55, 115],
        [1, 130],
      ]);
      const schlaff = kurve(t, [
        [0, 0],
        [0.4, 0.7],
        [1, 1],
      ]);
      const kipp = kurve(t, [
        [0, 0],
        [0.55, 10],
        [1, 55],
      ]);
      return {
        huefte: [0, sinkt * (b.hueftHoehe / 0.95), 0.25 * schlaff],
        rot: {
          huefte: [kipp, 0, 12 * schlaff],
          rumpf: [h + 30 * schlaff, 0, 8 * schlaff],
          kopf: [
            kurve(t, [
              [0, 0],
              [0.1, -35],
              [0.5, 40],
              [1, 45],
            ]),
            20 * schlaff,
            0,
          ],
          oberschenkelL: [-knick * 0.75 - kipp * 0.5, 0, 8 * schlaff],
          unterschenkelL: [knick, 0, 0],
          oberschenkelR: [-knick * 0.65 - kipp * 0.5, 0, -12 * schlaff],
          unterschenkelR: [knick * 0.95, 0, 0],
          oberarmL: [-15 * schlaff, 0, 10 * schlaff],
          unterarmL: [-15 * schlaff, 0, 0],
          oberarmR: [-25 * schlaff, 0, -8 * schlaff],
          unterarmR: [-10 * schlaff, 0, 0],
        },
      };
    }
    case "kriechen":
    case "kriechSchlag":
      return kriechPose(anim === "kriechSchlag", b, t);
  }
}

/**
 * Kriecher (HL-34): bäuchlings, die Brust etwas angehoben, der Kopf schaut
 * nach vorn. Beim Kriechen greifen die Arme abwechselnd nach vorn und ziehen
 * den Körper nach, die Beine schleifen. Beim Schlagen holt der rechte Arm vom
 * Boden aus und hackt nach vorn. Alles bleibt unter `KRIECH_HOEHE_M`.
 */
function kriechPose(schlag: boolean, b: Bau, t: number): Pose {
  const p = t * TAU;
  // Hüfte knapp über dem Boden, etwas zurück, damit der Körper über dem
  // Fußpunkt liegt.
  const huefte: V3 = [0, 0.15 - b.hueftHoehe, -0.12];
  const greifL = -152 - 22 * sin(p);
  const greifR = -152 + 22 * sin(p);
  const hackR = kurve(t, [
    [0, -152],
    [0.35, -160],
    [0.55, -138],
    [1, -152],
  ]);
  const ellR = kurve(t, [
    [0, -25],
    [0.35, -50],
    [0.55, -15],
    [1, -25],
  ]);
  return {
    huefte,
    rot: {
      huefte: [84, schlag ? 0 : 5 * sin(p), schlag ? 0 : 4 * sin(p)],
      rumpf: [-6, schlag ? 0 : -7 * sin(p), schlag ? 4 : 0],
      kopf: [-62, schlag ? 0 : 6 * sin(p), 0],
      oberarmL: [schlag ? -152 : greifL, 0, 14],
      unterarmL: [schlag ? -30 : -20 - 22 * Math.max(0, Math.cos(p)), 0, 0],
      oberarmR: [schlag ? hackR : greifR, 0, -14],
      unterarmR: [schlag ? ellR : -20 - 22 * Math.max(0, -Math.cos(p)), 0, 0],
      oberschenkelL: [4 + (schlag ? 0 : 6 * sin(p)), 0, 7],
      unterschenkelL: [10 + (schlag ? 0 : 12 * Math.max(0, sin(p))), 0, 0],
      oberschenkelR: [4 - (schlag ? 0 : 6 * sin(p)), 0, -7],
      unterschenkelR: [10 + (schlag ? 0 : 12 * Math.max(0, -sin(p))), 0, 0],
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
  const anteil = zeitS / ZOMBIE_DAUER_S[anim];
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
