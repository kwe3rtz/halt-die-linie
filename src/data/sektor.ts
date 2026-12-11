// Der Grabenabschnitt (design.md §5) als reine Daten — EINE Quelle für
// Render-Meshes (`src/render`) und Sim-Collider (`src/sim/collision`).
//
// HL-02: der alte Nacht-Sektor (AP6-01d, „schlanke Front") ist auf **einen
// kompakten Abschnitt** zurückgeschnitten. Hinterland, Verbindungsgraben-Netz,
// Home-Line-Bunker und die Abstiegs-Unterstände sind weg (design.md §5 „Aus
// dem alten Sektor fallen weg"). Von Norden (Feindseite) nach Süden:
//
//  - **Feindseite (z 58…72)** — feindliches Grabenstück als Silhouette, davor
//    drei Erdwälle, hinter denen die Toten außer Sicht spawnen.
//  - **Niemandsland (z 26…58)** — Trichter, Draht, Turmruine, eine quer
//    laufende begehbare Alt-Frontlinie, zwei Sap-Rampen in den Graben.
//  - **Feuergraben (z 15,6…26)** — gezähnt: 4 Feuernischen, 3 Erd-Traversen
//    dazwischen, durchgehender Laufgang mit der Munitionskiste. Sohle −2,7 ·
//    Feuertritt −0,80 (4 Stufen) · Brustwehr 0,58 + Sandsack-Krone 0,70. Zwei
//    Bresche-Punkte („Pumpenstand" x 7 mit Nav-Knoten, „Panzerwrack" x −21).
//  - **Parados** durchgehend, nur eine Mündung: ein kurzer, am Ende
//    abgeschlossener Verbindungsgraben-Stummel (der Weg zum Übergang, HL-08).
//    Südgrenze z 8.
//  - **Ein durchgehender Sohle-Auffangboden** unter dem ganzen Abschnitt:
//    keine Lücke, durch die eine Kapsel aus der Welt fällt (Jank-Pass).
//
// Neben `sektorGreybox` (Boxen, Spawns, Meta) liefert die Datei `abschnitt`
// mit den spielrelevanten Plätzen (Nischen, Spawns, Fund-/Requisiten-Plätze,
// Kiste, Übergangsstrecke).
import type { Vec3 } from "../sim/math";
import type { Aabb, LevelBox } from "../sim/collision";
import type {
  AbschnittDef,
  NavGraph,
  NavKante,
  NavKnoten,
  NischeDef,
  SektorData,
  SektorMeta,
  ZonenId,
} from "../sim/sektor";
import { brescheTag } from "../sim/sektor";
import {
  bodenPlatten,
  feuertrittTief,
  grabenWand,
  laufrost,
  modul,
  traverseBlock,
  BRESCHE_BREITE,
  BRUSTWEHR_OBERKANTE,
  FEUERTRITT_OBERKANTE,
  GRABEN_SOHLE,
  OBERFLAECHE,
  PARADOS_OBERKANTE,
  PARAPET_OBERKANTE,
  type Rechteck,
} from "./module";

function raw(center: Vec3, size: Vec3): LevelBox {
  return { center, size };
}

// ---------------------------------------------------------------------------
// Grundmaße
// ---------------------------------------------------------------------------

// Kartengrenze (unsichtbare Sperrwände, AP5-03). HL-02: Süden von z −48 auf
// z 8 — hinter dem Parados liegt nur noch der Grabenstummel.
const GRENZE_X = 32;
const GRENZE_NORD = 72;
const GRENZE_SUED = 8;

// Zonen-Grenzen (lückenlose Z-Bänder über die volle Breite).
const FRONT_MIN_Z = 12; // Linien-Bounds: Feuergraben + Parados, ohne Stummel-Ende
const FRONT_MAX_Z = 28;
const NL_MIN_Z = 28;
const NL_MAX_Z = 58;

const SOHLE = GRABEN_SOHLE; // −2,7
const CATCH_UNTEN = SOHLE - 0.8;
const IN_GRABEN = SOHLE + 0.2; // Marker knapp über der Grabensohle (−2,5)
const AUF_FELD = 0.2; // Marker knapp über der Geländeoberkante

/** Oberkante einer Verbindungsgraben-/Sap-Wand: niedrige Lippe über dem Feld. */
const VG_LIPPE = OBERFLAECHE + 0.25;

// --- Feuergraben (Front) ---------------------------------------------------
const BW_Z0 = 24.2; // Brustwehr-Innenfläche (Kollider-Ebene, Graben bei kleinerem z)
const BW_DICKE = 1.8; // → Außenkante z 26,0
const FT_TOE = 21.8; // grabenseitige Kante der untersten Feuertritt-Stufe
const NISCHE_Z0 = 19.4; // Südkante der Feuernischen = Nordkante Laufgang
const LG_Z0 = 17.0; // Südkante Laufgang = Parados-Innenfläche
const PARADOS_DICKE = 1.4; // → Parados-Außenkante z 15,6
const PARADOS_Z_AUSSEN = LG_Z0 - PARADOS_DICKE; // 15,6

/** x-Mitten der vier Feuernischen (die Traversen liegen dazwischen). */
const NISCHEN_X = [-21, -7, 7, 21];
/** x-Mitten der drei Erd-Traversen, halbe Breite 2,5. */
const TRAVERSEN_X = [-14, 0, 14];
const TRAVERSE_HALB = 2.5;

