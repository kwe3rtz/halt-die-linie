// Baut die drei Toten (HL-07) als Low-Poly-GLB: facettierte Körperteile, starr
// an elf Gelenken (eine Gewichtung je Ecke), eine 16×16-Farbtafel als Textur
// und sechs Animationen. Vorlage: Konzeptbögen aus #71 (`docs/konzept/`).
// Deterministisch: dieselbe Eingabe ergibt Byte für Byte dieselbe Datei.
import { GltfBau } from "./glb";
import {
  ZOMBIE_ANIMATIONEN,
  ZOMBIE_DAUER_S,
  ZOMBIE_SCHLEIFE,
  type ZombieAnimation,
} from "../src/render/zombie-animation";
import type {
  Glied,
  TrefferHaltung,
  TrefferKapsel,
} from "../src/data/trefferkoerper-typen";

export type ZombieArt = "schlurfer" | "laeufer" | "brocken";
export const ZOMBIE_ARTEN: readonly ZombieArt[] = [
  "schlurfer",
  "laeufer",
  "brocken",
];

// ── Farbtafel ────────────────────────────────────────────────────────────────
const FARBEN = {
  feldgrau: [86, 90, 76],
  feldgrauDunkel: [62, 64, 55],
  haut: [154, 152, 128],
  hautDunkel: [112, 108, 90],
  blut: [96, 28, 24],
  leder: [74, 55, 38],
  stiefel: [84, 66, 46],
  helm: [72, 76, 66],
  hemd: [168, 154, 124],
  hose: [92, 88, 64],
  maske: [48, 48, 44],
  glas: [132, 140, 118],
  haar: [58, 46, 34],
  mund: [44, 12, 12],
  panzer: [100, 96, 82],
  traeger: [40, 32, 26],
} as const satisfies Record<string, readonly [number, number, number]>;
type Farbe = keyof typeof FARBEN;
const FARB_INDEX = new Map(
  (Object.keys(FARBEN) as Farbe[]).map((f, i) => [f, i]),
);
const TAFEL = 16; // Pixel; 4×4 Felder zu je 4×4 Pixeln

function farbTafel(): Uint8Array {
  const px = new Uint8Array(TAFEL * TAFEL * 4);
  (Object.values(FARBEN) as (readonly [number, number, number])[]).forEach(
    (rgb, i) => {
      const fx = (i % 4) * 4;
      const fy = Math.floor(i / 4) * 4;
      for (let y = fy; y < fy + 4; y++) {
        for (let x = fx; x < fx + 4; x++) {
          px.set([rgb[0], rgb[1], rgb[2], 255], (y * TAFEL + x) * 4);
        }
      }
    },
  );
  return px;
}

