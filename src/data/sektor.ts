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
//  - **Niemandsland (ab der Brustwehr, z 23,6…26,4, bis 58)** — Trichter, Draht, Turmruine, eine quer
//    laufende begehbare Alt-Frontlinie. Kein offener Weg in den Graben: die
//    Toten ziehen vor ihr Brüstungs-Segment und klettern erst hinein, wenn es
//    offen ist (HL-06).
//  - **Feuergraben (z 15…26,4)** — gebrochen (HL-50, Variante B): 4 verschieden
//    geformte Feuernischen, 3 verschieden dicke Traversen, dahinter je ein
//    Durchgang; der Laufweg knickt sechsmal. Form und alles Abgeleitete stehen
//    in `graben.ts`. Sohle −2,7 · Feuertritt −0,80 · Brustwehr 0,58 + Sandsack-
//    Krone 0,70; vor jeder Nische ein Brüstungs-Segment (HL-06).
//  - **Hinterer Graben (z 7,2…12,4)** — HL-68, Variante C: drei Verbindungen
//    nach vorn, zwei Rundwege; hier liegen Kiste und Telefon. Nach Süden geht
//    der Stummel ab (Weg zum Übergang, HL-08). Südgrenze z 0.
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
  SchildDef,
} from "../sim/sektor";
import {
  baueGraben,
  grabenNetz,
  hinterland,
  BRUSTWEHR_DICKE,
  DURCHGAENGE,
  FEUERTRITT_TIEFE,
  HINTEN_Z,
  NISCHEN_FORM,
  STUMMEL,
  traversenWege,
  VORDERKANTE,
} from "./graben";
import {
  bodenPlatten,
  modul,
  BRUSTWEHR_OBERKANTE,
  FEUERTRITT_OBERKANTE,
  GRABEN_SOHLE,
  OBERFLAECHE,
  type Rechteck,
} from "./module";

function raw(center: Vec3, size: Vec3): LevelBox {
  return { center, size };
}

// ---------------------------------------------------------------------------
// Grundmaße
// ---------------------------------------------------------------------------

// Kartengrenze (unsichtbare Sperrwände, AP5-03). HL-02: Süden von z −48 auf
// z 8; HL-68: auf z 0, hinter den hinteren Graben mit seinem Stummel.
const GRENZE_X = 32;
const GRENZE_NORD = 72;
const GRENZE_SUED = 0;

// Zonen-Grenzen (lückenlose Z-Bänder über die volle Breite).
const FRONT_MIN_Z = 7; // Linien-Bounds: beide Gräben, ohne den Stummel
const FRONT_MAX_Z = 28;
const NL_MIN_Z = 28;
const NL_MAX_Z = 58;

const SOHLE = GRABEN_SOHLE; // −2,7
const CATCH_UNTEN = SOHLE - 0.8;
const IN_GRABEN = SOHLE + 0.2; // Marker knapp über der Grabensohle (−2,5)
const AUF_FELD = 0.2; // Marker knapp über der Geländeoberkante

// --- Feuergraben (Front) ---------------------------------------------------
/**
 * In diesem Rechteck baut `graben.ts` Erde und Graben; nördlich davon schließt
 * das Niemandsland an. Breiter als die Karte: Die Grabenenden sind zu.
 */
const GRABEN_RAND: Rechteck = {
  minX: -GRENZE_X - 4,
  maxX: GRENZE_X + 4,
  minZ: GRENZE_SUED - 4,
  maxZ: NL_MIN_Z,
};
/** Halbe Länge eines Brüstungs-Segments. */
const BRUESTUNG_HALB = 3.5;
/** Die Toten stehen 0,4 m vor der Brustwehr-Außenkante … */
const ANGRIFF_VOR = BRUSTWEHR_DICKE + 0.4;
/** … der Kletterpunkt (= `vor-N`) liegt 1 m davor. */
const KLETTER_VOR = BRUSTWEHR_DICKE + 1.0;
// Stacheldraht (HL-14, [C]): ein 4 m tiefer Gürtel 2 m vor der Brustwehr,
// je Nische etwas breiter als das Segment (zwischen den Nischen bleiben Gassen).
const DRAHT_VOR = BRUSTWEHR_DICKE + 2.0;
const DRAHT_TIEFE = 4.0; // Spieltest S4MW 15.12. (vorher 3 m)
const DRAHT_HALB = 4.5;
/**
 * Landepunkt nach dem Klettern (HL-06, Task 3): auf der dritten der vier
 * Feuertritt-Stufen (Oberkante −1,275), 0,2 m hinter ihrer Vorderkante. Die
 * Kapsel (r 0,35) endet so 0,05 m vor der obersten Stufe und steht frei; auf der
 * obersten Stufe selbst (0,6 m tief) stünde sie halb in der Brustwehr oder im
 * Spieler.
 */
