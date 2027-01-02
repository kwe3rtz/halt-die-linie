// Gegner-Simulation: Liste von Entitäten, Anmarsch, Nahkampf.
// AP2: gerader Weg auf den Spieler. AP4-02: Wegpunkt-Folgen entlang des
// semantischen Nav-Graphen (src/sim/navgraph.ts). HL-06: jeder Tote zieht vor
// das Brüstungs-Segment seiner Nische und schlägt darauf (oder, steht der
// Spieler dahinter, über die Brüstung auf ihn); ist es offen, klettert je
// Segment einer zugleich herein und läuft im Graben weiter. In Nahkampf-
// Reichweite + Sicht (oder am Zielknoten) greift wieder das direkte Anmarsch-/
// Nahkampf-Verhalten. Den Zielknoten liefert der Aufrufer (`nav.zielFuer`),
// den verdeckten Reloc-Knoten (`reinfKnoten`) die Sektor-Metadaten.
// Deterministisch, kein Babylon/Math.random.
import type { Veteran } from "./veteran";
import {
  abstandZurSperre,
  beruehrt,
  haltAnSperre,
  schadeSperre,
  type SperrenZustand,
} from "./sperre";
import {
  SPERRE_BREMS_M,
  SPERRE_BREMSE,
  SPERRE_SCHADEN_PRO_S,
} from "../data/sperre";
import type { Vec3 } from "./math";
import { moveCapsule, sichtlinie, type CollisionWorld } from "./collision";
import { kuerzesterPfad, kuerzesterWeg, naechsterKnoten } from "./navgraph";
import { teileEin, wegAussenherum } from "./abschneiden";
import type { NavGraph, NavKnoten, NischeDef } from "./sektor";
import {
  abstieg,
  ortVon,
  waehleAufstieg,
  type Aufstieg,
  type Ort,
  type TraversenKontext,
} from "./traverse";
import {
  abstandZurLinie,
  naechstePunktAufLinie,
  schadeSegment,
  type SegmentZustand,
} from "./bruestung";
import { SCHLAG_HOEHE_M } from "../data/gegner";
import type { EnemyDef } from "../data/schema";
import { LEICHE_LIEGEZEIT_S } from "../data/treffer";
import { WUCHT_DAUER_S } from "../data/waffen";
import {
  ABSCHNEIDEN_SPUR_S,
  GEDAECHTNIS_S,
  NACHDRUECKEN,
  STREIF_SPUR_S,
} from "../data/wahrnehmung";
import { nimmtWahr, type WahrnehmungsKontext } from "./wahrnehmung";
import { jagdTempo, NORMALES_WESEN, type Wesen } from "./wesen";
import {
  denkeDraussen,
  naechsteNische,
  kiNachBewegung,
  kiTempo,
  type KiKontext,
  type KiZustand,
} from "./ki";
import type { Panzerung } from "./panzerung";
import {
  ARM_VERLUST_SCHADEN,
  GLIED_HP_ANTEIL,
  GLIEDMASSEN,
  KRIECH_DURCH_S,
  KRIECH_STURZ_S,
  KRIECH_TEMPO,
  type Gliedmasse,
} from "../data/kriecher";
import type { Glied } from "../data/trefferkoerper-typen";
import {
  ANGRIFF_UEBER_BRUESTUNG_M,
  BRUESTUNG_SCHADEN_PRO_S,
  KLETTERN_S,
} from "../data/wirtschaft";

export type EnemyZustand =
  "anmarsch" | "angriff" | "an_bruestung" | "klettern" | "im_graben" | "tot";

export interface EnemyEntity {
  id: number;
  /** Fußpunkt in Weltkoordinaten. */
  pos: Vec3;
  vel: Vec3;
  hp: number;
  maxHp: number;
  def: EnemyDef;
  zustand: EnemyZustand;
  /** Sekunden bis zum nächsten Nahkampftreffer. */
  angriffCooldown: number;
  /** Sekunden, die die Leiche noch liegen bleibt. */
  totRest: number;
  /** Tick des letzten HP-Rückgangs (für den Render-Trefferblitz). */
  letzterTreffer: number;
  /**
   * Index der Nische, auf die er gerade zuhält (HL-06); −1 = keine (ohne
   * Sektor). Seit HL-49 keine feste Zuteilung: folgt Lage und Wahrnehmung.
   */
  nische: number;
  /** Schon über die Brüstung in den Graben geklettert (HL-06, Task 3). */
  drinnen: boolean;
  /**
   * Nachzügler aus dem Übergang (HL-08): der Watchdog plant ihn neu, versetzt
   * ihn aber nie nach draußen (er bliebe sonst nicht im Graben), sondern
   * entfernt ihn beim nächsten Eingriff.
   */
  nachzuegler: boolean;
  /** Sekunden Klettern, die noch fehlen (HL-06); > 0 nur in `"klettern"`. */
  kletterRest: number;
  /** Startpunkt der Kletterbahn (Fußpunkt beim Beginn des Kletterns). */
  kletterVon: Vec3;
  /**
   * Dauer der Bahn über die Brüstung (s): `KLETTERN_S`, für einen Kriecher
   * `KRIECH_DURCH_S` – er klettert nicht, er kriecht durch die Lücke (HL-34).
   */
  kletterDauer: number;
  /**
   * Trefferpunkte je Gliedmaße (HL-34); bei 0 ist das Glied ab. Arme und
   * Beine zählen getrennt von den Lebenspunkten.
   */
  gliedHp: Record<Gliedmasse, number>;
  /** Ein Bein ist ab: er kriecht (Tempo ×`KRIECH_TEMPO`, niedriges Ziel). */
  kriecht: boolean;
  /** Sekunden, die er nach dem Verlust eines Beins noch zusammenbricht. */
  sturzRest: number;
  /** Aktuelle Ziel-Knoten-Id im Nav-Graphen ("" = noch keins). */
  ziel: string;
  /** Wegpunkt-Kette (Knoten-Ids) zum Ziel. */
  pfad: string[];
  /** Index des nächsten noch anzulaufenden Wegpunkts in `pfad`. */
  pfadIndex: number;
  /**
   * Er lief zuletzt geradewegs auf den Spieler zu, nicht auf seinem Pfad
   * (HL-50): Verliert er ihn aus der Sicht, plant er von hier aus neu, statt
   * zum alten Wegpunkt hinter sich zurückzulaufen.
   */
  abseits: boolean;
  /** Kommt dem Spieler über den anderen Rundweg entgegen (HL-68). */
  aussenherum: boolean;
  /** Sekunden ohne nennenswerten Fortschritt im Anmarsch (Watchdog, AP4-06). */
  stillstand: number;
  /** Bisherige Watchdog-Eingriffe: 1 = Pfad neu, 2 = Relokation, 3 = Despawn. */
  festVersuche: number;
  /**
   * Individuelles Marschtempo als Faktor auf `BASIS_TEMPO × def.tempo`
   * (AP5-04, `1 ± TEMPO_STREUUNG`): die Kette zieht sich im Anmarsch
   * auseinander statt im Gleichschritt zu laufen.
   */
  tempoFaktor: number;
  /**
   * Bremse durch Stacheldraht (HL-14): 1 außerhalb, sonst der Tempo-Faktor
   * des Drahts. Setzt die Sim vor jedem Gegner-Update.
   */
  drahtFaktor: number;
  /**
   * Seitliche Marschspur −1..1 (AP5-04): Anteil an `SPREIZUNG_MAX`, um den der
   * Gegner im Transit neben der Wegpunkt-Linie läuft. Ersetzt das feste
   * `id % 7`-Raster aus AP4-02 durch eine stufenlose Spur.
   */
  spur: number;
  /**
   * Sekunden Betäubung nach einem Spatenschlag (HL-04): kein eigener Antrieb,
   * kein Angriff.
   */
  betaeubtRest: number;
  /** Sekunden, die der Rückstoß noch läuft (HL-04). */
  stossRest: number;
  /** Rückstoß-Geschwindigkeit (m/s, waagerecht) für `stossRest`. */
  stossVel: Vec3;
  /**
   * Blickrichtung (waagerecht, HL-25): folgt der Laufrichtung, für den
   * Blickwinkel der Sicht. Start: nach Süden, zum Graben.
   */
  blick: { x: number; z: number };
  /** Letzte bekannte Stelle des Spielers (HL-25); `null` = keine. */
  faehrte: Vec3 | null;
  /** Sekunden, die der Tote der Fährte noch nachgeht (HL-25). */
  gedaechtnis: number;
  /** Knoten, zu dem er beim Streifen im Graben läuft ("" = neu wählen). */
  streifZiel: string;
  /** Sekunden im Graben, seit er den Spieler zuletzt bemerkte (HL-50). */
  streifZeit: number;
  /**
   * Gewürfelte Eigenschaften (HL-27a): Aggression, Schärfe der Sinne,
   * Riechweite. Ohne Wurf normal.
   */
  wesen: Wesen;
  /** Gewürfelte Panzerung (HL-27b) oder `null`. */
  panzerung: Panzerung | null;
  /** Was er gerade „denkt“ (HL-40, `src/sim/ki.ts`). */
  ki: KiZustand;
  /** Sekunden, die ein Schlurfer noch stehen bleibt (HL-40). */
  pauseRest: number;
  /** HL-90: Ferne Schüsse locken ihn nicht von seinem Weg (je Trupp). */
  stur: boolean;
  /** Geplanter oder laufender Aufstieg auf eine Traverse (HL-50). */
  aufstieg: Aufstieg | null;
  /** Steht oben auf Traverse `n` (HL-50); −1 = nicht. */
  traverse: number;
  /** Wohin er oben weiter will, wenn er nichts mehr bemerkt (HL-50). */
  wohin: Ort;
  /** Veteran (HL-48): weicht dem lange gezielten Schuss aus; sonst `null`. */
  veteran: Veteran | null;
}

