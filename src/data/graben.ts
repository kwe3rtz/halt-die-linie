// Der gebrochene Feuergraben (HL-50, Variante B) als Daten: offene Flächen,
// Nischen-Stücke und Brüstungen. Wände, Kollider, Feuertritt, Verbau, Laufrost,
// Sperren und die Nav-Knoten im Graben werden daraus abgeleitet – wer hier eine
// Zahl ändert oder eine Fläche ergänzt, muss nirgends sonst nachziehen. Dahinter
// der zweite Graben mit drei Verbindungen (HL-68, Variante C): zwei Rundwege.
//
// Achsen wie in `sektor.ts`: x West → Ost, z hinten → Feind.
import type { LevelBox } from "../sim/collision";
import type {
  NavKante,
  NavKnoten,
  TraverseDef,
  Vorderkante,
} from "../sim/sektor";
import {
  feuertrittTief,
  laufrost,
  sandsackKrone,
  stuetzrahmen,
  verkleidung,
  zerlegeFlaeche,
  BRUSTWEHR_OBERKANTE,
  FEUERTRITT_OBERKANTE,
  GRABEN_SOHLE,
  OBERFLAECHE,
  PARADOS_OBERKANTE,
  PARAPET_OBERKANTE,
  type Rechteck,
  type Verbau,
  type WandSegment,
} from "./module";

const f = (
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
): Rechteck => ({ minX, maxX, minZ, maxZ });

/** Hintere Wand der Nischen; davor (kleineres z) liegen nur die Durchgänge. */
const HINTERWAND_Z = 17.4;

/** Eine Feuernische: ein oder zwei Stücke, die verschieden weit vorspringen. */
interface Nische {
  /** Nav-Knoten in der Nische. */
  knoten: string;
  /** Nebeneinander, West → Ost; `maxZ` = Innenwand der Brustwehr. */
  stuecke: readonly Rechteck[];
  /** Mitte des 7 m breiten Brüstungs-Segments. */
  bruestungX: number;
  /** Innenwand am Segment (= `maxZ` des Stücks, in dem es liegt). */
  bruestungZ: number;
  /** Verbau der Brustwehr (HL-51): Daran erkennt man, wo man steht. */
  verbau: Verbau;
}

export const NISCHEN_FORM: readonly Nische[] = [
  {
    knoten: "front-fw",
    stuecke: [
      f(-32, -25, HINTERWAND_Z, 23.2),
      f(-25, -16.8, HINTERWAND_Z, 24.4),
    ],
    bruestungX: -20.9,
    bruestungZ: 24.4,
    verbau: "flechtwerk",
  },
  {
    knoten: "front-w",
    stuecke: [
      f(-12.2, -9.6, HINTERWAND_Z, 23.4),
      f(-9.6, -1.5, HINTERWAND_Z, 25.2),
    ],
    bruestungX: -5.5,
    bruestungZ: 25.2,
    verbau: "bohlen",
  },
  {
    knoten: "front-front",
    stuecke: [
      f(4, 11.6, HINTERWAND_Z, 23.6),
      f(11.6, 13.5, HINTERWAND_Z, 22.4),
    ],
    bruestungX: 7.8,
    bruestungZ: 23.6,
    verbau: "wellblech",
  },
  {
    knoten: "front-e",
    stuecke: [
      f(17.5, 25.5, HINTERWAND_Z, 24.8),
      f(25.5, 32, HINTERWAND_Z, 23.8),
    ],
    bruestungX: 21.5,
    bruestungZ: 24.8,
    verbau: "flechtwerk",
  },
];

/**
 * Die Durchgänge hinter den drei Traversen (West → Ost). Die übrigen Stücke des
 * Laufgangs aus dem Plan (z 17,4…20) liegen ganz in den Nischen.
 */
export const DURCHGAENGE: readonly Rechteck[] = [
  f(-20, -9, 15.2, HINTERWAND_Z),
  f(-5, 7, 15, HINTERWAND_Z),
  f(10.5, 20, 15.3, HINTERWAND_Z),
];

/**
 * Der hintere Graben (HL-68), West → Ost, zuletzt die beiden kurzen Stücke an den
 * Knicken. Die Stücke überlappen sich an den Knicken um eine Grabenbreite und
 * sind so versetzt, dass man auch hinten nie weiter als 25 m sieht.
 */