const LANDE_STUFE = 2;
const LANDE_Y =
  GRABEN_SOHLE +
  ((LANDE_STUFE + 1) / 4) * (FEUERTRITT_OBERKANTE - GRABEN_SOHLE);
const LANDE_ZURUECK = FEUERTRITT_TIEFE * (1 - LANDE_STUFE / 4) - 0.2;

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

/**
 * HL-40: Flanken-Spawns in den Ecken der Feindseite, hinter je einem breiten
 * Erdwall (x ±29,5, 7 m breit) außer Sicht. Ab Etappe 3 kommt dort ab und zu
 * ein Trupp heraus, tritt zur Mitte hin hinter dem Wall hervor und läuft
 * außen an den Ruinen vorbei in die Flanken-Trichter (`cr-w`/`cr-e`). **[C]**
 */
const FLANKEN = [
  { id: "fw", x: -30, aus: -24, rand: -30 },
  { id: "fe", x: 30, aus: 24, rand: 30 },
] as const;
const FLANKEN_WALL_X = 29.5;
const FLANKEN_WALL_BREITE = 7;
const FLANKEN_SPAWNS: Vec3[] = FLANKEN.map((f) => ({
  x: f.x,
  y: AUF_FELD,
  z: SPAWN_Z,
}));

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

/** Höhe einer unsichtbaren Sperre über einer Krone (höher als ein Sprung). */
const KRONEN_SPERRE = 8;

/**
 * Unsichtbare Sperre über einer Krone: Dort käme kein Toter hin, also darf auch
 * der Spieler nicht hinauf. Schüsse und Blicke gehen hindurch.
 */
function nichtBetretbar(r: Rechteck, krone: number): LevelBox {
  return {
    ...raw(
      {
        x: (r.minX + r.maxX) / 2,
        y: krone + KRONEN_SPERRE / 2,
        z: (r.minZ + r.maxZ) / 2,
      },
      { x: r.maxX - r.minX, y: KRONEN_SPERRE, z: r.maxZ - r.minZ },
    ),
    unsichtbar: true,
  };
}

/** Hohe Deckung, auf die man springen könnte, samt Sperre darüber (#217). */
function ruine(
  cx: number,
  cz: number,
  sx: number,
  sz: number,
  top: number,
): LevelBox[] {
  const r = {
    minX: cx - sx / 2,
    maxX: cx + sx / 2,
    minZ: cz - sz / 2,
    maxZ: cz + sz / 2,
  };
  return [deckung(cx, cz, sx, sz, top), nichtBetretbar(r, top)];
}

// ---------------------------------------------------------------------------
// Geometrie
// ---------------------------------------------------------------------------