/**
 * Würfelwerte 0..1 für die individuelle Streuung eines Gegners (AP5-04). Der
 * Aufrufer zieht sie aus seinem `Rng` (goldene Regel: Zufall nur injiziert);
 * ohne Angabe läuft der Gegner mit Normaltempo auf der alten `id % 7`-Spur.
 */
export interface GegnerStreuung {
  tempo: number;
  spur: number;
}

export const ENEMY_RADIUS = 0.35;
export const ENEMY_HEIGHT = 1.8;
export const NAHKAMPF_REICHWEITE = 1.6;

/** m/s bei `EnemyDef.tempo = 1` (Platzhalter); Klassen skalieren darauf. */
export const BASIS_TEMPO = 2.6;
/** Tempo-Streuung je Gegner: Faktor 1 ± dieser Anteil (AP5-04, Platzhalter). */
export const TEMPO_STREUUNG = 0.15;

// Nav (AP4-02).
const WEGPUNKT_RADIUS = 3.0; // ab hier gilt ein Wegpunkt als erreicht (Ecken schneiden)
const WEGPUNKT_RADIUS_ENG = 1.4; // Engstellen (Laufgang an den Traversen) genau treffen
/**
 * Max. seitlicher Versatz zur Wegpunkt-Linie im Transit (× `spur` −1..1) gegen
 * Stau — dieselbe Hüllkurve wie das alte `id % 7`-Raster (±3 × 0,8 m), nur
 * stufenlos belegt (AP5-04). Breiter zielt an den Engstellen vorbei.
 */
export const SPREIZUNG_MAX = 2.4;
// Im Graben (Fußpunkt unter der Geländeoberkante) ist der Versatz gekappt:
// der Verbindungsgraben ist 3,6 m breit, ±2,4 m Versatz zielte in die Wand
// (AP4-06). Greybox-Heuristik über die Höhe; sauber wäre eine Korridorbreite
// am Knoten — TODO(Rückfrage): mit dem Generator als Knoten-/Kanten-Datum.
const GRABEN_Y = -0.5;
const SPREIZUNG_GRABEN_MAX = 1.0;
const NAHKAMPF_SICHT = 6; // in dieser Nähe + begehbarer Sichtlinie: direkt auf den Spieler
const MARSCH_SEPARATION = 0.35; // Separation ist im Fern-Anmarsch schwächer

// Stuck-Watchdog (AP4-06, Audit H2). Ein Gegner, der laufen will, aber nicht
// vom Fleck kommt, bekommt gestaffelt Hilfe — sonst friert ein einzelner
// hängender Gegner den Wellen-Loop ein (`lebendeGegner === 0` gatet Pause und
// Reservewellen). Zahlen sind Platzhalter.
/** Sekunden ohne Fortschritt bis zum nächsten Eingriff. */
export const FEST_ZEIT = 4;
/** Unter diesem Anteil des Soll-Wegs je Tick gilt „kein Fortschritt". */
const FEST_MIN_FORTSCHRITT = 0.2;
/**
 * Höhe über dem Fußpunkt für die Erreichbarkeits-Sichtlinie (Kniehöhe: Wände
 * blocken, Stufen nicht). Seit AP5-04 auch für die Nahkampf-Sicht: auf
 * Augenhöhe sah ein Gegner den Spieler über das Parapet hinweg im Graben und
 * lief geradewegs in die Wand — bis der Watchdog ihn nach 12 s despawnte.
 */
const KNIE = 0.3;
/**
 * Dieselbe Prüfung draußen, wenn auch der Spieler dort steht (HL-50): Trümmer
 * bis 0,5 m übersteigt er, Mauern und Ruinen (ab 1,4 m) halten ihn auf.
 */
const HUEFTE = 0.75;

/**
 * Geometrie-Toleranz (m, XZ) zur Angriffslinie: so nah dran steht ein Toter
 * „an der Brüstung" und schlägt aufs Segment (kein Balancing-Wert).
 */
export const AN_BRUESTUNG_ABSTAND_M = 1.2;
/**
 * In diesem Abstand (m, XZ) zur eigenen Angriffslinie läuft kein Watchdog: wer
 * im Gedränge vor dem Segment wartet, steckt nicht fest.
 */
export const WARTE_ABSTAND_M = 3;

/** Nav-Kontext, den `updateEnemies` je Tick bekommt (fehlt → gerader Weg). */
export interface NavKontext {
  graph: NavGraph;
  /**
   * Zielknoten eines Gegners (HL-06: `vorKnoten` seiner Nische, nach dem
   * Klettern ihr `grabenKnoten`). `""` = keins → direkt auf den Spieler.
   */
  zielFuer: (e: EnemyEntity) => string;
  /**
   * Verdeckter Verstärkungs-/Watchdog-Reloc-Knoten (`frontLinie.reinfKnoten`).
   * `""` = keiner → Watchdog-Relokation entfällt, Despawn folgt.
   */
  reinfKnoten: string;
  /** Traversen, auf die er klettern kann (HL-50). Fehlt: keine. */
  traversen?: TraversenKontext | undefined;
  /**
   * Watchdog-Ausgang (AP4-06): der Gegner ist endgültig festgefahren und wird
   * aus der Liste entfernt — er zählt als erledigt (HL-05: kein Nachspawn).
   */
  onDespawn?: (e: EnemyEntity) => void;
}

/**
 * Brüstungs-Kontext (HL-06): die Nischen mit ihren Segmenten. Fehlt er
 * (Testwelten ohne Sektor), laufen die Gegner wie bisher.
 */
export interface BruestungsKontext {
  nischen: readonly NischeDef[];
  /** Je Nische ein Segment; `updateEnemies` mutiert es (Schaden). */
  segmente: SegmentZustand[];
  /**
   * Steht der (lebende) Spieler am Segment (`segmentAmSpieler`)? Dann
   * schlagen die Toten davor ihn statt der Sandsäcke.
   */
  spielerAmSegment: readonly boolean[];
  /**
   * Selbst gebaute Sperre (#138): Die Toten im Graben werden davor langsamer,
   * bleiben an ihr hängen und schlagen sie. Fehlt: keine.
   */
  sperre?: SperrenZustand;
}

// Muss zu PLAYER_RADIUS in `src/sim/index.ts` passen (beides Platzhalter).
const SPIELER_RADIUS = 0.35;
// Mindestabstände.
/** Ab diesem Höhenunterschied schieben sich zwei nicht mehr (HL-50). */
const UEBEREINANDER_M = 2;
const GEGNER_MINDESTABSTAND = 2 * ENEMY_RADIUS; // Gegner ↔ Gegner
const SPIELER_MINDESTABSTAND = ENEMY_RADIUS + SPIELER_RADIUS; // Gegner ↔ Spieler
// Wie schnell ein voll überlappendes Gegnerpaar auseinanderdriftet (m/s, Platzhalter).
const SEPARATION_TEMPO = 3.0;

export function spawnEnemy(
  def: EnemyDef,
  id: number,
  pos: Vec3,
  hpFaktor = 1,
  nische = -1,
  streuung?: GegnerStreuung,
  wesen: Readonly<Wesen> = NORMALES_WESEN,
  panzerung: Panzerung | null = null,
): EnemyEntity {
  const hp = Math.round(def.hp * hpFaktor);
  const tempoFaktor =
    streuung === undefined
      ? 1
      : 1 - TEMPO_STREUUNG + 2 * TEMPO_STREUUNG * streuung.tempo;
  // Alte AP4-02-Spur (7 feste Bahnen, ±2,4 m bei 0,8 m Raster = ±0,8 Anteil).
  const spur =
    streuung === undefined
      ? (((id % 7) - 3) * 0.8) / SPREIZUNG_MAX
      : 2 * streuung.spur - 1;
  return {
    id,
    pos: { x: pos.x, y: pos.y, z: pos.z },
    vel: { x: 0, y: 0, z: 0 },
    hp,
    maxHp: hp,
    def,
    zustand: "anmarsch",
    angriffCooldown: 0,
    totRest: 0,
    letzterTreffer: -1,
    nische,
    drinnen: false,
    nachzuegler: false,
    kletterRest: 0,
    kletterVon: { x: pos.x, y: pos.y, z: pos.z },
    kletterDauer: KLETTERN_S,
    gliedHp: {
      armL: Math.round(hp * GLIED_HP_ANTEIL.arm),
      armR: Math.round(hp * GLIED_HP_ANTEIL.arm),
      beinL: Math.round(hp * GLIED_HP_ANTEIL.bein),
      beinR: Math.round(hp * GLIED_HP_ANTEIL.bein),
    },
    kriecht: false,
    sturzRest: 0,
    ziel: "",
    pfad: [],
    pfadIndex: 0,
    abseits: false,
    aussenherum: false,
    stillstand: 0,
    festVersuche: 0,
    tempoFaktor,
    drahtFaktor: 1,
    spur,
    betaeubtRest: 0,
    stossRest: 0,
    stossVel: { x: 0, y: 0, z: 0 },
    blick: { x: 0, z: -1 },
    faehrte: null,
    gedaechtnis: 0,
    streifZiel: "",
    streifZeit: 0,
    wesen: { ...wesen },
    panzerung,
    ki: "schlurfen",
    pauseRest: 0,
    stur: false,
    aufstieg: null,
    traverse: -1,
    wohin: "graben",
    veteran: null,
  };
}