export const HINTERER_GRABEN: readonly Rechteck[] = [
  f(-24, -9.8, 10.2, 12.4),
  f(-12, 3.4, 7.2, 9.4),
  f(1.2, 12.6, 9.8, 12),
  f(10.4, 22.2, 8.4, 10.6),
  f(-12, -9.8, 9.4, 10.2),
  f(1.2, 3.4, 9.4, 9.8),
];

/** Die drei Verbindungen nach vorn (West, Mitte, Ost). */
export const VERBINDUNGEN: readonly Rechteck[] = [
  f(-24, -21.8, 12.4, HINTERWAND_Z),
  f(1.2, 3.4, 12, 15),
  f(20, 22.2, 10.6, HINTERWAND_Z),
];

/** Stummel zum nächsten Abschnitt (HL-08), hinten am hinteren Graben. */
export const STUMMEL: Rechteck = f(-5, -2.6, 2.2, 7.2);

const NISCHEN_STUECKE = NISCHEN_FORM.flatMap((n) => n.stuecke);
/** Alles, was offen ist. */
export const OFFEN: readonly Rechteck[] = [
  ...NISCHEN_STUECKE,
  ...DURCHGAENGE,
  ...VERBINDUNGEN,
  ...HINTERER_GRABEN,
  STUMMEL,
];

/** Die Erdblöcke zwischen den Nischen: so dick, wie die Lücke breit ist. */
export const TRAVERSEN: readonly Rechteck[] = NISCHEN_FORM.slice(1).map(
  (rechts, i) => {
    const l = NISCHEN_FORM[i]!.stuecke.at(-1)!;
    const r = rechts.stuecke[0]!;
    return f(l.maxX, r.minX, HINTERWAND_Z, Math.min(l.maxZ, r.maxZ));
  },
);

/** Brustwehr-Dicke: Der Spaten reicht hinüber (HL-06). */
export const BRUSTWEHR_DICKE = 1.2;
/** Bis hierher reicht der Rücken hinter dem Graben. */
const RUECKEN_Z = Math.min(...OFFEN.map((r) => r.minZ)) - 1.4;
/** Halbe Breite der Karte: Dort enden die Flanken-Nischen. */
const KARTE_X = 32;
/** Oberkante der Traversen: 0,3 m über dem Feld. */
export const TRAVERSE_OBERKANTE = OBERFLAECHE + 0.3;
/** Grabenseitige Tiefe des Feuertritts (vier Stufen). */
export const FEUERTRITT_TIEFE = 2.4;
const STUFEN = 4;
const STUFE_TIEFE = FEUERTRITT_TIEFE / STUFEN;
/** So weit stecken Stufen in der Erde: keine Fuge an der unruhigen Erdwand. */
const EINBINDUNG = 0.15;
const HALBE_BRUESTUNG = 3.5;

const drin = (r: Rechteck, x: number, z: number, rand = 0): boolean =>
  x > r.minX - rand &&
  x < r.maxX + rand &&
  z > r.minZ - rand &&
  z < r.maxZ + rand;

const offen = (x: number, z: number): boolean =>
  OFFEN.some((r) => drin(r, x, z));

/** Oberkante der Erde an (x, z); `null` = offener Graben. */
function erdHoehe(x: number, z: number): number | null {
  if (offen(x, z)) return null;
  // Hinter dem Graben liegt ein breiter Rücken auf Parados-Höhe, dahinter das
  // Feld (niemand kommt hin).
  if (z < HINTERWAND_Z) return z < RUECKEN_Z ? OBERFLAECHE : PARADOS_OBERKANTE;
  if (TRAVERSEN.some((t) => drin(t, x, z))) return TRAVERSE_OBERKANTE;
  // Jenseits der Kartengrenze läuft die Brustwehr weiter: Die Enden sind zu.
  const innen = Math.max(-KARTE_X, Math.min(KARTE_X, x));
  return [...NISCHEN_STUECKE, ...TRAVERSEN].some((r) =>
    drin(r, innen, z, BRUSTWEHR_DICKE),
  )
    ? BRUSTWEHR_OBERKANTE
    : OBERFLAECHE;
}

