// HL-61: rein lokale, geschlossene Profilkörper für die Bauvorlagen #72.
// Keine Textur-/Modell-Downloads; pro Profil ein Mesh, mehrere Details können
// in denselben Vertex-Puffer geschrieben werden. Maße sind Viewmodel-Maße.
import {
  Mesh,
  MeshBuilder,
  RawTexture,
  Texture,
  Vector3,
  VertexData,
  type Node,
  type Scene,
  type StandardMaterial,
} from "@babylonjs/core";

type Punkt = readonly [number, number, number];
type Ring = readonly Punkt[];
type UV = readonly [number, number];
type Achse = "x" | "y" | "z";
type Schnitt = readonly [
  ort: number,
  halbbreite: number,
  unten: number,
  oben: number,
];
type Farben = {
  holz: StandardMaterial;
  griff: StandardMaterial;
  stahl: StandardMaterial;
  kante: StandardMaterial;
  dunkel: StandardMaterial;
  messing: StandardMaterial;
  korn: StandardMaterial;
};

// Abgeschrägte Querschnitte mit langen ebenen Flächen und schmalen Kanten.
function eckig(w: number, u: number, o: number, fase = 0.3) {
  const f = w * fase,
    h = ((o - u) * fase) / 2;
  return [
    [-w + f, u],
    [w - f, u],
    [w, u + h],
    [w, o - h],
    [w - f, o],
    [-w + f, o],
    [-w, o - h],
    [-w, u + h],
  ] as const;
}

function profilring(
  a: Achse,
  t: number,
  querschnitt: readonly (readonly [number, number])[],
  versatz = 0,
): Ring {
  return querschnitt.map(([x, y]): Punkt =>
    a === "z"
      ? [x + versatz, y, t]
      : a === "y"
        ? [x + versatz, t, -y]
        : [t, x + versatz, y],
  );
}

class Form {
  private p: number[] = [];
  private i: number[] = [];
  private c: number[] = [];
  private uv: number[] = [];

  // Außen herum im Uhrzeigersinn (Babylon, linkshändiges Koordinatensystem).
  private dreieck(
    a: Punkt,
    b: Punkt,
    c: Punkt,
    ton: number,
    uv: readonly UV[] = [
      [0, 0],
      [1, 0],
      [1, 1],
    ],
  ) {
    const n = this.p.length / 3;
    this.p.push(...a, ...b, ...c);
    this.i.push(n, n + 2, n + 1);
    for (const p of uv) this.uv.push(...p);
    for (let k = 0; k < 3; k++) this.c.push(ton, ton, ton, 1);
  }

  private flaeche(
    a: Punkt,
    b: Punkt,
    c: Punkt,
    d: Punkt,
    ton: number,
    u0: number,
    u1: number,
    v0: number,
    v1: number,
  ) {
    this.dreieck(a, b, c, ton, [
      [u0, v0],
      [u1, v0],
      [u1, v1],
    ]);
    this.dreieck(a, c, d, ton, [
      [u0, v0],
      [u1, v1],
      [u0, v1],
    ]);
  }

  /** Gleiche Zahl Eckpunkte pro Ring; Kappen an beiden Enden. */
  ringe(
    r: readonly Ring[],
    variation = 0.07,
    abschnitt: {
      segmente?: readonly number[];
      anfang?: boolean;
      ende?: boolean;
    } = {},
  ) {
    const n = r[0]!.length;
    let v0 = 0;
    for (let j = 0; j < r.length - 1; j++) {
      const a = r[j]!,
        b = r[j + 1]!;
      // Längsmaserung: V folgt der Strecke des Profils, U seinem Umfang.
      const v1 =
        v0 + Math.hypot(...a[0]!.map((wert, i) => wert - b[0]![i]!)) / 0.4;
      for (let k = 0; k < n; k++) {
        if (abschnitt.segmente && !abschnitt.segmente.includes(k)) continue;
        const l = (k + 1) % n;
        // Kleine, feste Farbnuancen statt zufälliger Flächen pro Frame.
        const ton = 1 - variation * (0.25 + (0.75 * ((j * 7 + k * 3) % 9)) / 8);
        this.flaeche(
          a[k]!,
          a[l]!,
          b[l]!,
          b[k]!,
          ton,
          k / n,
          (k + 1) / n,
          v0,
          v1,
        );
      }
      v0 = v1;
    }
    const a = r[0]!,
      b = r[r.length - 1]!;
    for (let k = 1; k < n - 1; k++) {
      if (abschnitt.anfang !== false)
        this.dreieck(a[0]!, a[k + 1]!, a[k]!, 0.88);
      if (abschnitt.ende !== false) this.dreieck(b[0]!, b[k]!, b[k + 1]!, 0.95);
    }
    return this;
  }

  profil(a: Achse, schnitte: readonly Schnitt[], fase = 0.3, versatz = 0) {
    return this.ringe(
      schnitte.map(([t, w, u, o]) =>
        profilring(a, t, eckig(w, u, o, fase), versatz),
      ),
    );
  }

  rund(
    a: Achse,
    schnitte: readonly (readonly [number, number, number])[],
    segmente = 12,
    versatz = 0,
  ) {
    return this.ringe(
      schnitte.map(([t, radius, mitte]) =>
        profilring(
          a,
          t,
          Array.from({ length: segmente }, (_, j) => {
            const winkel = (j * Math.PI * 2) / segmente;
            return [
              Math.cos(winkel) * radius,
              mitte + Math.sin(winkel) * radius,
            ] as const;
          }),
          versatz,
        ),
      ),
    );
  }

  mesh(s: Szene, name: string, parent: Node, mat: StandardMaterial) {
    const mesh = new Mesh(name, s.scene);
    const v = new VertexData();
    v.positions = this.p;
    v.indices = this.i;
    v.colors = this.c;
    v.uvs = this.uv;
    const normale: number[] = [];
    VertexData.ComputeNormals(this.p, this.i, normale);
    v.normals = normale;
    v.applyToMesh(mesh);
    return einordnen(s, mesh, parent, mat);
  }
}
type Szene = { scene: Scene; gruppe: number };
function einordnen(s: Szene, mesh: Mesh, p: Node, mat: StandardMaterial) {
  mesh.parent = p;
  mesh.material = mat;
  mesh.isPickable = false;
  mesh.renderingGroupId = s.gruppe;
  return mesh;
}