/**
 * Wucht eines Spatenschlags (HL-04): stößt den Gegner in `richtung`
 * (waagerecht, normiert) um `wucht.rueckstoss` m zurück — verteilt auf
 * `WUCHT_DAUER_S` — und betäubt ihn `wucht.betaeubung` s. Die Bewegung selbst
 * macht `updateEnemies` über `moveCapsule` (Wände halten). Mutiert `e`.
 */
export function stosseZurueck(
  e: EnemyEntity,
  richtung: Vec3,
  wucht: { rueckstoss: number; betaeubung: number },
): void {
  const tempo = wucht.rueckstoss / WUCHT_DAUER_S;
  e.stossVel = { x: richtung.x * tempo, y: 0, z: richtung.z * tempo };
  e.stossRest = WUCHT_DAUER_S;
  e.betaeubtRest = Math.max(e.betaeubtRest, wucht.betaeubung);
  e.stillstand = 0;
}

/**
 * Fügt einem Gegner Schaden zu. Liefert `true`, wenn dieser Treffer ihn tötet
 * (Aufrufer schreibt dann Nachschub gut). Mutiert `enemy`.
 */
export function damageEnemy(
  enemy: EnemyEntity,
  menge: number,
  tick: number,
  /** `false` (Stacheldraht, HL-14): kein Trefferblitz im Render. */
  markiere = true,
): boolean {
  if (enemy.zustand === "tot" || menge <= 0) {
    return false;
  }
  enemy.hp = Math.max(0, enemy.hp - menge);
  if (markiere) {
    enemy.letzterTreffer = tick;
  }
  if (enemy.hp <= 0) {
    enemy.zustand = "tot";
    enemy.totRest = LEICHE_LIEGEZEIT_S;
    enemy.vel.x = 0;
    enemy.vel.z = 0;
    return true;
  }
  return false;
}

const istGliedmasse = (g: Glied): g is Gliedmasse =>
  (GLIEDMASSEN as readonly string[]).includes(g);

/**
 * Treffer auf ein Glied (HL-34): zieht `menge` von seinen Trefferpunkten ab.
 * Liefert `true`, wenn das Glied dabei abfällt. Fällt ein Bein, bricht der
 * Tote zusammen und kriecht von da an. Kopf und Rumpf sind keine Glieder.
 * Mutiert `e`.
 */
export function trifftGlied(
  e: EnemyEntity,
  glied: Glied,
  menge: number,
): boolean {
  if (!istGliedmasse(glied) || e.zustand === "tot" || menge <= 0) return false;
  if (e.gliedHp[glied] <= 0) return false;
  e.gliedHp[glied] = Math.max(0, e.gliedHp[glied] - menge);
  if (e.gliedHp[glied] > 0) return false;
  if ((glied === "beinL" || glied === "beinR") && !e.kriecht) {
    e.kriecht = true;
    e.sturzRest = KRIECH_STURZ_S;
    e.vel.x = 0;
    e.vel.z = 0;
  }
  return true;
}

/** Abgeschossene Glieder (HL-34), in fester Reihenfolge. */
export function verloreneGlieder(e: EnemyEntity): Gliedmasse[] {
  return GLIEDMASSEN.filter((g) => e.gliedHp[g] <= 0);
}

/** Faktor auf Schläge: je verlorenem Arm ×`ARM_VERLUST_SCHADEN` (HL-34). */
function armFaktor(e: EnemyEntity): number {
  const arme = (e.gliedHp.armL <= 0 ? 1 : 0) + (e.gliedHp.armR <= 0 ? 1 : 0);
  return ARM_VERLUST_SCHADEN ** arme;
}

/** Schaden eines Schlags auf den Spieler (HL-34: weniger ohne Arm). */
export function schlagSchaden(e: EnemyEntity): number {
  return e.def.schaden * armFaktor(e);
}

/**
 * Anzahl lebender Gegner (HL-03): liegende Leichen (`zustand: "tot"`) bleiben
 * `LEICHE_LIEGEZEIT_S` im Zustand, zählen aber nicht mit (Wave-Director).
 */
export function zaehleLebende(
  enemies: readonly { zustand: EnemyZustand }[],
): number {
  let n = 0;
  for (const e of enemies) {
    if (e.zustand !== "tot") {
      n += 1;
    }
  }
  return n;
}

/**
 * Nächster Graph-Knoten, den der Gegner in Kniehöhe frei sieht — also einer,
 * den er ohne Wand dazwischen tatsächlich erreichen kann (`undefined`: keiner).
 */
function erreichbarerKnoten(
  world: CollisionWorld,
  graph: NavGraph,
  pos: Vec3,
): string | undefined {
  let best: string | undefined;
  let bestD = Infinity;
  const von = { x: pos.x, y: pos.y + KNIE, z: pos.z };
  for (const k of graph.knoten) {
    const dx = k.pos.x - pos.x;
    const dz = k.pos.z - pos.z;
    const d = dx * dx + dz * dz;
    if (d >= bestD) {
      continue;
    }
    if (sichtlinie(world, von, { x: k.pos.x, y: k.pos.y + KNIE, z: k.pos.z })) {
      bestD = d;
      best = k.id;
    }
  }
  return best;
}

/**
 * Watchdog-Eingriff, gestaffelt nach `festVersuche` (AP4-06):
 *  1. Pfad neu — von einem tatsächlich erreichbaren Knoten zum Ziel (bzw. zum
 *     Knoten beim Spieler, wenn der Gegner schon am Zielknoten war).
 *  2. Relokation auf den verdeckten `nav.reinfKnoten` (liegt im
 *     Niemandsland, nie im Sichtfeld). `""` oder Nachzügler (HL-08) →
 *     übersprungen.
 *  3. Despawn (Aufrufer bekommt `onDespawn`; der Gegner zählt als erledigt).
 * Liefert `false`, wenn der Gegner entfernt wurde.
 */
function loeseFest(
  e: EnemyEntity,
  world: CollisionWorld,
  playerPos: Vec3,
  nav: NavKontext,
): boolean {
  e.stillstand = 0;
  e.festVersuche += 1;

  if (e.festVersuche === 1) {
    const start = erreichbarerKnoten(world, nav.graph, e.pos);
    const amZiel = e.pfadIndex >= e.pfad.length;
    const ziel = amZiel ? knotenBei(nav.graph, playerPos, e.drinnen) : e.ziel;
    // Die Kante, auf der der Gegner hängt (letzter erreichter → aktueller
    // Wegpunkt), ist offensichtlich nicht begehbar: für diese Planung sperren,
    // sonst liefert BFS denselben Weg noch einmal.
    const blockVon = e.pfad[e.pfadIndex - 1];
    const blockNach = e.pfad[e.pfadIndex];
    const graph: NavGraph =
      blockVon !== undefined && blockNach !== undefined
        ? {
            knoten: nav.graph.knoten,
            kanten: nav.graph.kanten.map((k) =>
              (k.von === blockVon && k.nach === blockNach) ||
              (k.von === blockNach && k.nach === blockVon)
                ? { ...k, offen: false }
                : k,
            ),
          }
        : nav.graph;
    if (start !== undefined && ziel !== "") {
      const pfad = kuerzesterPfad(graph, start, ziel);
      if (pfad.length > 0) {
        e.pfad = pfad;
        e.pfadIndex = 0;
      }
    }
    return true;
  }

  // Ein Nachzügler (HL-08) wird nie nach draußen versetzt — er bliebe nicht
  // im Graben. Er wird gleich entfernt (zählt als erledigt).
  if (e.festVersuche === 2 && nav.reinfKnoten !== "" && !e.nachzuegler) {
    const rk = nav.graph.knoten.find((k) => k.id === nav.reinfKnoten);
    if (rk) {
      e.pos = { x: rk.pos.x, y: rk.pos.y, z: rk.pos.z };
      e.vel = { x: 0, y: 0, z: 0 };
      // Der Reloc-Knoten liegt draußen: wieder vor die Brüstung (HL-06).
      e.drinnen = false;
      e.ziel = ""; // Pfad im nächsten Tick frisch vom neuen Standort
      e.pauseRest = 0; // HL-40: keine alte Schlurf-Pause mitnehmen
      return true;
    }
  }

  nav.onDespawn?.(e);
  return false;
}