// --- Verbindungsgraben-Stummel (Übergang, HL-08) ---------------------------
/** x-Mitte der einzigen Parados-Mündung (hinter der mittleren Traverse). */
const STUMMEL_X = 0;
/** Halbe lichte Weite an der Sohle (2,4 m). */
const STUMMEL_HALB = 1.2;
/** Lichtes Südende — dahinter schließt eine Querwand den Stummel ab. */
const STUMMEL_ENDE_Z = 9.5;
const STUMMEL_KLAR: Rechteck = {
  minX: STUMMEL_X - STUMMEL_HALB,
  maxX: STUMMEL_X + STUMMEL_HALB,
  minZ: STUMMEL_ENDE_Z,
  maxZ: PARADOS_Z_AUSSEN,
};

// ---------------------------------------------------------------------------
// Breschen (AP4-03/06): EINE Quelle für Geometrie (getaggte Wand-Segmente) und
// Meta (`parapetBreschen`). Reihenfolge = Tag-Index:
//   [0] „Pumpenstand"  — Mitte-Ost-Nische, mit Nav-Knoten `bresche-front`,
//   [1] „Panzerwrack"  — West-Nische, nur physisches Loch (Audit M7 → AP7).
// HL-06 ersetzt die Breschen durch die Brüstung je Nische.
// ---------------------------------------------------------------------------
const BRESCHE_Y = -1.9; // Mitte der Lücke — der Renderer setzt darauf die Trümmer
const BRESCHEN_FRONT: Vec3[] = [
  { x: 7, y: BRESCHE_Y, z: BW_Z0 + BW_DICKE / 2 },
  { x: -21, y: BRESCHE_Y, z: BW_Z0 + BW_DICKE / 2 },
];

/** Permanente Sap-Lücken in der Brustwehr (x-Mitten) — die Anmarsch-Schleusen. */
const SAP_X = [-7, 21];
const SAP_HALB = 1.3;
const SAP_LAENGE = 6.5; // Rampe Feld → Sohle, nördlich der Brustwehr

// --- Feind-Spawns (design.md §5: „außer Sicht am Rand des Niemandslands") ---
/**
 * Drei Spawnplätze hinter je einem Erdwall (2,4 m hoch, 8 m breit). Der Wall
 * steht 1,7…2,9 m vor dem Spawn — so deckt er auch die schrägen Sichtlinien
 * vom äußersten Feuertritt (Auge 10 cm über Kronenhöhe). Die Toten treten seitlich
 * hinter dem Wall hervor (`aus` = Richtung, in die der Ausgang liegt).
 */
const SPAWN_Z = 61.5;
const SPAWNS = [
  { id: "w", x: -18, aus: -1 },
  { id: "m", x: 0, aus: 1 },
  { id: "e", x: 18, aus: 1 },
] as const;
const WALL_Z = 59.2; // Mitte des Erdwalls (z 58,6 … 59,8)
const WALL_TIEFE = 1.2;
const WALL_HALB = 4;
const WALL_HOEHE = 2.4;
/** Seitlicher Versatz der Austritts-Knoten neben dem Wall. */
const AUSTRITT_DX = 6.5;
/** z der Austritts-Knoten südlich des Walls. */
const AUSTRITT_Z = 56.5;

function aabb(minX: number, minZ: number, maxX: number, maxZ: number): Aabb {
  // Zonen/Linien sind Säulen über die volle Höhe — nur X/Z werden geprüft.
  return { minX, minY: -8, minZ, maxX, maxY: 10, maxZ };
}

// ---------------------------------------------------------------------------
// Geometrie-Helfer
// ---------------------------------------------------------------------------

/** Unterkante aller Geländeplatten — überlappt den Sohle-Auffangboden. */
const FELD_UNTEN = SOHLE - 0.3;

function feldRoh(cx: number, cz: number, sx: number, sz: number): LevelBox {
  return raw({ x: cx, y: -1.0, z: cz }, { x: sx, y: 2.0, z: sz });
}

/**
 * Niedrige Deckung / Trümmer / Trichterrand auf der Geländeoberfläche —
 * Unterkante ~−0,3, Oberkante `top` (Greybox: hoch = echte Deckung, ≤ 0,45 =
 * überschreitbar). Steht mit Abstand zu allen Nav-Kanten und den Brustwehren.
 */
function deckung(
  cx: number,
  cz: number,
  sx: number,
  sz: number,
  top: number,
): LevelBox {
  const unten = -0.3;
  return raw(
    { x: cx, y: (unten + top) / 2, z: cz },
    { x: sx, y: top - unten, z: sz },
  );
}

// ---------------------------------------------------------------------------
// Geometrie
// ---------------------------------------------------------------------------

/** Die begehbare Rinne der verfallenen Alt-Frontlinie im Niemandsland. */
const ALT_RINNE: Rechteck = { minX: -30, maxX: 30, minZ: 42, maxZ: 46 };
// 0,4 m tief — flacher als STEP_HEIGHT (0,5), also ohne Sprung hinein UND heraus.
const ALT_RINNE_SOHLE = -0.4;

/** Die zwei Sap-Rampen (Feld → Grabensohle) als lichte Rechtecke. */
const SAP_KLAR: Rechteck[] = SAP_X.map((x) => ({
  minX: x - SAP_HALB,
  maxX: x + SAP_HALB,
  minZ: BW_Z0 + BW_DICKE,
  maxZ: BW_Z0 + BW_DICKE + SAP_LAENGE,
}));