function bogen(
  s: Szene,
  name: string,
  p: Node,
  mat: StandardMaterial,
  punkte: readonly Punkt[],
  radius: number,
) {
  return einordnen(
    s,
    MeshBuilder.CreateTube(
      name,
      {
        path: punkte.map(([x, y, z]) => new Vector3(x, y, z)),
        radius,
        tessellation: 8,
        cap: Mesh.CAP_ALL,
      },
      s.scene,
    ),
    p,
    mat,
  );
}

function buegel(
  s: Szene,
  p: Node,
  mat: StandardMaterial,
  y: number,
  z: number,
  h: number,
  l: number,
) {
  return bogen(
    s,
    "Abzugsbügel",
    p,
    mat,
    Array.from({ length: 21 }, (_, i): Punkt => {
      const t = (i * 2 * Math.PI) / 20;
      return [0, y + h * Math.sin(t), z + l * Math.cos(t)];
    }),
    0.006,
  );
}

export function gewehrForm(
  s: Szene,
  p: Node,
  f: Farben,
  korn: { y: number; h: number },
) {
  // Durchgehender Nussbaumschaft: breiter Kolben, eingeschnürter Hals,
  // ovaler Vorderschaft und schmale Nase. Keine sichtbaren Box-Fugen.
  new Form()
    .profil(
      "z",
      [
        [-0.637, 0.034, -0.158, -0.052],
        [-0.618, 0.041, -0.161, -0.044],
        [-0.49, 0.041, -0.125, -0.029],
        [-0.405, 0.034, -0.102, -0.027],
        [-0.36, 0.029, -0.102, -0.045],
        [-0.305, 0.026, -0.076, -0.038],
        [-0.25, 0.035, -0.062, 0.002],
        [-0.18, 0.037, -0.057, 0.006],
        [-0.07, 0.034, -0.056, 0.005],
        [0.07, 0.029, -0.049, 0.006],
        [0.22, 0.025, -0.041, 0.005],
        [0.31, 0.022, -0.037, 0.004],
        [0.325, 0.018, -0.032, 0.002],
      ],
      0.43,
    )
    .mesh(s, "Schaftprofil", p, f.holz);
  new Form()
    .profil(
      "z",
      [
        [-0.645, 0.03, -0.15, -0.056],
        [-0.639, 0.035, -0.158, -0.05],
        [-0.628, 0.035, -0.157, -0.051],
      ],
      0.26,
    )
    .mesh(s, "Kolbenkappe", p, f.dunkel);
  // Durchgehender, leicht verjüngter Lauf mit dunkler Mündung.
  new Form()
    .rund(
      "z",
      [
        [-0.07, 0.021, 0.009],
        [0.005, 0.021, 0.009],
        [0.03, 0.017, 0.009],
        [0.32, 0.014, 0.009],
        [0.409, 0.012, 0.009],
        [0.448, 0.012, 0.009],
        [0.452, 0.01, 0.009],
      ],
      12,
    )
    .mesh(s, "Lauf", p, f.stahl);
  // Stahlhülse, Magazinkasten und zwei Schaftringe als gemeinsame Stahlform.
  const metall = new Form()
    .profil("z", [
      [-0.27, 0.023, -0.026, 0.028],
      [-0.25, 0.027, -0.03, 0.036],
      [-0.205, 0.027, -0.03, 0.036],
      [-0.195, 0.021, -0.025, 0.027],
    ])
    .profil("z", [
      [-0.075, 0.021, -0.024, 0.029],
      [-0.06, 0.027, -0.029, 0.037],
      [-0.015, 0.026, -0.028, 0.037],
      [0.012, 0.021, -0.023, 0.028],
    ])
    .profil("z", [
      [-0.235, 0.022, -0.067, -0.037],
      [-0.21, 0.025, -0.071, -0.036],
      [-0.095, 0.025, -0.066, -0.036],
      [-0.078, 0.019, -0.059, -0.035],
    ]);
  for (const [z, w, u] of [
    [0.075, 0.031, -0.052],
    [0.27, 0.026, -0.043],
  ] as const) {
    metall.profil(
      "z",
      [
        [z - 0.009, w - 0.002, u + 0.002, 0.026],
        [z - 0.005, w, u, 0.028],
        [z + 0.008, w, u, 0.028],
        [z + 0.011, w - 0.002, u + 0.002, 0.026],
      ],
      0.42,
    );
  }
  metall.mesh(s, "Hülse und Schaftringe", p, f.stahl);
  // Offener Bügel und gebogener Abzug, kein massiver Klotz.
  buegel(s, p, f.dunkel, -0.078, -0.229, 0.028, 0.034);
  bogen(
    s,
    "Abzug",
    p,
    f.stahl,
    [
      [0, -0.055, -0.214],
      [0, -0.069, -0.221],
      [0, -0.083, -0.219],
      [0, -0.087, -0.211],
    ],
    0.004,
  );
  new Form()
    .profil("z", [
      [-0.034, 0.021, 0.019, 0.032],
      [-0.023, 0.021, 0.021, 0.04],
      [0.043, 0.016, 0.018, 0.034],
      [0.057, 0.011, 0.018, 0.027],
    ])
    .mesh(s, "Visierbasis", p, f.stahl);
  // Kornsattel und Klinge: oberste Kante liegt exakt auf der Sichtlinie.
  // HL-57: matter heller Stahl; Sattel bleibt dunkel. Schmal, damit das Ziel
  // dahinter sichtbar bleibt (Rückmeldung zu Bündel 10, 23.12.2026).
  new Form()
    .profil("z", [
      [0.395, 0.015, 0.013, 0.025],
      [0.407, 0.015, 0.013, 0.025],
      [0.425, 0.012, 0.013, 0.025],
    ])
    .mesh(s, "Kornsattel", p, f.stahl);
  new Form()
    .profil(
      "z",
      [
        [0.409, 0.0035, korn.y - korn.h / 2, korn.y + korn.h / 2 - 0.003],
        [0.414, 0.0035, korn.y - korn.h / 2, korn.y + korn.h / 2],
        [0.422, 0.003, korn.y - korn.h / 2, korn.y + korn.h / 2],
      ],
      0.2,
    )
    .mesh(s, "Korn", p, f.korn);
  // Backen schmal und nur knapp über dem Korn: Sie rahmen, statt zu verdecken.
  // Die Visierung steht 8 mm höher als zuerst, damit der Verschluss darunter
  // weniger vom Ziel verdeckt.
  for (const x of [-0.0125, 0.0125])
    new Form()
      .profil(
        "z",
        [
          [-0.028, 0.003, 0.037, 0.0575],
          [-0.016, 0.0025, 0.037, 0.0575],
        ],
        0.15,
        x,
      )
      .mesh(s, "Kimme", p, f.kante);
}