/**
 * Nächster Knoten auf der Seite, auf der der Tote läuft: im Graben (`drinnen`)
 * nur Graben-Knoten, draußen nur die im Feld (HL-50). Sonst nähme er am
 * Feuertritt den näheren Knoten jenseits der Brüstung und fände keinen Weg.
 */
function knotenBei(graph: NavGraph, pos: Vec3, drinnen: boolean): string {
  return naechsterKnoten(graph, pos, (k) => k.pos.y < GRABEN_Y === drinnen);
}

/**
 * Wo sein Weg beginnt oder endet (HL-50): der nächste Knoten seiner Seite, sofern er ihn in
 * Kniehöhe frei sieht, sonst der nächste freie der vier nächsten. Hinter einer
 * Mauer wäre der allernächste nicht erreichbar.
 */
function startKnoten(
  world: CollisionWorld,
  graph: NavGraph,
  pos: Vec3,
  drinnen: boolean,
): string {
  const erster = knotenBei(graph, pos, drinnen);
  const raus = new Set<string>();
  let id = erster;
  for (let i = 0; i < 4 && id !== ""; i += 1) {
    const k = graph.knoten.find((n) => n.id === id);
    if (!k || raus.has(id)) break;
    if (
      sichtlinie(
        world,
        { x: pos.x, y: pos.y + KNIE, z: pos.z },
        { x: k.pos.x, y: k.pos.y + KNIE, z: k.pos.z },
      )
    ) {
      return id;
    }
    raus.add(id);
    id = naechsterKnoten(
      graph,
      pos,
      (n) => n.pos.y < GRABEN_Y === drinnen && !raus.has(n.id),
    );
  }
  return erster;
}

/**
 * Mit welchem Wegpunkt er beginnt (HL-68): Liegt der erste Knoten schon hinter
 * ihm und sieht er den zweiten frei, geht er gleich zu diesem. Sonst liefe er
 * bei jedem neuen Weg erst ein Stück zurück und käme einem Spieler, der sich
 * dauernd bewegt, nie näher.
 */
function ersterWegpunkt(
  world: CollisionWorld,
  graph: NavGraph,
  pos: Vec3,
  pfad: readonly string[],
): number {
  const a = graph.knoten.find((k) => k.id === pfad[0])?.pos;
  const b = graph.knoten.find((k) => k.id === pfad[1])?.pos;
  if (!a || !b) return 0;
  const rest = Math.hypot(b.x - pos.x, b.z - pos.z);
  return rest < Math.hypot(b.x - a.x, b.z - a.z) &&
    sichtlinie(
      world,
      { x: pos.x, y: pos.y + KNIE, z: pos.z },
      { x: b.x, y: b.y + KNIE, z: b.z },
    )
    ? 1
    : 0;
}

/** So weit (m) sucht ein Toter seitlich nach dem Ende einer Kante. */
const ECKEN_SUCHE_M = [0.1, 0.25, 0.5, 0.8, 1.2, 1.7] as const;

/**
 * An einer Ecke hängen (HL-50): Er drückt gegen eine Wand, an der er mit einem
 * kleinen Schritt zur Seite vorbeikäme. Liefert die Richtung dieses Schritts
 * oder `null`, wenn die Wand breiter ist. `wunsch` ist seine Geschwindigkeit.
 */
function umDieEcke(
  world: CollisionWorld,
  pos: Vec3,
  wunsch: { x: number; z: number },
): { x: number; z: number } | null {
  const entlangX = Math.abs(wunsch.x) >= Math.abs(wunsch.z);
  const s = Math.sign(entlangX ? wunsch.x : wunsch.z);
  if (s === 0) return null;
  const vor = entlangX ? { x: s, z: 0 } : { x: 0, z: s };
  const quer = entlangX ? wunsch.z : wunsch.x;
  const erste = quer < 0 ? -1 : 1;
  const schritt = (von: Vec3, r: { x: number; z: number }, m: number): Vec3 =>
    moveCapsule(
      world,
      von,
      { x: r.x * m * 60, y: 0, z: r.z * m * 60 },
      ENEMY_RADIUS,
      ENEMY_HEIGHT,
      1 / 60,
    ).pos;
  const weg = (von: Vec3): number => {
    const p = schritt({ ...von, y: pos.y + 0.01 }, vor, 0.3);
    return Math.abs(entlangX ? p.x - von.x : p.z - von.z);
  };
  // Nur an einer Wand: Im Gedränge schieben ihn andere, da hilft das nicht.
  if (weg(pos) > 0.1) return null;
  for (const m of ECKEN_SUCHE_M) {
    for (const seite of [erste, -erste]) {
      const r = entlangX ? { x: 0, z: seite } : { x: seite, z: 0 };
      const neben = schritt({ ...pos, y: pos.y + 0.01 }, r, m);
      const da = Math.abs(entlangX ? neben.z - pos.z : neben.x - pos.x);
      if (da < m - 0.01) continue;
      if (weg(neben) > 0.25) return r;
    }
  }
  return null;
}

/** So nah (m) am Fuß der Wand beginnt er zu klettern. */
const STELLE_ERREICHT_M = 0.4;

/**
 * Von einer Traverse ins Vorfeld gesprungen (HL-50): Er ist wieder draußen, wie
 * vor der Brüstung, und jagt den Spieler dort.
 */
function verlaesstGraben(
  e: EnemyEntity,
  spieler: Vec3,
  nischen: readonly NischeDef[] = [],
): void {
  e.traverse = -1;
  e.drinnen = false;
  e.zustand = "anmarsch";
  e.ki = "jagen";
  e.faehrte = { ...spieler };
  e.gedaechtnis = STREIF_SPUR_S;
  e.pauseRest = 0;
  e.nische = naechsteNische(nischen, e.pos);
  e.ziel = "";
  e.pfad = [];
  e.pfadIndex = 0;
  e.streifZiel = "";
  e.festVersuche = 0;
}

/** Konsumiert erreichte Wegpunkte und liefert den nächsten anzulaufenden. */
function wegpunkt(e: EnemyEntity, graph: NavGraph): NavKnoten | undefined {
  while (e.pfadIndex < e.pfad.length) {
    const id = e.pfad[e.pfadIndex];
    const knoten = graph.knoten.find((k) => k.id === id);
    if (!knoten) {
      e.pfadIndex += 1;
      continue;
    }
    const dx = knoten.pos.x - e.pos.x;
    const dz = knoten.pos.z - e.pos.z;
    const dist = Math.hypot(dx, dz);
    // Engstellen (seit HL-06 die Laufgang-Knoten an den Traversen — Flag in
    // den Sektor-Daten) müssen wirklich durchlaufen werden — sonst „erreicht"
    // ein Gegner den Knoten von der falschen Seite und steuert das nächste
    // Ziel quer durch die Wand an. AP4-06: zusätzlich gilt eine Engstelle erst
    // als passiert, wenn der Gegner sie in Richtung des nächsten Wegpunkts
    // hinter sich hat (Ebenen-Test) — sonst schneidet er beim Abbiegen die
    // Ecke und rutscht an der Wand neben der Engstelle fest.
    if (knoten.engstelle === true) {
      // Ebene der Engstelle = senkrecht zur Anmarschrichtung (vorheriger
      // Wegpunkt → Engstelle). AP4-06 nahm die Richtung zum *nächsten*
      // Wegpunkt; knickt der Pfad an der Engstelle schräg ab (damals der
      // Bresche-Knoten → Grabenknoten), galt ein Gegner schon 1,4 m schräg
      // *vor* der Wand als „durch" und steuerte den nächsten Punkt quer durch
      // die Wand an (AP5-04,
      // sichtbar geworden durch die gestreuten Marschspuren). Ohne Vorgänger
      // (Pfadstart) bleibt die Richtung zum nächsten Wegpunkt.
      const vorherId = e.pfad[e.pfadIndex - 1];
      const naechsteId = e.pfad[e.pfadIndex + 1];
      const vorher = vorherId
        ? graph.knoten.find((k) => k.id === vorherId)
        : undefined;
      const naechste = naechsteId
        ? graph.knoten.find((k) => k.id === naechsteId)
        : undefined;
      const richtung = vorher
        ? { x: knoten.pos.x - vorher.pos.x, z: knoten.pos.z - vorher.pos.z }
        : naechste
          ? {
              x: naechste.pos.x - knoten.pos.x,
              z: naechste.pos.z - knoten.pos.z,
            }
          : undefined;
      const passiert =
        richtung === undefined ||
        (e.pos.x - knoten.pos.x) * richtung.x +
          (e.pos.z - knoten.pos.z) * richtung.z >=
          0;
      if (dist < WEGPUNKT_RADIUS_ENG && passiert) {
        e.pfadIndex += 1;
        continue;
      }
      return knoten;
    }
    if (dist < WEGPUNKT_RADIUS) {
      e.pfadIndex += 1;
      continue;
    }
    return knoten;
  }
  return undefined;
}

/** Abstand zweier Punkte (3D). */
function abstand3(a: Vec3, b: Vec3): number {
  return Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
}

/** Lineare Interpolation zweier Punkte. */
function lerp3(a: Vec3, b: Vec3, t: number): Vec3 {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t,
  };
}