function uvFuer(f: Farbe): [number, number] {
  const i = FARB_INDEX.get(f) ?? 0;
  return [((i % 4) + 0.5) / 4, (Math.floor(i / 4) + 0.5) / 4];
}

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
type Gelenk = (typeof GELENKE)[number];
const ELTERN: Record<Gelenk, Gelenk | null> = {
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

/** Maße in Metern; das Modell schaut entlang +z, links ist +x. */
interface Bau {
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

const BAU: Record<ZombieArt, Bau> = {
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

type V3 = [number, number, number];

function gelenkVersatz(b: Bau): Record<Gelenk, V3> {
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

function weltLage(b: Bau): Record<Gelenk, V3> {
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
const unterschenkelLaenge = (b: Bau): number =>
  b.hueftHoehe - 0.04 - b.oberschenkel;

// ── Geometrie ────────────────────────────────────────────────────────────────
/** Zufall nur aus festem Startwert (Facetten und Blutflecken). */
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

interface Ring {
  y: number;
  rx: number;
  rz: number;
  cx?: number;
  cz?: number;
  /** Farbe des Bands zum nächsten Ring; Funktion: nach Winkel (0 = +x, π/2 = vorn). */
  farbe: Farbe | ((winkel: number) => Farbe);
  /** Ausgefranster Saum: jede zweite Ecke um so viel tiefer. */
  zacken?: number;
}

interface Teil {
  gelenk: Gelenk;
  ringe: Ring[];
  seiten: number;
  deckel?: "oben" | "unten" | "beide";
  /** Röhre liegt entlang +z statt +y (Füße, Maske). */
  liegend?: boolean;
  versatz?: V3;
  /** Anteil der Flächen mit Blut. */
  blut?: number;
}

class Netz {
  pos: number[] = [];
  nor: number[] = [];
  uv: number[] = [];
  gel: number[] = [];

  dreieck(a: V3, b: V3, c: V3, f: Farbe, g: number): void {
    const u: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v: V3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n: V3 = [
      u[1] * v[2] - u[2] * v[1],
      u[2] * v[0] - u[0] * v[2],
      u[0] * v[1] - u[1] * v[0],
    ];
    const l = Math.hypot(n[0], n[1], n[2]) || 1;
    const [tu, tv] = uvFuer(f);
    for (const p of [a, b, c]) {
      this.pos.push(p[0], p[1], p[2]);
      this.nor.push(n[0] / l, n[1] / l, n[2] / l);
      this.uv.push(tu, tv);
      this.gel.push(g);
    }
  }
}

function baueTeil(
  netz: Netz,
  t: Teil,
  welt: Record<Gelenk, V3>,
  zufall: () => number,
): void {
  const g = GELENKE.indexOf(t.gelenk);
  const o = welt[t.gelenk];
  const vs = t.versatz ?? [0, 0, 0];
  const n = t.seiten;
  const nachWelt = (p: V3): V3 => {
    const q: V3 = t.liegend ? [p[0], -p[2], p[1]] : p;
    return [q[0] + vs[0] + o[0], q[1] + vs[1] + o[1], q[2] + vs[2] + o[2]];
  };
  const ecken: V3[][] = t.ringe.map((r) =>
    Array.from({ length: n }, (_, i) => {
      const w = (i / n) * Math.PI * 2;
      const zitter = 1 + (zufall() - 0.5) * 0.14;
      const tiefer = r.zacken && i % 2 === 1 ? r.zacken : 0;
      return nachWelt([
        (r.cx ?? 0) + Math.cos(w) * r.rx * zitter,
        r.y - tiefer + (zufall() - 0.5) * 0.01,
        (r.cz ?? 0) + Math.sin(w) * r.rz * zitter,
      ]);
    }),
  );
  const farbeVon = (r: Ring, i: number): Farbe => {
    const f =
      typeof r.farbe === "function"
        ? r.farbe(((i + 0.5) / n) * Math.PI * 2)
        : r.farbe;
    return (t.blut ?? 0) > 0 && zufall() < (t.blut ?? 0) ? "blut" : f;
  };
  // Mantel: Ring k (unten) zu k+1 (oben); außen herum gegen den Uhrzeigersinn.
  for (let k = 0; k + 1 < ecken.length; k++) {
    const u = ecken[k] as V3[];
    const ob = ecken[k + 1] as V3[];
    const ring = t.ringe[k] as Ring;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const f = farbeVon(ring, i);
      netz.dreieck(u[i] as V3, ob[i] as V3, u[j] as V3, f, g);
      netz.dreieck(u[j] as V3, ob[i] as V3, ob[j] as V3, f, g);
    }
  }
  const deckel = (ring: V3[], oben: boolean, f: Farbe): void => {
    for (let i = 1; i + 1 < n; i++) {
      const a = ring[0] as V3;
      const b = ring[i] as V3;
      const c = ring[i + 1] as V3;
      if (oben) netz.dreieck(a, c, b, f, g);
      else netz.dreieck(a, b, c, f, g);
    }
  };
  const erster = t.ringe[0] as Ring;
  const letzter = t.ringe[t.ringe.length - 1] as Ring;
  const deckFarbe = (r: Ring): Farbe =>
    typeof r.farbe === "function" ? r.farbe(Math.PI / 2) : r.farbe;
  if (t.deckel === "unten" || t.deckel === "beide") {
    deckel(ecken[0] as V3[], false, deckFarbe(erster));
  }
  if (t.deckel === "oben" || t.deckel === "beide") {
    deckel(ecken[ecken.length - 1] as V3[], true, deckFarbe(letzter));
  }
}

/** Winkel liegt innerhalb ±breite um `mitte` (Bogenmaß). */
const nahe = (w: number, mitte: number, breite: number): boolean => {
  const d = Math.atan2(Math.sin(w - mitte), Math.cos(w - mitte));
  return Math.abs(d) < breite;
};
const VORN = Math.PI / 2;
const HINTEN = -Math.PI / 2;

function teileFuer(art: ZombieArt, b: Bau): Teil[] {
  const d = b.dicke;
  const us = unterschenkelLaenge(b);
  const uniform: Farbe =
    art === "laeufer"
      ? "hemd"
      : art === "brocken"
        ? "feldgrauDunkel"
        : "feldgrau";
  const hose: Farbe = art === "laeufer" ? "hose" : uniform;
  const teile: Teil[] = [];

  // Rumpf
  const traeger = (w: number): Farbe =>
    nahe(w, VORN - 0.45, 0.16) ||
    nahe(w, VORN + 0.45, 0.16) ||
    nahe(w, HINTEN - 0.4, 0.16) ||
    nahe(w, HINTEN + 0.4, 0.16)
      ? "traeger"
      : "hemd";
  const panzer = (w: number): Farbe =>
    nahe(w, VORN, 0.9) ? "panzer" : uniform;
  const brust: Ring["farbe"] =
    art === "laeufer" ? traeger : art === "brocken" ? panzer : uniform;
  teile.push({
    gelenk: "rumpf",
    seiten: 10,
    blut: art === "laeufer" ? 0.12 : 0.07,
    deckel: "oben",
    ringe: [
      {
        y: -0.14,
        rx: 0.16 * d,
        rz: 0.11 * d,
        farbe: art === "laeufer" ? "hose" : "leder",
      },
      { y: -0.06, rx: 0.165 * d, rz: 0.115 * d, farbe: brust },
      { y: b.rumpf * 0.45, rx: 0.18 * d, rz: 0.12 * d, cz: 0.01, farbe: brust },
      {
        y: b.rumpf - 0.06,
        rx: (b.schulter + 0.03) * (art === "brocken" ? 1.05 : 1),
        rz: 0.12 * d,
        farbe: brust,
      },
      { y: b.rumpf + 0.03, rx: 0.08 * d, rz: 0.07 * d, farbe: uniform },
    ],
  });
  // Uniformrock bzw. Hosenbund an der Hüfte, ausgefranst
  teile.push({
    gelenk: "huefte",
    seiten: 10,
    blut: 0.08,
    ringe:
      art === "laeufer"
        ? [
            { y: -0.12, rx: 0.17 * d, rz: 0.12 * d, farbe: "hose" },
            { y: 0.02, rx: 0.165 * d, rz: 0.115 * d, farbe: "hose" },
          ]
        : [
            {
              y: -0.3,
              rx: 0.21 * d,
              rz: 0.16 * d,
              farbe: uniform,
              zacken: 0.06,
            },
            { y: -0.12, rx: 0.19 * d, rz: 0.14 * d, farbe: uniform },
            { y: 0.02, rx: 0.17 * d, rz: 0.12 * d, farbe: uniform },
          ],
  });
  if (art === "brocken") {
    // Schulterriemen und Polster
    for (const s of [1, -1]) {
      teile.push({
        gelenk: "rumpf",
        seiten: 6,
        deckel: "beide",
        versatz: [s * (b.schulter - 0.02), b.rumpf - 0.1, 0],
        ringe: [
          { y: -0.06, rx: 0.12, rz: 0.13, farbe: "leder" },
          { y: 0.08, rx: 0.1, rz: 0.12, farbe: "feldgrauDunkel" },
        ],
      });
    }
  }

  // Hals und Kopf
  const kopfHaut: Farbe = "haut";
  const gesicht =
    (unten: Farbe, mitte: Farbe) =>
    (w: number): Farbe =>
      nahe(w, VORN, 0.5) ? mitte : unten;
  teile.push({
    gelenk: "kopf",
    seiten: 10,
    blut: art === "brocken" ? 0 : 0.1,
    deckel: "beide",
    ringe: [
      { y: -0.08, rx: 0.05, rz: 0.05, farbe: "hautDunkel" },
      {
        y: 0.0,
        rx: 0.075,
        rz: 0.08,
        cz: 0.01,
        farbe: gesicht(kopfHaut, "mund"),
      },
      { y: 0.07, rx: 0.09, rz: 0.1, cz: 0.02, farbe: kopfHaut },
      {
        y: 0.13,
        rx: 0.1,
        rz: 0.11,
        cz: 0.015,
        farbe: gesicht(kopfHaut, "mund"),
      },
      {
        y: 0.17,
        rx: 0.1,
        rz: 0.105,
        cz: 0.01,
        farbe: art === "laeufer" ? "haar" : kopfHaut,
      },
      {
        y: 0.25,
        rx: 0.06,
        rz: 0.07,
        farbe: art === "laeufer" ? "haar" : kopfHaut,
      },
    ],
  });
  if (art === "schlurfer") {
    teile.push({
      gelenk: "kopf",
      seiten: 10,
      deckel: "oben",
      blut: 0.05,
      ringe: [
        { y: 0.1, rx: 0.17, rz: 0.18, cz: -0.01, farbe: "helm", zacken: 0 },
        { y: 0.15, rx: 0.135, rz: 0.145, cz: 0.0, farbe: "helm" },
        { y: 0.22, rx: 0.13, rz: 0.135, farbe: "helm" },
        { y: 0.28, rx: 0.1, rz: 0.105, farbe: "helm" },
        { y: 0.315, rx: 0.045, rz: 0.05, farbe: "helm" },
      ],
    });
  }
  if (art === "laeufer") {
    teile.push({
      gelenk: "kopf",
      seiten: 7,
      deckel: "oben",
      ringe: [
        { y: 0.16, rx: 0.11, rz: 0.115, cz: 0.0, farbe: "haar", zacken: 0.03 },
        { y: 0.24, rx: 0.09, rz: 0.1, farbe: "haar" },
        { y: 0.29, rx: 0.03, rz: 0.04, farbe: "haar" },
      ],
    });
  }
  if (art === "brocken") {
    // Gasmaske: Haube, Rüssel, zwei Gläser
    teile.push({
      gelenk: "kopf",
      seiten: 10,
      deckel: "oben",
      ringe: [
        { y: -0.02, rx: 0.095, rz: 0.1, cz: 0.01, farbe: "maske" },
        { y: 0.1, rx: 0.11, rz: 0.12, cz: 0.02, farbe: "maske" },
        { y: 0.2, rx: 0.105, rz: 0.11, cz: 0.01, farbe: "hautDunkel" },
        { y: 0.27, rx: 0.06, rz: 0.065, farbe: "hautDunkel" },
      ],
    });
    teile.push({
      gelenk: "kopf",
      seiten: 8,
      liegend: true,
      deckel: "oben",
      versatz: [0, 0.02, 0.1],
      ringe: [
        { y: 0, rx: 0.045, rz: 0.045, farbe: "maske" },
        { y: 0.08, rx: 0.04, rz: 0.04, farbe: "leder" },
        { y: 0.11, rx: 0.045, rz: 0.045, farbe: "maske" },
      ],
    });
    for (const s of [1, -1]) {
      teile.push({
        gelenk: "kopf",
        seiten: 8,
        liegend: true,
        deckel: "oben",
        versatz: [s * 0.045, 0.11, 0.105],
        ringe: [
          { y: 0, rx: 0.035, rz: 0.035, farbe: "leder" },
          { y: 0.025, rx: 0.03, rz: 0.03, farbe: "glas" },
        ],
      });
    }
  }

  // Arme
  const aermel: Farbe = art === "laeufer" ? "haut" : uniform;
  for (const s of ["L", "R"] as const) {
    teile.push({
      gelenk: `oberarm${s}`,
      seiten: 8,
      blut: 0.1,
      deckel: "oben",
      ringe: [
        { y: -b.oberarm - 0.02, rx: 0.05 * d, rz: 0.05 * d, farbe: aermel },
        {
          y: -b.oberarm * 0.5,
          rx: 0.058 * d,
          rz: 0.06 * d,
          farbe: art === "laeufer" ? "hemd" : aermel,
        },
        {
          y: 0.02,
          rx: 0.065 * d,
          rz: 0.07 * d,
          farbe: art === "laeufer" ? "hemd" : aermel,
        },
        { y: 0.06, rx: 0.04 * d, rz: 0.045 * d, farbe: aermel },
      ],
    });
    const h = b.hand;
    teile.push({
      gelenk: `unterarm${s}`,
      seiten: 8,
      blut: 0.15,
      deckel: "beide",
      ringe: [
        {
          y: -b.unterarm - 0.13 * h,
          rx: 0.02 * h,
          rz: 0.03 * h,
          cz: 0.01,
          farbe: "hautDunkel",
        },
        {
          y: -b.unterarm - 0.06 * h,
          rx: 0.035 * h,
          rz: 0.05 * h,
          cz: 0.01,
          farbe: "haut",
        },
        {
          y: -b.unterarm,
          rx: 0.035 * d,
          rz: 0.04 * d,
          farbe: art === "laeufer" ? "haut" : "haut",
        },
        { y: -b.unterarm * 0.7, rx: 0.045 * d, rz: 0.05 * d, farbe: aermel },
        { y: 0.03, rx: 0.052 * d, rz: 0.055 * d, farbe: aermel },
      ],
    });
  }

  // Beine und Stiefel
  for (const s of ["L", "R"] as const) {
    teile.push({
      gelenk: `oberschenkel${s}`,
      seiten: 8,
      blut: 0.08,
      ringe: [
        { y: -b.oberschenkel - 0.03, rx: 0.065 * d, rz: 0.07 * d, farbe: hose },
        { y: -b.oberschenkel * 0.5, rx: 0.085 * d, rz: 0.09 * d, farbe: hose },
        { y: 0.05, rx: 0.09 * d, rz: 0.095 * d, farbe: hose },
      ],
    });
    teile.push({
      gelenk: `unterschenkel${s}`,
      seiten: 8,
      blut: 0.05,
      ringe: [
        { y: -us, rx: 0.06 * d, rz: 0.07 * d, farbe: "stiefel" },
        { y: -us + 0.08, rx: 0.055 * d, rz: 0.06 * d, farbe: "stiefel" },
        {
          y: -us * 0.55,
          rx: 0.06 * d,
          rz: 0.065 * d,
          farbe: art === "laeufer" ? "hose" : "stiefel",
        },
        { y: 0.02, rx: 0.07 * d, rz: 0.075 * d, farbe: hose },
      ],
    });
    teile.push({
      gelenk: `unterschenkel${s}`,
      seiten: 6,
      liegend: true,
      deckel: "beide",
      versatz: [0, -us + 0.04, 0],
      ringe: [
        { y: -0.06, rx: 0.055 * d, rz: 0.04, farbe: "stiefel" },
        { y: 0.07, rx: 0.06 * d, rz: 0.04, farbe: "stiefel" },
        { y: 0.15 + 0.02 * d, rx: 0.045 * d, rz: 0.03, farbe: "stiefel" },
      ],
    });
  }
  return teile;
}

// ── Animationen ──────────────────────────────────────────────────────────────
type Euler = V3; // Grad, Reihenfolge Y·X·Z
interface Pose {
  rot: Partial<Record<Gelenk, Euler>>;
  /** Versatz der Hüfte gegenüber der Ruhelage. */
  huefte?: V3;
}

const sin = (rad: number): number => Math.sin(rad);
const TAU = Math.PI * 2;

/** Stückweise linear durch (Zeit, Wert)-Paare, Zeit 0..1. */
function kurve(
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

function pose(anim: ZombieAnimation, art: ZombieArt, b: Bau, t: number): Pose {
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
  }
}

function quatAusEuler([x, y, z]: Euler): [number, number, number, number] {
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

// ── Trefferkörper (HL-33) ────────────────────────────────────────────────────
type Quat = [number, number, number, number];

function quatMal(a: Quat, b: Quat): Quat {
  const [ax, ay, az, aw] = a;
  const [bx, by, bz, bw] = b;
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
}

function dreheVektor(q: Quat, v: V3): V3 {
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

/** Lage (Ort und Drehung) jedes Gelenks in einer Pose, relativ zum Fuß. */
function gelenkLagen(
  b: Bau,
  ps: Pose,
): Record<Gelenk, { ort: V3; dreh: Quat }> {
  const v = gelenkVersatz(b);
  const out = {} as Record<Gelenk, { ort: V3; dreh: Quat }>;
  for (const g of GELENKE) {
    const e = ELTERN[g];
    const lokal: V3 =
      g === "huefte"
        ? [
            v.huefte[0] + (ps.huefte?.[0] ?? 0),
            v.huefte[1] + (ps.huefte?.[1] ?? 0),
            v.huefte[2] + (ps.huefte?.[2] ?? 0),
          ]
        : v[g];
    const eigen = quatAusEuler(ps.rot[g] ?? [0, 0, 0]);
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
const KOPF_KAPSEL: Record<ZombieArt, { von: number; bis: number; r: number }> =
  {
    schlurfer: { von: 0.05, bis: 0.19, r: 0.13 },
    laeufer: { von: 0.05, bis: 0.18, r: 0.11 },
    brocken: { von: 0.03, bis: 0.18, r: 0.115 },
  };

const r3 = (x: number): number => Math.round(x * 1000) / 1000 + 0; // ohne -0

/**
 * Trefferkörper eines Modells in einer Pose (HL-33): Kapseln für Kopf, Rumpf,
 * je zwei für Arme und Beine, relativ zum Fuß (Modell blickt entlang +z).
 * Werte auf Millimeter gerundet.
 */
export function trefferKoerperAusModell(
  art: ZombieArt,
  anim: ZombieAnimation,
  t: number,
): TrefferKapsel[] {
  const b = BAU[art];
  const d = b.dicke;
  const lagen = gelenkLagen(b, pose(anim, art, b, t));
  const welt = (g: Gelenk, p: V3): V3 => {
    const l = lagen[g];
    const q = dreheVektor(l.dreh, p);
    return [r3(l.ort[0] + q[0]), r3(l.ort[1] + q[1]), r3(l.ort[2] + q[2])];
  };
  const kapsel = (
    glied: Glied,
    gelenk: Gelenk,
    von: V3,
    bis: V3,
    r: number,
  ): TrefferKapsel => ({
    g: glied,
    a: welt(gelenk, von),
    b: welt(gelenk, bis),
    r: r3(r),
  });
  const k = KOPF_KAPSEL[art];
  const us = unterschenkelLaenge(b);
  const out: TrefferKapsel[] = [
    kapsel("kopf", "kopf", [0, k.von, 0.015], [0, k.bis, 0.015], k.r),
    kapsel("rumpf", "rumpf", [0, -0.02, 0], [0, b.rumpf - 0.04, 0], 0.15 * d),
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
    );
  }
  return out;
}

/** Welche Animation und welcher Zeitpunkt zu einer Haltung der Sim gehören. */
export const HALTUNG_POSE: Readonly<
  Record<TrefferHaltung, { anim: ZombieAnimation; t: number }>
> = {
  gehen: { anim: "gehen", t: 0 },
  rennen: { anim: "rennen", t: 0 },
  schlagen: { anim: "schlagen", t: 0 },
  klettern1: { anim: "klettern", t: 0.125 },
  klettern2: { anim: "klettern", t: 0.375 },
  klettern3: { anim: "klettern", t: 0.625 },
  klettern4: { anim: "klettern", t: 0.875 },
};

// ── Zusammenbau ──────────────────────────────────────────────────────────────
const SEED: Record<ZombieArt, number> = {
  schlurfer: 7,
  laeufer: 23,
  brocken: 71,
};
const SCHRITTE = 24;

export function baueZombie(art: ZombieArt, png: Uint8Array): Uint8Array {
  const b = BAU[art];
  const welt = weltLage(b);
  const versatz = gelenkVersatz(b);
  const netz = new Netz();
  const zufall = rng(SEED[art]);
  for (const t of teileFuer(art, b)) baueTeil(netz, t, welt, zufall);

  const bau = new GltfBau();
  const j = bau.json;
  const ecken = netz.pos.length / 3;
  const pos = bau.accessor(new Float32Array(netz.pos), "VEC3", {
    target: 34962,
    minMax: true,
  });
  const nor = bau.accessor(new Float32Array(netz.nor), "VEC3", {
    target: 34962,
  });
  const uv = bau.accessor(new Float32Array(netz.uv), "VEC2", { target: 34962 });
  const joints = new Uint8Array(ecken * 4);
  const weights = new Float32Array(ecken * 4);
  netz.gel.forEach((g, i) => {
    joints[i * 4] = g;
    weights[i * 4] = 1;
  });
  const jo = bau.accessor(joints, "VEC4", { target: 34962 });
  const we = bau.accessor(weights, "VEC4", { target: 34962 });
  const idx = new Uint16Array(ecken).map((_, i) => i);
  const ind = bau.accessor(idx, "SCALAR", { target: 34963 });

  const bild = bau.view(png);
  j.images = [{ bufferView: bild, mimeType: "image/png", name: "farbtafel" }];
  j.samplers = [{ magFilter: 9728, minFilter: 9728 }];
  j.textures = [{ source: 0, sampler: 0 }];
  j.materials = [
    {
      name: `zombie_${art}`,
      doubleSided: true,
      pbrMetallicRoughness: {
        baseColorTexture: { index: 0 },
        metallicFactor: 0,
        roughnessFactor: 1,
      },
    },
  ];
  j.meshes = [
    {
      name: art,
      primitives: [
        {
          attributes: {
            POSITION: pos,
            NORMAL: nor,
            TEXCOORD_0: uv,
            JOINTS_0: jo,
            WEIGHTS_0: we,
          },
          indices: ind,
          material: 0,
        },
      ],
    },
  ];

  // Knoten: 0 = Wurzel, 1 = Körper (Netz), 2.. = Gelenke
  const knoten = (g: Gelenk): number => 2 + GELENKE.indexOf(g);
  j.nodes = [
    { name: art, children: [knoten("huefte"), 1] },
    { name: `${art}_koerper`, mesh: 0, skin: 0 },
    ...GELENKE.map((g) => {
      const kinder = GELENKE.filter((k) => ELTERN[k] === g).map(knoten);
      return {
        name: g,
        translation: versatz[g],
        ...(kinder.length ? { children: kinder } : {}),
      };
    }),
  ];
  const ibm = new Float32Array(GELENKE.length * 16);
  GELENKE.forEach((g, i) => {
    const m = [
      1,
      0,
      0,
      0,
      0,
      1,
      0,
      0,
      0,
      0,
      1,
      0,
      -welt[g][0],
      -welt[g][1],
      -welt[g][2],
      1,
    ];
    ibm.set(m, i * 16);
  });
  j.skins = [
    {
      name: `${art}_skelett`,
      skeleton: knoten("huefte"),
      joints: GELENKE.map(knoten),
      inverseBindMatrices: bau.accessor(ibm, "MAT4"),
    },
  ];

  j.animations = ZOMBIE_ANIMATIONEN.map((anim) => {
    const dauer = ZOMBIE_DAUER_S[anim];
    const n = SCHRITTE + 1;
    const zeiten = new Float32Array(n).map((_, i) => (i / SCHRITTE) * dauer);
    const posen = Array.from({ length: n }, (_, i) => {
      const t = i / SCHRITTE;
      return pose(anim, art, b, ZOMBIE_SCHLEIFE[anim] ? t % 1 : t);
    });
    const ein = bau.accessor(zeiten, "SCALAR", { minMax: true });
    const samplers: unknown[] = [];
    const channels: unknown[] = [];
    for (const g of GELENKE) {
      const q = new Float32Array(n * 4);
      posen.forEach((ps, i) =>
        q.set(quatAusEuler(ps.rot[g] ?? [0, 0, 0]), i * 4),
      );
      samplers.push({
        input: ein,
        output: bau.accessor(q, "VEC4"),
        interpolation: "LINEAR",
      });
      channels.push({
        sampler: samplers.length - 1,
        target: { node: knoten(g), path: "rotation" },
      });
    }
    const tr = new Float32Array(n * 3);
    const ruhe = versatz.huefte;
    posen.forEach((ps, i) => {
      const v = ps.huefte ?? [0, 0, 0];
      tr.set([ruhe[0] + v[0], ruhe[1] + v[1], ruhe[2] + v[2]], i * 3);
    });
    samplers.push({
      input: ein,
      output: bau.accessor(tr, "VEC3"),
      interpolation: "LINEAR",
    });
    channels.push({
      sampler: samplers.length - 1,
      target: { node: knoten("huefte"), path: "translation" },
    });
    return { name: anim, samplers, channels };
  });

  j.scene = 0;
  j.scenes = [{ name: art, nodes: [0] }];
  return bau.glb();
}

export function farbTafelPixel(): {
  breite: number;
  hoehe: number;
  rgba: Uint8Array;
} {
  return { breite: TAFEL, hoehe: TAFEL, rgba: farbTafel() };
}