export function pistoleForm(
  s: Szene,
  p: Node,
  heft: Node,
  f: Farben,
  korn: { y: number; h: number },
) {
  new Form()
    .profil(
      "z",
      [
        [-0.121, 0.019, -0.024, 0.026],
        [-0.109, 0.028, -0.033, 0.035],
        [-0.065, 0.029, -0.035, 0.035],
        [-0.039, 0.028, -0.028, 0.031],
        [0.043, 0.027, -0.025, 0.031],
        [0.056, 0.022, -0.022, 0.028],
      ],
      0.35,
    )
    .mesh(s, "Rahmenprofil", p, f.stahl);
  new Form()
    .rund("z", [
      [0.038, 0.022, 0.012],
      [0.056, 0.022, 0.012],
      [0.064, 0.017, 0.012],
      [0.131, 0.014, 0.012],
      [0.145, 0.017, 0.012],
      [0.161, 0.017, 0.012],
      [0.168, 0.013, 0.012],
    ])
    .mesh(s, "Lauf", p, f.stahl);
  new Form()
    .profil("z", [
      [0.142, 0.015, 0.018, 0.032],
      [0.161, 0.014, 0.018, 0.032],
    ])
    .mesh(s, "Kornsattel", p, f.stahl);
  new Form()
    .profil(
      "z",
      [
        [0.146, 0.0021, korn.y - korn.h / 2, korn.y + korn.h / 2 - 0.004],
        [0.151, 0.0021, korn.y - korn.h / 2, korn.y + korn.h / 2],
        [0.158, 0.0018, korn.y - korn.h / 2, korn.y + korn.h / 2],
      ],
      0.2,
    )
    .mesh(s, "Korn", p, f.korn);
  // Die Schalen liegen im bestehenden geneigten Griff-Drehpunkt.
  new Form()
    .profil(
      "y",
      [
        [-0.162, 0.023, -0.026, 0.027],
        [-0.15, 0.032, -0.035, 0.034],
        [-0.102, 0.031, -0.034, 0.036],
        [-0.06, 0.029, -0.033, 0.035],
        [-0.018, 0.027, -0.033, 0.032],
        [0.002, 0.023, -0.028, 0.028],
      ],
      0.45,
    )
    .mesh(s, "Griffstück", heft, f.dunkel);
  const schalen = new Form();
  for (const x of [-0.028, 0.028])
    schalen.profil(
      "y",
      [
        [-0.146, 0.004, -0.027, 0.023],
        [-0.136, 0.008, -0.03, 0.027],
        [-0.09, 0.009, -0.03, 0.029],
        [-0.052, 0.008, -0.029, 0.028],
        [-0.026, 0.004, -0.025, 0.025],
      ],
      0.42,
      x,
    );
  schalen.mesh(s, "Griffschalen", heft, f.holz);
  const schrauben = new Form();
  for (const x of [-0.038, 0.036])
    for (const y of [-0.124, -0.045])
      schrauben.rund(
        "x",
        [
          [x, 0.006, 0],
          [x + 0.002, 0.006, 0],
        ],
        8,
        y,
      );
  schrauben.mesh(s, "Griffschrauben", heft, f.kante);
  buegel(s, p, f.dunkel, -0.061, -0.006, 0.032, 0.04);
  bogen(
    s,
    "Abzug",
    p,
    f.stahl,
    [
      [0, -0.029, 0.009],
      [0, -0.042, -0.005],
      [0, -0.061, -0.008],
      [0, -0.073, -0.002],
    ],
    0.004,
  );
}

export function dolchForm(s: Szene, p: Node, f: Farben) {
  new Form()
    .rund("y", [
      [0.22, 0.012, 0],
      [0.23, 0.022, 0],
      [0.245, 0.025, 0],
      [0.253, 0.023, 0],
    ])
    .mesh(s, "Knauf", p, f.dunkel);
  new Form()
    .profil(
      "y",
      [
        [0.249, 0.021, -0.014, 0.014],
        [0.27, 0.023, -0.016, 0.016],
        [0.304, 0.027, -0.018, 0.018],
        [0.34, 0.024, -0.016, 0.016],
        [0.363, 0.022, -0.014, 0.014],
        [0.373, 0.024, -0.015, 0.015],
      ],
      0.55,
    )
    .mesh(s, "Holzgriff", p, f.holz);
  const niete = new Form();
  for (const x of [-0.027, 0.025])
    for (const y of [0.283, 0.346])
      niete.rund(
        "x",
        [
          [x, 0.0055, 0],
          [x + 0.002, 0.0055, 0],
        ],
        8,
        y,
      );
  niete.mesh(s, "Griffniete", p, f.stahl);
  new Form()
    .profil(
      "y",
      [
        [0.372, 0.055, -0.012, 0.012],
        [0.377, 0.061, -0.015, 0.015],
        [0.386, 0.058, -0.014, 0.014],
      ],
      0.48,
    )
    .mesh(s, "Parierstange", p, f.dunkel);
  // Echte diamantförmige Klinge, beide Schneiden laufen in dieselbe Spitze.
  const schnitte = [
    [0.386, 0.027, 0.008],
    [0.44, 0.028, 0.008],
    [0.51, 0.026, 0.007],
    [0.558, 0.021, 0.006],
    [0.602, 0.011, 0.003],
    [0.64, 0.0006, 0.0006],
  ] as const;
  new Form()
    .ringe(
      schnitte.map(([y, w, t]) =>
        profilring("y", y, [
          [0, -t],
          [w, 0],
          [0, t],
          [-w, 0],
        ]),
      ),
      0.18,
    )
    .mesh(s, "Klinge", p, f.kante);
}

