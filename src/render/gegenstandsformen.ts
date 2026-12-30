// HL-66: Bauteile für Gegenstände im Graben, im Stil der Waffenformen
// (HL-61): facettierte Körper mit gebrochenen, etwas helleren Kanten. Alle
// Teile eines Gegenstands landen je Oberfläche (Holz, Tuch, Metall, Glut) in
// einem Vertex-Puffer; die Farbe steckt im Vertex, das Material ist geteilt.
import { Matrix, Mesh, Vector3, VertexData, type Scene } from "@babylonjs/core";

/** `tuch` ist alles Glatte ohne Gewebe (Leder, Haut, Seil), `stoff` Gewebe. */
export type Oberflaechenart =
  "holz" | "tuch" | "stoff" | "fell" | "metall" | "glut" | "glas";
export type Punkt = readonly [number, number, number];
/** Punkt einer Röhre: Ort, halbe Breite und (sonst gleich) halbe Höhe. */
export type Rohrpunkt = readonly [
  x: number,
  y: number,
  z: number,
  breit: number,
  hoch?: number,
];
type Rgb = readonly [number, number, number];
type Lage = {
  x?: number;
  y?: number;
  z?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  /** Maßstab. */
  s?: number;
};

/**
 * Mittlere Farbe der Textur je Oberfläche: Die Bauteilfarbe wird dadurch
 * geteilt, damit die Farbe im Bild stimmt und nur die Struktur übrig bleibt.
 */
const TEXTUR_MITTEL: Record<Oberflaechenart, Rgb> = {
  holz: [0.314, 0.282, 0.237],
  tuch: [0.865, 0.85, 0.83],
  stoff: [0.785, 0.785, 0.785],
  fell: [0.785, 0.785, 0.785],
  metall: [0.865, 0.85, 0.83],
  glut: [1, 1, 1],
  glas: [1, 1, 1],
};
/** Texturgröße in Metern je Kachel. */
const KACHEL: Record<Oberflaechenart, number> = {
  holz: 0.55,
  tuch: 0.5,
  stoff: 0.35,
  fell: 0.6,
  metall: 0.4,
  glut: 1,
  glas: 1,
};
/** Bis zu diesem Winkel (Kosinus) werden Flächen weich verbunden. */
const WEICH: Record<Oberflaechenart, number> = {
  holz: 0.82,
  tuch: 0.45,
  stoff: 0.45,
  fell: 0.45,
  metall: 0.8,
  glut: 0.3,
  glas: 0.3,
};

function rgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
/** Feste Streuung 0…1 für Farbnuancen; kein Zufall im Renderer. */
export function streu(n: number): number {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
}

class Puffer {
  p: number[] = [];
  c: number[] = [];
  uv: number[] = [];
}

export class Bau {
  private puffer = new Map<Oberflaechenart, Puffer>();
  private lage = Matrix.Identity();
  private nr = 0;

  /** Alles in `inhalt` relativ zu dieser Lage bauen. */
  an(l: Lage, inhalt: () => void): this {
    const vorher = this.lage;
    const s = l.s ?? 1;
    this.lage = Matrix.Scaling(s, s, s)
      .multiply(Matrix.RotationYawPitchRoll(l.ry ?? 0, l.rx ?? 0, l.rz ?? 0))
      .multiply(Matrix.Translation(l.x ?? 0, l.y ?? 0, l.z ?? 0))
      .multiply(vorher);
    inhalt();
    this.lage = vorher;
    return this;
  }

  private dreieck(
    art: Oberflaechenart,
    ecken: readonly Punkt[],
    farben: readonly Rgb[],
    uv: readonly (readonly [number, number])[],
  ) {
    let q = this.puffer.get(art);
    if (!q) this.puffer.set(art, (q = new Puffer()));
    // Außen herum im Uhrzeigersinn (linkshändiges Koordinatensystem).
    for (const k of [0, 2, 1]) {
      const e = ecken[k]!;
      const w = Vector3.TransformCoordinates(new Vector3(...e), this.lage);
      q.p.push(w.x, w.y, w.z);
      const m = TEXTUR_MITTEL[art];
      const f = farben[k]!;
      q.c.push(f[0] / m[0], f[1] / m[1], f[2] / m[2], 1);
      q.uv.push(uv[k]![0], uv[k]![1]);
    }
  }

