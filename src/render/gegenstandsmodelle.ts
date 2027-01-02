import { grabenflinteM97 } from "../data/neue-waffen";
// HL-66: Die Gegenstände selbst, reine Formen ohne Material und Ort. Ursprung
// auf dem Boden (beim Feldtelefon an der Wand), Vorderseite nach +z, Meter.
import { bauart } from "../data/waffen";
import { Bau, streu, type Punkt, type Rohrpunkt } from "./gegenstandsformen";

const F = {
  kistenholz: "#6E5233",
  fundholz: "#83684A",
  altholz: "#5E4B37",
  dunkelholz: "#453325",
  innen: "#1E1812",
  nussbaum: "#805033",
  eisen: "#33363A",
  stahl: "#6E6F6D",
  blank: "#A39E92",
  messing: "#C09548",
  hanf: "#A08A5C",
  stroh: "#A89252",
  pappe: "#A98E62",
  papier: "#D2C7A4",
  leder: "#60452E",
  lederDunkel: "#43352A",
  ocker: "#B8913C",
  feldgrau: "#737A65",
  hose: "#606656",
  helm: "#59614F",
  haut: "#B99A82",
  zeltbahn: "#77714F",
  brotbeutel: "#9C8C62",
  mantel: "#7C7F76",
  fell: "#7E5232",
  fellHell: "#B08A60",
  leinen: "#B3A47C",
  glut: "#FFD98C",
  flamme: "#FFF3C8",
  glas: "#B86420",
  rost: "#5B4034",
  blech: "#4B5046",
} as const;

/** Offene oder geschlossene Bretterkiste; Deckel hinten angeschlagen. */
function bretterkiste(
  b: Bau,
  farbe: string,
  [br, h, t]: Punkt,
  reihen: number,
) {
  const d = 0.022;
  const hr = h / reihen;
  for (let i = 0; i < reihen; i++) {
    const y = hr * (i + 0.5);
    for (const s of [-1, 1]) {
      b.brett("holz", farbe, [0, y, s * (t / 2 - d / 2)], [br, hr - 0.004, d]);
      b.brett(
        "holz",
        farbe,
        [s * (br / 2 - d / 2), y, 0],
        [d, hr - 0.004, t - 2 * d],
      );
    }
  }
  b.brett("holz", F.innen, [0, 0.03, 0], [br - 0.04, 0.02, t - 0.04]);
}
function deckel(
  b: Bau,
  farbe: string,
  [br, h, t]: Punkt,
  winkel: number,
  schief = 0,
) {
  // Angel an der oberen Hinterkante, 0 = zu.
  b.an({ y: h + 0.002, z: -t / 2, rx: -winkel, rz: schief }, () => {
    const n = 3;
    const bt = (t + 0.02) / n;
    for (let i = 0; i < n; i++)
      b.brett(
        "holz",
        farbe,
        [0, 0.012, bt * (i + 0.5)],
        [br + 0.02, 0.022, bt - 0.004],
      );
    for (const s of [-1, 1])
      b.brett(
        "holz",
        farbe,
        [s * br * 0.33, 0.033, t / 2],
        [0.05, 0.02, t - 0.03],
      );
  });
}
function seilgriff(b: Bau, x: number, y: number, seite: number) {
  const w: Rohrpunkt[] = Array.from({ length: 9 }, (_, i) => {
    const a = (i / 8) * Math.PI;
    return [
      x + seite * (0.012 + 0.035 * Math.sin(a)),
      y - 0.065 * Math.sin(a),
      -0.085 * Math.cos(a),
      0.011,
    ];
  });
  b.rohr("tuch", F.hanf, w, 6, 0.14);
  for (const z of [-0.085, 0.085])
    b.rohr(
      "tuch",
      F.hanf,
      [
        [x, y, z, 0.017],
        [x + seite * 0.02, y, z, 0.019],
        [x + seite * 0.03, y, z, 0.012],
      ],
      6,
    );
}
function patrone(b: Bau, x: number, y: number, z: number) {
  b.rund(
    "metall",
    (j) => (j < 2 ? F.messing : F.blank),
    "y",
    [x, y, z],
    [
      [0, 0.0075],
      [0.054, 0.007],
      [0.06, 0.0048],
      [0.082, 0.001],
    ],
    5,
  );
}
/** Ladestreifen mit fünf Patronen, Spitzen nach oben. */
function ladestreifen(b: Bau, x: number, y: number, z: number) {
  for (let i = 0; i < 5; i++) patrone(b, x + (i - 2) * 0.0165, y, z);
  b.brett(
    "metall",
    F.stahl,
    [x, y + 0.008, z + 0.009],
    [0.086, 0.014, 0.004],
    0.001,
  );
}
function leererStreifen(b: Bau, x: number, z: number, dreh: number) {
  b.an({ x, y: 0.006, z, ry: dreh }, () => {
    b.brett("metall", F.blank, [0, 0, 0], [0.09, 0.004, 0.016], 0.001);
    for (const s of [-1, 1])
      b.brett(
        "metall",
        F.stahl,
        [0, 0.004, s * 0.007],
        [0.09, 0.006, 0.003],
        0.0005,
      );
  });
}

export const MASSE = {
  munitionskiste: { breite: 0.9, tiefe: 0.7, hoehe: 0.8 },
  leiche: { breite: 1.84, tiefe: 0.78, hoehe: 0.45 },
  kiste: { breite: 0.84, tiefe: 0.7, hoehe: 0.8 },
  tornister: { breite: 0.62, tiefe: 0.7, hoehe: 0.6 },
  laterne: { breite: 0.34, tiefe: 0.3, hoehe: 0.8 },
  requisitkiste: { breite: 0.84, tiefe: 0.66, hoehe: 0.8 },
  fass: { breite: 0.66, tiefe: 0.66, hoehe: 0.9 },
  sandsaecke: { breite: 1.2, tiefe: 0.7, hoehe: 0.5 },
  drahtrolle: { breite: 0.8, tiefe: 0.6, hoehe: 0.85 },
} as const;