function spatenStiel(s: Szene, p: Node, f: Farben) {
  new Form()
    .rund(
      "y",
      [
        [0.005, 0.013, 0],
        [0.014, 0.028, 0],
        [0.036, 0.032, 0],
        [0.055, 0.024, 0],
        [0.075, 0.017, 0],
        [0.17, 0.018, 0],
        [0.29, 0.019, 0],
        [0.36, 0.018, 0],
      ],
      12,
    )
    .mesh(s, "Stiel", p, f.holz);
  new Form()
    .rund(
      "y",
      [
        [0.286, 0.021, 0],
        [0.294, 0.025, 0],
        [0.35, 0.025, 0],
        [0.378, 0.021, 0],
        [0.401, 0.019, 0],
      ],
      12,
    )
    .mesh(s, "Zwinge", p, f.stahl);
}

export function spatenForm(s: Szene, p: Node, f: Farben) {
  spatenStiel(s, p, f);
  // Ein gewölbtes Stahlblatt mit runden Schultern und nahezu gerader
  // Schneide, entsprechend der Vorlage; kein aufgesetzter Zylinder.
  const blatt = [
    [0.37, 0.019, 0.006],
    [0.395, 0.027, 0.009],
    [0.412, 0.067, 0.012],
    [0.426, 0.089, 0.013],
    [0.451, 0.095, 0.013],
    [0.585, 0.094, 0.009],
    [0.606, 0.089, 0.006],
    [0.615, 0.078, 0.002],
  ] as const;
  new Form()
    .ringe(
      blatt.map(([y, w, t]) =>
        profilring("y", y, [
          [-w, -0.006],
          [-w * 0.57, -t - 0.004],
          [0, -t - 0.006],
          [w * 0.57, -t - 0.004],
          [w, -0.006],
          [w, 0.001],
          [w * 0.57, -t + 0.002],
          [0, -t + 0.003],
          [-w * 0.57, -t + 0.002],
          [-w, 0.001],
        ]),
      ),
      0.16,
    )
    .mesh(s, "Blatt", p, f.stahl);
  spatenBeschlag(s, p, f);
}

function spatenBeschlag(s: Szene, p: Node, f: Farben) {
  new Form()
    .profil(
      "y",
      [
        [0.382, 0.014, -0.014, 0.003],
        [0.421, 0.013, -0.024, -0.002],
        [0.462, 0.011, -0.023, -0.003],
        [0.52, 0.005, -0.018, -0.003],
        [0.551, 0.001, -0.014, -0.004],
      ],
      0.45,
    )
    .mesh(s, "Rippe", p, f.dunkel);
  const niete = new Form();
  for (const y of [0.325, 0.367])
    niete.rund(
      "z",
      [
        [0.021, 0.006, y],
        [0.025, 0.006, y],
      ],
      10,
    );
  niete.mesh(s, "Niet", p, f.kante);
}

/** HL-72: gewölbtes Stahlblatt mit eigener, nahtlos anschließender Fase. */
export function scharfspatenForm(s: Szene, p: Node, f: Farben) {
  spatenStiel(s, p, f);
  spatenBeschlag(s, p, f);
  const blatt = [
    [0.37, 0.019, 0.003],
    [0.395, 0.029, 0.007],
    [0.412, 0.075, 0.012],
    [0.435, 0.101, 0.013],
    [0.47, 0.105, 0.012],
    [0.56, 0.104, 0.01],
    [0.605, 0.094, 0.008],
    [0.632, 0.063, 0.004],
    [0.646, 0.032, 0.002],
    [0.652, 0.008, 0.001],
  ] as const;
  const ringe = blatt.map(([y, w, t]) => {
    const fase = Math.min(0.013, w * 0.32);
    // Acht Eckpunkte: beide gewölbten Flächen und die dünnen Außenkanten.
    // Blatt und Schneide nutzen dieselben Ringe, aber nie dieselben Dreiecke.
    return profilring("y", y, [
      [-w, -0.003],
      [-w + fase, -0.004 - t * 0.35],
      [0, -t - 0.006],
      [w - fase, -0.004 - t * 0.35],
      [w, -0.003],
      [w - fase, -0.002 + t * 0.25],
      [0, -t + 0.003],
      [-w + fase, -0.002 + t * 0.25],
    ]);
  });
  new Form()
    .ringe(ringe, 0.15, { segmente: [1, 2, 5, 6], ende: false })
    .mesh(s, "Blatt", p, f.stahl);
  new Form()
    .ringe(ringe, 0.1, { segmente: [0, 3, 4, 7], anfang: false })
    .mesh(s, "Schneide", p, f.kante);
}