/** Alle Kanten, an denen sich die Höhe ändern kann. */
function rasterKanten(rand: Rechteck): { xs: number[]; zs: number[] } {
  const xs = [rand.minX, rand.maxX];
  const zs = [rand.minZ, rand.maxZ, HINTERWAND_Z, RUECKEN_Z];
  for (const r of [...OFFEN, ...TRAVERSEN]) {
    for (const d of [0, BRUSTWEHR_DICKE]) {
      xs.push(r.minX - d, r.maxX + d);
      zs.push(r.minZ - d, r.maxZ + d);
    }
  }
  return { xs, zs };
}

interface Wandstueck extends WandSegment {
  /** Ab hier verkleidet (über dem Feuertritt an der Brustwehr). */
  vonY: number;
}

/** Alle Grabenwände: jede Kante zwischen offen und Erde, zusammengefasst. */
function waende(rand: Rechteck): Wandstueck[] {
  const uniq = (ns: number[]) =>
    [...new Set(ns.map((n) => Number(n.toFixed(4))))].sort((a, b) => a - b);
  const { xs: xr, zs: zr } = rasterKanten(rand);
  const xs = uniq(xr);
  const zs = uniq(zr);
  const roh: Wandstueck[] = [];
  const pruefe = (
    a: { x: number; z: number },
    b: { x: number; z: number },
    normale: { x: number; z: number },
  ): void => {
    const mx = (a.x + b.x) / 2;
    const mz = (a.z + b.z) / 2;
    if (!offen(mx + normale.x * 0.01, mz + normale.z * 0.01)) return;
    const krone = erdHoehe(mx - normale.x * 0.01, mz - normale.z * 0.01);
    if (krone === null) return;
    const amTritt = normale.z < 0 && krone === BRUSTWEHR_OBERKANTE;
    const vonY = amTritt ? FEUERTRITT_OBERKANTE : GRABEN_SOHLE;
    const davor = roh.at(-1);
    if (
      davor &&
      davor.krone === krone &&
      davor.vonY === vonY &&
      davor.normale.x === normale.x &&
      davor.normale.z === normale.z &&
      davor.b.x === a.x &&
      davor.b.z === a.z
    ) {
      davor.b = b;
      return;
    }
    roh.push({ a, b, sohle: GRABEN_SOHLE, krone, normale, vonY });
  };
  for (const n of [-1, 1]) {
    for (const z of zs) {
      for (let i = 0; i + 1 < xs.length; i += 1) {
        pruefe({ x: xs[i]!, z }, { x: xs[i + 1]!, z }, { x: 0, z: n });
      }
    }
    for (const x of xs) {
      for (let j = 0; j + 1 < zs.length; j += 1) {
        pruefe({ x, z: zs[j]! }, { x, z: zs[j + 1]! }, { x: n, z: 0 });
      }
    }
  }
  return roh;
}

/** Teile von [von, bis], die in keinem Brüstungs-Segment an `z` liegen. */
function ohneBruestung(
  von: number,
  bis: number,
  z: number,
): [number, number][] {
  const aus: [number, number][] = [];
  let c = von;
  for (const n of NISCHEN_FORM) {
    if (n.bruestungZ !== z) continue;
    const a = Math.max(von, n.bruestungX - HALBE_BRUESTUNG);
    const b = Math.min(bis, n.bruestungX + HALBE_BRUESTUNG);
    if (a >= b) continue;
    aus.push([c, a]);
    c = b;
  }
  aus.push([c, bis]);
  // Unter einer Sacklänge lohnt keine Krone.
  return aus.filter(([a, b]) => b - a >= 0.5);
}

/** Längstes Wandstück mit demselben Verbau außerhalb der Nischen (m). */
const VERBAU_FELD = 4.5;

/**
 * Verbau eines Wandfelds (HL-51): In den Nischen trägt die Brustwehr den der
 * Nische, die Flanken der Traversen Bohlen (bei Bohlen: Wellblech). Sonst
 * wechselt er von Feld zu Feld, wie man eben Material bekam.
 */