const boxes: LevelBox[] = [
  // === Sohle-Auffangboden — EINE durchgehende Platte unter dem ganzen
  //     Abschnitt (Oberkante = GRABEN_SOHLE). Jeder Graben läuft darauf; keine
  //     Lücke, durch die eine Kapsel aus der Welt fällt. =====================
  ...bodenPlatten(
    {
      minX: -GRENZE_X - 6,
      maxX: GRENZE_X + 6,
      minZ: GRENZE_SUED - 8,
      maxZ: GRENZE_NORD + 8,
    },
    [],
    CATCH_UNTEN,
    SOHLE,
  ),

  // === Kartengrenze — unsichtbare Sperrwände rundum (AP5-03) ================
  ...modul("kartengrenze", { x: -GRENZE_X, y: 0, z: GRENZE_SUED }, 0, {
    laenge: GRENZE_NORD - GRENZE_SUED,
  }),
  ...modul("kartengrenze", { x: GRENZE_X, y: 0, z: GRENZE_SUED }, 0, {
    laenge: GRENZE_NORD - GRENZE_SUED,
  }),
  ...modul("kartengrenze", { x: GRENZE_X, y: 0, z: GRENZE_NORD }, 90, {
    laenge: 2 * GRENZE_X,
  }),
  ...modul("kartengrenze", { x: GRENZE_X, y: 0, z: GRENZE_SUED }, 90, {
    laenge: 2 * GRENZE_X,
  }),

  // === Umland (AP5-03) — offenes, auslaufendes Gelände jenseits der Grenze,
  //     Oberkante bündig mit y = 0, bis in den Nacht-Dunst. Unerreichbar. =====
  feldRoh(-185, 12, 300, 760), // West (x −335 … −35)
  feldRoh(185, 12, 300, 760), // Ost (x 35 … 335)
  feldRoh(0, 274, 96, 400), // Nord (ab z = 74)
  feldRoh(0, GRENZE_SUED - 4 - 200, 96, 400), // Süd (bis z = 4)
  // Flache Trichterränder / Erdhaufen im Umland (≤ 1,1 m — keine Wand).
  deckung(-42, 34, 8, 6, 0.8),
  deckung(-48, -16, 9, 7, 1.0),
  deckung(43, 28, 7, 6, 0.8),
  deckung(48, -22, 10, 7, 1.1),
  deckung(-14, 84, 9, 6, 0.8),
  deckung(18, 90, 7, 5, 0.7),
  deckung(-12, -6, 7, 5, 0.7),
  deckung(20, -12, 8, 6, 1.0),

  // === Feindseite (z 58…72) — feindliches Grabenstück + Anmarschwege. Für den
  //     Spieler nicht betretbar: unsichtbare Sperrwand bei z = 64 (nördlich der
  //     Spawn-Punkte z 61,5). ================================================
  {
    ...raw({ x: 0, y: 2, z: 64 }, { x: 2 * GRENZE_X + 4, y: 8, z: 0.6 }),
    unsichtbar: true,
  },
  // Feind-Grabenlinie + Silhouette — EINE zusammenhängende Masse am Boden (keine
  // einzelnen schwebenden Klötze, Jank-Pass): Brustwehr-Berm + Kronenband +
  // geerdete Unterstands-Hügel.
  raw({ x: 0, y: -0.7, z: 67 }, { x: 56, y: 2.2, z: 4 }),
  raw({ x: 0, y: 0.9, z: 69.4 }, { x: 56, y: 2.8, z: 0.8 }),
  raw({ x: -20, y: 1.0, z: 71 }, { x: 11, y: 3.0, z: 4 }),
  raw({ x: 1, y: 1.0, z: 71 }, { x: 12, y: 3.0, z: 4 }),
  raw({ x: 21, y: 1.0, z: 71 }, { x: 11, y: 3.0, z: 4 }),
  // Die drei Erdwälle vor den Spawnplätzen (HL-02): sichtbare, kollidierende
  // Deckung — `raycast` ignoriert unsichtbare Kollider, die Sichtdeckung muss
  // echte Geometrie sein.
  ...SPAWNS.map((s) =>
    deckung(s.x, WALL_Z, 2 * WALL_HALB, WALL_TIEFE, WALL_HOEHE),
  ),

  // === Niemandsland + Feindseite: Geländefläche (z 26…76) mit Aussparungen
  //     für die zwei Sap-Rampen und die Alt-Frontlinien-Rinne. ===============
  ...bodenPlatten(
    {
      minX: -GRENZE_X - 4,
      maxX: GRENZE_X + 4,
      minZ: BW_Z0 + BW_DICKE,
      maxZ: GRENZE_NORD + 4,
    },
    [...SAP_KLAR, ALT_RINNE],
    FELD_UNTEN,
    OBERFLAECHE,
  ),
  // Die Rinne selbst: Sohle ~0,55 m unter Feld — ohne Sprung hinein/heraus.
  raw(
    {
      x: 0,
      y: (FELD_UNTEN + ALT_RINNE_SOHLE) / 2,
      z: (ALT_RINNE.minZ + ALT_RINNE.maxZ) / 2,
    },
    {
      x: ALT_RINNE.maxX - ALT_RINNE.minX,
      y: ALT_RINNE_SOHLE - FELD_UNTEN,
      z: ALT_RINNE.maxZ - ALT_RINNE.minZ,
    },
  ),
  // Verfallene Brustwehr der Alt-Frontlinie (Oberkante 0,4 — überschreitbar),
  // mit Lücken an den drei Anmarsch-Bahnen (x ≈ −16 / 0 / +16).
  deckung(-24, 46.6, 12, 0.8, 0.4),
  deckung(-8, 46.6, 12, 0.8, 0.4),
  deckung(8, 46.6, 12, 0.8, 0.4),
  deckung(24, 46.6, 12, 0.8, 0.4),
  deckung(-24, 41.4, 12, 0.8, 0.35),
  deckung(-8, 41.4, 12, 0.8, 0.35),
  deckung(8, 41.4, 12, 0.8, 0.35),
  deckung(24, 41.4, 12, 0.8, 0.35),
  // Landmark — Beobachtungsturm-Ruine (schmal + hoch), westlich der Mittelbahn.
  raw({ x: -9, y: 3.6, z: 39 }, { x: 2.6, y: 9, z: 2.6 }),
  // Ruinen-Cluster + Trichter (Deckung, in den Taschen ZWISCHEN Bahnen/Kanten).
  deckung(-25, 36, 6, 5, 1.6),
  deckung(26, 36, 6, 5, 1.6),
  deckung(-25, 51, 6, 5, 1.4),
  deckung(26, 51, 6, 5, 1.4),
  deckung(7, 50, 5, 5, 1.5),
  // Mauerrest, hinter dem der verdeckte `reinforcement-front`-Knoten liegt
  // (nördlich davon, feindseitig bei (−2 · 35,75), außerhalb aller Nav-Kanten).
  // 2,0 m hoch: verdeckt auch den Kopf (y + 1,7) vor allen Nischen-Augen —
  // geprüft in `src/data/sektor.test.ts`.
  deckung(-2, 33.5, 5, 3, 2.0),
  // Draht / flache Trichter (≤ 0,45 m — überschreitbar, dürfen auf Bahnen).
  deckung(-16, 32, 4, 3, 0.4),
  deckung(0, 33, 4, 3, 0.4),
  deckung(16, 32, 4, 3, 0.4),
  // Zwei Sap-Rampen: von der Feldkante (z 32,5) hinab auf die Grabensohle an
  // der Brustwehr-Lücke — permanente Anmarsch-Schleuse UND Ausstieg für den
  // Spieler. 14 flache Stufen (`modul("rampe")`).
  ...SAP_X.flatMap((x) => [
    ...modul("rampe", { x, y: 0, z: BW_Z0 + BW_DICKE + SAP_LAENGE }, 180, {
      laenge: SAP_LAENGE,
      breite: 2 * SAP_HALB,
    }),
    // Seitenwände der Sap-Rampe (niedrige Lippe, man steigt notfalls hinein).
    ...grabenWand({
      a: { x: x - SAP_HALB, z: BW_Z0 + BW_DICKE },
      b: { x: x - SAP_HALB, z: BW_Z0 + BW_DICKE + SAP_LAENGE },
      normale: { x: 1, z: 0 },
      krone: VG_LIPPE,
      dicke: 1.2,
    }),
    ...grabenWand({
      a: { x: x + SAP_HALB, z: BW_Z0 + BW_DICKE },
      b: { x: x + SAP_HALB, z: BW_Z0 + BW_DICKE + SAP_LAENGE },
      normale: { x: -1, z: 0 },
      krone: VG_LIPPE,
      dicke: 1.2,
    }),
  ]),

  // === Feuergraben (z 15,6…26) — gezähnt =====================================
  // Brustwehr: Erd-Basiswand (der Kollider) + Verkleidung über der Feuertritt-
  // Bank + Sandsack-Krone. Lücken: 2 Sap-Schleusen (permanent) und die zwei
  // Bresche-Segmente (getaggt — `setKolliderAktiv` reißt sie auf).
  ...grabenWand({
    a: { x: -GRENZE_X, z: BW_Z0 },
    b: { x: GRENZE_X, z: BW_Z0 },
    normale: { x: 0, z: -1 },
    krone: BRUSTWEHR_OBERKANTE,
    dicke: BW_DICKE,
    vonY: FEUERTRITT_OBERKANTE,
    sandsack: PARAPET_OBERKANTE,
    luecken: [
      ...SAP_X.map((x) => ({ mitte: x, breite: 2 * SAP_HALB })),
      {
        mitte: BRESCHEN_FRONT[0]!.x,
        breite: BRESCHE_BREITE,
        tag: brescheTag("front", 0),
      },
      {
        mitte: BRESCHEN_FRONT[1]!.x,
        breite: BRESCHE_BREITE,
        tag: brescheTag("front", 1),
      },
    ],
  }),
  // Feuertritt: vier flache Stufen je Abschnitt zwischen den Lücken. Eine
  // Bresche ist ein **echtes Loch** durch die ganze Brustwehr — der Feuertritt
  // ist dort unterbrochen (sonst blockiert die Bank den Feind, AP6-01).
  ...feuertrittAbschnitte(),
  // Drei Erd-Traversen zwischen den vier Feuernischen: jede reicht von der
  // Brustwehr (z 26,0) nach Süden bis an den Laufgang (z 19,4).
  ...TRAVERSEN_X.flatMap((x) =>
    traverseBlock({
      minX: x - TRAVERSE_HALB,
      maxX: x + TRAVERSE_HALB,
      minZ: NISCHE_Z0,
      maxZ: BW_Z0 + BW_DICKE,
    }),
  ),
  // Laufrost: durchgehend im Laufgang, dazu je Feuernische.
  ...laufrost({
    minX: -GRENZE_X,
    maxX: GRENZE_X,
    minZ: LG_Z0,
    maxZ: NISCHE_Z0,
  }),
  ...nischenLaufrost(),
  // Parados (Südwand) — flache Krone, durchgehend bis auf die eine Mündung des
  // Grabenstummels.
  ...grabenWand({
    a: { x: -GRENZE_X, z: LG_Z0 },
    b: { x: GRENZE_X, z: LG_Z0 },
    normale: { x: 0, z: 1 },
    krone: PARADOS_OBERKANTE,
    dicke: PARADOS_DICKE,
    sandsack: PARADOS_OBERKANTE,
    luecken: [{ mitte: STUMMEL_X, breite: 2 * STUMMEL_HALB }],
  }),

  // === Verbindungsgraben-Stummel (z 9,5…15,6) — der Weg zum Übergang (HL-08),
  //     am Südende abgeschlossen. ============================================
  ...laufrost({ ...STUMMEL_KLAR }),
  ...grabenWand({
    a: { x: STUMMEL_KLAR.minX, z: STUMMEL_KLAR.minZ },
    b: { x: STUMMEL_KLAR.minX, z: STUMMEL_KLAR.maxZ },
    normale: { x: 1, z: 0 },
    krone: VG_LIPPE,
    dicke: 1.2,
  }),
  ...grabenWand({
    a: { x: STUMMEL_KLAR.maxX, z: STUMMEL_KLAR.minZ },
    b: { x: STUMMEL_KLAR.maxX, z: STUMMEL_KLAR.maxZ },
    normale: { x: -1, z: 0 },
    krone: VG_LIPPE,
    dicke: 1.2,
  }),
  // Abschluss: Querwand über die volle lichte Weite (samt Seitenwand-Stärke).
  ...grabenWand({
    a: { x: STUMMEL_KLAR.minX - 1.2, z: STUMMEL_ENDE_Z },
    b: { x: STUMMEL_KLAR.maxX + 1.2, z: STUMMEL_ENDE_Z },
    normale: { x: 0, z: 1 },
    krone: VG_LIPPE,
    dicke: 1.0,
  }),

  // === Feld hinter dem Parados (z 4…15,6) mit der Stummel-Aussparung. =======
  ...bodenPlatten(
    {
      minX: -GRENZE_X - 4,
      maxX: GRENZE_X + 4,
      minZ: GRENZE_SUED - 4,
      maxZ: PARADOS_Z_AUSSEN,
    },
    [STUMMEL_KLAR],
    FELD_UNTEN,
    OBERFLAECHE,
  ),
];