/** Munitionskiste der Linie: voll mit Ladestreifen oder ausgeräumt (HL-53). */
export function munitionskiste(b: Bau, voll: boolean) {
  const m: Punkt = [0.74, 0.34, 0.42];
  const [br, h, t] = m;
  bretterkiste(b, F.kistenholz, m, 3);
  // Eckwinkel, Bandeisen und Nagelköpfe.
  for (const s of [-1, 1]) {
    for (const v of [-1, 1]) {
      b.brett(
        "metall",
        F.eisen,
        [s * (br / 2 - 0.022), h / 2, v * (t / 2 + 0.002)],
        [0.05, h, 0.006],
      );
      b.brett(
        "metall",
        F.eisen,
        [s * (br / 2 + 0.002), h / 2, v * (t / 2 - 0.022)],
        [0.006, h, 0.05],
      );
    }
    for (const y of [0.05, h - 0.05])
      b.rund(
        "metall",
        F.blank,
        "z",
        [s * (br / 2 - 0.022), y, t / 2 + 0.004],
        [
          [0, 0.008],
          [0.005, 0.005],
        ],
        6,
      );
    seilgriff(b, s * (br / 2), h * 0.68, s);
  }
  // Aufgemaltes Kennband: ersetzt den früheren Leuchtstreifen.
  b.brett(
    "holz",
    F.ocker,
    [0, h * 0.5, t / 2 + 0.001],
    [br * 0.5, 0.075, 0.004],
    0.001,
  );
  for (const x of [-0.09, 0, 0.09])
    b.rund(
      "holz",
      F.dunkelholz,
      "x",
      [x - 0.03, h * 0.5, t / 2 + 0.002],
      [
        [0, 0.014],
        [0.036, 0.014],
        [0.044, 0.009],
        [0.062, 0.002],
      ],
      6,
    );
  if (voll) {
    deckel(b, F.kistenholz, m, 1.82);
    // Vorn griffbereite Ladestreifen, dahinter Patronenschachteln.
    b.brett("holz", F.dunkelholz, [0, h - 0.085, 0.09], [br - 0.05, 0.02, 0.2]);
    for (let r = 0; r < 3; r++)
      for (let i = 0; i < 5; i++)
        ladestreifen(
          b,
          (i - 2) * 0.128,
          h - 0.074 + 0.012 * streu(r * 6 + i),
          0.03 + r * 0.058,
        );
    for (let i = 0; i < 4; i++) {
      const y = h - 0.02 + 0.02 * streu(i + 3);
      b.brett(
        "tuch",
        F.pappe,
        [(i - 1.5) * 0.165, y - 0.03, -0.105],
        [0.15, 0.09, 0.13],
      );
      b.brett(
        "holz",
        F.papier,
        [(i - 1.5) * 0.165, y + 0.016, -0.105],
        [0.08, 0.003, 0.07],
        0.0005,
      );
    }
  } else {
    // Deckel aus einer Angel gerissen, nur Stroh und leere Streifen.
    deckel(b, F.kistenholz, m, 1.83, 0.13);
    stroh(b, br * 0.8, 0.045, t * 0.7, 26);
    leererStreifen(b, 0.12, 0.3, 0.5);
    leererStreifen(b, -0.22, 0.27, -0.3);
    leererStreifen(b, 0.27, 0.27, 1.9);
  }
}

function stroh(b: Bau, br: number, y: number, t: number, n: number) {
  for (let i = 0; i < n; i++) {
    const x = (streu(i * 3) - 0.5) * br,
      z = (streu(i * 5 + 1) - 0.5) * t,
      a = streu(i * 7 + 2) * Math.PI;
    b.an({ x, y: y + 0.02 * streu(i + 9), z, ry: a, rz: 0.12 }, () =>
      b.brett("tuch", F.stroh, [0, 0, 0], [0.14, 0.004, 0.007], 0.001),
    );
  }
}

/** Seil einmal um die Kiste, an der Vorderseite verknotet. */
function seilUm(b: Bau, x: number, h: number, t: number) {
  const r = 0.01;
  const z = t / 2 + 0.008;
  const o = h + 0.05;
  b.rohr(
    "tuch",
    F.hanf,
    [
      [x, 0.012, z, r],
      [x + 0.004, h * 0.5, z + 0.003, r],
      [x, o - 0.02, z + 0.004, r],
      [x, o, z - 0.012, r],
      [x - 0.004, o, 0, r],
      [x, o, -z + 0.012, r],
      [x, o - 0.02, -z, r],
      [x, 0.012, -z, r],
    ],
    6,
    0.14,
  );
}

/** Vorratskiste zum Plündern: verschnürt oder offen und ausgeräumt. */
export function fundkiste(b: Bau, voll: boolean) {
  const m: Punkt = [0.74, 0.36, 0.44];
  const [br, h, t] = m;
  bretterkiste(b, F.fundholz, m, 3);
  for (const s of [-1, 1]) {
    for (const v of [-1, 1])
      b.brett(
        "holz",
        F.fundholz,
        [s * (br / 2 - 0.035), h / 2, v * (t / 2 + 0.01)],
        [0.06, h - 0.004, 0.022],
      );
    for (const y of [0.07, h - 0.07])
      b.rund(
        "metall",
        F.stahl,
        "z",
        [s * (br / 2 - 0.035), y, t / 2 + 0.02],
        [
          [0, 0.008],
          [0.004, 0.005],
        ],
        6,
      );
  }
  if (voll) {
    deckel(b, F.fundholz, m, 0);
    for (const x of [-0.16, 0.16]) seilUm(b, x, h, t);
    // Knoten mit zwei Enden, dazu der Überfallverschluss.
    for (const x of [-0.16, 0.16]) {
      b.rund(
        "tuch",
        F.hanf,
        "z",
        [x, h * 0.62, t / 2 + 0.01],
        [
          [0, 0.02],
          [0.014, 0.024],
          [0.026, 0.012],
        ],
        7,
      );
      for (const s of [-1, 1])
        b.rohr(
          "tuch",
          F.hanf,
          [
            [x, h * 0.62, t / 2 + 0.025, 0.009],
            [x + s * 0.035, h * 0.52, t / 2 + 0.026, 0.008],
            [x + s * 0.045, h * 0.38, t / 2 + 0.02, 0.01],
          ],
          5,
        );
    }
    b.brett(
      "metall",
      F.blank,
      [0, h - 0.035, t / 2 + 0.012],
      [0.05, 0.1, 0.008],
      0.002,
    );
    b.rund(
      "metall",
      F.messing,
      "z",
      [0, h - 0.06, t / 2 + 0.016],
      [
        [0, 0.02],
        [0.014, 0.02],
        [0.018, 0.014],
      ],
      8,
    );
  } else {
    deckel(b, F.fundholz, m, 1.85, -0.04);
    stroh(b, br * 0.8, 0.05, t * 0.75, 34);
    // Aufgeschnittenes Seil und Stroh vor der Kiste.
    b.rohr(
      "tuch",
      F.hanf,
      [
        [-0.3, 0.012, 0.27, 0.01],
        [-0.17, 0.012, 0.32, 0.01],
        [-0.05, 0.012, 0.27, 0.01],
        [0.1, 0.012, 0.31, 0.01],
        [0.22, 0.012, 0.26, 0.01],
      ],
      6,
      0.14,
    );
  }
}