function verbauArt(w: WandSegment, feld: number): Verbau {
  const x = (w.a.x + w.b.x) / 2;
  const z = (w.a.z + w.b.z) / 2;
  const innen = { x: x + w.normale.x * 0.01, z: z + w.normale.z * 0.01 };
  const nische = NISCHEN_FORM.find((n) =>
    n.stuecke.some((s) => drin(s, innen.x, innen.z)),
  );
  if (nische && w.normale.z < 0) return nische.verbau;
  if (nische && w.normale.x !== 0) {
    return nische.verbau === "bohlen" ? "wellblech" : "bohlen";
  }
  const reihe: readonly Verbau[] = ["bohlen", "flechtwerk", "wellblech"];
  return reihe[(feld + Math.abs(Math.round(w.a.z))) % reihe.length]!;
}

/** Teilt eine Wand in gleich lange Felder von höchstens `VERBAU_FELD`. */
function wandFelder<T extends WandSegment>(w: T): T[] {
  const laenge = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z);
  const n = Math.max(1, Math.ceil(laenge / VERBAU_FELD));
  const punkt = (t: number) => ({
    x: w.a.x + (w.b.x - w.a.x) * t,
    z: w.a.z + (w.b.z - w.a.z) * t,
  });
  return Array.from({ length: n }, (_, i) => ({
    ...w,
    a: punkt(i / n),
    b: punkt((i + 1) / n),
  }));
}

/** Abstand der Stützrahmen in den schmalen Gängen und zu deren Enden (m). */
const RAHMEN_ABSTAND = 3;
const RAHMEN_RAND = 0.9;

/**
 * Stützrahmen in allen schmalen Gängen (HL-51), nur wo beide Pfosten vor Erde
 * stehen: nie in einer Einmündung und nie an den Kletterstellen der Traversen.
 */
function rahmen(): LevelBox[] {
  return [...HINTERER_GRABEN, ...VERBINDUNGEN].flatMap((r) => {
    const laengsX = r.maxX - r.minX >= r.maxZ - r.minZ;
    const [von, bis] = laengsX ? [r.minX, r.maxX] : [r.minZ, r.maxZ];
    const [q0, q1] = laengsX ? [r.minZ, r.maxZ] : [r.minX, r.maxX];
    const frei = bis - von - 2 * RAHMEN_RAND;
    if (frei < 0) return [];
    const n = Math.floor(frei / RAHMEN_ABSTAND) + 1;
    const erde = (q: number, l: number) =>
      !(laengsX ? offen(l, q) : offen(q, l));
    return Array.from({ length: n }, (_, i) =>
      n === 1 ? (von + bis) / 2 : von + RAHMEN_RAND + (i / (n - 1)) * frei,
    )
      .filter((l) =>
        [-0.5, 0, 0.5].every(
          (d) => erde(q0 - 0.1, l + d) && erde(q1 + 0.1, l + d),
        ),
      )
      .flatMap((laengs) =>
        stuetzrahmen({ quer: laengsX ? "z" : "x", von: q0, bis: q1, laengs }),
      );
  });
}

/**
 * Verbau und Sandsäcke an allen Grabenwänden (`nurRender`). Über den vier
 * Brüstungs-Segmenten fehlen die Säcke: Dort setzt der Renderer die Lagen.
 */
function verbau(rand: Rechteck): LevelBox[] {
  return waende(rand).flatMap((w) => {
    const saecke =
      w.krone === BRUSTWEHR_OBERKANTE ||
      (w.krone === PARADOS_OBERKANTE && w.normale.z > 0);
    const kroneFrei = saecke ? 0.36 : undefined;
    const aus = wandFelder(w).flatMap((feld, i) =>
      verkleidung(feld, { vonY: w.vonY, art: verbauArt(feld, i), kroneFrei }),
    );
    if (w.krone === BRUSTWEHR_OBERKANTE) {
      const teile: [number, number][] =
        w.normale.z !== 0
          ? ohneBruestung(w.a.x, w.b.x, w.a.z)
          : [[w.a.z, w.b.z]];
      for (const [a, b] of teile) {
        const seg =
          w.normale.z !== 0
            ? { ...w, a: { x: a, z: w.a.z }, b: { x: b, z: w.a.z } }
            : w;
        aus.push(...sandsackKrone(seg, { oberkante: PARAPET_OBERKANTE }));
      }
    } else if (saecke) {
      aus.push(...sandsackKrone(w, { oberkante: PARADOS_OBERKANTE }));
    }
    return aus;
  });
}

