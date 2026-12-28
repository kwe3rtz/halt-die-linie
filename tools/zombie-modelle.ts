// Baut die drei Toten (HL-07) als Low-Poly-GLB: facettierte Körperteile, starr
// an elf Gelenken (eine Gewichtung je Ecke), eine 16×16-Farbtafel als Textur
// und zehn Animationen. Vorlage: Konzeptbögen aus #71 (`docs/konzept/`).
// Deterministisch: dieselbe Eingabe ergibt Byte für Byte dieselbe Datei.
import { GltfBau } from "./glb";
import {
  BAU,
  ELTERN,
  GELENKE,
  GLIED_GELENKE,
  gelenkVersatz,
  gelenkStand,
  unterschenkelLaenge,
  weltLage,
  ZOMBIE_ANIMATIONEN,
  zombieDauer,
  type Bau,
  type Gelenk,
  type V3,
  type ZombieArt,
} from "../src/sim/zombie-pose";

export {
  kopfMitteGehen,
  ZOMBIE_ARTEN,
  type ZombieArt,
} from "../src/sim/zombie-pose";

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
        // Gerundeter Ellenbogen um den Drehpunkt: beim starken Beugen
        // (Klettern, Schlagen) bleibt der Anschluss an den Oberarm sichtbar.
        { y: 0, rx: 0.052 * d, rz: 0.055 * d, farbe: aermel },
        { y: 0.035 * d, rx: 0.038 * d, rz: 0.041 * d, farbe: aermel },
        { y: 0.052 * d, rx: 0.014 * d, rz: 0.014 * d, farbe: aermel },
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
      deckel: "oben",
      ringe: [
        { y: -us, rx: 0.06 * d, rz: 0.07 * d, farbe: "stiefel" },
        { y: -us + 0.08, rx: 0.055 * d, rz: 0.06 * d, farbe: "stiefel" },
        {
          y: -us * 0.55,
          rx: 0.06 * d,
          rz: 0.065 * d,
          farbe: art === "laeufer" ? "hose" : "stiefel",
        },
        // Kniekappe folgt dem Unterschenkel. Auch beim Abstützen oder
        // Kriechen bleibt das Hosenbein ohne offene, flache Schnittkante.
        { y: 0, rx: 0.07 * d, rz: 0.075 * d, farbe: hose },
        { y: 0.045 * d, rx: 0.052 * d, rz: 0.055 * d, farbe: hose },
        { y: 0.07 * d, rx: 0.017 * d, rz: 0.02 * d, farbe: hose },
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

// ── Abtrennbare Glieder (HL-34) ──────────────────────────────────────────────
/**
 * Die Dreiecke eines Glieds aus dem fertigen Körper, um seinen Ansatz
 * verschoben (Ruhelage). Daraus wird das Teil, das nach dem Abschuss zu
 * Boden fällt; dieselben Ecken wie am Körper, also dasselbe Aussehen.
 */
function gliedNetz(netz: Netz, gelenke: readonly Gelenk[], ansatz: V3): Netz {
  const nummern = new Set(gelenke.map((g) => GELENKE.indexOf(g)));
  const teil = new Netz();
  for (let i = 0; i < netz.gel.length; i++) {
    if (!nummern.has(netz.gel[i] as number)) continue;
    teil.pos.push(
      (netz.pos[i * 3] as number) - ansatz[0],
      (netz.pos[i * 3 + 1] as number) - ansatz[1],
      (netz.pos[i * 3 + 2] as number) - ansatz[2],
    );
    teil.nor.push(
      netz.nor[i * 3] as number,
      netz.nor[i * 3 + 1] as number,
      netz.nor[i * 3 + 2] as number,
    );
    teil.uv.push(netz.uv[i * 2] as number, netz.uv[i * 2 + 1] as number);
    teil.gel.push(netz.gel[i] as number);
  }
  return teil;
}

// ── Zusammenbau ──────────────────────────────────────────────────────────────
const SEED: Record<ZombieArt, number> = {
  schlurfer: 7,
  laeufer: 23,
  brocken: 71,
};
const MIN_SCHRITTE = 24;
const STUETZSTELLEN_PRO_S = 30;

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
  // HL-34: je Glied ein festes Teil (ohne Skelett), Ursprung am Ansatz.
  const teile = Object.entries(GLIED_GELENKE).map(([glied, gelenke]) => {
    const t = gliedNetz(netz, gelenke, welt[gelenke[0]]);
    const n = t.pos.length / 3;
    return {
      glied,
      mesh: {
        name: `${art}_teil_${glied}`,
        primitives: [
          {
            attributes: {
              POSITION: bau.accessor(new Float32Array(t.pos), "VEC3", {
                target: 34962,
                minMax: true,
              }),
              NORMAL: bau.accessor(new Float32Array(t.nor), "VEC3", {
                target: 34962,
              }),
              TEXCOORD_0: bau.accessor(new Float32Array(t.uv), "VEC2", {
                target: 34962,
              }),
            },
            indices: bau.accessor(
              new Uint16Array(n).map((_, i) => i),
              "SCALAR",
              { target: 34963 },
            ),
            material: 0,
          },
        ],
      },
    };
  });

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
    ...teile.map((t) => t.mesh),
  ];

  // Knoten: 0 = Wurzel, 1 = Körper (Netz), 2.. = Gelenke, dann die Teile.
  const knoten = (g: Gelenk): number => 2 + GELENKE.indexOf(g);
  const teilKnoten = teile.map((_, i) => 2 + GELENKE.length + i);
  j.nodes = [
    { name: art, children: [knoten("huefte"), 1, ...teilKnoten] },
    { name: `${art}_koerper`, mesh: 0, skin: 0 },
    ...GELENKE.map((g) => {
      const kinder = GELENKE.filter((k) => ELTERN[k] === g).map(knoten);
      return {
        name: g,
        translation: versatz[g],
        ...(kinder.length ? { children: kinder } : {}),
      };
    }),
    ...teile.map((t, i) => ({ name: `${art}_teil_${t.glied}`, mesh: 1 + i })),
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
    const dauer = zombieDauer(art, anim);
    const schritte = Math.max(
      MIN_SCHRITTE,
      Math.ceil(dauer * STUETZSTELLEN_PRO_S),
    );
    const n = schritte + 1;
    const zeiten = new Float32Array(n).map((_, i) => (i / schritte) * dauer);
    // Dieselbe Pose und Hüftposition wie Live-Figur und Trefferkörper.
    // Am letzten Schlüssel Schleifen exakt schließen (keine Rundungsdrift).
    const posen = Array.from({ length: n }, (_, i) =>
      gelenkStand(art, anim, (i / schritte) * dauer),
    );
    const ein = bau.accessor(zeiten, "SCALAR", { minMax: true });
    const samplers: unknown[] = [];
    const channels: unknown[] = [];
    for (const g of GELENKE) {
      const q = new Float32Array(n * 4);
      posen.forEach((ps, i) => {
        const dreh = ps.rot[g];
        // Quaternionen q und -q zeigen dieselbe Drehung. Aufeinanderfolgende
        // Schlüssel im selben Halbraum halten den kurzen Interpolationsweg.
        const dot =
          i === 0
            ? 1
            : dreh.reduce(
                (sum, wert, k) => sum + wert * (q[(i - 1) * 4 + k] ?? 0),
                0,
              );
        q.set(dot < 0 ? dreh.map((wert) => -wert) : dreh, i * 4);
      });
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
    posen.forEach((ps, i) => tr.set(ps.huefte, i * 3));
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