/**
 * Feuertritt der Frontlinie, in Abschnitten zwischen den Brustwehr-Lücken
 * (Sap-Schleusen + Breschen): an einer Lücke ist auch der Feuertritt weg.
 */
function feuertrittAbschnitte(): LevelBox[] {
  const luecken = [
    ...SAP_X.map((x) => ({ von: x - SAP_HALB, bis: x + SAP_HALB })),
    ...BRESCHEN_FRONT.map((b) => ({
      von: b.x - BRESCHE_BREITE / 2,
      bis: b.x + BRESCHE_BREITE / 2,
    })),
  ].sort((a, b) => a.von - b.von);
  const out: LevelBox[] = [];
  let cursor = -GRENZE_X;
  for (const l of [...luecken, { von: GRENZE_X, bis: GRENZE_X }]) {
    if (l.von - cursor > 0.05) {
      out.push(
        ...feuertrittTief({
          minX: cursor,
          maxX: l.von,
          zToe: FT_TOE,
          zWand: BW_Z0,
        }),
      );
    }
    cursor = Math.max(cursor, l.bis);
  }
  return out;
}

/** Laufrost in den vier Feuernischen (zwischen den Traversen). */
function nischenLaufrost(): LevelBox[] {
  const kanten = [
    -GRENZE_X,
    ...TRAVERSEN_X.flatMap((x) => [x - TRAVERSE_HALB, x + TRAVERSE_HALB]),
    GRENZE_X,
  ];
  const out: LevelBox[] = [];
  for (let i = 0; i < kanten.length; i += 2) {
    out.push(
      ...laufrost({
        minX: kanten[i]!,
        maxX: kanten[i + 1]!,
        minZ: NISCHE_Z0,
        maxZ: FT_TOE,
      }),
    );
  }
  return out;
}