/**
 * Feuertritt je Nischen-Stück. Jede Stufe reicht seitlich eine Stufe weiter als
 * die darüber: An der Kante zweier Stücke steigt man so auch quer nie mehr als
 * eine Stufe. Was in die Erde ragt, sieht und spürt man nicht.
 */
function feuertritt(): LevelBox[] {
  return NISCHEN_STUECKE.flatMap((s) =>
    feuertrittTief({
      minX: s.minX - EINBINDUNG,
      maxX: s.maxX + EINBINDUNG,
      zToe: s.maxZ - FEUERTRITT_TIEFE,
      zWand: s.maxZ,
      stufen: STUFEN,
      seitlich: STUFE_TIEFE,
      einbindung: EINBINDUNG,
    }),
  );
}

/** Laufrost auf der ganzen Sohle, in den Nischen bis an den Feuertritt. */
function sohlenRost(): LevelBox[] {
  const flaechen: Rechteck[] = [
    ...NISCHEN_STUECKE.map((s) => ({ ...s, maxZ: s.maxZ - FEUERTRITT_TIEFE })),
    ...DURCHGAENGE,
    ...VERBINDUNGEN,
    // Am Knick im Osten überlappen sich zwei Stücke: ohne doppelte Bohlen.
    ...HINTERER_GRABEN.map((r, i) =>
      i === 3 ? { ...r, minX: HINTERER_GRABEN[2]!.maxX } : r,
    ),
    {
      ...HINTERER_GRABEN[3]!,
      maxX: HINTERER_GRABEN[2]!.maxX,
      maxZ: HINTERER_GRABEN[2]!.minZ,
    },
    STUMMEL,
  ];
  return flaechen.flatMap((r) => laufrost(r));
}

/** Die ganze Grabengeometrie im Rechteck `rand` (Erde ringsum eingeschlossen). */
export function baueGraben(rand: Rechteck, unten: number): LevelBox[] {
  const { xs, zs } = rasterKanten(rand);
  const imRand = (x: number, z: number) => drin(rand, x, z);
  const erde = zerlegeFlaeche(xs, zs, (x, z) =>
    imRand(x, z) ? erdHoehe(x, z) : null,
  ).map(({ flaeche: r, wert: top }) => ({
    center: {
      x: (r.minX + r.maxX) / 2,
      y: (unten + top) / 2,
      z: (r.minZ + r.maxZ) / 2,
    },
    size: { x: r.maxX - r.minX, y: top - unten, z: r.maxZ - r.minZ },
  }));
  return [
    ...erde,
    ...feuertritt(),
    ...sohlenRost(),
    ...verbau(rand),
    ...rahmen(),
  ];
}

/** Alle Erdflächen hinter dem Graben (Parados, Feld dahinter): nicht betretbar. */
export function hinterland(rand: Rechteck): Rechteck[] {
  const { xs, zs } = rasterKanten(rand);
  return zerlegeFlaeche(xs, zs, (x, z) =>
    drin(rand, x, z) && z < HINTERWAND_Z && !offen(x, z) ? 1 : null,
  ).map((t) => t.flaeche);
}

// ---------------------------------------------------------------------------
// Nav-Knoten im Graben
// ---------------------------------------------------------------------------

/** Abstand der Knoten in der Nische vor der untersten Stufe. */
const VOR_STUFE = 1.2;
/** Knoten im hinteren Teil der Nischen (dort lief früher der Laufgang). */
export const HINTEN_Z = HINTERWAND_Z + 1.2;

/**
 * Knoten und Kanten im Graben, West → Ost: je Nische einer vorn (`front-…`),
 * einer hinten (`rl-1`…`rl-4`) und einer im Außenstück der Flanken; je Durchgang
 * (`a`, `b`, `c`) die Mitte und an beiden Öffnungen ein Knoten im Durchgang und
 * einer in der Nische darüber.
 */