/** Fellflicken: gescheckt, leicht zottig. */
function fellFarbe(u: number, v: number) {
  const m =
    Math.sin(u * 7.3 + v * 3.1 + 1.2) + Math.sin(v * 8.7 - u * 4.4 + 0.5);
  return m > 0.75 ? F.fellHell : m < -1 ? F.lederDunkel : F.fell;
}
function kochgeschirr(b: Bau) {
  b.rund(
    "metall",
    F.blech,
    "y",
    [0, 0, 0],
    [
      [0, 0.066],
      [0.008, 0.074],
      [0.09, 0.076],
      [0.092, 0.081],
      [0.1, 0.081],
      [0.128, 0.078],
      [0.136, 0.066],
    ],
    12,
    0.62,
  );
  b.rohr(
    "metall",
    F.stahl,
    Array.from({ length: 9 }, (_, i): Rohrpunkt => {
      const a = (i / 8) * Math.PI;
      return [0.08 * Math.cos(a), 0.095 - 0.055 * Math.sin(a), 0.052, 0.0035];
    }),
    5,
  );
}

/** Felltornister mit Mantelrolle: gepackt oder ausgeleert. */
export function tornister(b: Bau, voll: boolean) {
  // Riemen in der glatten Oberfläche: Leder glänzt leicht, und der Tornister
  // bleibt bei drei Meshes.
  const [br, h, t] = [0.36, 0.38, 0.16];
  if (voll) {
    b.an({ rx: -0.1, z: -0.02, y: 0.012 }, () => {
      b.brett("stoff", F.leinen, [0, h / 2, 0], [br, h, t], 0.025);
      // Fellklappe über Oberseite und Front, unten ausgefranst.
      b.flaeche(
        "fell",
        12,
        14,
        (u, v) => {
          const x = (u - 0.5) * (br + 0.035);
          const s = v * (t + h * 0.86);
          const zottel =
            0.006 * Math.sin(u * 41 + v * 23) + 0.005 * Math.cos(v * 37);
          const rund = 0.018 * Math.cos((u - 0.5) * Math.PI);
          if (s < t) return [x, h + 0.008 + rund * 0.6 + zottel, -t / 2 + s];
          return [
            x,
            h +
              0.008 -
              (s - t) +
              (v === 1 ? 0.02 * Math.sin(u * 19) + 0.012 : 0),
            t / 2 + 0.006 + rund + zottel,
          ];
        },
        fellFarbe,
        true,
      );
      for (const s of [-1, 1]) {
        b.brett(
          "metall",
          F.leder,
          [s * 0.1, h * 0.46, t / 2 + 0.031],
          [0.026, h * 0.9, 0.007],
        );
        b.brett(
          "metall",
          F.messing,
          [s * 0.1, 0.09, t / 2 + 0.037],
          [0.038, 0.034, 0.007],
          0.002,
        );
      }
      // Mantelrolle: über die Oberseite und an beiden Seiten hinunter.
      const r = 0.05;
      const x = br / 2 + r * 0.9;
      b.rohr(
        "stoff",
        F.mantel,
        [
          [-x, 0.05, 0, r * 0.7],
          [-x, 0.07, 0, r],
          [-x, 0.2, 0, r * 1.04],
          [-x, h - 0.03, 0, r],
          [-x * 0.9, h + 0.04, 0, r],
          [-x * 0.65, h + 0.068, 0, r],
          [0, h + 0.072, 0, r * 1.04],
          [x * 0.65, h + 0.068, 0, r],
          [x * 0.9, h + 0.04, 0, r],
          [x, h - 0.03, 0, r],
          [x, 0.2, 0, r * 1.04],
          [x, 0.07, 0, r],
          [x, 0.05, 0, r * 0.7],
        ],
        10,
        0.1,
      );
      const riemen = (px: number, py: number, quer: boolean) =>
        b.rund(
          "metall",
          F.leder,
          quer ? "x" : "y",
          [px, py, 0],
          [
            [-0.013, r * 1.1],
            [0.013, r * 1.1],
          ],
          10,
        );
      riemen(-0.1, h + 0.072, true);
      riemen(0.1, h + 0.072, true);
      riemen(-x, 0.18, false);
      riemen(x, 0.18, false);
      b.an({ y: 0.045, z: t / 2 + 0.078 }, () => kochgeschirr(b));
      b.brett(
        "metall",
        F.leder,
        [0, 0.12, t / 2 + 0.132],
        [0.022, 0.15, 0.006],
      );
    });
    return;
  }
  // Ausgeleert: liegt auf dem Rücken, Klappe zurückgeschlagen.
  b.an({ z: 0.02 }, () => {
    const w = 0.014;
    b.brett("stoff", F.leinen, [0, 0.01, 0], [br, 0.018, 0.34], 0.004);
    for (const s of [-1, 1]) {
      b.brett("stoff", F.leinen, [s * (br / 2), 0.055, 0], [w, 0.1, 0.34]);
      b.brett("stoff", F.leinen, [0, 0.055, s * 0.17], [br, 0.1, w]);
    }
    b.brett("stoff", F.innen, [0, 0.022, 0], [br - 0.02, 0.006, 0.32], 0.001);
  });
  b.flaeche(
    "fell",
    10,
    8,
    (u, v) => [
      (u - 0.5) * (br + 0.03) + 0.01 * Math.sin(v * 9),
      // Vom Boden her über die Hinterkante in den offenen Beutel hinauf.
      0.014 +
        0.1 * Math.min(1, v / 0.75) ** 2 +
        0.006 * Math.sin(u * 31 + v * 19),
      -0.39 + v * 0.24,
    ],
    fellFarbe,
    true,
  );
  // Mantel halb abgerollt daneben, Kochgeschirr umgekippt.
  b.flaeche(
    "stoff",
    10,
    6,
    (u, v) => [
      -0.26 + u * 0.4,
      0.012 + 0.012 * (1 + Math.sin(u * 11 + v * 7)),
      0.19 + v * 0.12 + 0.012 * Math.sin(u * 8),
    ],
    () => F.mantel,
    true,
  );
  b.rohr(
    "stoff",
    F.mantel,
    [
      [-0.28, 0.045, 0.17, 0.03],
      [-0.275, 0.045, 0.2, 0.043],
      [-0.27, 0.045, 0.31, 0.043],
      [-0.27, 0.045, 0.33, 0.028],
    ],
    9,
    0.1,
  );
  b.an({ x: 0.25, y: 0.082, z: 0.18, rz: Math.PI / 2, ry: 0.7 }, () =>
    kochgeschirr(b),
  );
}