// ---------------------------------------------------------------------------
// Nav-Graph (AP4-02) — handgepflegt entlang der begehbaren Route. Das Nav-Netz
// deckt die Anmarschwege und den Feuergraben ab (die Feind-KI läuft darin).
// Jede Kante schuldet dem Begehbarkeits-Test (`navgraph-begehbarkeit.test.ts`).
// Der Grabenstummel steht **nicht** im Graphen — nie Feind-Route.
// ---------------------------------------------------------------------------

function nk(
  id: string,
  x: number,
  z: number,
  zone: ZonenId,
  y = AUF_FELD,
): NavKnoten {
  return { id, pos: { x, y, z }, zone };
}

/** Engstelle (AP4-06): exakt durchlaufen, keine Ecke schneiden. */
function eng(k: NavKnoten): NavKnoten {
  return { ...k, engstelle: true };
}

const LAUFGANG_Z = (LG_Z0 + NISCHE_Z0) / 2; // 18,2
const NISCHE_Z = (NISCHE_Z0 + FT_TOE) / 2; // 20,6
const LUECKE_Z = BW_Z0 + BW_DICKE / 2; // 25,1

const navKnoten: NavKnoten[] = [
  // --- Feindseite: die Spawnplätze hinter den Erdwällen und je zwei Austritts-
  //     Knoten (seitlich am Wall vorbei, dann südlich davor).
  ...SPAWNS.flatMap((s) => [
    nk(`spawn-${s.id}`, s.x, SPAWN_Z, "feindseite"),
    nk(`aus-${s.id}1`, s.x + s.aus * AUSTRITT_DX, SPAWN_Z, "feindseite"),
    nk(`aus-${s.id}2`, s.x + s.aus * AUSTRITT_DX, AUSTRITT_Z, "niemandsland"),
  ]),

  // --- Niemandsland: drei Bahnen (x −16 / 0 / +16), die Alt-Frontlinie quer
  //     (z ≈ 44, begehbare Rinne) und die zwei Sap-Schleusen.
  nk("nm-w1", -16, 54, "niemandsland"),
  nk("nm-m1", 0, 54, "niemandsland"),
  nk("nm-e1", 16, 54, "niemandsland"),
  nk("cr-w", -26, 47, "niemandsland"), // Flanken-Trichter (verzweigte Route)
  nk("cr-e", 26, 47, "niemandsland"),
  nk("alt-w", -16, 44, "niemandsland"),
  nk("alt-mw", -8, 44, "niemandsland"),
  nk("alt-m", 0, 44, "niemandsland"),
  nk("alt-me", 8, 44, "niemandsland"),
  nk("alt-e", 16, 44, "niemandsland"),
  nk("nm-w2", -16, 37, "niemandsland"),
  nk("nm-m2", 0, 37, "niemandsland"),
  nk("nm-e2", 16, 37, "niemandsland"),
  // Verdeckter Verstärkungs-/Watchdog-Reloc-Knoten (nie im Sichtfeld) — nah an
  // der „Pumpenstand"-Bresche: nach einem Linienfall infiltriert der Feind
  // genau dort, wo die Krise sitzt (der Knoten liegt feindseitig hinter dem
  // Mauerrest bei (−2 · 33,5) — von keiner Nische aus sichtbar).
  nk("reinforcement-front", -2, 35.75, "niemandsland"),
  // Direkt vor der Frontlinie: die zwei Sap-Köpfe (Horchposten am Rampenkopf)
  // und der Anmarschpunkt vor der Pumpenstand-Bresche.
  nk("vorfront-w", SAP_X[0]!, 34.5, "niemandsland"),
  nk("vorfront", BRESCHEN_FRONT[0]!.x, 29.5, "niemandsland"),
  nk("vorfront-e", SAP_X[1]!, 34.5, "niemandsland"),

  // --- Frontlinie: Sap-Schleusen (eng), vier Feuernischen, Laufgang mit den
  //     Traversen-Durchgängen (eng), Bresche.
  eng(nk("sap-w", SAP_X[0]!, LUECKE_Z, "frontlinie", IN_GRABEN)),
  eng(nk("sap-e", SAP_X[1]!, LUECKE_Z, "frontlinie", IN_GRABEN)),
  nk("front-fw", NISCHEN_X[0]!, NISCHE_Z, "frontlinie", IN_GRABEN),
  nk("front-w", NISCHEN_X[1]!, NISCHE_Z, "frontlinie", IN_GRABEN),
  nk("front-front", NISCHEN_X[2]!, NISCHE_Z, "frontlinie", IN_GRABEN),
  nk("front-e", NISCHEN_X[3]!, NISCHE_Z, "frontlinie", IN_GRABEN),
  // Bresche-Kontaktknoten in der „Pumpenstand"-Lücke (x 7). Er liegt **im**
  // getaggten Brustwehr-Segment (Kontaktpunkt: mit stehender Wand nicht
  // begehbar, siehe Begehbarkeits-Gegenprobe) und dort auf Feldhöhe an der
  // Außenkante — von dort strömt der Feind durch die Lücke in den Graben, und
  // umgekehrt kommt eine Kapsel auch wieder aufs Feld hinaus. Die West-Bresche
  // („Panzerwrack", x −21) hat keinen Knoten — reines Loch (Audit M7 → AP7).
  eng(nk("bresche-front", BRESCHEN_FRONT[0]!.x, BW_Z0 + 1.2, "frontlinie")),
  nk("rl-1", NISCHEN_X[0]!, LAUFGANG_Z, "frontlinie", IN_GRABEN),
  nk("rl-2", NISCHEN_X[1]!, LAUFGANG_Z, "frontlinie", IN_GRABEN),
  nk("rl-3", NISCHEN_X[2]!, LAUFGANG_Z, "frontlinie", IN_GRABEN),
  nk("rl-4", NISCHEN_X[3]!, LAUFGANG_Z, "frontlinie", IN_GRABEN),
  eng(nk("rl-a", TRAVERSEN_X[0]!, LAUFGANG_Z, "frontlinie", IN_GRABEN)),
  eng(nk("rl-b", TRAVERSEN_X[1]!, LAUFGANG_Z, "frontlinie", IN_GRABEN)),
  eng(nk("rl-c", TRAVERSEN_X[2]!, LAUFGANG_Z, "frontlinie", IN_GRABEN)),
];