/**
 * Klettern über die offene Brüstung (HL-06): geskriptete Bahn ohne Kollision
 * `kletterVon` → A (nächster Punkt der `kroneAussen`, auf die Krone) → K
 * (nächster Punkt der `bruestungsLinie`, über die Krone) → L (`landePunkt`
 * mit dem x von K, hinab auf den Feuertritt). Die Zeit teilt sich nach den
 * Längen der drei Stücke (gleichmäßiges Tempo), zusammen `KLETTERN_S`. Am
 * Ende steht der Tote auf dem Feuertritt, ist `drinnen` und läuft frisch ab
 * dem `grabenKnoten`.
 */
function klettere(
  e: EnemyEntity,
  n: NischeDef,
  dt: number,
  nav: NavKontext | undefined,
): void {
  e.vel = { x: 0, y: 0, z: 0 };
  e.kletterRest = e.kletterRest - dt <= 1e-9 ? 0 : e.kletterRest - dt;
  const a = naechstePunktAufLinie(e.kletterVon, n.kroneAussen);
  const k = naechstePunktAufLinie(a, n.bruestungsLinie);
  const l: Vec3 = { x: k.x, y: n.landePunkt.y, z: n.landePunkt.z };
  // HL-33: Blick in Kletterrichtung (waagerecht vom Start zur Landung) – so
  // steht auch der Trefferkörper wie die Figur über der Brüstung.
  const bx = l.x - e.kletterVon.x;
  const bz = l.z - e.kletterVon.z;
  const bl = Math.hypot(bx, bz);
  if (bl > 1e-6) e.blick = { x: bx / bl, z: bz / bl };
  if (e.kletterRest > 0) {
    const bahn = [e.kletterVon, a, k, l];
    const laengen = [0, 1, 2].map((i) => abstand3(bahn[i]!, bahn[i + 1]!));
    const gesamt = laengen[0]! + laengen[1]! + laengen[2]!;
    let rest = (1 - e.kletterRest / e.kletterDauer) * gesamt;
    for (let i = 0; i < 3; i += 1) {
      const len = laengen[i]!;
      if (rest <= len || i === 2) {
        e.pos = lerp3(bahn[i]!, bahn[i + 1]!, len > 0 ? rest / len : 1);
        return;
      }
      rest -= len;
    }
    return;
  }
  e.pos = l;
  e.drinnen = true;
  e.zustand = "im_graben";
  e.stillstand = 0;
  // Frischer Pfad ab dem `grabenKnoten` (nicht vom geometrisch nächsten
  // Knoten — der könnte noch der `vorKnoten` draußen sein).
  e.ziel = nav ? nav.zielFuer(e) : "";
  e.pfad = e.ziel !== "" ? [e.ziel] : [];
  e.pfadIndex = 0;
}

/** Anfang eines Kletterns: Zustand, Dauer und Startpunkt. */
function beginneKlettern(e: EnemyEntity, dauer: number): void {
  e.zustand = "klettern";
  e.kletterDauer = dauer;
  e.kletterRest = dauer;
  e.kletterVon = { x: e.pos.x, y: e.pos.y, z: e.pos.z };
  e.stillstand = 0;
}

/**
 * Klettern aus dem Graben auf eine Traverse (HL-50): dieselbe Dauer und
 * dieselbe Bewegung wie an der Brüstung, die Wand hinauf und über die Kante.
 */
function klettereHinauf(e: EnemyEntity, a: Aufstieg, oben: Vec3, dt: number) {
  e.vel = { x: 0, y: 0, z: 0 };
  e.kletterRest = e.kletterRest - dt <= 1e-9 ? 0 : e.kletterRest - dt;
  const von = e.kletterVon;
  const l = Math.hypot(oben.x - von.x, oben.z - von.z);
  if (l > 1e-6) e.blick = { x: (oben.x - von.x) / l, z: (oben.z - von.z) / l };
  if (e.kletterRest > 0) {
    const kante = { x: von.x, y: oben.y, z: von.z };
    const hoch = abstand3(von, kante);
    const weg = (1 - e.kletterRest / e.kletterDauer) * (hoch + l);
    e.pos =
      weg <= hoch
        ? lerp3(von, kante, weg / hoch)
        : lerp3(kante, oben, (weg - hoch) / l);
    return;
  }
  e.pos = { ...oben };
  e.zustand = "im_graben";
  e.stillstand = 0;
  e.traverse = a.traverse;
  e.wohin = a.wohin;
  e.aufstieg = null;
  e.pfad = [];
  e.pfadIndex = 0;
  e.ziel = "";
}

/**
 * Schreibt alle Gegner um `dt` fort (Anmarsch/Angriff/Leiche) und liefert die
 * überlebenden zurück (verwehte Leichen fallen raus). Mutiert die Entitäten.
 * `onHitPlayer` wird bei jedem Nahkampftreffer aufgerufen. Ohne `nav` (kein
 * Sektor-Graph) laufen die Gegner wie bisher direkt auf den Spieler zu.
 */