/** Stahlhelm M16, Öffnung nach unten. */
function stahlhelm(b: Bau) {
  b.rund(
    "metall",
    F.helm,
    "y",
    [0, 0, 0],
    [
      [-0.03, 0.162],
      [-0.024, 0.166],
      [0.012, 0.139],
      [0.05, 0.134],
      [0.09, 0.118],
      [0.122, 0.086],
      [0.138, 0.045],
      [0.142, 0.008],
    ],
    14,
    1.12,
  );
  for (const s of [-1, 1])
    b.rund(
      "metall",
      F.helm,
      "x",
      [s * 0.13, 0.055, 0.03],
      [
        [-0.012, 0.014],
        [0.012, 0.012],
      ],
      7,
    );
}
function stiefel(b: Bau, z: number, dreh: number) {
  b.an({ x: 0.58, z, rx: dreh }, () => {
    b.rohr(
      "tuch",
      F.lederDunkel,
      [
        [0, 0.078, 0, 0.062],
        [0.1, 0.076, 0, 0.064],
        [0.22, 0.066, 0, 0.05],
        [0.28, 0.062, 0, 0.05, 0.055],
        [0.32, 0.062, 0, 0.038, 0.045],
      ],
      9,
    );
    // Fuß nach oben, Sohle mit Absatz und Nägeln.
    b.rohr(
      "tuch",
      F.lederDunkel,
      [
        [0.29, 0.03, 0, 0.034, 0.042],
        [0.285, 0.08, 0, 0.046, 0.054],
        [0.28, 0.16, 0, 0.052, 0.054],
        [0.285, 0.22, 0, 0.048, 0.044],
        [0.295, 0.25, 0, 0.026, 0.018],
      ],
      9,
    );
    b.brett("tuch", F.leder, [0.338, 0.145, 0], [0.014, 0.23, 0.09]);
    b.brett("metall", F.stahl, [0.34, 0.045, 0], [0.022, 0.055, 0.07]);
  });
}

/**
 * Gefallener Soldat, ruhig auf dem Rücken, den Helm über dem Gesicht. Nach dem
 * Plündern liegt er unter seiner Zeltbahn, der Helm obenauf.
 */
export function gefallener(b: Bau, voll: boolean) {
  stiefel(b, 0.12, 0.35);
  stiefel(b, -0.11, -0.3);
  if (!voll) {
    // Zeltbahn mit Falten; Rand liegt auf, die Stiefel schauen heraus.
    const hoehe = (x: number, z: number) => {
      const koerper =
        x < -0.5
          ? 0.2 * Math.exp(-(((x + 0.66) / 0.14) ** 2)) +
            0.17 * Math.exp(-(((x + 0.46) / 0.12) ** 2))
          : x < 0.1
            ? 0.25
            : 0.25 - 0.13 * ((x - 0.1) / 0.6);
      const breit = x < -0.52 ? 0.17 : x < 0.1 ? 0.3 : 0.24;
      return koerper * Math.exp(-((z / breit) ** 4));
    };
    b.flaeche(
      "stoff",
      26,
      16,
      (u, v) => {
        const rand = Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5)) * 2;
        const x = -0.87 + u * 1.55 + 0.02 * Math.sin(v * 11);
        const z = (v - 0.5) * 0.74 + 0.02 * Math.sin(u * 13);
        const falte =
          0.013 * Math.sin(x * 17 + z * 9) + 0.01 * Math.sin(z * 31 - x * 6);
        return [x, 0.018 + hoehe(x, z) + (rand > 0.97 ? 0 : 0.012 + falte), z];
      },
      (u, v) =>
        Math.sin(u * 17 + v * 5) + Math.sin(v * 13 - u * 7) > 0.9
          ? "#6A6645"
          : F.zeltbahn,
      true,
    );
    for (const [x, z] of [
      [-0.84, -0.34],
      [-0.84, 0.34],
      [0.64, 0.34],
      [0.64, -0.34],
    ] as const)
      b.rund(
        "metall",
        F.blank,
        "y",
        [x, 0.02, z],
        [
          [0, 0.014],
          [0.012, 0.01],
        ],
        7,
      );
    b.an({ x: -0.22, y: 0.318, z: 0.01, rx: 0.08, rz: 0.06, ry: 0.5 }, () =>
      stahlhelm(b),
    );
    return;
  }
  // Rumpf, Mantelschöße, Beine.
  b.rohr(
    "stoff",
    F.feldgrau,
    [
      [-0.56, 0.12, 0, 0.09, 0.07],
      [-0.5, 0.125, 0, 0.19, 0.1],
      [-0.38, 0.13, 0, 0.215, 0.12],
      [-0.2, 0.128, 0, 0.195, 0.12],
      [-0.02, 0.118, 0, 0.17, 0.105],
      [0.08, 0.115, 0, 0.19, 0.105],
      [0.22, 0.095, 0, 0.215, 0.09],
      [0.36, 0.075, 0.01, 0.235, 0.066],
      [0.4, 0.06, 0.01, 0.225, 0.045],
    ],
    14,
    0.07,
  );
  for (const [s, k] of [
    [1, 0.05],
    [-1, 0],
  ] as const)
    b.rohr(
      "stoff",
      F.hose,
      [
        [0.12, 0.09, s * 0.09, 0.085],
        [0.36, 0.1 + k * 0.5, s * 0.105, 0.08],
        [0.5, 0.095 + k, s * 0.115, 0.076],
        [0.62, 0.085, s * 0.116, 0.07],
      ],
      9,
      0.08,
    );
  // Arme: einer neben dem Körper, einer auf der Brust.
  b.rohr(
    "stoff",
    F.feldgrau,
    [
      [-0.46, 0.13, 0.17, 0.06],
      [-0.4, 0.11, 0.24, 0.066],
      [-0.18, 0.075, 0.3, 0.056],
      [0.02, 0.06, 0.3, 0.05],
      [0.06, 0.058, 0.3, 0.054],
    ],
    9,
    0.09,
  );
  b.rohr(
    "tuch",
    F.haut,
    [
      [0.05, 0.05, 0.3, 0.03, 0.024],
      [0.1, 0.045, 0.3, 0.042, 0.022],
      [0.16, 0.035, 0.295, 0.036, 0.018],
      [0.2, 0.028, 0.285, 0.02, 0.012],
    ],
    8,
    0.03,
  );
  b.rohr(
    "stoff",
    F.feldgrau,
    [
      [-0.46, 0.14, -0.17, 0.06],
      [-0.4, 0.13, -0.24, 0.066],
      [-0.22, 0.13, -0.28, 0.058],
      [-0.16, 0.215, -0.21, 0.054],
      [-0.18, 0.28, -0.1, 0.047],
      [-0.185, 0.286, -0.07, 0.05],
    ],
    9,
    0.09,
  );
  b.rohr(
    "tuch",
    F.haut,
    [
      [-0.185, 0.286, -0.075, 0.03, 0.022],
      [-0.195, 0.282, -0.02, 0.042, 0.022],
      [-0.21, 0.272, 0.045, 0.034, 0.017],
      [-0.215, 0.258, 0.08, 0.018, 0.01],
    ],
    8,
    0.03,
  );
  // Dunkle Aufschläge an beiden Ärmeln.
  b.rohr(
    "stoff",
    F.hose,
    [
      [0.0, 0.061, 0.3, 0.054],
      [0.005, 0.061, 0.3, 0.059],
      [0.062, 0.058, 0.3, 0.059],
      [0.066, 0.058, 0.3, 0.05],
    ],
    9,
  );
  b.rohr(
    "stoff",
    F.hose,
    [
      [-0.176, 0.272, -0.13, 0.05],
      [-0.177, 0.273, -0.125, 0.054],
      [-0.185, 0.287, -0.066, 0.055],
      [-0.186, 0.287, -0.062, 0.046],
    ],
    9,
  );
  // Kragen, Kopf und der Helm schräg über dem Gesicht.
  b.rohr(
    "stoff",
    F.hose,
    [
      [-0.62, 0.115, 0, 0.066, 0.058],
      [-0.54, 0.125, 0, 0.082, 0.068],
    ],
    10,
  );
  b.rund(
    "tuch",
    F.haut,
    "x",
    [-0.7, 0.115, 0],
    [
      [-0.115, 0.03],
      [-0.09, 0.07],
      [-0.04, 0.09],
      [0.02, 0.088],
      [0.07, 0.068],
      [0.1, 0.05],
    ],
    10,
  );
  b.an({ x: -0.73, y: 0.155, z: 0.015, rz: 0.62, rx: 0.12 }, () =>
    stahlhelm(b),
  );
  // Knopfleiste, Koppel mit Schloss und Patronentaschen.
  for (let i = 0; i < 5; i++) {
    const x = -0.44 + i * 0.095;
    if (i === 2) continue; // hier liegt die Hand
    b.rund(
      "metall",
      F.messing,
      "y",
      [x, 0.238 + (i === 0 ? -0.004 : 0.004) - (i === 4 ? 0.012 : 0), 0.012],
      [
        [0, 0.012],
        [0.008, 0.009],
      ],
      7,
    );
  }
  b.rund(
    "tuch",
    F.leder,
    "x",
    [0.02, 0.117, 0],
    [
      [-0.024, 0.114],
      [-0.02, 0.118],
      [0.02, 0.118],
      [0.024, 0.114],
    ],
    16,
    1.55,
  );
  b.brett("metall", F.blank, [0.02, 0.236, 0], [0.05, 0.012, 0.06]);
  for (const s of [-1, 1])
    for (let i = 0; i < 2; i++)
      b.an(
        {
          x: 0.02,
          y: 0.225 - i * 0.032,
          z: s * (0.075 + i * 0.062),
          rx: s * (0.25 + i * 0.4),
        },
        () => {
          b.brett("tuch", F.leder, [0, 0.014, 0], [0.075, 0.042, 0.054], 0.01);
          b.rund(
            "metall",
            F.messing,
            "y",
            [0.02, 0.034, 0],
            [
              [0, 0.007],
              [0.005, 0.005],
            ],
            6,
          );
        },
      );
  // Brotbeutel und Feldflasche an der Hüfte: hier greift man hinein.
  b.an({ x: 0.27, y: 0.012, z: 0.26, rx: 0.42, ry: -0.12 }, () => {
    b.brett("stoff", F.brotbeutel, [0, 0.05, 0.02], [0.23, 0.07, 0.19], 0.022);
    b.brett("stoff", F.brotbeutel, [0, 0.086, 0.035], [0.24, 0.012, 0.15]);
    for (const x of [-0.07, 0.07]) {
      b.brett("tuch", F.leder, [x, 0.095, 0.06], [0.018, 0.006, 0.1]);
      b.rund(
        "metall",
        F.messing,
        "y",
        [x, 0.096, 0.085],
        [
          [0, 0.01],
          [0.007, 0.007],
        ],
        7,
      );
    }
  });
}