const auf = (von: string, nach: string): NavKante => ({
  von,
  nach,
  offen: true,
});
const zu = (von: string, nach: string): NavKante => ({
  von,
  nach,
  offen: false,
});

const navKanten: NavKante[] = [
  // Spawns → seitlich am Erdwall vorbei → Niemandsland
  ...SPAWNS.flatMap((s) => [
    auf(`spawn-${s.id}`, `aus-${s.id}1`),
    auf(`aus-${s.id}1`, `aus-${s.id}2`),
  ]),
  auf("aus-w2", "nm-w1"),
  auf("aus-m2", "nm-m1"),
  auf("aus-m2", "nm-w1"),
  auf("aus-m2", "nm-e1"),
  auf("aus-e2", "nm-e1"),
  // Niemandsland-Bahnen → Alt-Frontlinie (quer begehbar) → weiter nach Süden
  auf("nm-w1", "alt-w"),
  auf("nm-m1", "alt-m"),
  auf("nm-e1", "alt-e"),
  auf("nm-w1", "cr-w"),
  auf("cr-w", "alt-w"),
  auf("cr-w", "nm-w2"),
  auf("nm-e1", "cr-e"),
  auf("cr-e", "alt-e"),
  auf("cr-e", "nm-e2"),
  auf("alt-w", "alt-mw"),
  auf("alt-mw", "alt-m"),
  auf("alt-m", "alt-me"),
  auf("alt-me", "alt-e"),
  auf("alt-w", "nm-w2"),
  auf("alt-m", "nm-m2"),
  auf("alt-e", "nm-e2"),
  auf("nm-w2", "nm-m2"),
  auf("nm-e2", "nm-m2"),
  // Niemandsland → die drei Anmarschpunkte vor der Linie. Bewusst KEINE
  // Querkante zwischen ihnen: die drei Bahnen bleiben getrennt, und der Raum
  // dazwischen kann Deckung tragen.
  // Verstärkungs-Knoten: Sackgasse hinter dem Mauerrest, nur über nm-m2
  // angebunden (eine Kante nach `vorfront` liefe durch den Mauerrest).
  auf("nm-m2", "reinforcement-front"),
  auf("nm-w2", "vorfront-w"),
  auf("nm-m2", "vorfront"),
  auf("nm-e2", "vorfront-e"),
  // Niemandsland → Frontlinie (Sap-Schleusen; immer offen)
  auf("vorfront-w", "sap-w"),
  auf("vorfront-e", "sap-e"),
  auf("sap-w", "front-w"),
  auf("sap-e", "front-e"),
  // Bresche-Kontakt („Pumpenstand", x 7): an die Nische gehängt; die Kante ins
  // Niemandsland ist zu und öffnet erst, wenn AP4-03 das Parapet aufreißt.
  auf("front-front", "bresche-front"),
  zu("bresche-front", "vorfront"),
  // Feuernischen ↔ Laufgang (Zickzack um die Traversen)
  auf("front-fw", "rl-1"),
  auf("front-w", "rl-2"),
  auf("front-front", "rl-3"),
  auf("front-e", "rl-4"),
  auf("rl-1", "rl-a"),
  auf("rl-a", "rl-2"),
  auf("rl-2", "rl-b"),
  auf("rl-b", "rl-3"),
  auf("rl-3", "rl-c"),
  auf("rl-c", "rl-4"),
];