/** HL-72: gedrechseltes Holz mit facettiertem Kopf und matten Eisenbeschlägen. */
export function keulenForm(s: Szene, p: Node, f: Farben) {
  new Form()
    .rund("y", [
      [0.005, 0.02, 0],
      [0.014, 0.027, 0],
      [0.034, 0.029, 0],
      [0.05, 0.021, 0],
      [0.064, 0.019, 0],
      [0.077, 0.023, 0],
      [0.093, 0.022, 0],
      [0.126, 0.021, 0],
      [0.165, 0.021, 0],
      [0.188, 0.023, 0],
      [0.203, 0.019, 0],
      [0.29, 0.018, 0],
      [0.34, 0.023, 0],
      [0.376, 0.027, 0],
      [0.4, 0.033, 0],
    ])
    .mesh(s, "Keulenstiel", p, f.holz);
  // Der angesetzte, unregelmäßig gedrechselte Kopf geht unter dem
  // unteren Eisenbeschlag in den Stiel über.
  new Form()
    .rund("y", [
      [0.397, 0.031, 0],
      [0.415, 0.042, 0],
      [0.436, 0.048, 0],
      [0.46, 0.05, 0],
      [0.493, 0.051, 0],
      [0.534, 0.052, 0],
      [0.565, 0.051, 0],
      [0.588, 0.045, 0],
      [0.602, 0.03, 0],
    ])
    .mesh(s, "Keulenkopf", p, f.holz);
  const ringe = new Form();
  // Die Bänder folgen dem Profil statt mit freischwebenden Rändern davor
  // zu liegen. Gekantetes, dunkles Eisen lässt die Holzflächen frei.
  for (const [y, radius] of [
    [0.398, 0.034],
    [0.443, 0.05],
    [0.55, 0.052],
  ] as const)
    ringe.rund("y", [
      [y, radius, 0],
      [y + 0.003, radius + 0.004, 0],
      [y + 0.016, radius + 0.004, 0],
      [y + 0.019, radius, 0],
    ]);
  ringe.mesh(s, "Eisenring", p, f.dunkel);
  new Form()
    .rund("y", [
      [0.005, 0.02, 0],
      [0.009, 0.024, 0],
      [0.016, 0.028, 0],
      [0.025, 0.029, 0],
    ])
    .mesh(s, "Endkappe", p, f.dunkel);

  // Kurze facettierte Nägel, versetzt rings um den Kopf. Die Achse jedes
  // Profils verläuft radial vom Holz nach außen (nicht entlang des Stiels).
  const naegel = new Form();
  for (let reihe = 0; reihe < 2; reihe++) {
    for (let n = 0; n < 4; n++) {
      const winkel = (n * Math.PI) / 2 + reihe * 0.25;
      const y = 0.48 + reihe * 0.045 + ((n % 3) - 1) * 0.005;
      naegel.ringe(
        [
          [0.046, 0.006],
          [0.057, 0.006],
          [0.071, 0.002],
        ].map(([abstand, r]) =>
          Array.from({ length: 6 }, (_, j): Punkt => {
            const w = (j * Math.PI * 2) / 6;
            const quer = r! * Math.sin(w);
            return [
              abstand! * Math.cos(winkel) - quer * Math.sin(winkel),
              y + r! * Math.cos(w),
              abstand! * Math.sin(winkel) + quer * Math.cos(winkel),
            ];
          }),
        ),
        0.16,
      );
    }
  }
  naegel.mesh(s, "Nagel", p, f.kante);
}

// Bewegliche Teile benutzen genau die vorhandenen Knoten aus waffenmodelle.ts.
// Beim Drehen/Schieben bewegen sich also alle Facetten gemeinsam.
export function kammerForm(s: Szene, p: Node, f: Farben) {
  new Form()
    .rund("z", [
      [-0.105, 0.019, 0],
      [-0.098, 0.023, 0],
      [-0.072, 0.023, 0],
      [-0.06, 0.018, 0],
      [0.071, 0.018, 0],
      [0.083, 0.022, 0],
      [0.105, 0.021, 0],
    ])
    .mesh(s, "Verschluss", p, f.kante);
  bogen(
    s,
    "Kammerstängel",
    p,
    f.stahl,
    [
      [0.014, 0, -0.069],
      [0.044, -0.002, -0.069],
      [0.071, -0.014, -0.069],
      [0.091, -0.025, -0.069],
    ],
    0.007,
  );
  const knauf = MeshBuilder.CreateSphere(
    "Knauf",
    { diameter: 0.034, segments: 6 },
    s.scene,
  );
  knauf.position.set(0.091, -0.025, -0.069);
  einordnen(s, knauf, p, f.stahl);
}

export function knieForm(s: Szene, p: Node, f: Farben) {
  // Schlanke Gelenkbrücke mit abgestuften Flanken und rundem Bolzen.
  new Form()
    .profil(
      "z",
      [
        [-0.122, 0.017, -0.008, 0.01],
        [-0.106, 0.02, -0.012, 0.013],
        [-0.08, 0.021, -0.012, 0.014],
        [-0.06, 0.018, -0.012, 0.011],
        [-0.018, 0.017, -0.01, 0.01],
        [0.001, 0.018, -0.01, 0.009],
      ],
      0.45,
    )
    .mesh(s, "Gelenk", p, f.stahl);
  // Gesamtoberkante wie bisher unterhalb der Visierlinie.
  new Form()
    .rund(
      "x",
      [
        [-0.04, 0.014, -0.081],
        [-0.036, 0.019, -0.081],
        [-0.03, 0.019, -0.081],
        [-0.025, 0.016, -0.081],
        [0.025, 0.016, -0.081],
        [0.03, 0.019, -0.081],
        [0.036, 0.019, -0.081],
        [0.04, 0.014, -0.081],
      ],
      12,
    )
    .mesh(s, "Gelenkbolzen", p, f.dunkel);
}

export function magazinForm(s: Szene, p: Node, f: Farben) {
  const m = new Form()
    .profil(
      "y",
      [
        [-0.064, 0.023, -0.026, 0.026],
        [-0.06, 0.027, -0.029, 0.029],
        [0.059, 0.027, -0.029, 0.029],
        [0.064, 0.024, -0.027, 0.027],
      ],
      0.35,
    )
    .mesh(s, "Magazin", p, f.dunkel);
  m.position.y = -0.1;
  new Form()
    .profil(
      "y",
      [
        [-0.073, 0.028, -0.033, 0.033],
        [-0.069, 0.036, -0.039, 0.039],
        [-0.061, 0.035, -0.037, 0.037],
        [-0.055, 0.028, -0.031, 0.031],
      ],
      0.45,
    )
    .mesh(s, "Magazinboden", m, f.stahl);
  return m;
}

/** Kleine kachelbare Abrieb-/Holzmaserung im GPU-Speicher. Keine Datei,
 * kein Zufall pro Frame und dieselbe Textur für alle Holzteile bzw. Stahlteile. */