/** Petroleum-Sturmlaterne auf einem kleinen Holzsockel. */
export function laterne(b: Bau, sockel: number) {
  if (sockel > 0.04) {
    const m: Punkt = [0.32, sockel, 0.26];
    b.brett("holz", F.altholz, [0, sockel - 0.012, 0], [m[0], 0.024, m[2]]);
    for (const s of [-1, 1]) {
      b.brett(
        "holz",
        F.altholz,
        [s * 0.125, (sockel - 0.024) / 2, 0],
        [0.034, sockel - 0.024, 0.22],
      );
      b.brett(
        "holz",
        F.altholz,
        [0, sockel * 0.55, s * 0.105],
        [0.26, sockel * 0.4, 0.018],
      );
    }
  }
  b.an({ y: sockel, ry: 0.5, s: 1.2 }, () => {
    // Blechfuß mit Tank und Einfüllstutzen, darüber der Brenner.
    b.rund(
      "metall",
      F.blech,
      "y",
      [0, 0, 0],
      [
        [0, 0.092],
        [0.008, 0.098],
        [0.045, 0.096],
        [0.066, 0.078],
        [0.078, 0.044],
        [0.1, 0.04],
        [0.104, 0.054],
        [0.116, 0.054],
      ],
      14,
    );
    b.rund(
      "metall",
      F.messing,
      "y",
      [0.055, 0.058, 0.03],
      [
        [0, 0.016],
        [0.02, 0.016],
        [0.024, 0.012],
      ],
      8,
    );
    // Glaszylinder, darin Docht und Flamme.
    b.rund(
      "glas",
      F.glas,
      "y",
      [0, 0.114, 0],
      [
        [0, 0.046],
        [0.035, 0.062],
        [0.075, 0.066],
        [0.115, 0.056],
        [0.145, 0.044],
      ],
      14,
    );
    b.rund(
      "glut",
      (j) => (j < 1 || j > 3 ? F.glut : F.flamme),
      "y",
      [0, 0.128, 0],
      [
        [0, 0.015],
        [0.024, 0.032],
        [0.052, 0.028],
        [0.086, 0.013],
        [0.108, 0.002],
      ],
      9,
    );
    // Haube mit Kamin.
    b.rund(
      "metall",
      F.blech,
      "y",
      [0, 0.255, 0],
      [
        [0, 0.05],
        [0.004, 0.064],
        [0.02, 0.064],
        [0.034, 0.048],
        [0.05, 0.044],
        [0.054, 0.058],
        [0.062, 0.058],
        [0.08, 0.03],
        [0.086, 0.012],
      ],
      14,
    );
    // Seitenrohre, Schutzdraht und Bügel.
    for (const s of [-1, 1]) {
      b.rohr(
        "metall",
        F.stahl,
        [
          [s * 0.075, 0.05, 0, 0.009],
          [s * 0.098, 0.075, 0, 0.009],
          [s * 0.102, 0.16, 0, 0.009],
          [s * 0.098, 0.27, 0, 0.009],
          [s * 0.075, 0.302, 0, 0.009],
          [s * 0.042, 0.305, 0, 0.009],
        ],
        7,
      );
      b.rohr(
        "metall",
        F.stahl,
        [
          [0, 0.118, s * 0.056, 0.003],
          [0, 0.19, s * 0.074, 0.003],
          [0, 0.258, s * 0.052, 0.003],
        ],
        5,
      );
    }
    b.rohr(
      "metall",
      F.stahl,
      Array.from({ length: 13 }, (_, i): Rohrpunkt => {
        const a = (i / 12) * Math.PI;
        return [
          0.104 * Math.cos(a),
          0.265 + 0.155 * Math.sin(a),
          0.05 * Math.sin(a),
          0.0045,
        ];
      }),
      5,
    );
  });
}