const navGraph: NavGraph = { knoten: navKnoten, kanten: navKanten };

// ---------------------------------------------------------------------------
// Semantische Metadaten
// ---------------------------------------------------------------------------

/** Die Munitionskiste im Laufgang, zwischen zweiter Nische und Mitte. */
const MUNITIONSKISTE: Vec3 = { x: -3, y: IN_GRABEN, z: LAUFGANG_Z };

/** Feind-Spawnpunkte (= `feindAnmarsch` = `abschnitt.spawnPunkte`). */
const FEIND_SPAWNS: Vec3[] = SPAWNS.map((s) => ({
  x: s.x,
  y: AUF_FELD,
  z: SPAWN_Z,
}));

const meta: SektorMeta = {
  // Lückenlose Z-Bänder über die volle Breite (Feindseite nach Süden).
  zonen: [
    {
      id: "feindseite",
      bounds: aabb(-GRENZE_X, NL_MAX_Z, GRENZE_X, GRENZE_NORD),
    },
    {
      id: "niemandsland",
      bounds: aabb(-GRENZE_X, NL_MIN_Z, GRENZE_X, NL_MAX_Z),
    },
    {
      id: "frontlinie",
      bounds: aabb(-GRENZE_X, GRENZE_SUED, GRENZE_X, FRONT_MAX_Z),
    },
  ],
  frontLinie: {
    id: "front",
    // Feuergraben + Parados. Das Südende des Grabenstummels (z < 12) liegt
    // bewusst außerhalb: wer dort steht, hält die Linie nicht.
    bounds: aabb(-GRENZE_X, FRONT_MIN_Z, GRENZE_X, FRONT_MAX_Z),
    parapetBreschen: BRESCHEN_FRONT,
    bauSlots: NISCHEN_X.slice(0, 3).map((x) => ({
      x,
      y: IN_GRABEN,
      z: NISCHE_Z,
    })),
    // Depot = die Munitionskiste im Laufgang (aus der Schusslinie).
    depot: MUNITIONSKISTE,
    zielKnoten: "front-front",
    // Nach dem Fall der Front: der Laufgang direkt hinter der „Pumpenstand"-
    // Nische (x 7) — kein Engstellen-Knoten, damit der Gegner dort ankommt.
    grabenZiel: "rl-3",
    reinfKnoten: "reinforcement-front",
    brescheZugang: { bresche: "bresche-front", davor: "vorfront" },
    // HL-02: kein Hinterland mehr — es gibt keinen Rückweg, der öffnen könnte.
    hintenKanten: [],
  },
  feindAnmarsch: FEIND_SPAWNS,
  landmark: { x: -9, y: 0, z: 39 },
  // Statische Orientierungs-Lichter für die Nacht (Petroleum-Laternen auf der
  // Grabensohle bzw. dem Feld): Kiste, Nischen, Vorfeld. Die Helligkeit stimmt
  // HL-02 Task 6 ab.
  lichter: [
    { x: -3, y: IN_GRABEN, z: LAUFGANG_Z }, // Laufgang an der Munitionskiste
    { x: -21, y: IN_GRABEN, z: NISCHE_Z }, // West-Nische (deckt „Panzerwrack" mit ab)
    { x: 14, y: IN_GRABEN, z: LAUFGANG_Z }, // Feuergraben Ost
    { x: -9, y: 8.4, z: 39 }, // Landmark-Turm (Leuchtkugel oben auf der Ruine)
    { x: 0, y: ALT_RINNE_SOHLE + 0.3, z: 44 }, // Alt-Frontlinie im Niemandsland
  ],
  // Leit-„Spines" (AP4-05) — seit AP5-05 nicht mehr gezeichnet (KONZEPT.md §10).
  spineRouten: [],
  // Spieler-Startpunkte im Feuergraben-Laufgang, klar zwischen den Traversen.
  spielerSpawn: [
    { x: 0, y: SOHLE + 0.4, z: LAUFGANG_Z },
    { x: NISCHEN_X[1]!, y: SOHLE + 0.4, z: LAUFGANG_Z },
    { x: NISCHEN_X[2]!, y: SOHLE + 0.4, z: LAUFGANG_Z },
  ],
  navGraph,
};