  /** Viereck a-b-c-d mit Farbe je Ecke. */
  private viereck(
    art: Oberflaechenart,
    [a, b, c, d]: readonly [Punkt, Punkt, Punkt, Punkt],
    [fa, fb, fc, fd]: readonly [Rgb, Rgb, Rgb, Rgb],
    [u0, v0, u1, v1]: readonly [number, number, number, number],
  ) {
    this.dreieck(
      art,
      [a, b, c],
      [fa, fb, fc],
      [
        [u0, v0],
        [u1, v0],
        [u1, v1],
      ],
    );
    this.dreieck(
      art,
      [a, c, d],
      [fa, fc, fd],
      [
        [u0, v0],
        [u1, v1],
        [u0, v1],
      ],
    );
  }

  /** Verbindet Ringe gleicher Punktzahl, mit Kappen an beiden Enden. */
  private ringe(
    art: Oberflaechenart,
    r: readonly (readonly Punkt[])[],
    farbe: (ring: number, seite: number) => Rgb,
    kappen = true,
  ) {
    const n = r[0]!.length;
    const kachel = KACHEL[art];
    const saat = streu(++this.nr);
    const umfang = [saat];
    const breit = r[Math.floor(r.length / 2)]!;
    for (let k = 0; k < n; k++) {
      const a = breit[k]!,
        b = breit[(k + 1) % n]!;
      umfang.push(
        umfang[k]! + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / kachel,
      );
    }
    let v0 = saat * 3;
    for (let j = 0; j + 1 < r.length; j++) {
      const a = r[j]!,
        b = r[j + 1]!;
      const v1 =
        v0 +
        Math.hypot(
          a[0]![0] - b[0]![0],
          a[0]![1] - b[0]![1],
          a[0]![2] - b[0]![2],
        ) /
          kachel;
      for (let k = 0; k < n; k++) {
        const l = (k + 1) % n;
        const f0 = farbe(j, k),
          f1 = farbe(j + 1, k);
        this.viereck(
          art,
          [a[k]!, a[l]!, b[l]!, b[k]!],
          [f0, f0, f1, f1],
          [umfang[k]!, v0, umfang[k + 1]!, v1],
        );
      }
      v0 = v1;
    }
    if (!kappen) return;
    const uv = [0, 1, 2].map(
      (k) => [saat + (k % 2) * 0.1, saat + (k >> 1) * 0.1] as const,
    );
    for (const [ring, j, vorn] of [
      [r[0]!, 0, false],
      [r[r.length - 1]!, r.length - 1, true],
    ] as const) {
      const f = farbe(j, 0).map((w) => w * 0.88) as unknown as Rgb;
      for (let k = 1; k < n - 1; k++)
        this.dreieck(
          art,
          vorn
            ? [ring[0]!, ring[k]!, ring[k + 1]!]
            : [ring[0]!, ring[k + 1]!, ring[k]!],
          [f, f, f],
          uv,
        );
    }
  }