export function grabenNetz(y: number): {
  knoten: NavKnoten[];
  kanten: NavKante[];
} {
  const knoten: NavKnoten[] = [];
  const kanten: NavKante[] = [];
  const neu = (id: string, x: number, z: number, engstelle = false): void => {
    knoten.push({
      id,
      pos: { x, y, z },
      zone: "frontlinie",
      ...(engstelle ? { engstelle } : {}),
    });
  };
  const kante = (von: string, nach: string): void => {
    kanten.push({ von, nach, offen: true });
  };
  NISCHEN_FORM.forEach((n, i) => {
    neu(n.knoten, n.bruestungX, n.bruestungZ - FEUERTRITT_TIEFE - VOR_STUFE);
    neu(`rl-${i + 1}`, n.bruestungX, HINTEN_Z);
    kante(n.knoten, `rl-${i + 1}`);
  });
  // Außenstücke der beiden Flanken-Nischen.
  for (const [id, nische, stueck] of [
    ["rl-0", 0, 0],
    ["rl-5", 3, 1],
  ] as const) {
    const s = NISCHEN_FORM[nische]!.stuecke[stueck]!;
    neu(id, (s.minX + s.maxX) / 2, HINTEN_Z + 0.4);
    kante(id, `rl-${nische + 1}`);
    kante(id, NISCHEN_FORM[nische]!.knoten);
  }
  DURCHGAENGE.forEach((d, i) => {
    const b = `rl-${"abc"[i]}`;
    const t = TRAVERSEN[i]!;
    const z = (d.minZ + d.maxZ) / 2;
    const west = (d.minX + t.minX) / 2;
    const ost = (t.maxX + d.maxX) / 2;
    neu(`${b}-w0`, west, HINTEN_Z);
    neu(`${b}-w`, west, z, true);
    // An einer Verbindung nach hinten liegt der Knoten vor ihr.
    const mitte = VERBINDUNGEN.find((v) => v.maxZ === d.minZ);
    neu(
      b,
      mitte ? (mitte.minX + mitte.maxX) / 2 : (t.minX + t.maxX) / 2,
      z,
      true,
    );
    neu(`${b}-o`, ost, z, true);
    neu(`${b}-o0`, ost, HINTEN_Z);
    kante(`rl-${i + 1}`, `${b}-w0`);
    kante(`${b}-w0`, `${b}-w`);
    kante(`${b}-w`, b);
    kante(b, `${b}-o`);
    kante(`${b}-o`, `${b}-o0`);
    kante(`${b}-o0`, `rl-${i + 2}`);
    kante(NISCHEN_FORM[i]!.knoten, `${b}-w0`);
    kante(NISCHEN_FORM[i + 1]!.knoten, `${b}-o0`);
  });
  hinteresNetz(neu, kante);
  return { knoten, kanten };
}

/**
 * Knoten im hinteren Graben und in den Verbindungen (HL-68): `h-1`…`h-8` von
 * West nach Ost, an jeder Ecke und Einmündung einer, dazwischen `…m`, damit der
 * nächste Knoten nie hinter einer Mauer liegt. Je Verbindung ihre Mitte (`va`,
 * `vb`, `vc`) und, wo sie in eine Nische mündet, ein Knoten in der Mündung
 * (`-n`) und einer in der Nische (`-0`). `h-s` liegt im Stummel.
 */