/** Unterkante des Bretts über dem Boden. */
const TELEFON_Y = 1.02;
/** Feldtelefon am Brett; Ursprung am Boden, z = 0 ist die Wand davor. */
export function feldtelefon(b: Bau) {
  b.an({ y: TELEFON_Y }, () => {
    // Halterung: zwei Bretter mit Querleisten und ein Bord auf Konsolen.
    for (const x of [-0.125, 0.125])
      b.brett("holz", F.altholz, [x, 0.33, 0.025], [0.242, 0.72, 0.024]);
    for (const y of [0.06, 0.6])
      b.brett("holz", F.altholz, [0, y, 0.046], [0.5, 0.06, 0.02]);
    b.brett("holz", F.altholz, [0, 0.13, 0.15], [0.46, 0.024, 0.24]);
    for (const x of [-0.17, 0.17])
      b.an({ x, y: 0.055, z: 0.105, rx: -0.75 }, () =>
        b.brett("holz", F.altholz, [0, 0, 0], [0.03, 0.19, 0.03]),
      );
    b.an({ y: 0.142, z: 0.15 }, () => telefonkasten(b));
    // Leitung: vom Kasten zu zwei Isolatoren, dann die Wand hinauf.
    for (const s of [-1, 1]) {
      b.rund(
        "holz",
        F.papier,
        "z",
        [s * 0.15, 0.665, 0.036],
        [
          [0, 0.014],
          [0.012, 0.022],
          [0.02, 0.013],
          [0.032, 0.022],
          [0.042, 0.012],
        ],
        9,
      );
      b.rohr(
        "tuch",
        F.innen,
        [
          [s * 0.13, 0.3, 0.07, 0.005],
          [s * 0.2, 0.34, 0.06, 0.005],
          [s * 0.225, 0.48, 0.06, 0.005],
          [s * 0.19, 0.61, 0.058, 0.005],
          [s * 0.15, 0.665, 0.058, 0.005],
          [s * 0.13, 0.8, 0.045, 0.005],
          [s * 0.12, 1.05, 0.05, 0.005],
          [s * 0.1, 1.45, 0.045, 0.005],
        ],
        5,
      );
    }
  });
}
function telefonkasten(b: Bau) {
  const [br, h, t] = [0.29, 0.2, 0.17];
  const d = 0.014;
  // Kasten mit offener Oberseite, innen die Schalttafel.
  for (const s of [-1, 1]) {
    b.brett("holz", F.nussbaum, [0, h / 2, s * (t / 2 - d / 2)], [br, h, d]);
    b.brett(
      "holz",
      F.nussbaum,
      [s * (br / 2 - d / 2), h / 2, 0],
      [d, h, t - 2 * d],
    );
    for (const v of [-1, 1])
      b.brett(
        "metall",
        F.messing,
        [s * (br / 2 - 0.012), v < 0 ? 0.014 : h - 0.014, t / 2 + 0.002],
        [0.032, 0.03, 0.005],
        0.001,
      );
  }
  b.brett(
    "metall",
    F.eisen,
    [0, h - 0.03, 0],
    [br - 2 * d, 0.012, t - 2 * d],
    0.001,
  );
  for (const x of [-0.1, -0.06])
    b.rund(
      "metall",
      F.messing,
      "y",
      [x, h - 0.026, 0.045],
      [
        [0, 0.012],
        [0.016, 0.012],
        [0.02, 0.008],
      ],
      8,
    );
  // Klappe hochgestellt, innen der helle Zettel mit den Rufzeichen.
  b.an({ y: h, z: -t / 2 + 0.006, rx: -1.72 }, () => {
    b.brett("holz", F.nussbaum, [0, 0.006, t / 2], [br, 0.014, t]);
    b.brett(
      "holz",
      F.papier,
      [0, -0.003, t / 2 + 0.005],
      [br * 0.72, 0.003, t * 0.66],
      0.0005,
    );
    for (let i = 0; i < 4; i++)
      b.brett(
        "tuch",
        F.lederDunkel,
        [i % 2 ? -0.02 : 0, -0.0052, 0.05 + i * 0.024],
        [br * (i % 2 ? 0.42 : 0.56), 0.0012, 0.005],
        0.0002,
      );
  });
  // Gabel und Hörer quer über dem Kasten.
  for (const s of [-1, 1]) {
    b.rohr(
      "metall",
      F.messing,
      [
        [s * 0.055, h - 0.03, 0.01, 0.006],
        [s * 0.055, h + 0.03, 0.01, 0.006],
        [s * 0.055, h + 0.05, 0.036, 0.005],
      ],
      6,
    );
    b.rohr(
      "metall",
      F.messing,
      [
        [s * 0.055, h + 0.03, 0.01, 0.005],
        [s * 0.055, h + 0.052, -0.014, 0.005],
      ],
      6,
    );
  }
  const hy = h + 0.054;
  b.rohr(
    "holz",
    F.dunkelholz,
    [
      [-0.12, hy + 0.004, 0.01, 0.011],
      [-0.07, hy + 0.012, 0.01, 0.014],
      [0, hy + 0.014, 0.01, 0.0165],
      [0.07, hy + 0.012, 0.01, 0.014],
      [0.12, hy + 0.004, 0.01, 0.011],
    ],
    8,
  );
  for (const s of [-1, 1])
    b.an({ x: s * 0.13, y: hy, z: 0.01, rz: s * 0.25 }, () =>
      b.rund(
        "metall",
        F.eisen,
        "y",
        [0, 0, 0],
        [
          [-0.036, 0.036],
          [-0.03, 0.04],
          [-0.016, 0.034],
          [-0.004, 0.016],
          [0.014, 0.016],
          [0.018, 0.01],
        ],
        12,
      ),
    );
  // Hörerschnur hängt in einem Bogen vor dem Kasten.
  b.rohr(
    "tuch",
    F.leder,
    [
      [0.14, hy + 0.012, 0.01, 0.0055],
      [0.175, h * 0.8, 0.07, 0.0055],
      [0.15, 0.03, 0.115, 0.0055],
      [0.09, -0.05, 0.13, 0.0055],
      [0.03, -0.02, 0.12, 0.0055],
      [0.02, 0.05, 0.088, 0.0055],
    ],
    6,
  );
  // Kurbel, von vorn gesehen rechts am Kasten.
  b.an({ x: -br / 2, y: h * 0.5, ry: Math.PI }, () => {
    b.rund(
      "metall",
      F.messing,
      "x",
      [0, 0, 0],
      [
        [-0.002, 0.024],
        [0.008, 0.022],
        [0.012, 0.01],
        [0.034, 0.009],
        [0.038, 0.007],
      ],
      10,
    );
    b.an({ x: 0.032, rx: -0.55 }, () => {
      b.brett("metall", F.blank, [0, 0.04, 0], [0.008, 0.105, 0.018], 0.002);
      b.rund(
        "holz",
        F.dunkelholz,
        "x",
        [0.004, 0.082, 0],
        [
          [0, 0.01],
          [0.012, 0.014],
          [0.045, 0.015],
          [0.052, 0.009],
        ],
        9,
      );
    });
  });
  // Läutwerk: zwei Messingglocken an der Front.
  for (const s of [-1, 1])
    b.rund(
      "metall",
      F.messing,
      "z",
      [s * 0.045, h * 0.52, t / 2],
      [
        [0.004, 0.034],
        [0.01, 0.036],
        [0.022, 0.026],
        [0.028, 0.01],
      ],
      12,
    );
  b.rund(
    "metall",
    F.blank,
    "z",
    [0, h * 0.52, t / 2],
    [
      [0, 0.008],
      [0.03, 0.007],
    ],
    7,
  );
}