export const sektorGreybox: SektorData = {
  boxes,
  spawnPoints: meta.spielerSpawn,
  enemySpawnPoints: meta.feindAnmarsch,
  meta,
};

// ---------------------------------------------------------------------------
// Der Abschnitt (HL-02): die spielrelevanten Plätze
// ---------------------------------------------------------------------------

/** Halbe Länge der Brüstungslinie je Nische (die Nischen sind 9 m breit). */
const BRUESTUNG_HALB = 3.5;

const NISCHEN: NischeDef[] = NISCHEN_X.map((x, i) => ({
  id: `nische-${i + 1}`,
  bruestungsLinie: {
    a: { x: x - BRUESTUNG_HALB, y: BRUSTWEHR_OBERKANTE, z: BW_Z0 + BW_DICKE },
    b: { x: x + BRUESTUNG_HALB, y: BRUSTWEHR_OBERKANTE, z: BW_Z0 + BW_DICKE },
  },
  // Feldseitig 1 m vor der Brustwehr-Außenkante, mittig vor der Nische.
  kletterPunkt: { x, y: AUF_FELD, z: BW_Z0 + BW_DICKE + 1.0 },
  // Vorläufig (Task 2 setzt die echten Werte): Angriffslinie feldseitig am Fuß.
  angriffsLinie: {
    a: { x: x - BRUESTUNG_HALB, y: AUF_FELD, z: BW_Z0 + BW_DICKE },
    b: { x: x + BRUESTUNG_HALB, y: AUF_FELD, z: BW_Z0 + BW_DICKE },
  },
  landePunkt: { x, y: FEUERTRITT_OBERKANTE, z: BW_Z0 - 0.5 },
  vorKnoten: "",
  grabenKnoten: "",
}));

export const abschnitt: AbschnittDef = {
  nischen: NISCHEN,
  spawnPunkte: FEIND_SPAWNS,
  // Feste Plätze für die Fundstellen (Leiche, Kiste, Tornister): im Laufgang,
  // in den Nischen, am Ende des Grabenstummels und im Vorfeld — dort frei von
  // Trichterrändern, Draht und Sap-Rampen.
  fundKandidaten: [
    { x: -27, y: IN_GRABEN, z: LAUFGANG_Z },
    { x: -10.5, y: IN_GRABEN, z: LAUFGANG_Z },
    { x: 10.5, y: IN_GRABEN, z: LAUFGANG_Z },
    { x: 27, y: IN_GRABEN, z: LAUFGANG_Z },
    { x: -25, y: IN_GRABEN, z: NISCHE_Z },
    { x: -10, y: IN_GRABEN, z: NISCHE_Z },
    { x: 4, y: IN_GRABEN, z: NISCHE_Z },
    { x: 18, y: IN_GRABEN, z: NISCHE_Z },
    { x: STUMMEL_X, y: IN_GRABEN, z: STUMMEL_ENDE_Z + 0.8 },
    { x: -11, y: AUF_FELD, z: 30 },
    { x: 12, y: AUF_FELD, z: 30.5 },
    { x: -20, y: ALT_RINNE_SOHLE + 0.2, z: 44 },
  ],
  // Requisiten an den Wänden (Parados, Traversen-Flanken) und im Vorfeld.
  requisitenKandidaten: [
    { x: -24, y: IN_GRABEN, z: LG_Z0 + 0.4 },
    { x: -9, y: IN_GRABEN, z: LG_Z0 + 0.4 },
    { x: 5, y: IN_GRABEN, z: LG_Z0 + 0.4 },
    { x: 19, y: IN_GRABEN, z: LG_Z0 + 0.4 },
    { x: 29, y: IN_GRABEN, z: LG_Z0 + 0.4 },
    { x: -16.9, y: IN_GRABEN, z: NISCHE_Z },
    { x: 11.1, y: IN_GRABEN, z: NISCHE_Z },
    { x: -20, y: AUF_FELD, z: 31 },
    { x: 20, y: AUF_FELD, z: 40 },
  ],
  munitionskiste: MUNITIONSKISTE,
  // Laufgang → Parados-Mündung → abgeschlossenes Südende des Stummels.
  uebergangStrecke: [
    { x: STUMMEL_X, y: IN_GRABEN, z: LAUFGANG_Z },
    { x: STUMMEL_X, y: IN_GRABEN, z: (LG_Z0 + PARADOS_Z_AUSSEN) / 2 },
    { x: STUMMEL_X, y: IN_GRABEN, z: STUMMEL_ENDE_Z + 0.6 },
  ],
};