  /** Brett, Leiste, Blech: Quader mit gebrochenen, helleren Längskanten. */
  brett(
    art: Oberflaechenart,
    farbe: string,
    [cx, cy, cz]: Punkt,
    [sx, sy, sz]: Punkt,
    fase = Math.min(0.007, Math.min(sx, sy, sz) * 0.3),
  ): this {
    const f = rgb(farbe);
    const ton = 0.88 + 0.2 * streu(this.nr + 1);
    const achse = sx >= sy && sx >= sz ? 0 : sy >= sz ? 1 : 2;
    // Querschnitt so gelegt, dass die Außenseite nach außen zeigt.
    const [w, h, l] =
      achse === 0 ? [sy, sz, sx] : achse === 1 ? [sx, sz, sy] : [sx, sy, sz];
    const a = w / 2,
      o = h / 2,
      c = fase;
    const profil = [
      [-a + c, -o],
      [a - c, -o],
      [a, -o + c],
      [a, o - c],
      [a - c, o],
      [-a + c, o],
      [-a, o - c],
      [-a, -o + c],
    ] as const;
    const ring = (t: number): Punkt[] =>
      profil.map(([x, y]) =>
        achse === 0
          ? [cx + t, cy + x, cz + y]
          : achse === 1
            ? [cx + x, cy + t, cz - y]
            : [cx + x, cy + y, cz + t],
      );
    this.ringe(art, [ring(-l / 2), ring(l / 2)], (_, k) => {
      const t = ton * (k % 2 === 1 ? 1.32 : 1);
      return [f[0] * t, f[1] * t, f[2] * t];
    });
    return this;
  }

  /** Drehkörper um eine Achse: Schnitte [Ort, Radius]. */
  rund(
    art: Oberflaechenart,
    farbe: string | ((ring: number, seite: number) => string),
    achse: "x" | "y" | "z",
    [cx, cy, cz]: Punkt,
    schnitte: readonly (readonly [number, number])[],
    seiten = 12,
    stauch = 1,
  ): this {
    const r = schnitte.map(([t, radius]) =>
      Array.from({ length: seiten }, (_, k): Punkt => {
        const w = (k * Math.PI * 2) / seiten;
        const x = Math.cos(w) * radius,
          y = Math.sin(w) * radius * stauch;
        return achse === "z"
          ? [cx + x, cy + y, cz + t]
          : achse === "y"
            ? [cx + x, cy + t, cz - y]
            : [cx + t, cy + x, cz + y];
      }),
    );
    this.ringe(art, r, (j, k) =>
      rgb(typeof farbe === "string" ? farbe : farbe(j, k)),
    );
    return this;
  }

  /** Röhre oder weicher Wulst entlang eines Wegs, Querschnitt je Punkt. */
  rohr(
    art: Oberflaechenart,
    farbe: string,
    weg: readonly Rohrpunkt[],
    seiten = 8,
    unruhe = 0.06,
  ): this {
    const f = rgb(farbe);
    const orte = weg.map(([x, y, z]) => new Vector3(x, y, z));
    const saat = this.nr;
    let hoch = Vector3.Up();
    const r = weg.map((p, i): Punkt[] => {
      const vor = orte[Math.min(i + 1, orte.length - 1)]!.subtract(
        orte[Math.max(0, i - 1)]!,
      ).normalize();
      if (i === 0 && Math.abs(vor.y) > 0.9) hoch = new Vector3(0, 0, 1);
      const rechts = Vector3.Cross(hoch, vor).normalize();
      hoch = Vector3.Cross(vor, rechts).normalize();
      return Array.from({ length: seiten }, (_, k): Punkt => {
        const w = (k * Math.PI * 2) / seiten;
        const a = Math.cos(w) * p[3],
          b = Math.sin(w) * (p[4] ?? p[3]);
        return [
          p[0] + rechts.x * a + hoch.x * b,
          p[1] + rechts.y * a + hoch.y * b,
          p[2] + rechts.z * a + hoch.z * b,
        ];
      });
    });
    this.ringe(art, r, (j, k) => {
      const t = 1 - unruhe + 2 * unruhe * streu(saat + j * 7 + k * 3);
      return [f[0] * t, f[1] * t, f[2] * t];
    });
    return this;
  }