/** Große Transportkiste mit Rahmen und Schräge, vernagelt. */
export function requisitkiste(b: Bau) {
  const m: Punkt = [0.76, 0.66, 0.58];
  const [br, h, t] = m;
  bretterkiste(b, F.altholz, m, 4);
  b.brett("holz", F.altholz, [0, h, -t / 4], [br, 0.024, t / 2 - 0.005]);
  b.brett("holz", F.altholz, [0, h, t / 4], [br, 0.024, t / 2 - 0.005]);
  for (const v of [-1, 1]) {
    const z = v * (t / 2 + 0.01);
    for (const s of [-1, 1])
      b.brett(
        "holz",
        F.dunkelholz,
        [s * (br / 2 - 0.035), h / 2, z],
        [0.07, h, 0.022],
      );
    for (const y of [0.04, h - 0.03])
      b.brett("holz", F.dunkelholz, [0, y, z], [br - 0.14, 0.07, 0.022]);
    b.an({ y: h / 2, z, rz: v * 0.72 }, () =>
      b.brett("holz", F.dunkelholz, [0, 0, 0], [0.72, 0.065, 0.016]),
    );
  }
}

/** Holzfass mit gewölbten Dauben und Eisenreifen. */
export function fass(b: Bau) {
  const h = 0.86;
  const radius = (y: number) => 0.24 + 0.062 * Math.sin((y / h) * Math.PI);
  const orte = [0, 0.12, 0.28, 0.43, 0.58, 0.74, h];
  const ton = ["#6B5237", "#5C4630", "#755B3D", "#64503A"];
  b.rund(
    "holz",
    (_, k) => ton[Math.floor(streu(k + 4) * 4)]!,
    "y",
    [0, 0, 0],
    [
      ...orte.map((y) => [y, radius(y)] as const),
      [h, radius(h) - 0.024],
      [h - 0.03, radius(h) - 0.026],
    ],
    18,
  );
  for (const y of [0.05, 0.22, 0.62, 0.79])
    b.rund(
      "metall",
      F.rost,
      "y",
      [0, y, 0],
      [
        [0, radius(y) + 0.001],
        [0.002, radius(y) + 0.007],
        [0.034, radius(y + 0.036) + 0.007],
        [0.036, radius(y + 0.036) + 0.001],
      ],
      18,
    );
  b.rund(
    "holz",
    F.hanf,
    "z",
    [0, h / 2, radius(h / 2) - 0.006],
    [
      [0, 0.024],
      [0.022, 0.02],
    ],
    8,
  );
}

/** Stacheldrahthaspel: Holzkreuze mit aufgewickeltem Draht, steht auf. */
export function drahtrolle(b: Bau) {
  const r = 0.4;
  const nabe = 0.35;
  for (const s of [-1, 1]) {
    for (const w of [Math.PI / 4, -Math.PI / 4])
      b.an({ y: nabe, z: s * 0.2, rz: w }, () =>
        b.brett(
          "holz",
          F.altholz,
          [0, 0, w > 0 ? 0 : s * 0.024],
          [r * 2.3, 0.06, 0.024],
        ),
      );
  }
  b.rund(
    "holz",
    F.altholz,
    "z",
    [0, nabe, 0],
    [
      [-0.27, 0.026],
      [0.27, 0.026],
    ],
    8,
  );
  const weg: Rohrpunkt[] = [];
  const n = 11;
  for (let i = 0; i <= n * 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const lage = i / 14 / n;
    const rr = 0.27 + 0.035 * Math.sin(i * 0.61) + 0.03 * Math.sin(i * 0.113);
    weg.push([
      rr * Math.cos(a),
      nabe + rr * Math.sin(a),
      0.15 * Math.sin(lage * Math.PI * 5),
      0.0065,
    ]);
  }
  b.rohr("metall", F.rost, weg, 4, 0.15);
  for (let i = 4; i < weg.length; i += 5) stachel(b, weg[i]!, i);
}
function stachel(b: Bau, [x, y, z]: Rohrpunkt, i: number) {
  const a = streu(i) * 6.3,
    c = streu(i + 5) * 6.3;
  const d = [Math.cos(a) * 0.028, Math.sin(a) * 0.028, Math.cos(c) * 0.022];
  b.rohr(
    "metall",
    F.stahl,
    [
      [x - d[0]!, y - d[1]!, z - d[2]!, 0.0015],
      [x, y, z, 0.0045],
      [x + d[0]!, y + d[1]!, z + d[2]!, 0.0015],
    ],
    3,
  );
}