/** Die begehbare Rinne der verfallenen Alt-Frontlinie im Niemandsland. */
const ALT_RINNE: Rechteck = { minX: -30, maxX: 30, minZ: 42, maxZ: 46 };
// 0,4 m tief — flacher als STEP_HEIGHT (0,5), also ohne Sprung hinein UND heraus.
const ALT_RINNE_SOHLE = -0.4;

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
  feldRoh(0, GRENZE_SUED - 4 - 200, 96, 400), // Süd (bis z = −4)
  // Flache Trichterränder / Erdhaufen im Umland (≤ 1,1 m — keine Wand).
  deckung(-42, 34, 8, 6, 0.8),
  deckung(-48, -16, 9, 7, 1.0),
  deckung(43, 28, 7, 6, 0.8),
  deckung(48, -22, 10, 7, 1.1),
  deckung(-14, 84, 9, 6, 0.8),
  deckung(18, 90, 7, 5, 0.7),
  deckung(-12, -14, 7, 5, 0.7),
  deckung(20, -20, 8, 6, 1.0),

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
  // HL-40: Erdwälle vor den Flanken-Spawns.
  ...[-1, 1].map((seite) =>
    deckung(
      seite * FLANKEN_WALL_X,
      WALL_Z,
      FLANKEN_WALL_BREITE,
      WALL_TIEFE,
      WALL_HOEHE,
    ),
  ),

  // === Niemandsland + Feindseite: Geländefläche (z 28…76) mit Aussparung für
  //     die Alt-Frontlinien-Rinne; davor schließt der Graben an. ============
  ...bodenPlatten(
    {
      minX: -GRENZE_X - 4,
      maxX: GRENZE_X + 4,
      minZ: GRABEN_RAND.maxZ,
      maxZ: GRENZE_NORD + 4,
    },
    [ALT_RINNE],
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
  ...ruine(-25, 36, 6, 5, 1.6),
  ...ruine(26, 36, 6, 5, 1.6),
  ...ruine(-25, 51, 6, 5, 1.4),
  ...ruine(26, 51, 6, 5, 1.4),
  ...ruine(7, 50, 5, 5, 1.5),
  // Mauerrest, hinter dem der verdeckte `reinforcement-front`-Knoten liegt
  // (nördlich davon, feindseitig bei (−2 · 35,75), außerhalb aller Nav-Kanten).
  // 2,0 m hoch: verdeckt auch den Kopf (y + 1,7) vor allen Nischen-Augen —
  // geprüft in `src/data/sektor.test.ts`.
  ...ruine(-2, 33.5, 5, 3, 2.0),
  // Draht / flache Trichter (≤ 0,45 m — überschreitbar, dürfen auf Bahnen).
  deckung(-16, 32, 4, 3, 0.4),
  deckung(0, 33, 4, 3, 0.4),
  deckung(16, 32, 4, 3, 0.4),

  // === Feuergraben (HL-50): Erde, Feuertritt, Laufrost, Verbau aus den
  //     Flächen in `graben.ts`. ==============================================
  ...baueGraben(GRABEN_RAND, FELD_UNTEN),
  // Auf die Traversen kommt man hinauf (HL-50): Die Toten klettern nach.
  // Hinter den Parados kommt keiner: Sonst spränge man vom Feuertritt über eine
  // Traverse dorthin, wo kein Toter hinkommt (#217).
  ...hinterland(GRABEN_RAND).map((r) => nichtBetretbar(r, OBERFLAECHE)),
];

// ---------------------------------------------------------------------------
// Nav-Graph (AP4-02) — handgepflegt entlang der begehbaren Route. Das Nav-Netz
// deckt die Anmarschwege und den Feuergraben ab (die Feind-KI läuft darin).
// Jede Kante schuldet dem Begehbarkeits-Test (`navgraph-begehbarkeit.test.ts`).
// Auch im Grabenstummel steht einer (`h-s`): Dort suchen die Toten mit.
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

/** Knoten und Kanten im Graben, abgeleitet aus seiner Form (HL-50). */
const IM_GRABEN = grabenNetz(IN_GRABEN);