  /**
   * Gewölbte Fläche (Fell, Zeltbahn): `ort(u, v)` für u, v in 0…1. Die
   * Oberseite zeigt nach oben, wenn u nach +x und v nach +z läuft.
   */
  flaeche(
    art: Oberflaechenart,
    nu: number,
    nv: number,
    ort: (u: number, v: number) => Punkt,
    farbe: (u: number, v: number) => string,
    beidseitig = false,
  ): this {
    const k = KACHEL[art];
    // Textur läuft entlang der Fläche mit, auch wo sie senkrecht hängt.
    const weg = [0];
    for (let j = 0; j < nv; j++) {
      const a = ort(0.5, j / nv),
        b = ort(0.5, (j + 1) / nv);
      weg.push(weg[j]! + Math.hypot(b[1] - a[1], b[2] - a[2]) / k);
    }
    for (let i = 0; i < nu; i++)
      for (let j = 0; j < nv; j++) {
        const [u0, u1, v0, v1] = [i / nu, (i + 1) / nu, j / nv, (j + 1) / nv];
        const e = [ort(u0, v0), ort(u1, v0), ort(u1, v1), ort(u0, v1)] as const;
        const f = [
          rgb(farbe(u0, v0)),
          rgb(farbe(u1, v0)),
          rgb(farbe(u1, v1)),
          rgb(farbe(u0, v1)),
        ] as const;
        const uv = [e[0][0] / k, weg[j]!, e[2][0] / k, weg[j + 1]!] as const;
        this.viereck(
          art,
          [e[3], e[2], e[1], e[0]],
          [f[3], f[2], f[1], f[0]],
          [uv[0], uv[3], uv[2], uv[1]],
        );
        if (beidseitig) this.viereck(art, e, f, uv);
      }
    return this;
  }

  /** Benutzte Oberflächen, in fester Reihenfolge des ersten Auftretens. */
  arten(): Oberflaechenart[] {
    return [...this.puffer.keys()];
  }

  /** Ein Mesh je Oberfläche; Namen `<name>_<art>`. */
  meshes(name: string, scene: Scene): { art: Oberflaechenart; mesh: Mesh }[] {
    return this.arten().map((art) => {
      const q = this.puffer.get(art)!;
      const mesh = new Mesh(`${name}_${art}`, scene);
      const v = new VertexData();
      v.positions = q.p;
      v.indices = q.p.map((_, i) => i).slice(0, q.p.length / 3);
      v.normals = weicheNormalen(q.p, WEICH[art]);
      v.colors = q.c;
      v.uvs = q.uv;
      v.applyToMesh(mesh);
      mesh.isPickable = false;
      return { art, mesh };
    });
  }
}

/** Flächennormalen, an flachen Kanten gemittelt, an scharfen getrennt. */
function weicheNormalen(p: readonly number[], grenze: number): number[] {
  const flach: number[] = [];
  VertexData.ComputeNormals(
    p as number[],
    p.map((_, i) => i).slice(0, p.length / 3),
    flach,
  );
  const orte = new Map<string, number[]>();
  const n = p.length / 3;
  const schluessel = (i: number) =>
    `${Math.round(p[i * 3]! * 5000)}|${Math.round(p[i * 3 + 1]! * 5000)}|${Math.round(p[i * 3 + 2]! * 5000)}`;
  for (let i = 0; i < n; i++) {
    const s = schluessel(i);
    const l = orte.get(s);
    if (l) l.push(i);
    else orte.set(s, [i]);
  }
  const aus = new Array<number>(p.length);
  for (const gruppe of orte.values())
    for (const i of gruppe) {
      const a = [flach[i * 3]!, flach[i * 3 + 1]!, flach[i * 3 + 2]!] as const;
      let x = 0,
        y = 0,
        z = 0;
      for (const j of gruppe) {
        const [bx, by, bz] = [
          flach[j * 3]!,
          flach[j * 3 + 1]!,
          flach[j * 3 + 2]!,
        ];
        if (a[0] * bx + a[1] * by + a[2] * bz < grenze) continue;
        x += bx;
        y += by;
        z += bz;
      }
      const l = Math.hypot(x, y, z) || 1;
      aus[i * 3] = x / l;
      aus[i * 3 + 1] = y / l;
      aus[i * 3 + 2] = z / l;
    }
  return aus;
}