/** Spanischer Reiter (Sperre #138): Balken, gekreuzte Pfähle, Stacheldraht. */
export function spanischerReiter(
  b: Bau,
  breite: number,
  tiefe: number,
  hoehe: number,
) {
  const n = Math.max(2, Math.round(breite / 0.62));
  const ht = tiefe / 2 - 0.03;
  b.rohr(
    "holz",
    F.kistenholz,
    [
      [-breite / 2, hoehe * 0.5, 0, 0.05],
      [0, hoehe * 0.5 + 0.012, 0, 0.056],
      [breite / 2, hoehe * 0.5, 0, 0.047],
    ],
    8,
  );
  const spitzen: Punkt[][] = [[], [], [], []];
  for (let i = 0; i < n; i++) {
    const x = -breite / 2 + 0.09 + ((breite - 0.18) * i) / (n - 1);
    for (const s of [-1, 1]) {
      const dx = s * 0.032;
      const kipp = (streu(i * 2 + s) - 0.5) * 0.08;
      const oben: Punkt = [
        x + dx + kipp,
        hoehe - 0.05 * streu(i * 3 + s + 2),
        s * ht,
      ];
      b.rohr(
        "holz",
        F.altholz,
        [
          [x + dx - kipp, 0, -s * ht, 0.037],
          [x + dx, hoehe / 2, 0, 0.036],
          [x + dx + kipp * 0.85, oben[1] - 0.13, s * ht * 0.8, 0.033],
          [...oben, 0.004],
        ],
        7,
        0.1,
      );
      const seite = s > 0 ? 0 : 1;
      spitzen[seite]!.push([x + dx + kipp * 0.7, hoehe * 0.86, s * ht * 0.72]);
      spitzen[seite + 2]!.push([
        x + dx - kipp * 0.6,
        hoehe * 0.2,
        s * ht * 0.62 * -1,
      ]);
    }
    // Drahtbindung um das Kreuz.
    b.rund(
      "metall",
      F.stahl,
      "x",
      [x, hoehe * 0.5, 0],
      [
        [-0.05, 0.062],
        [-0.02, 0.068],
        [0.02, 0.068],
        [0.05, 0.062],
      ],
      9,
    );
  }
  let nr = 0;
  const draht = (p: Punkt, q: Punkt) => {
    const weg: Rohrpunkt[] = [];
    const m = 6;
    for (let i = 0; i <= m; i++) {
      const u = i / m;
      weg.push([
        p[0] + (q[0] - p[0]) * u,
        p[1] + (q[1] - p[1]) * u - 0.05 * Math.sin(u * Math.PI),
        p[2] + (q[2] - p[2]) * u + 0.012 * Math.sin(u * 19 + nr),
        0.0055,
      ]);
    }
    b.rohr("metall", F.rost, weg, 4, 0.15);
    for (let i = 1; i < m; i++) stachel(b, weg[i]!, ++nr * 3);
  };
  for (const reihe of spitzen)
    for (let i = 0; i + 1 < reihe.length; i++) draht(reihe[i]!, reihe[i + 1]!);
  for (let i = 0; i + 1 < n; i++) {
    draht(spitzen[0]![i]!, spitzen[3]![i + 1]!);
    draht(spitzen[1]![i + 1]!, spitzen[2]![i]!);
  }
}

/**
 * Abgeworfenes Magazin bzw. Ladestreifen (HL-45), um seine Mitte gebaut und
 * nur aus Metallflächen: ein Mesh. Liegend zeigt −x nach unten.
 */
export function liegendesMagazin(b: Bau, waffe: string, kugeln: number) {
  const patronen = (n: number, y0: number, schritt: number, z: number) => {
    for (let i = 0; i < n; i++)
      b.rund(
        "metall",
        (j) => (j < 3 ? F.messing : F.blank),
        "z",
        [-0.011, y0 + i * schritt, z],
        [
          [0, 0.0078],
          [0.052, 0.0074],
          [0.06, 0.005],
          [0.063, 0.0048],
          [0.082, 0.001],
        ],
        7,
      );
  };
  if (waffe === grabenflinteM97.id) {
    b.rund(
      "metall",
      (j) => (j < 2 ? F.messing : "#993B25"),
      "z",
      [0, 0, -0.036],
      [
        [0, 0.016],
        [0.003, 0.016],
        [0.014, 0.015],
        [0.067, 0.015],
        [0.072, 0.013],
      ],
      10,
    );
  } else if (bauart(waffe) === "gewehr") {
    b.brett("metall", F.stahl, [0, 0, -0.002], [0.034, 0.102, 0.003], 0.001);
    for (const s of [-1, 1])
      b.brett(
        "metall",
        F.blank,
        [s * 0.017, 0, 0.001],
        [0.004, 0.102, 0.009],
        0.001,
      );
    patronen(Math.min(5, kugeln), -0.034, 0.017, 0.001);
  } else if (bauart(waffe) === "pistole") {
    b.brett("metall", F.stahl, [-0.011, 0.004, 0], [0.031, 0.125, 0.05], 0.007);
    b.brett(
      "metall",
      F.eisen,
      [-0.011, 0.012, 0.004],
      [0.034, 0.075, 0.018],
      0.002,
    );
    b.brett(
      "metall",
      F.nussbaum,
      [-0.009, -0.065, 0],
      [0.036, 0.016, 0.059],
      0.005,
    );
    b.rund(
      "metall",
      F.blank,
      "x",
      [0.004, 0.036, 0.004],
      [
        [0, 0.008],
        [0.007, 0.008],
        [0.009, 0.005],
      ],
      8,
    );
    if (kugeln > 0)
      b.rund(
        "metall",
        (j) => (j < 2 ? F.messing : F.blank),
        "z",
        [-0.011, 0.069, -0.02],
        [
          [0, 0.0085],
          [0.026, 0.0085],
          [0.034, 0.007],
          [0.041, 0.002],
        ],
        8,
      );
  } else {
    b.brett("metall", F.eisen, [0, 0, 0], [0.11, 0.046, 0.21], 0.008);
    for (const z of [-0.06, 0, 0.06])
      b.brett("metall", F.stahl, [0, 0, z], [0.12, 0.05, 0.014], 0.003);
    if (kugeln > 0)
      b.brett("metall", F.messing, [0, 0.006, 0.106], [0.07, 0.02, 0.01]);
  }
}