const navKnoten: NavKnoten[] = [
  // --- Feindseite: die Spawnplätze hinter den Erdwällen und je zwei Austritts-
  //     Knoten (seitlich am Wall vorbei, dann südlich davor).
  ...SPAWNS.flatMap((s) => [
    nk(`spawn-${s.id}`, s.x, SPAWN_Z, "feindseite"),
    nk(`aus-${s.id}1`, s.x + s.aus * AUSTRITT_DX, SPAWN_Z, "feindseite"),
    nk(`aus-${s.id}2`, s.x + s.aus * AUSTRITT_DX, AUSTRITT_Z, "niemandsland"),
  ]),
  // HL-40: Flanken-Spawns → zur Mitte hinter dem Wall hervor → außen an den
  // Ruinen (x ±25, z 51) vorbei → Flanken-Trichter.
  ...FLANKEN.flatMap((f) => [
    nk(`spawn-${f.id}`, f.x, SPAWN_Z, "feindseite"),
    nk(`aus-${f.id}1`, f.aus, SPAWN_Z, "feindseite"),
    nk(`aus-${f.id}2`, f.aus, AUSTRITT_Z, "niemandsland"),
    // Schmal zwischen Ruine und Kartengrenze: genau durchlaufen.
    eng(nk(`rand-${f.id}1`, f.rand, 54.5, "niemandsland")),
    eng(nk(`rand-${f.id}2`, f.rand, 48, "niemandsland")),
  ]),

  // --- Niemandsland: drei Bahnen (x −16 / 0 / +16) und die Alt-Frontlinie
  //     quer (z ≈ 44, begehbare Rinne).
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
  // Verdeckter Watchdog-Reloc-Knoten (nie im Sichtfeld): liegt feindseitig
  // hinter dem Mauerrest bei (−2 · 33,5) — von keiner Nische aus sichtbar.
  nk("reinforcement-front", -2, 35.75, "niemandsland"),
  // Die drei Anmarschpunkte vor der Linie.
  nk("vorfront-w", -7, 34.5, "niemandsland"),
  nk("vorfront", 7, 29.5, "niemandsland"),
  nk("vorfront-e", 21, 34.5, "niemandsland"),
  // HL-06: je Nische ein Knoten auf dem Feld vor der Brüstung (am
  // Kletterpunkt). Von hier gibt es keine Kante in den Graben — hinein geht
  // es nur durchs Klettern über ein offenes Segment.
  ...NISCHEN_FORM.map((n, i) =>
    nk(
      `vor-${i + 1}`,
      n.bruestungX,
      n.bruestungZ + KLETTER_VOR,
      "niemandsland",
    ),
  ),

  // --- Frontlinie: Nischen und Durchgänge (Engstellen).
  ...IM_GRABEN.knoten,
];

const auf = (von: string, nach: string): NavKante => ({
  von,
  nach,
  offen: true,
});

const navKanten: NavKante[] = [
  // HL-40: Flanken-Spawns zu den Flanken-Trichtern.
  ...FLANKEN.flatMap((f) => [
    auf(`spawn-${f.id}`, `aus-${f.id}1`),
    auf(`aus-${f.id}1`, `aus-${f.id}2`),
    auf(`aus-${f.id}2`, `rand-${f.id}1`),
    auf(`rand-${f.id}1`, `rand-${f.id}2`),
    auf(`rand-${f.id}2`, f.id === "fw" ? "cr-w" : "cr-e"),
  ]),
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
  // HL-06: keine Querkante nm-w2 ↔ nm-m2 mehr. Seit die Toten aus dem Westen
  // auch vor die Ost-Nischen ziehen, liefen sie darüber — und mit ihrer
  // seitlichen Marschspur (±2,4 m) in die Turmruine (−9 · 39) daneben. Der
  // Weg nach Osten führt über die Alt-Frontlinie oder die Vorfeld-Knoten.
  auf("nm-e2", "nm-m2"),
  // Niemandsland → die drei Anmarschpunkte vor der Linie. Bewusst KEINE
  // Querkante zwischen ihnen: die drei Bahnen bleiben getrennt, und der Raum
  // dazwischen kann Deckung tragen.
  // Reloc-Knoten: Sackgasse hinter dem Mauerrest, nur über nm-m2
  // angebunden (eine Kante nach `vorfront` liefe durch den Mauerrest).
  auf("nm-m2", "reinforcement-front"),
  auf("nm-w2", "vorfront-w"),
  auf("nm-m2", "vorfront"),
  auf("nm-e2", "vorfront-e"),
  // Anmarschpunkte → die Knoten vor den vier Nischen (HL-06). Bewusst KEINE
  // Kante von dort in den Graben.
  auf("vorfront-w", "vor-1"),
  auf("vorfront-w", "vor-2"),
  auf("vorfront", "vor-2"),
  auf("vorfront", "vor-3"),
  auf("vorfront-e", "vor-3"),
  auf("vorfront-e", "vor-4"),
  // Nische ↔ Durchgang ↔ Nische (Zickzack um die Traversen).
  ...IM_GRABEN.kanten,
];

const navGraph: NavGraph = { knoten: navKnoten, kanten: navKanten };

// ---------------------------------------------------------------------------
// Die vier Nischen mit ihrem Brüstungs-Segment (HL-06)
// ---------------------------------------------------------------------------