export function waffenOberflaeche(scene: Scene, art: "holz" | "stahl") {
  const n = 128;
  const rgba = new Uint8Array(n * n * 4);
  const rauschen = (x: number, y: number) => {
    const z = Math.imul(x & 127, 374761393) + Math.imul(y & 127, 668265263);
    const h = Math.imul(z ^ (z >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = (x / n) * 2 * Math.PI,
        v = (y / n) * 2 * Math.PI;
      const k = rauschen(x, y);
      const maserung = Math.sin(
        29 * u + 1.4 * Math.sin(2 * v + 3 * u) + 0.7 * Math.sin(5 * u - v),
      );
      const f =
        art === "holz"
          ? 0.84 +
            0.065 * maserung +
            0.04 * Math.sin(11 * u + 0.4 * Math.sin(v)) +
            0.065 * k
          : 0.82 +
            0.05 * Math.sin(7 * u + 3 * v) * Math.sin(9 * v - 4 * u) +
            0.09 * k +
            0.035 * Math.sin(41 * v + 2 * u);
      const i = (y * n + x) * 4;
      rgba[i] = Math.round(255 * f);
      rgba[i + 1] = Math.round(rgba[i]! * (art === "stahl" ? 0.985 : 1));
      rgba[i + 2] = Math.round(rgba[i]! * (art === "stahl" ? 0.96 : 0.97));
      rgba[i + 3] = 255;
    }
  const t = RawTexture.CreateRGBATexture(
    rgba,
    n,
    n,
    scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
  );
  t.name = art === "holz" ? "Waffenholz – Maserung" : "Waffenstahl – Abrieb";
  t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE;
  return t;
}

/**
 * HL-71, Platzhalter: das Enfeld-Kurzgewehr auf dem Gewehrmodell – der
 * Holzschaft reicht bis zur stumpfen Stahlnase, dazu das tiefe Magazin für
 * zehn Schuss. Bleibt unter der Sichtlinie.
 */
/** HL-71b: eigene Silhouetten statt gestreckter M98-Geometrie. Beide
 * benutzen dieselbe Höhe der sichtbaren Kornkante und denselben Ladepunkt. */
export function kurzgewehrForm(
  s: Szene,
  p: Node,
  f: Farben,
  korn: { y: number; h: number },
  art: "enfeld" | "karabiner",
) {
  const enfeld = art === "enfeld";
  const name = enfeld ? "Enfeld" : "Karabiner";
  const schaft: readonly Schnitt[] = enfeld
    ? [
        [-0.57, 0.036, -0.145, -0.047],
        [-0.55, 0.041, -0.151, -0.039],
        [-0.43, 0.04, -0.125, -0.031],
        [-0.355, 0.028, -0.09, -0.036],
        [-0.31, 0.024, -0.068, -0.028],
        [-0.255, 0.034, -0.063, 0.003],
        [-0.16, 0.036, -0.063, 0.005],
        [-0.06, 0.032, -0.057, 0.005],
        [0.09, 0.029, -0.047, 0.011],
        [0.25, 0.025, -0.039, 0.011],
        [0.333, 0.024, -0.037, 0.01],
      ]
    : [
        [-0.535, 0.031, -0.14, -0.05],
        [-0.52, 0.039, -0.147, -0.044],
        [-0.415, 0.04, -0.127, -0.032],
        [-0.365, 0.035, -0.112, -0.035],
        [-0.31, 0.026, -0.081, -0.031],
        [-0.25, 0.036, -0.064, 0.002],
        [-0.17, 0.035, -0.059, 0.004],
        [-0.06, 0.032, -0.051, 0.004],
        [0.1, 0.026, -0.042, 0.007],
        [0.24, 0.021, -0.035, 0.006],
        [0.262, 0.018, -0.031, 0.005],
      ];
  new Form()
    .profil("z", schaft, 0.43)
    .mesh(s, name + "-Schaftprofil", p, f.holz);
  const ende = schaft[0]![0];
  const endeU = schaft[0]![2],
    endeO = schaft[0]![3];
  new Form()
    .profil("z", [
      [ende - 0.008, 0.032, endeU + 0.005, endeO - 0.005],
      [ende - 0.003, 0.037, endeU, endeO],
      [ende + 0.006, 0.037, endeU, endeO],
    ])
    .mesh(s, name + "-Kolbenkappe", p, enfeld ? f.messing : f.dunkel);
  const muendung = enfeld ? 0.378 : 0.336;
  new Form()
    .rund("z", [
      [-0.08, 0.021, 0.009],
      [-0.024, 0.021, 0.009],
      [0.02, 0.017, 0.009],
      [0.24, 0.014, 0.009],
      [muendung - 0.01, 0.012, 0.009],
      [muendung, 0.01, 0.009],
    ])
    .mesh(s, name + "-Lauf", p, f.stahl);
  // Enfeld: fast bis an die Mündung reichender oberer Holzschutz;
  // Karabiner: kurzer, rundlich auslaufender Handschutz und freier Lauf.
  const handEnde = enfeld ? 0.323 : 0.235;
  new Form()
    .profil(
      "z",
      [
        [0.048, 0.023, 0.003, 0.023],
        [0.061, 0.027, 0.002, 0.026],
        [handEnde - 0.025, 0.022, 0.003, 0.025],
        [handEnde, 0.019, 0.004, 0.021],
      ],
      0.5,
    )
    .mesh(s, name + "-Handschutz", p, f.holz);
  const metall = new Form()
    .profil("z", [
      [-0.27, 0.022, -0.026, 0.028],
      [-0.25, 0.027, -0.031, 0.035],
      [-0.205, 0.027, -0.031, 0.035],
      [-0.195, 0.021, -0.025, 0.027],
    ])
    .profil("z", [
      [-0.075, 0.023, -0.022, 0.029],
      [-0.058, 0.028, -0.029, 0.036],
      [-0.012, 0.027, -0.027, 0.036],
      [0.012, 0.021, -0.023, 0.028],
    ]);
  for (const z of enfeld ? [0.12, 0.28] : [0.08, 0.24]) {
    const w = z > 0.2 ? 0.026 : 0.032;
    metall.profil("z", [
      [z - 0.008, w - 0.002, -0.039, 0.028],
      [z - 0.003, w, -0.044, 0.031],
      [z + 0.009, w, -0.044, 0.031],
      [z + 0.012, w - 0.002, -0.038, 0.028],
    ]);
  }
  metall.mesh(s, name + "-Hülse und Ringe", p, f.stahl);
  if (enfeld) {
    new Form()
      .profil("z", [
        [-0.204, 0.019, -0.073, -0.034],
        [-0.194, 0.024, -0.115, -0.033],
        [-0.161, 0.025, -0.12, -0.032],
        [-0.103, 0.024, -0.113, -0.033],
        [-0.086, 0.022, -0.096, -0.033],
        [-0.074, 0.019, -0.059, -0.033],
      ])
      .mesh(s, "Enfeld-Magazinkasten", p, f.dunkel);
    new Form()
      .profil(
        "z",
        [
          [0.322, 0.024, -0.038, 0.03],
          [0.331, 0.028, -0.041, 0.031],
          [0.356, 0.026, -0.037, 0.031],
          [0.365, 0.021, -0.029, 0.025],
        ],
        0.35,
      )
      .mesh(s, "Enfeld-Nasenkappe", p, f.stahl);
    // Seitliche Kornschützer deutlich unter der freien Zielkante.
    const schutz = new Form();
    for (const x of [-0.017, 0.017])
      schutz.profil(
        "z",
        [
          [0.33, 0.004, 0.023, 0.033],
          [0.343, 0.004, 0.024, 0.05],
          [0.355, 0.003, 0.024, 0.039],
        ],
        0.2,
        x,
      );
    schutz.mesh(s, "Enfeld-Kornschutz", p, f.dunkel);
  } else {
    new Form()
      .profil("z", [
        [-0.23, 0.022, -0.065, -0.035],
        [-0.211, 0.024, -0.07, -0.035],
        [-0.095, 0.024, -0.066, -0.035],
        [-0.078, 0.019, -0.059, -0.034],
      ])
      .mesh(s, "Karabiner-Magazinboden", p, f.dunkel);
  }
  buegel(s, p, f.dunkel, -0.078, -0.229, 0.028, 0.034);
  bogen(
    s,
    "Abzug",
    p,
    f.stahl,
    [
      [0, -0.055, -0.214],
      [0, -0.069, -0.221],
      [0, -0.083, -0.219],
      [0, -0.087, -0.211],
    ],
    0.004,
  );
  const vorne = muendung - 0.028;
  new Form()
    .profil("z", [
      [vorne - 0.012, 0.015, 0.013, 0.025],
      [vorne, 0.013, 0.013, 0.025],
      [vorne + 0.01, 0.012, 0.013, 0.025],
    ])
    .mesh(s, name + "-Kornsattel", p, f.stahl);
  const halb = enfeld ? 0.0033 : 0.0032;
  new Form()
    .profil(
      "z",
      [
        [vorne - 0.005, halb, korn.y - korn.h / 2, korn.y + korn.h / 2 - 0.003],
        [vorne, halb, korn.y - korn.h / 2, korn.y + korn.h / 2],
        [
          vorne + 0.008,
          halb - 0.0004,
          korn.y - korn.h / 2,
          korn.y + korn.h / 2,
        ],
      ],
      0.2,
    )
    .mesh(s, "Korn", p, f.korn);
  for (const x of [-0.0125, 0.0125]) {
    new Form()
      .profil(
        "z",
        [
          [-0.028, 0.003, 0.037, 0.0575],
          [-0.016, 0.0025, 0.037, 0.0575],
        ],
        0.15,
        x,
      )
      .mesh(s, "Kimme", p, f.kante);
  }
}

/** HL-71b: Webbley mit Kipplauf, eigenem Griff und gegliedertem Stahlrahmen. */
export function revolverForm(
  s: Szene,
  p: Node,
  heft: Node,
  oberteil: Node,
  trommel: Node,
  f: Farben,
  korn: { y: number; h: number },
) {
  new Form()
    .profil(
      "z",
      [
        [-0.112, 0.014, -0.03, 0.024],
        [-0.095, 0.019, -0.04, 0.034],
        [-0.066, 0.019, -0.042, 0.036],
        [-0.06, 0.016, -0.04, 0.035],
      ],
      0.3,
    )
    .mesh(s, "Rahmenprofil", p, f.stahl);
  // Kippbarer Lauf samt Trommelbrücke, getrennt vom Griffrahmen.
  new Form()
    .profil("z", [
      [-0.062, 0.011, 0.026, 0.036],
      [0.036, 0.011, 0.026, 0.036],
    ])
    .profil("z", [
      [-0.062, 0.013, -0.042, -0.03],
      [0.036, 0.013, -0.042, -0.03],
    ])
    .profil(
      "z",
      [
        [0.03, 0.016, -0.04, 0.036],
        [0.05, 0.015, -0.026, 0.036],
        [0.166, 0.013, -0.006, 0.033],
        [0.17, 0.011, -0.003, 0.031],
      ],
      0.45,
    )
    .mesh(s, "Kipplaufprofil", oberteil, f.stahl);
  new Form()
    .rund("z", [
      [0.05, 0.017, 0.011],
      [0.153, 0.014, 0.011],
      [0.175, 0.013, 0.011],
      [0.18, 0.011, 0.011],
    ])
    .mesh(s, "Achtkantlauf", oberteil, f.stahl);
  const kammern = new Form().rund(
    "z",
    [
      [-0.056, 0.026, 0],
      [-0.052, 0.029, 0],
      [0.022, 0.029, 0],
      [0.028, 0.025, 0],
    ],
    12,
  );
  kammern.mesh(s, "Trommel", trommel, f.stahl);
  const rillen = new Form();
  for (let i = 0; i < 6; i++) {
    const w = (i * Math.PI) / 3;
    rillen.rund(
      "z",
      [
        [-0.043, 0.003, Math.sin(w) * 0.028],
        [0.007, 0.003, Math.sin(w) * 0.028],
      ],
      6,
      Math.cos(w) * 0.028,
    );
  }
  rillen.mesh(s, "Trommelrillen", trommel, f.dunkel);
  const huelsen = new Form();
  for (let i = 0; i < 6; i++) {
    const w = (i * Math.PI) / 3;
    huelsen.rund(
      "z",
      [
        [-0.059, 0.006, Math.sin(w) * 0.018],
        [-0.055, 0.006, Math.sin(w) * 0.018],
      ],
      8,
      Math.cos(w) * 0.018,
    );
  }
  huelsen.mesh(s, "Trommelpatronen", trommel, f.messing);
  new Form()
    .profil(
      "z",
      [
        [0.146, 0.0021, korn.y - korn.h / 2, korn.y + korn.h / 2 - 0.004],
        [0.151, 0.0021, korn.y - korn.h / 2, korn.y + korn.h / 2],
        [0.158, 0.0018, korn.y - korn.h / 2, korn.y + korn.h / 2],
      ],
      0.2,
    )
    .mesh(s, "Korn", oberteil, f.korn);
  for (const x of [-0.01, 0.01])
    new Form()
      .profil(
        "z",
        [
          [-0.1, 0.0025, 0.03, korn.y + korn.h / 2 + 0.002],
          [-0.09, 0.0025, 0.03, korn.y + korn.h / 2 + 0.002],
        ],
        0.15,
        x,
      )
      .mesh(s, "Kimme", p, f.kante);
  new Form()
    .profil(
      "y",
      [
        [-0.15, 0.024, -0.03, 0.03],
        [-0.138, 0.029, -0.036, 0.034],
        [-0.09, 0.026, -0.03, 0.03],
        [-0.04, 0.021, -0.025, 0.026],
        [-0.005, 0.018, -0.024, 0.026],
      ],
      0.5,
    )
    .mesh(s, "Griffschalen", heft, f.griff);
  const schrauben = new Form();
  for (const x of [-0.026, 0.026])
    schrauben.rund(
      "x",
      [
        [x - 0.001, 0.009, 0],
        [x + 0.001, 0.008, 0],
      ],
      8,
      -0.092,
    );
  schrauben.mesh(s, "Griffschrauben", heft, f.kante);
  new Form()
    .profil("z", [
      [-0.081, 0.021, 0.012, 0.027],
      [-0.07, 0.023, 0.013, 0.032],
      [-0.053, 0.023, 0.01, 0.03],
    ])
    .mesh(s, "Kippverschluss", p, f.kante);
  buegel(s, p, f.dunkel, -0.062, -0.026, 0.028, 0.034);
  bogen(
    s,
    "Abzug",
    p,
    f.stahl,
    [
      [0, -0.04, -0.018],
      [0, -0.055, -0.028],
      [0, -0.072, -0.024],
    ],
    0.004,
  );
}

/** Hahn des Revolvers, im eigenen Drehpunkt (HL-71b). */
export function hahnForm(s: Szene, p: Node, f: Farben) {
  new Form()
    .profil("y", [
      [-0.01, 0.007, -0.008, 0.008],
      [0.02, 0.006, -0.004, 0.009],
      [0.03, 0.008, 0.002, 0.02],
      [0.034, 0.007, 0.006, 0.02],
    ])
    .mesh(s, "Hahn", p, f.dunkel);
}

// HL-94: Der gerippte Holzgriff gleitet unter dem Lauf, der Schaft bleibt fest.
export function flintenForm(
  s: Szene,
  p: Node,
  griff: Node,
  f: Farben,
  kornOben: number,
) {
  new Form()
    .profil(
      "z",
      [
        [-0.635, 0.039, -0.177, -0.046],
        [-0.61, 0.043, -0.176, -0.04],
        [-0.48, 0.038, -0.131, -0.029],
        [-0.39, 0.031, -0.112, -0.034],
        [-0.344, 0.027, -0.105, -0.038],
        [-0.308, 0.028, -0.081, -0.02],
        [-0.261, 0.035, -0.054, 0.009],
      ],
      0.48,
    )
    .mesh(s, "M97-Nussbaumschaft", p, f.holz);
  new Form()
    .profil("z", [
      [-0.646, 0.04, -0.177, -0.046],
      [-0.633, 0.04, -0.177, -0.046],
    ])
    .mesh(s, "M97-Schaftkappe", p, f.dunkel);
  const metall = new Form().profil(
    "z",
    [
      [-0.27, 0.035, -0.056, 0.01],
      [-0.214, 0.038, -0.057, 0.032],
      [-0.035, 0.035, -0.053, 0.032],
      [-0.014, 0.031, -0.05, 0.026],
    ],
    0.42,
  );
  metall.rund(
    "z",
    [
      [-0.02, 0.024, 0.004],
      [0.033, 0.023, 0.004],
      [0.399, 0.019, 0.004],
      [0.41, 0.019, 0.004],
    ],
    16,
  );
  metall.rund("z", [
    [-0.02, 0.019, -0.036],
    [0.296, 0.018, -0.036],
    [0.305, 0.016, -0.036],
  ]);
  metall.profil(
    "z",
    [
      [0.267, 0.022, -0.054, 0.024],
      [0.281, 0.022, -0.054, 0.024],
    ],
    0.55,
  );
  metall.mesh(s, "M97-Lauf und Magazinrohr", p, f.stahl);
  new Form()
    .rund(
      "z",
      [
        [0.4101, 0.015, 0.004],
        [0.411, 0.015, 0.004],
      ],
      16,
    )
    .mesh(s, "M97-Mündung", p, f.dunkel);
  new Form()
    .profil("z", [
      [0.381, 0.005, 0.021, kornOben - 0.01],
      [0.391, 0.004, 0.021, kornOben],
      [0.397, 0.004, 0.021, kornOben - 0.003],
    ])
    .mesh(s, "Korn", p, f.korn);
  new Form()
    .profil("z", [
      [-0.249, 0.01, 0.012, 0.031],
      [-0.231, 0.01, 0.012, 0.046],
      [-0.21, 0.009, 0.017, 0.041],
    ])
    .mesh(s, "M97-Hahn", p, f.kante);
  new Form()
    .profil(
      "z",
      [
        [-0.178, 0.002, -0.009, 0.019],
        [-0.07, 0.002, -0.009, 0.019],
      ],
      0.25,
      0.037,
    )
    .mesh(s, "M97-Fenster", p, f.dunkel);
  const rippen = new Form();
  for (let i = 0; i < 10; i++) {
    const z = 0.079 + i * 0.017;
    rippen.rund("z", [
      [z, 0.032, -0.041],
      [z + 0.003, 0.036, -0.041],
      [z + 0.014, 0.036, -0.041],
      [z + 0.017, 0.032, -0.041],
    ]);
  }
  rippen.mesh(s, "M97-Rippen", griff, f.holz);
  new Form()
    .profil(
      "z",
      [
        [-0.121, 0.004, -0.043, -0.025],
        [0.118, 0.004, -0.043, -0.025],
      ],
      0.25,
      -0.029,
    )
    .mesh(s, "M97-Schubstange", griff, f.kante);
  buegel(s, p, f.dunkel, -0.078, -0.229, 0.028, 0.034);
  bogen(
    s,
    "M97-Abzug",
    p,
    f.stahl,
    [
      [0, -0.055, -0.214],
      [0, -0.079, -0.228],
      [0, -0.089, -0.213],
    ],
    0.004,
  );
}