function hinteresNetz(
  neu: (id: string, x: number, z: number, engstelle?: boolean) => void,
  kante: (von: string, nach: string) => void,
): void {
  const mx = (r: Rechteck) => (r.minX + r.maxX) / 2;
  const mz = (r: Rechteck) => (r.minZ + r.maxZ) / 2;
  const [w, m, o1, o2] = HINTERER_GRABEN as [
    Rechteck,
    Rechteck,
    Rechteck,
    Rechteck,
  ];
  const [va, vb, vc] = VERBINDUNGEN as [Rechteck, Rechteck, Rechteck];
  const eckeWest = (m.minX + w.maxX) / 2;
  const kette: [string, number, number][] = [
    ["h-1", mx(va), mz(w)],
    ["h-1m", (mx(va) + eckeWest) / 2, mz(w)],
    ["h-2", eckeWest, mz(w)],
    ["h-3", eckeWest, mz(m)],
    ["h-4", mx(STUMMEL), mz(m)],
    ["h-5", mx(vb), mz(m)],
    ["h-6", mx(vb), mz(o1)],
    ["h-6m", (mx(vb) + o1.maxX) / 2, mz(o1)],
    ["h-7", (o2.minX + o1.maxX) / 2, (o2.minZ + o1.maxZ) / 2],
    ["h-7m", (o1.maxX + mx(vc)) / 2, mz(o2)],
    ["h-8", mx(vc), mz(o2)],
  ];
  kette.forEach(([id, x, z], i) => {
    neu(id, x, z, true);
    if (i > 0) kante(kette[i - 1]![0], id);
  });
  // Im Stummel: Dort sucht sonst keiner, und der Spieler säße sicher.
  neu("h-s", mx(STUMMEL), STUMMEL.minZ + 1.2);
  kante("h-4", "h-s");
  neu("vb", mx(vb), mz(vb), true);
  kante("h-6", "vb");
  kante("vb", "rl-b");
  for (const [id, r, ecke, nische] of [
    ["va", va, "h-1", 1],
    ["vc", vc, "h-8", 4],
  ] as const) {
    neu(id, mx(r), mz(r), true);
    neu(`${id}-n`, mx(r), HINTERWAND_Z - 0.6, true);
    neu(`${id}-0`, mx(r), HINTEN_Z);
    kante(ecke, id);
    kante(id, `${id}-n`);
    kante(`${id}-n`, `${id}-0`);
    kante(`${id}-0`, `rl-${nische}`);
    kante(`${id}-0`, NISCHEN_FORM[nische - 1]!.knoten);
  }
}

// ---------------------------------------------------------------------------
// Traversen als Kletterwege (HL-50)
// ---------------------------------------------------------------------------

/** So weit vor der Wand stehen sie unten, so weit hinter der Kante oben. */
const VOR_DER_WAND = 0.45;
const HINTER_DER_KANTE = 0.7;

/**
 * Die drei Traversen mit ihren Kletterstellen: je eine an den Flanken (aus den
 * beiden Nischen) und zwei hinten (aus dem Durchgang).
 */
export function traversenWege(yUnten: number): TraverseDef[] {
  return TRAVERSEN.map((t, i) => {
    const b = `rl-${"abc"[i]}`;
    const mitte = (t.minX + t.maxX) / 2;
    const oben = TRAVERSE_OBERKANTE;
    const flanke = (x: number, nach: number, knoten: string) => ({
      knoten,
      unten: { x: x - nach * VOR_DER_WAND, y: yUnten, z: HINTEN_Z },
      oben: { x: x + nach * HINTER_DER_KANTE, y: oben, z: HINTEN_Z },
    });
    const hinten = (x: number, knoten: string) => ({
      knoten,
      unten: { x, y: yUnten, z: t.minZ - VOR_DER_WAND },
      oben: { x, y: oben, z: t.minZ + HINTER_DER_KANTE },
    });
    const vorn = t.maxZ + BRUSTWEHR_DICKE;
    return {
      flaeche: { ...t, maxZ: vorn },
      oben,
      stellen: [
        flanke(t.minX, 1, `${b}-w0`),
        flanke(t.maxX, -1, `${b}-o0`),
        hinten(mitte - 1, b),
        hinten(mitte + 1, b),
      ],
      // Vor beiden Nischen, nicht in der Kerbe zwischen ihnen.
      feld: {
        x: mitte,
        y: OBERFLAECHE,
        z:
          Math.max(
            NISCHEN_FORM[i]!.stuecke.at(-1)!.maxZ,
            NISCHEN_FORM[i + 1]!.stuecke[0]!.maxZ,
          ) +
          BRUSTWEHR_DICKE +
          0.8,
      },
    };
  });
}

/** Wo die Brustwehr aufhört und das Vorfeld beginnt, je Nischen-Stück/Traverse. */
export const VORDERKANTE: readonly Vorderkante[] = [
  ...NISCHEN_STUECKE,
  ...TRAVERSEN,
].map((r) => ({ minX: r.minX, maxX: r.maxX, z: r.maxZ + BRUSTWEHR_DICKE }));