const NISCHEN: NischeDef[] = NISCHEN_FORM.map(
  ({ knoten, bruestungX: x, bruestungZ: z }, i) => ({
    id: `nische-${i + 1}`,
    // Innenkante der Brustwehr in Kronenhöhe: daran misst die Sim, ob der
    // Spieler am Segment steht.
    bruestungsLinie: {
      a: { x: x - BRUESTUNG_HALB, y: BRUSTWEHR_OBERKANTE, z },
      b: { x: x + BRUESTUNG_HALB, y: BRUSTWEHR_OBERKANTE, z },
    },
    // Feldseitig 0,4 m vor der Außenkante, Fußhöhe: hier stehen die Toten.
    angriffsLinie: {
      a: { x: x - BRUESTUNG_HALB, y: OBERFLAECHE, z: z + ANGRIFF_VOR },
      b: { x: x + BRUESTUNG_HALB, y: OBERFLAECHE, z: z + ANGRIFF_VOR },
    },
    // Außenkante der Brustwehr in Kronenhöhe (Kletterbahn über die Krone).
    kroneAussen: {
      a: {
        x: x - BRUESTUNG_HALB,
        y: BRUSTWEHR_OBERKANTE,
        z: z + BRUSTWEHR_DICKE,
      },
      b: {
        x: x + BRUESTUNG_HALB,
        y: BRUSTWEHR_OBERKANTE,
        z: z + BRUSTWEHR_DICKE,
      },
    },
    // Feldseitig 1 m vor der Brustwehr-Außenkante, mittig vor der Nische.
    kletterPunkt: { x, y: AUF_FELD, z: z + KLETTER_VOR },
    // Auf einer Stufe des Feuertritts der Nische, mittig (echter Boden).
    landePunkt: { x, y: LANDE_Y, z: z - LANDE_ZURUECK },
    vorKnoten: `vor-${i + 1}`,
    grabenKnoten: knoten,
    drahtZone: {
      minX: x - DRAHT_HALB,
      maxX: x + DRAHT_HALB,
      minZ: z + DRAHT_VOR,
      maxZ: z + DRAHT_VOR + DRAHT_TIEFE,
    },
  }),
);

// ---------------------------------------------------------------------------
// Semantische Metadaten
// ---------------------------------------------------------------------------

/**
 * Die Munitionskiste im hinteren Graben (HL-68), gegenüber der Stummel-Mündung:
 * Wer nachfüllt, lässt die Brüstung allein.
 */
const MUNITIONSKISTE: Vec3 = { x: -3.8, y: IN_GRABEN, z: 8.85 };

/** Das Feldtelefon (#137) hinten im Osten, am Knick: Man sieht es von weitem. */
const FELDTELEFON: Vec3 = { x: 12.3, y: IN_GRABEN, z: 11.3 };

/** Mitte eines Durchgangs (0 = West) auf der Sohle, um `dx` versetzt. */
const imDurchgang = (i: number, dx: number): Vec3 => {
  const d = DURCHGAENGE[i]!;
  return {
    x: (d.minX + d.maxX) / 2 + dx,
    y: IN_GRABEN,
    z: (d.minZ + d.maxZ) / 2,
  };
};
/** Ein Platz auf der Sohle (x, z). */
const imGraben = (x: number, z: number): Vec3 => ({ x, y: IN_GRABEN, z });
/** Mitte des Stummels zum nächsten Abschnitt. */
const STUMMEL_X = (STUMMEL.minX + STUMMEL.maxX) / 2;