export function updateEnemies(
  enemies: readonly EnemyEntity[],
  world: CollisionWorld,
  playerPos: Vec3,
  spielerLebt: boolean,
  onHitPlayer: (menge: number) => void,
  dt: number,
  nav?: NavKontext,
  bruestung?: BruestungsKontext,
  wahrnehmung?: WahrnehmungsKontext,
  ki?: KiKontext,
): EnemyEntity[] {
  const survivors: EnemyEntity[] = [];

  // HL-40: Die Toten draußen bemerken, rufen, schlurfen (vor der Bewegung).
  if (ki) {
    denkeDraussen(enemies, playerPos, spielerLebt, world, ki, dt);
  }

  // Positions-Schnappschuss vor der Bewegung: die Separation liest daraus, damit
  // der Push unabhängig von der Iterationsreihenfolge und deterministisch ist.
  const startPos = enemies
    .filter((e) => e.zustand !== "tot")
    .map((e) => ({
      id: e.id,
      x: e.pos.x,
      y: e.pos.y,
      z: e.pos.z,
      vx: e.vel.x,
      vz: e.vel.z,
    }));

  // Höchstens ein Kletterer je Segment (HL-06): belegt, wer zu Tickbeginn
  // klettert, und wer in diesem Tick damit anfängt.
  const kletterBelegt: boolean[] = bruestung
    ? bruestung.nischen.map(() => false)
    : [];
  for (const e of enemies) {
    if (e.zustand === "klettern" && e.nische >= 0 && !e.drinnen) {
      kletterBelegt[e.nische] = true;
    }
  }
  // Ebenso an jeder Kletterstelle der Traversen (HL-50).
  const wege = nav?.traversen;
  const stelleBelegt = new Set<number>();
  const stellenNr = (t: number, s: number): number => t * 100 + s;
  for (const e of enemies) {
    if (e.zustand === "klettern" && e.aufstieg && e.drinnen) {
      stelleBelegt.add(stellenNr(e.aufstieg.traverse, e.aufstieg.stelle));
    }
  }

  // HL-68: Einige der Jagenden schneiden dem Spieler den Weg ab.
  const jaeger =
    nav && wahrnehmung && spielerLebt
      ? enemies.filter(
          (e) =>
            e.drinnen &&
            !e.nachzuegler &&
            e.zustand !== "tot" &&
            e.zustand !== "klettern" &&
            e.traverse < 0 &&
            e.aufstieg === null &&
            e.gedaechtnis > 0 &&
            e.faehrte !== null,
        )
      : [];
  const aussen = teileEin(jaeger, playerPos);
  /** Der vorderste Verfolger, der nicht außen herum geht, und sein Knoten. */
  let verfolger: { pos: Vec3; knoten: string } | null = null;
  if (nav && aussen.size > 0) {
    let nah = Infinity;
    for (const j of jaeger) {
      const d = Math.hypot(j.pos.x - playerPos.x, j.pos.z - playerPos.z);
      if (!aussen.has(j.id) && d < nah) {
        nah = d;
        verfolger = { pos: { ...j.pos }, knoten: "" };
      }
    }
    if (verfolger) {
      verfolger.knoten = knotenBei(nav.graph, verfolger.pos, true);
    }
  }
  for (const e of enemies) {
    const neu = aussen.has(e.id);
    if (neu && !e.aussenherum) {
      e.gedaechtnis = Math.max(e.gedaechtnis, ABSCHNEIDEN_SPUR_S);
      e.ziel = ""; // neuer Weg noch in diesem Tick
    }
    e.aussenherum = neu;
  }
  /** Neuer Weg zu `ziel`: draußen nach Kanten, im Graben nach Metern. */
  const plane = (e: EnemyEntity, graph: NavGraph, ziel: string): void => {
    const start = startKnoten(world, graph, e.pos, e.drinnen);
    e.pfadIndex = 0;
    if (!e.drinnen) {
      e.pfad = kuerzesterPfad(graph, start, ziel);
      return;
    }
    e.pfad =
      (e.aussenherum && verfolger !== null
        ? wegAussenherum(graph, start, ziel, verfolger.pos, verfolger.knoten)
        : null) ?? kuerzesterWeg(graph, start, ziel).pfad;
    e.pfadIndex = ersterWegpunkt(world, graph, e.pos, e.pfad);
  };

  for (const e of enemies) {
    if (e.zustand === "tot") {
      e.totRest -= dt;
      e.vel.x = 0;
      e.vel.z = 0;
      const moved = moveCapsule(
        world,
        e.pos,
        e.vel,
        ENEMY_RADIUS,
        ENEMY_HEIGHT,
        dt,
      );
      e.pos = moved.pos;
      e.vel = moved.vel;
      if (e.totRest > 0) {
        survivors.push(e);
      }
      continue;
    }

    // Klettern (HL-06): geskriptet, kein Antrieb, kein Angriff, kein Stoß.
    if (e.zustand === "klettern" && e.aufstieg && e.drinnen && wege) {
      const a = e.aufstieg;
      klettereHinauf(
        e,
        a,
        wege.traversen[a.traverse]!.stellen[a.stelle]!.oben,
        dt,
      );
      survivors.push(e);
      continue;
    }
    if (e.zustand === "klettern") {
      const n = bruestung?.nischen[e.nische];
      if (n) {
        klettere(e, n, dt, nav);
        survivors.push(e);
        continue;
      }
      e.zustand = "anmarsch"; // ohne Brüstung (kann nicht vorkommen)
    }

    // Gestoßen/betäubt (HL-04): kein eigener Antrieb, kein Angriff, keine
    // Separation — nur der Rückstoß (Wände halten über `moveCapsule`) und die
    // Schwerkraft. Angriffs-Cooldown und Watchdog ruhen.
    if (e.stossRest > 0 || e.betaeubtRest > 0 || e.sturzRest > 0) {
      const anteil = e.stossRest > 0 ? Math.min(dt, e.stossRest) / dt : 0;
      e.vel.x = e.stossVel.x * anteil;
      e.vel.z = e.stossVel.z * anteil;
      const moved = moveCapsule(
        world,
        e.pos,
        e.vel,
        ENEMY_RADIUS,
        ENEMY_HEIGHT,
        dt,
      );
      // #138: Auch ein Stoß schiebt ihn nicht in die Sperre hinein.
      const stossSperre = e.drinnen ? bruestung?.sperre?.steht : undefined;
      const inSperre =
        stossSperre !== undefined &&
        stossSperre !== null &&
        beruehrt(stossSperre.box, moved.pos, ENEMY_RADIUS) &&
        !beruehrt(stossSperre.box, e.pos, ENEMY_RADIUS);
      e.pos = inSperre ? { ...e.pos, y: moved.pos.y } : moved.pos;
      e.vel = { x: 0, y: moved.vel.y, z: 0 };
      const stossLief = e.stossRest > 0;
      e.stossRest = e.stossRest - dt < 1e-9 ? 0 : e.stossRest - dt;
      if (stossLief && e.stossRest === 0) {
        // Rückstoß vorbei: Wegpunkt-Kette verwerfen — `pfadIndex` kann auf
        // einen Knoten hinter einer Ecke zeigen, durch die der Gegner gerade
        // zurückgestoßen wurde. Leeres `ziel` erzwingt im ersten freien Tick
        // einen frischen Pfad vom nächsten Knoten aus.
        e.ziel = "";
      }
      e.betaeubtRest = e.betaeubtRest - dt < 1e-9 ? 0 : e.betaeubtRest - dt;
      e.sturzRest = e.sturzRest - dt < 1e-9 ? 0 : e.sturzRest - dt;
      survivors.push(e);
      continue;
    }

    const dx = playerPos.x - e.pos.x;
    const dz = playerPos.z - e.pos.z;
    const dist = Math.hypot(dx, dz);

    if (e.angriffCooldown > 0) {
      e.angriffCooldown = Math.max(0, e.angriffCooldown - dt);
    }

    // Jagen oder streifen (HL-25): Ein Toter im Graben (kein Nachzügler)
    // kennt den Spieler nur, solange er ihn sieht, hört oder riecht, und geht
    // danach noch `GEDAECHTNIS_S` der letzten bekannten Stelle nach. Ohne
    // Wahrnehmungs-Kontext weiß er immer, wo der Spieler ist (wie vor HL-25).
    const sinne =
      wahrnehmung && nav && e.drinnen && !e.nachzuegler
        ? wahrnehmung
        : undefined;
    let jagt = true;
    if (sinne) {
      if (
        spielerLebt &&
        nimmtWahr(e.pos, e.blick, playerPos, world, sinne, e.wesen)
      ) {
        e.faehrte = { x: playerPos.x, y: playerPos.y, z: playerPos.z };
        e.gedaechtnis = Math.max(
          GEDAECHTNIS_S * e.wesen.aggression,
          e.aussenherum ? ABSCHNEIDEN_SPUR_S : 0,
        );
      } else {
        e.gedaechtnis = Math.max(0, e.gedaechtnis - dt);
        // An der Fährte angekommen und nichts mehr zu bemerken: verloren.
        if (
          e.faehrte &&
          Math.hypot(e.faehrte.x - e.pos.x, e.faehrte.z - e.pos.z) <
            NAHKAMPF_REICHWEITE
        ) {
          e.gedaechtnis = 0;
          e.faehrte = null;
        }
        if (!spielerLebt) {
          e.gedaechtnis = 0;
        }
      }
      jagt = e.gedaechtnis > 0 && e.faehrte !== null;
      e.streifZeit = jagt ? 0 : e.streifZeit + dt;
      if (jagt) {
        e.streifZiel = "";
      } else if (e.streifZiel === "") {
        // HL-50: Die Fährte verloren, bevor er dort war → erst dort nachsehen.
        const verloren = e.faehrte;
        e.faehrte = null;
        e.streifZiel =
          verloren && nav
            ? knotenBei(nav.graph, verloren, true)
            : sinne.neuesStreifZiel(e);
      }
    }
    // Wohin der Tote im Graben will: zum Spieler (ohne Sinne), zur Fährte
    // (jagt) oder nirgends direkt hin (streift über den Graphen).
    const jagdPunkt: Vec3 | null = sinne
      ? jagt
        ? e.faehrte
        : null
      : playerPos;

    // HL-50: Ist der Spieler (bzw. die Fährte) oben auf einer Traverse oder im
    // Vorfeld, führt der Weg aus dem Graben über eine Kletterstelle.
    // `hin`: Punkt, auf den er ohne Knoten zugeht; sonst wie bisher.
    let hin: Vec3 | null = null;
    if (wege && nav && e.drinnen) {
      if (e.traverse >= 0 && e.pos.y < GRABEN_Y) {
        // Heruntergesprungen oder heruntergestoßen: wieder im Graben.
        e.traverse = -1;
        e.ziel = "";
        e.streifZiel = "";
      }
      const wo = jagdPunkt ? ortVon(jagdPunkt, wege) : null;
      if (e.traverse >= 0) {
        const t = wege.traversen[e.traverse]!;
        if (
          ortVon(e.pos, wege) === "feld" &&
          e.pos.z > t.feld.z - STELLE_ERREICHT_M
        ) {
          verlaesstGraben(e, playerPos, bruestung?.nischen);
        } else {
          const nach = wo ?? e.wohin;
          if (nach === "feld") hin = t.feld;
          else if (nach !== e.traverse || !jagdPunkt) {
            hin = abstieg(t, jagdPunkt ?? e.pos);
          }
        }
      } else if (wo === "graben") {
        e.aufstieg = null;
      } else if (wo !== null && jagdPunkt && e.aufstieg?.wohin !== wo) {
        e.aufstieg = waehleAufstieg(
          wege,
          nav.graph,
          knotenBei(nav.graph, e.pos, true),
          e.pos,
          wo,
          jagdPunkt,
          (t, s) => stelleBelegt.has(stellenNr(t, s)),
        );
      }
    }
    const stelle =
      e.aufstieg && wege
        ? wege.traversen[e.aufstieg.traverse]!.stellen[e.aufstieg.stelle]!
        : null;
    // Draußen auf der Fährte eines Spielers, der selbst im Vorfeld steht.
    const faehrteImFeld =
      wege !== undefined &&
      ki !== undefined &&
      !e.drinnen &&
      e.ki === "jagen" &&
      e.faehrte !== null &&
      ortVon(e.faehrte, wege) === "feld"
        ? e.faehrte
        : null;
    if (faehrteImFeld) hin = faehrteImFeld;

    // Ziel/Pfad pflegen — Neuberechnung nur bei Zielwechsel.
    if (nav && e.traverse < 0) {
      const ziel = stelle
        ? stelle.knoten
        : faehrteImFeld
          ? startKnoten(world, nav.graph, faehrteImFeld, false)
          : sinne && e.drinnen
            ? jagdPunkt
              ? knotenBei(nav.graph, jagdPunkt, e.drinnen)
              : e.streifZiel
            : nav.zielFuer(e);
      if (ziel !== e.ziel) {
        e.ziel = ziel;
        plane(e, nav.graph, ziel);
      }
    }

    // Direktes Anmarsch-/Nahkampf-Verhalten, wenn kein Graph, der Zielknoten
    // erreicht ist, oder der Spieler nah und auf Kniehöhe frei erreichbar ist.
    // #217: Steht der Spieler selbst draußen, geht ein Jagender auch von
    // weiter weg direkt auf ihn zu, statt an ihm vorbei zur Nische.
    const jagtDraussen =
      ki !== undefined &&
      e.ki === "jagen" &&
      !e.drinnen &&
      playerPos.y > GRABEN_Y;
    // HL-50: Von unten und von draußen führt kein gerader Weg auf eine
    // Traverse; draußen zieht er weiter zu seiner Nische.
    const spielerOben =
      wege !== undefined &&
      e.traverse < 0 &&
      typeof ortVon(playerPos, wege) === "number" &&
      dist > NAHKAMPF_REICHWEITE;
    const freiAb = jagtDraussen ? HUEFTE : KNIE;
    const nah =
      jagt &&
      stelle === null &&
      !spielerOben &&
      (dist <= NAHKAMPF_SICHT || jagtDraussen) &&
      sichtlinie(
        world,
        { x: e.pos.x, y: e.pos.y + freiAb, z: e.pos.z },
        { x: playerPos.x, y: playerPos.y + freiAb, z: playerPos.z },
      );
    if (nah) {
      e.abseits = true;
    } else if (e.abseits && nav && e.traverse < 0) {
      e.abseits = false;
      if (e.ziel !== "") {
        plane(e, nav.graph, e.ziel);
      }
    }
    let amZiel = !nav || e.traverse >= 0 || e.pfadIndex >= e.pfad.length;

    // Brüstung (HL-06): ein Toter mit Nische, noch draußen und ohne Spieler in
    // Reichweite, zieht vor sein Segment und schlägt darauf.
    const nischeDef =
      bruestung && e.nische >= 0 && !e.drinnen
        ? bruestung.nischen[e.nische]
        : undefined;
    const segment =
      nischeDef && bruestung ? bruestung.segmente[e.nische] : undefined;
    const vorBruestung =
      nischeDef !== undefined &&
      segment !== undefined &&
      !nah &&
      !faehrteImFeld;
    let anBruestung = false;
    let stehplatz: Vec3 | undefined;
    if (vorBruestung) {
      const l = nischeDef.angriffsLinie;
      const inSpanne =
        e.pos.x >= Math.min(l.a.x, l.b.x) && e.pos.x <= Math.max(l.a.x, l.b.x);
      if (inSpanne && abstandZurLinie(e.pos, l) <= AN_BRUESTUNG_ABSTAND_M) {
        anBruestung = true;
      } else if (amZiel) {
        // Pfad am `vorKnoten` zu Ende: auf den eigenen Stehplatz an der
        // Angriffslinie (die Spur verteilt die Toten über die Länge).
        const anteil = (e.spur + 1) / 2;
        stehplatz = naechstePunktAufLinie(
          {
            x: l.a.x + (l.b.x - l.a.x) * anteil,
            y: l.a.y,
            z: l.a.z + (l.b.z - l.a.z) * anteil,
          },
          l,
        );
      }
    }

    if (sinne && !jagt && amZiel) {
      // Streif-Ziel erreicht: im nächsten Tick ein neues wählen.
      e.streifZiel = "";
    }
    if (stelle && amZiel) {
      hin = stelle.unten;
      const nr = stellenNr(e.aufstieg!.traverse, e.aufstieg!.stelle);
      if (
        Math.hypot(hin.x - e.pos.x, hin.z - e.pos.z) < STELLE_ERREICHT_M &&
        !stelleBelegt.has(nr)
      ) {
        stelleBelegt.add(nr);
        beginneKlettern(e, KLETTERN_S);
        if (ki) e.ki = "belagern";
        survivors.push(e);
        continue;
      }
    }
    if (
      nav &&
      amZiel &&
      !nah &&
      !vorBruestung &&
      jagdPunkt &&
      !hin &&
      e.traverse < 0
    ) {
      // Am strategischen Ziel, Spieler außer Reichweite: weiter über den
      // Graphen zum Knoten beim Spieler statt Luftlinie durch die nächste Wand
      // (AP5-04). Genau das tat bisher erst der Watchdog nach 4 s Stillstand —
      // mit 12 s Wandkontakt bis zum Despawn. Ohne Graph-Weg (z. B. Front
      // steht, Spieler hinten) bleibt es bei der Luftlinie wie bisher.
      const hier = knotenBei(nav.graph, e.pos, e.drinnen);
      const dort = knotenBei(nav.graph, jagdPunkt, e.drinnen);
      if (hier !== dort && e.pfad[e.pfad.length - 1] !== dort) {
        const pfad = e.drinnen
          ? kuerzesterWeg(nav.graph, hier, dort).pfad
          : kuerzesterPfad(nav.graph, hier, dort);
        if (pfad.length > 1) {
          e.pfad = pfad;
          e.pfadIndex = 0;
          amZiel = false;
        }
      }
    }
    // Vor der Brüstung gilt das Ziel nie als „direkt auf den Spieler".
    const direkt = vorBruestung ? false : amZiel || nah;

    /** Eigener Antrieb dieses Ticks, bevor ihn das Gedränge verschiebt. */
    let wunsch: { x: number; z: number } | null = null;
    const marschModus =
      nav !== undefined && !direkt && !anBruestung && stehplatz === undefined;

    if (anBruestung && segment && bruestung) {
      // Kein eigener Antrieb (die Separation unten bleibt).
      e.zustand = "an_bruestung";
      e.vel.x = 0;
      e.vel.z = 0;
      if (segment.offen && kletterBelegt[e.nische] !== true) {
        // Offen und frei: hinüberklettern (ab dem nächsten Tick).
        kletterBelegt[e.nische] = true;
        if (ki) e.ki = "belagern"; // HL-40: Anzeige beim Klettern
        // HL-34: Ein Kriecher klettert nicht, er kriecht durch die Lücke.
        beginneKlettern(e, e.kriecht ? KRIECH_DURCH_S : KLETTERN_S);
        survivors.push(e);
        continue;
      }
      if (
        // HL-34: Vom Boden aus reicht ein Kriecher nicht über die Brüstung.
        !e.kriecht &&
        bruestung.spielerAmSegment[e.nische] === true &&
        dist <= ANGRIFF_UEBER_BRUESTUNG_M
      ) {
        // Der Spieler steht dahinter und in Reichweite: über die Brüstung auf
        // ihn, die Sandsäcke bleiben heil.
        if (e.angriffCooldown <= 0 && spielerLebt) {
          onHitPlayer(schlagSchaden(e));
          e.angriffCooldown = e.def.schlagIntervall;
        }
      } else {
        // Schaden aufs Segment: n Tote → n × BRUESTUNG_SCHADEN_PRO_S (HL-34:
        // weniger ohne Arm).
        schadeSegment(segment, BRUESTUNG_SCHADEN_PRO_S * armFaktor(e) * dt);
      }
    } else if (
      dist <= NAHKAMPF_REICHWEITE &&
      Math.abs(playerPos.y - e.pos.y) <= SCHLAG_HOEHE_M &&
      direkt &&
      jagt
    ) {
      e.zustand = "angriff";
      e.vel.x = 0;
      e.vel.z = 0;
      if (e.angriffCooldown <= 0 && spielerLebt) {
        onHitPlayer(schlagSchaden(e));
        e.angriffCooldown = e.def.schlagIntervall;
      }
    } else {
      // Nach dem Klettern heißt die Bewegung „im_graben" (HL-06).
      e.zustand = e.drinnen ? "im_graben" : "anmarsch";
      // Direkt: zum Spieler, wenn er nah ist, sonst zur Fährte; ein
      // Streifer am Ziel bleibt stehen.
      const direktPunkt = nah ? playerPos : (hin ?? jagdPunkt ?? e.pos);
      let zielX = stehplatz ? stehplatz.x : direktPunkt.x;
      let zielZ = stehplatz ? stehplatz.z : direktPunkt.z;
      if (marschModus) {
        const wp = wegpunkt(e, nav.graph);
        if (wp) {
          const rx = wp.pos.x - e.pos.x;
          const rz = wp.pos.z - e.pos.z;
          const rl = Math.hypot(rx, rz);
          // Deterministischer seitlicher Versatz je Gegner (seine `spur`):
          // fächert die Kette während des Transits auf (gegen Stau), läuft zum
          // Wegpunkt hin aber wieder zusammen — sonst zielt der Versatz neben
          // die Engstelle (Laufgang an der Traverse). Auf eine Engstelle selbst
          // läuft jeder genau zu: Mit Versatz drückte es die äußersten Spuren
          // auf Dauer gegen die Traversen-Ecke.
          const roh =
            wp.engstelle === true
              ? 0
              : e.spur * SPREIZUNG_MAX * Math.min(1, rl / 8);
          const seit =
            e.pos.y < GRABEN_Y
              ? Math.max(
                  -SPREIZUNG_GRABEN_MAX,
                  Math.min(SPREIZUNG_GRABEN_MAX, roh),
                )
              : roh;
          zielX = rl > 1e-3 ? wp.pos.x + (-rz / rl) * seit : wp.pos.x;
          zielZ = rl > 1e-3 ? wp.pos.z + (rx / rl) * seit : wp.pos.z;
        }
      }
      const zdx = zielX - e.pos.x;
      const zdz = zielZ - e.pos.z;
      const zd = Math.hypot(zdx, zdz);
      // HL-27a: Wer jagt, läuft je nach Aggression schneller oder langsamer.
      // HL-40: Draußen nach dem Zustand (Schlurfen langsam, Pause = stehen).
      // HL-48: Ein Veteran, der sein Zeichen gibt, bleibt kurz stehen.
      const pausiert =
        (ki !== undefined && e.pauseRest > 0 && !e.drinnen) ||
        (e.veteran !== null && e.veteran.zeichenRest > 0);
      const speed = pausiert
        ? 0
        : BASIS_TEMPO *
          e.def.tempo *
          e.tempoFaktor *
          e.drahtFaktor *
          (e.kriecht ? KRIECH_TEMPO : 1) *
          (sinne && jagt ? jagdTempo(e.wesen) : 1) *
          (ki ? kiTempo(e) : 1);
      if (zd > 1e-6) {
        e.vel.x = (zdx / zd) * speed;
        e.vel.z = (zdz / zd) * speed;
        wunsch = { x: e.vel.x, z: e.vel.z };
      } else {
        e.vel.x = 0;
        e.vel.z = 0;
      }
    }

    // Separation: weicher radialer Push von zu nahen anderen Gegnern und ein
    // Mindestabstand zum Spieler. Nur der Bewegungswunsch wird verändert —
    // `moveCapsule` löst danach die Level-Kollision wie gehabt.
    let pushX = 0;
    let pushZ = 0;
    let nachX = 0;
    let nachZ = 0;
    for (const o of startPos) {
      if (o.id === e.id) {
        continue;
      }
      const ox = e.pos.x - o.x;
      const oz = e.pos.z - o.z;
      const od = Math.hypot(ox, oz);
      if (
        od >= GEGNER_MINDESTABSTAND ||
        Math.abs(e.pos.y - o.y) > UEBEREINANDER_M
      ) {
        continue;
      }
      if (od > 1e-6) {
        const t = (GEGNER_MINDESTABSTAND - od) / GEGNER_MINDESTABSTAND; // 0..1
        pushX += (ox / od) * t;
        pushZ += (oz / od) * t;
        // Nachdrücken (HL-25): Läuft der andere auf diesen zu, schiebt er ihn
        // mit einem Teil seiner Geschwindigkeit vor sich her.
        if (o.vx * ox + o.vz * oz > 0) {
          nachX += o.vx * NACHDRUECKEN * t;
          nachZ += o.vz * NACHDRUECKEN * t;
        }
      } else {
        // Exakt derselbe Punkt: deterministisch anhand der Id auf die x-Achse.
        pushX += e.id < o.id ? -1 : 1;
      }
    }
    // Im Fern-Anmarsch (Wegpunkt-Folgen, Spieler nicht in Sicht) darf die
    // Separation den Vortrieb nicht auffressen — der seitliche Versatz oben
    // hält die Kette ohnehin schon auseinander.
    const sepTempo = marschModus
      ? SEPARATION_TEMPO * MARSCH_SEPARATION
      : SEPARATION_TEMPO;
    e.vel.x += pushX * sepTempo + nachX;
    e.vel.z += pushZ * sepTempo + nachZ;

    const sx = e.pos.x - playerPos.x;
    const sz = e.pos.z - playerPos.z;
    const sd = Math.hypot(sx, sz);
    if (
      sd < SPIELER_MINDESTABSTAND &&
      Math.abs(e.pos.y - playerPos.y) <= UEBEREINANDER_M
    ) {
      // In genau einem Tick auf Mindestabstand schieben (bounded: verschiebt nur
      // die Überlappung, kein Teleport). Nahkampf (1,6 m) greift weiter.
      const raus = (SPIELER_MINDESTABSTAND - Math.max(sd, 0)) / dt;
      if (sd > 1e-6) {
        e.vel.x += (sx / sd) * raus;
        e.vel.z += (sz / sd) * raus;
      } else {
        e.vel.x += raus; // Gegner exakt auf dem Spieler: feste Achse
      }
    }

    // #138: Vor der Sperre im Graben geht es nur halb so schnell.
    const sperre = e.drinnen ? bruestung?.sperre?.steht : undefined;
    if (
      sperre &&
      abstandZurSperre(sperre.box, e.pos) < SPERRE_BREMS_M + ENEMY_RADIUS
    ) {
      e.vel.x *= SPERRE_BREMSE;
      e.vel.z *= SPERRE_BREMSE;
    }

    let moved = moveCapsule(
      world,
      e.pos,
      e.vel,
      ENEMY_RADIUS,
      ENEMY_HEIGHT,
      dt,
    );
    if (nav && wunsch) {
      const soll = Math.hypot(wunsch.x, wunsch.z) * dt;
      const ist = Math.hypot(moved.pos.x - e.pos.x, moved.pos.z - e.pos.z);
      const ecke =
        ist < FEST_MIN_FORTSCHRITT * soll
          ? umDieEcke(world, e.pos, wunsch)
          : null;
      if (ecke) {
        const tempo = soll / dt;
        moved = moveCapsule(
          world,
          e.pos,
          { x: ecke.x * tempo, y: e.vel.y, z: ecke.z * tempo },
          ENEMY_RADIUS,
          ENEMY_HEIGHT,
          dt,
        );
      }
    }
    // #138: Durch die Sperre kommt er nicht: er bleibt stehen und schlägt
    // auf sie ein (wie auf die Brüstung). Das zählt nicht als festgefahren.
    // Streift er sie nur, gleitet er vorbei; wer drinsteht (gestoßen,
    // hineingeklettert), kommt auf der Feindseite heraus.
    let anSperre = false;
    if (sperre && bruestung?.sperre) {
      const halt = haltAnSperre(
        sperre.box,
        e.pos,
        moved.pos,
        ENEMY_RADIUS,
        playerPos,
      );
      if (halt.pos !== moved.pos) {
        moved.pos = halt.pos;
        moved.vel = { x: 0, y: moved.vel.y, z: 0 };
      }
      if (halt.schlaegt) {
        anSperre = true;
        e.zustand = "angriff"; // schlägt (Animation), der Spieler bleibt heil
        schadeSperre(
          bruestung.sperre,
          SPERRE_SCHADEN_PRO_S * armFaktor(e) * dt,
        );
      }
    }

    // Watchdog (AP4-06): will der Gegner laufen, kommt aber nicht vom Fleck?
    // HL-06: wer nah vor seiner Angriffslinie wartet (Gedränge), steckt nicht
    // fest.
    const wartet =
      anSperre ||
      (vorBruestung &&
        abstandZurLinie(moved.pos, nischeDef.angriffsLinie) <=
          WARTE_ABSTAND_M) ||
      (stelle !== null &&
        Math.hypot(
          moved.pos.x - stelle.unten.x,
          moved.pos.z - stelle.unten.z,
        ) <= WARTE_ABSTAND_M);
    const laeuft =
      (e.zustand === "anmarsch" || e.zustand === "im_graben") &&
      !(ki !== undefined && e.pauseRest > 0 && !e.drinnen) &&
      !(e.veteran !== null && e.veteran.zeichenRest > 0);
    // HL-08: Auch ein Nachzügler zählt Stillstand; `loeseFest` versetzt ihn
    // aber nie nach draußen, sondern entfernt ihn nach der Neuplanung.
    if (nav && laeuft && !wartet) {
      const soll =
        BASIS_TEMPO *
        e.def.tempo *
        e.tempoFaktor *
        e.drahtFaktor *
        (e.kriecht ? KRIECH_TEMPO : 1) *
        (ki ? kiTempo(e) : 1) *
        dt;
      const ist = Math.hypot(moved.pos.x - e.pos.x, moved.pos.z - e.pos.z);
      e.stillstand = ist < FEST_MIN_FORTSCHRITT * soll ? e.stillstand + dt : 0;
    } else {
      e.stillstand = 0;
    }
    e.pos = moved.pos;
    e.vel = moved.vel;
    // Blick folgt der Laufrichtung (HL-25); im Stand zum Spieler, wenn er
    // ihn jagt und nah ist.
    const lauf = Math.hypot(e.vel.x, e.vel.z);
    if (lauf > 0.1) {
      e.blick = { x: e.vel.x / lauf, z: e.vel.z / lauf };
    } else if (nah && dist > 1e-6) {
      e.blick = { x: dx / dist, z: dz / dist };
    }
    if (ki) {
      kiNachBewegung(e, sinne ? jagt : true);
    }

    // HL-25: Ein Toter mit Sinnen im Graben hängt beim Streifen oder Jagen
    // öfter an Traversen und im Gedränge. Nach dem ersten Eingriff (Pfad neu)
    // gibt er Fährte und Streif-Ziel auf und wählt neu, statt nach draußen
    // versetzt oder entfernt zu werden.
    if (sinne && e.stillstand >= FEST_ZEIT && e.festVersuche >= 1) {
      e.stillstand = 0;
      e.festVersuche = 0;
      e.aufstieg = null;
      e.gedaechtnis = 0;
      e.faehrte = null;
      e.streifZiel = "";
      e.ziel = "";
    } else if (
      nav &&
      e.stillstand >= FEST_ZEIT &&
      !loeseFest(e, world, playerPos, nav)
    ) {
      continue; // despawnt
    }
    survivors.push(e);
  }

  return survivors;
}