/** Wegweiser: [Text, Pfeil vom Betrachter aus, x, z, Reihe]. */
const SCHILDER: SchildDef[] = (
  [
    // Vorn neben den Einmündungen: was es hinten gibt.
    ["MUNITION", "links", -21, 17.75, 0],
    ["MUNITION", "links", 4.25, 15.35, 0],
    ["TELEFON", "links", 4.25, 15.35, 1],
    ["TELEFON", "rechts", 23.1, 17.75, 0],
    // Hinten, wo die mittlere Verbindung ankommt.
    ["MUNITION", "rechts", 2.3, 7.55, 0],
    ["TELEFON", "links", 2.3, 7.55, 1],
    // Hinten am Ende jedes Gangs: wo es nach vorn geht.
    ["FRONT", "rechts", -23.65, 11.3, 0],
    ["FRONT", "links", 3.05, 8.5, 0],
    ["FRONT", "rechts", 1.55, 10.9, 0],
    ["FRONT", "links", 21.85, 9.5, 0],
  ] as const
).map(([text, pfeil, x, z, reihe]) => ({
  text,
  pfeil,
  pos: imGraben(x, z),
  reihe,
}));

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
    // Beide Gräben (HL-68), ohne den Stummel zum nächsten Abschnitt.
    bounds: aabb(-GRENZE_X, FRONT_MIN_Z, GRENZE_X, FRONT_MAX_Z),
    bauSlots: NISCHEN_FORM.slice(0, 3).map((n) => ({
      x: n.bruestungX,
      y: IN_GRABEN,
      z: n.bruestungZ - FEUERTRITT_TIEFE - 1.2,
    })),
    // Depot = die Munitionskiste im hinteren Graben.
    depot: MUNITIONSKISTE,
    // Verdeckter Reloc-Knoten für den Watchdog.
    reinfKnoten: "reinforcement-front",
  },
  // HL-06: dieselbe Liste wie `abschnitt.nischen`.
  nischen: NISCHEN,
  traversen: traversenWege(SOHLE),
  vorderkante: VORDERKANTE,
  feindAnmarsch: FEIND_SPAWNS,
  landmark: { x: -9, y: 0, z: 39 },
  // Statische Orientierungs-Lichter für die Nacht (Petroleum-Laternen auf der
  // Grabensohle bzw. dem Feld): an den drei Einmündungen, bei der Kiste, im
  // Vorfeld. Höchstens sechs (`NACHT.lichterJeMaterial`).
  lichter: [
    { x: -20.9, y: IN_GRABEN, z: 17.9 }, // West-Nische, neben der Verbindung
    { x: 4.2, y: IN_GRABEN, z: 15.5 }, // Mitte, an der Verbindung nach hinten
    { x: 23.2, y: IN_GRABEN, z: 17.9 }, // Ost-Nische, neben der Verbindung
    { x: -5.6, y: IN_GRABEN, z: 8.95 }, // Hinten, neben der Kiste
    { x: -9, y: 8.4, z: 39 }, // Landmark-Turm (Leuchtkugel oben auf der Ruine)
    { x: 0, y: ALT_RINNE_SOHLE + 0.3, z: 44 }, // Alt-Frontlinie im Niemandsland
  ],
  hinterGrabenBisZ: 13.5,
  schilder: SCHILDER,
  // Leit-„Spines" (AP4-05) — seit AP5-05 nicht mehr gezeichnet (KONZEPT.md §10).
  spineRouten: [],
  // Spieler-Startpunkte hinten in den mittleren Nischen: Der erste Blick geht
  // zur Brüstung, nicht vor eine Traversen-Wand.
  spielerSpawn: NISCHEN_FORM.slice(1, 3).map((n) => ({
    x: n.bruestungX,
    y: SOHLE + 0.4,
    z: HINTEN_Z,
  })),
  navGraph,
};

export const sektorGreybox: SektorData = {
  boxes,
  spawnPoints: meta.spielerSpawn,
  enemySpawnPoints: meta.feindAnmarsch,
  flankenSpawnPoints: FLANKEN_SPAWNS,
  meta,
};

// ---------------------------------------------------------------------------
// Der Abschnitt (HL-02): die spielrelevanten Plätze
// ---------------------------------------------------------------------------

export const abschnitt: AbschnittDef = {
  nischen: NISCHEN,
  spawnPunkte: FEIND_SPAWNS,
  // Feste Plätze für die Fundstellen (Leiche, Kiste, Tornister): in den Nischen
  // und Durchgängen, im hinteren Graben samt Stummel und im Vorfeld — dort frei von
  // Trichterrändern und Draht.
  fundKandidaten: [
    { x: -29, y: IN_GRABEN, z: 18.4 },
    { x: -24.2, y: IN_GRABEN, z: 19.6 },
    imDurchgang(0, 0),
    { x: -11, y: IN_GRABEN, z: 20 },
    { x: -2.6, y: IN_GRABEN, z: 21.4 },
    imDurchgang(1, -2),
    // Hinten (HL-68): wer sucht, lässt die Brüstung allein.
    imGraben(-18.4, 10.9),
    imGraben(-9, 8),
    imGraben(STUMMEL_X, STUMMEL.minZ + 0.9),
    imGraben(7, 10.6),
    imGraben(17, 9.9),
    { x: 5, y: IN_GRABEN, z: 19.8 },
    imDurchgang(2, 0),
    { x: 24.4, y: IN_GRABEN, z: 20.4 },
    { x: 29.4, y: IN_GRABEN, z: 18.6 },
    { x: -12, y: AUF_FELD, z: 30 },
    { x: 14.4, y: AUF_FELD, z: 29 },
    { x: -20, y: ALT_RINNE_SOHLE + 0.2, z: 44 },
  ],
  // Requisiten an den Wänden und im Vorfeld, nie in einer Einmündung.
  requisitenKandidaten: [
    { x: -31, y: IN_GRABEN, z: 20 },
    { x: -26.4, y: IN_GRABEN, z: 17.9 },
    { x: -11.7, y: IN_GRABEN, z: 19.4 },
    { x: -1.95, y: IN_GRABEN, z: 19.6 },
    { x: 4.5, y: IN_GRABEN, z: 18.6 },
    { x: 13, y: IN_GRABEN, z: 19.6 },
    { x: 18, y: IN_GRABEN, z: 20 },
    { x: 26.5, y: IN_GRABEN, z: 17.9 },
    { x: 31, y: IN_GRABEN, z: 20.4 },
    imGraben(-14.5, 11.9),
    imGraben(-1.2, 7.7),
    imGraben(9.2, 11.5),
    imGraben(18, 8.9),
    { x: -20, y: AUF_FELD, z: 34 },
    { x: 20, y: AUF_FELD, z: 40 },
  ],
  munitionskiste: MUNITIONSKISTE,
  feldtelefon: FELDTELEFON,
  // Vom hinteren Graben in den Stummel bis an sein abgeschlossenes Südende.
  uebergangStrecke: [
    imGraben(STUMMEL_X, 8.2),
    imGraben(STUMMEL_X, STUMMEL.maxZ - 1.2),
    imGraben(STUMMEL_X, STUMMEL.minZ + 0.6),
  ],
  // HL-08: Die Nachzügler kommen aus den Flanken, laufen zur Stummel-Mündung
  // und von dort zum Spieler.
  nachzueglerPunkte: [
    { x: -29, y: IN_GRABEN, z: 18.4 },
    { x: 29.4, y: IN_GRABEN, z: 18.4 },
    { x: -27, y: IN_GRABEN, z: 20 },
    { x: 27, y: IN_GRABEN, z: 20.4 },
  ],
  uebergangKnoten: "h-4",
};

// ---------------------------------------------------------------------------
// Neu gewürfelter Abschnitt (HL-08): Requisiten-Arten und Lichtstimmungen
// ---------------------------------------------------------------------------

/** Art eines Requisits — nur Optik, ohne Kollider. */
export type RequisitArt = "kiste" | "fass" | "sandsaecke" | "drahtrolle";

export const REQUISIT_ARTEN: readonly RequisitArt[] = [
  "kiste",
  "fass",
  "sandsaecke",
  "drahtrolle",
];

/**
 * Lichtstimmung eines Abschnitts: Faktoren auf Himmel- und Mond-Intensität
 * und auf das Nebelende der Nacht (`NACHT` in `src/render/nachtlicht.ts`).
 * Der Nebelbeginn (40 m) bleibt, damit Ziele auf 40 m erkennbar sind.
 */
export interface Lichtstimmung {
  id: "klar" | "dunst" | "wolkig";
  himmel: number;
  mond: number;
  nebelEnde: number;
  nebelfarbe: readonly [number, number, number];
}

export const LICHTSTIMMUNGEN: readonly Lichtstimmung[] = [
  {
    id: "klar",
    nebelfarbe: [0.08, 0.09, 0.14],
    himmel: 1,
    mond: 1,
    nebelEnde: 1,
  },
  {
    id: "dunst",
    nebelfarbe: [0.16, 0.17, 0.19],
    himmel: 0.95,
    mond: 0.9,
    nebelEnde: 0.9,
  },
  {
    id: "wolkig",
    nebelfarbe: [0.105, 0.12, 0.135],
    himmel: 0.9,
    mond: 0.9,
    nebelEnde: 1.1,
  },
];

// HL-79c: Bis hier bleibt der Blick frei. Über 24 m verliert der Nebel seine Wirkung.
export const KRISENNEBEL = {
  sichtM: 22,
  raketeM: 35,
  uebergangM: 2,
  aufzugS: 6,
} as const;
