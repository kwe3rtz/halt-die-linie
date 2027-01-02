import type { Vec3 } from "./math";
import { dirFromYawPitch } from "./math";
import { createRng } from "./rng";
import {
  createCollisionWorld,
  moveCapsule,
  sichtlinie,
  type Aabb,
  type CollisionWorld,
  type LevelData,
} from "./collision";
import { grabenspaten, standardWaffe } from "../data/waffen";
import {
  GEHEN_M_S,
  SPRINT_DAUER_S,
  SPRINT_M_S,
  ZIEHEN_S,
  type Hand,
} from "../data/mann";
import { startHand, waehleHand, type Wechsel } from "./hand";
import { naechsteNische, type KiKontext, type KiZustand } from "./ki";
import {
  advanceZielen,
  createZielState,
  streueRichtung,
  streuWinkel,
  istDolchLinks,
  willZielen,
  zielenMoeglich,
  zielTempo,
  type ZielModus,
} from "./zielen";
import {
  advanceSchwanken,
  createSchwankenState,
  LANGWAFFE_FAKTOR,
  schwankenDaempfung,
} from "./schwanken";
import {
  advanceAusdauer,
  ausdauerWerte,
  createAusdauer,
  type AusdauerState,
  type AusdauerWerte,
} from "./ausdauer";
import {
  advanceNahkampf,
  createNahkampfState,
  brichSchlagAb,
  schlage,
  schlagSchadenAn,
  trifftJetzt,
  waehleZiele,
  type NahkampfState,
} from "./nahkampf";
import type { Zone } from "../data/treffer";
import type { ZonenSchutz } from "../data/panzerung";
import {
  durchschlagsKette,
  seitlicherAbstand,
  zoneDesTreffers,
} from "./durchschlag";
import { buendle, type EinzelTreffer } from "./schrot";
import { koerperVon } from "./trefferkoerper";
import { neuesBild, schreibeBild, type KoerperBild } from "./koerperbild";
import { GLIED_ZONE, type Glied } from "../data/trefferkoerper-typen";
import { KRIECH_HOEHE_M, type Gliedmasse } from "../data/kriecher";
import {
  LAERM_NAHKAMPF_M,
  schrittLaerm,
  schussLaerm,
  sinnesFaktor,
  type Laerm,
  type WahrnehmungsKontext,
} from "./wahrnehmung";
import { wuerfleWesen, type Wesen } from "./wesen";
import { wuerflePanzerung, type Panzerung } from "./panzerung";
import { seitlichNaechsteNische, zielNische } from "./druck";
import {
  baueSperre,
  createSperrenZustand,
  sperreNeueEtappe,
  sperrenPlatz,
  sperreWeg,
  type SperrenZustand,
} from "./sperre";
import { SPERRE_BAU_S } from "../data/sperre";
import {
  artillerieLaeuft,
  artillerieNeueEtappe,
  artillerieTick,
  artillerieWeg,
  createArtillerie,
  fordereArtillerieAn,
  granatenSchaden,
  waehleEinschlag,
  type ArtillerieZustand,
} from "./artillerie";
import { ARTILLERIE_PREIS, FELDTELEFON_REICHWEITE_M } from "../data/artillerie";
import { VETERAN_CHEAT_VOR_M } from "../data/veteran";
import {
  beobachteVisier,
  duckTiefe,
  imVisier,
  kannAusweichen,
  ungreifbar,
  weicheAus,
  wuerfleVeteran,
} from "./veteran";
import { naechsterKnoten as naechsterNavKnoten } from "./navgraph";
import {
  SCHLEICH_TEMPO,
  STREIF_GEDULD_S,
  STREIF_SPUR_S,
  STUR_ANTEIL,
} from "../data/wahrnehmung";
import { ortVon, type TraversenKontext } from "./traverse";
import { LEUCHTRAKETE_DAUER_S, LEUCHTRAKETE_VORAUS_M } from "../data/upgrades";
import {
  KEIN_DRAHT,
  brenne,
  createLeuchtState,
  drahtWirkung,
  drahtZonen,
  fuelleRaketen,
  imDraht,
  zuende,
  type DrahtWerte,
  type LeuchtState,
} from "./stellung";
import type { SimEreignis } from "./ereignisse";
import type { NahkampfDef, WeaponDef } from "../data/schema";
import { KOPF_ZONE_M } from "../data/treffer";
import {
  abfall,
  advanceWeapon,
  brichNachladenAb,
  createWeaponState,
  fire,
  fuelleReserve,
  verfolge,
  hebeMagazinAuf,
  reload,
  reserveEinheit,
  nachladeBlockS,
  reservePackungen,
  setzeReserve,
  kugelnGesamt,
  type ReserveEinheit,
  type WeaponState,
} from "./weapon";
import {
  applyDamage,
  atempause,
  createPlayerCombat,
  type PlayerCombat,
} from "./player";
import {
  damageEnemy,
  trifftGlied,
  verloreneGlieder,
  ENEMY_HEIGHT,
  ENEMY_RADIUS,
  spawnEnemy,
  stosseZurueck,
  updateEnemies,
  zaehleLebende,
  type BruestungsKontext,
  type EnemyEntity,
  type EnemyZustand,
  type NavKontext,
} from "./enemies";
import type {
  AbschnittDef,
  DrahtZone,
  FrontLinie,
  NavGraph,
  NischeDef,
  SektorData,
} from "./sektor";
import { wuerfleAbschnitt, type AbschnittWurf } from "./abschnitt-wurf";
import { naechstesDepot, pruefeSektorMeta, DEPOT_REICHWEITE } from "./sektor";
import {
  createBruestung,
  flicke,
  fuelleBruestung,
  istUnterDruck,
  segmentAmSpieler,
  type DruckGegner,
  type SegmentZustand,
} from "./bruestung";
import {
  FLICKEN_INTERVALL_S,
  MAX_LEBENDE_GEGNER,
  SEGMENT_SCHLAG_TAKT_S,
} from "../data/wirtschaft";
import {
  createEinsatzState,
  heimkehren,
  schreibeKillGut,
  updateEinsatz,
  vorruecken,
  type EinsatzPhase,
  type EinsatzStand,
  type EinsatzState,
} from "./einsatz";
import { gegnerDefs } from "../data/gegner";
import type { FundstellenArt } from "../data/funde";
import {
  brockenFund,
  fundText,
  legeFundstellen,
  munitionsFund,
  pluenderSchritt,
  wuerfleFund,
  type Fund,
  type PluenderStatus,
} from "./funde";
import {
  ausstehend,
  createEtappenWellen,
  hpFaktor,
  updateWave,
  WELLEN_ANZAHL,
  type WavePhase,
  type WaveState,
} from "./wave";

export type { Vec3 } from "./math";
export type { Hand } from "../data/mann";
export type { Wechsel } from "./hand";
export type { ZielModus } from "./zielen";
export type { KiZustand } from "./ki";
export type {
  LevelBox,
  LevelData,
  CollisionWorld,
  Aabb,
  Oberflaeche,
} from "./collision";
export type { EnemyZustand } from "./enemies";
export type { SimEreignis } from "./ereignisse";
export type { WavePhase } from "./wave";
export type {
  ZonenId,
  ZonenEintrag,
  FrontLinie,
  SektorMeta,
  SektorData,
  NavKnoten,
  NavKante,
  NavGraph,
  NischeDef,
  DrahtZone,
  Linie,
  AbschnittDef,
} from "./sektor";
export type { AbschnittWurf } from "./abschnitt-wurf";
export { zoneAt, inBoundsXZ } from "./sektor";
export { kuerzesterPfad, naechsterKnoten } from "./navgraph";
export type { EinsatzPhase, EinsatzStand } from "./einsatz";
export type { Fund, FundArt, FundstellenArt, PluenderStatus } from "./funde";
export { fundText, wertsachenSold } from "./funde";
export { rekordNach } from "./einsatz";
export {
  FORMAT_VERSION,
  freigeschaltet,
  kopfDef,
  langwaffeDef,
  migriere,
  nahkampfDef,
  nebenwaffeDef,
  ruesteUm,
  startAusruestung,
  mitEinstellungen,
  mitLaufendemEinsatz,
  neuerFortschritt,
  normalisiereEinstellungen,
  verbucheAbbruch,
  verbucheHeimkehr,
  verbucheTod,
} from "./fortschritt";
// HL-16: Lager, Zustand, Instand setzen und Verkaufen.
export {
  fundKaufpreis,
  instandKosten,
  verkaufErloes,
  zustandsFaktor,
} from "./funde";
export type {
  Ausruestung,
  AusruestungsRef,
  Fortschritt,
  LagerEintrag,
} from "./fortschritt";
// Für Stopp- und Gefallen-Bildschirm (HL-08): Vorschau und Verlustregel.
export { gegnerMischung } from "./wave";
export {
  kampfwerte,
  kaufe,
  naechsterPreis,
  ruesteGekauftesAus,
  simOptionen,
  stufen,
  traegtGekauftes,
  upgradeDef,
  vollausbau,
} from "./upgrades";
export type { Kampfwerte, UpgradeStufen } from "./upgrades";
// Perks (HL-73).
export { kaufePerk, legePerkAb, legePerkAn, perkPlaetze } from "./perks";
export type { PerkStand } from "./perks";
export { gewicht, tempoFaktor, tempoMitHand } from "./gewicht";
export { ausdauerWerte } from "./ausdauer";
export type { AusdauerState, AusdauerWerte } from "./ausdauer";
// Stopp-Hinweis „⚠ empfohlen: …“ (HL-10).
export { bewerteEtappe } from "./rechenmodell";
export { etappenSoldModell, todesGutschrift, todesVerlust } from "./wirtschaft";

/** HL-28: Abstand, in dem ein abgeworfenes Magazin vor dem Spieler landet (m). */
const MAGAZIN_ABSTAND = 0.7;
/** HL-28: Reichweite zum Aufheben eines Magazins (m). */
const MAGAZIN_REICHWEITE = 1.8;

export interface SimState {
  tick: number;
  player: {
    /** Fußpunkt des Spielers in Weltkoordinaten. */
    pos: Vec3;
    vel: Vec3;
    /** Drehung um die Y-Achse, Radiant. 0 = Blick nach +Z. */
    yaw: number;
    /** Auf-/Ab-Blick, Radiant. Positiv = nach oben, geklemmt auf ±~89°. */
    pitch: number;
    onGround: boolean;
    hp: number;
    maxHp: number;
    tot: boolean;
    /** Seit HL-05 immer 0: der Tod beendet die Etappe, kein Respawn. */
    respawnRest: number;
    /**
     * Linien-Id, deren Munitionsdepot gerade in Reichweite und verfügbar ist
     * (AP5-02) — `E` füllt dort die Reserve auf. `null` sonst, auch im Tod und
     * ohne Sektor-Meta.
     */
    depotInReichweite: string | null;
    /**
     * HL-53: Stand der Munitionskiste, unabhängig von der Reichweite. `leer`:
     * in dieser Welle schon benutzt. `reserveVoll`: Es gibt gerade nichts
     * aufzufüllen, E verbraucht die Füllung dann nicht.
     */
    munitionskiste: "bereit" | "leer" | "reserveVoll";
    /**
     * HL-28: Das nächste aufhebbare Magazin in Reichweite (nur mit Kugeln und
     * nur für eine getragene Waffe) — `E` hebt es auf. Sonst `null`.
     */
    magazinInReichweite: { id: number; waffe: string; kugeln: number } | null;
    /**
     * Flicken (HL-06): gesetzt, wenn der Spieler lebt, an einem Segment steht
     * (`segmentAmSpieler`) und dessen hp < maxHp — sonst `null`. `anteil` =
     * Fortschritt der laufenden Lage (0..1), `unterDruck`: E bringt gerade
     * nichts.
     */
    flicken: { segment: string; anteil: number; unterDruck: boolean } | null;
    /**
     * Plündern (HL-15): die gefüllte Fundstelle in Reichweite (lebend), sonst
     * `null`. `voll`: Brotbeutel voll, der Fund bleibt liegen.
     */
    pluendern: PluenderStatus | null;
    /**
     * Die Schusswaffe in der Hand für HUD/Render (HL-12); `null`, wenn der
     * Nahkampf in der Hand ist (auch ohne jede Schusswaffe).
     */
    weapon: {
      defId: string;
      imLauf: number;
      reserve: number;
      /** Magazine in der Reserve (HL-21, HL-28): volle und angebrochene. */
      reservePackungen: number;
      /** Kugeln gesamt (HL-28): im Magazin plus Reserve. */
      kugelnGesamt: number;
      /** Einheit der Packungen für das HUD (HL-21). */
      einheit: ReserveEinheit;
      reloading: boolean;
      /** Anteil des aktuellen Nachladeblocks, sonst 0. */
      ladeFortschritt: number;
    } | null;
    /** Ausdauer (HL-11): `anteil` 0…1, `erschoepft` bis wieder 25 %. */
    ausdauer: { anteil: number; erschoepft: boolean };
    /** Schleicht gerade (HL-25): langsam und fast lautlos. */
    schleicht: boolean;
    /** Zielen über Kimme und Korn (HL-39): 0 = Hüfte, 1 = voll. */
    zielen: number;
    /**
     * HL-46: Versatz des Zielpunkts durch das Schwanken (rad, wie `yaw` und
     * `pitch`). Die Darstellung dreht die Kamera darum; der Schuss geht genau
     * dorthin. 0 ohne Schwanken.
     */
    schwanken: { yaw: number; pitch: number };
    /** HL-65: Zielt gerade ruhig, mit angehaltener Luft (für das Geräusch). */
    luftAnhalten: boolean;
    /** HL-65: Zusatz-Zoom beim ruhigen Zielen, 0…1. */
    genau: number;
    /**
     * HL-44: Größter Abweichungswinkel des nächsten Schusses (rad), damit das
     * Fadenkreuz ihn zeigen kann. 0 ohne Streuung oder ohne Schusswaffe.
     */
    streuung: number;
    /** Was gerade in der Hand ist (HL-12). */
    hand: Hand;
    /**
     * Die belegten Hände mit Def-Id (HL-12), Reihenfolge Lang → Neben →
     * Nahkampf. Der Nahkampf ist immer belegt.
     */
    haende: readonly { hand: Hand; defId: string }[];
    /**
     * HL-23: P08 rechts, Dolch links, der Rechtsklick sticht. Nur mit
     * `SimOptions.pistoleMitDolch`, sonst immer `false` (HL-60).
     */
    dolchLinks: boolean;
  };
  /** Gegner, eingefroren nach außen (wie `player`). */
  enemies: readonly EnemyView[];
  /** Stand der Etappe und ihrer Wellen fürs HUD (HL-05). */
  wave: {
    etappe: number;
    /** 1..4, 0 im Aufbau. */
    welle: number;
    wellenAnzahl: 4;
    phase: WavePhase;
    /**
     * Rest der ganzen Etappe: Warteschlange + lebende Wellen-Gegner + Größen
     * der Wellen, die noch nicht begonnen haben (24 → 0 in Etappe 1).
     * Manuell gespawnte Gegner (`spawnEnemy`, `options.enemies`) zählen nicht,
     * Nachzügler (HL-08) auch nicht.
     */
    verbleibend: number;
    /**
     * Lebende Nachzügler aus dem Übergang (HL-08), getrennt von
     * `verbleibend`. Die Welle bricht erst, wenn auch sie tot sind.
     */
    nachzuegler: number;
  };
  /**
   * Stellung (HL-14): Drahtzonen (leer ohne Draht), Leuchtraketen übrig und
   * die Rakete am Himmel (`null`, wenn keine brennt).
   */
  stellung: {
    drahtZonen: readonly DrahtZone[];
    raketen: number;
    raketenJeEtappe: number;
    leuchtrakete: { pos: Vec3; rest: number; dauer: number } | null;
    /**
     * Selbst gebaute Sperre (#138): `steht` (oder `null`), ob in dieser
     * Etappe noch eine frei ist, und beim Halten von B die Vorschau samt
     * Baufortschritt 0..1.
     */
    sperre: {
      steht: { box: Aabb; hp: number; maxHp: number } | null;
      verfuegbar: boolean;
      vorschau: { box: Aabb; ok: boolean; anteil: number } | null;
    };
  };
  /**
   * Die Brüstung (HL-06): je Nische ein Segment in Daten-Reihenfolge (West →
   * Ost) — leer ohne Sektor-Meta.
   */
  bruestung: readonly {
    id: string;
    hp: number;
    maxHp: number;
    /** hp = 0: Die Toten kommen durch. */
    offen: boolean;
  }[];
  /**
   * Artilleriefeuer (#137): `telefon` = Lage des Feldtelefons (ohne Abschnitt
   * `null`), `inReichweite`: E würde dort anrufen. `verfuegbar`: in dieser
   * Etappe noch nicht angefordert. `laeuft`: Granaten unterwegs,
   * `bisEinschlag` s bis zur nächsten. `einschlaege`: frische Einschläge
   * fürs Bild, `alter` in s.
   */
  artillerie: {
    telefon: Vec3 | null;
    inReichweite: boolean;
    verfuegbar: boolean;
    preis: number;
    laeuft: boolean;
    bisEinschlag: number;
    einschlaege: readonly { id: number; pos: Vec3; alter: number }[];
  };
  /**
   * Einsatz über Etappen (HL-08): `etappe` → (die Welle bricht) `stopp` →
   * (vorrücken) `uebergang` → nächste `etappe`; der Tod führt in `gefallen`.
   * Sold: Kill-Sold sofort, Grundsold beim Halten (design.md §16).
   */
  einsatz: {
    phase: EinsatzPhase;
    /** Laufende bzw. zuletzt erreichte Etappe. */
    etappe: number;
    einsatzSold: number;
    /** Sold der laufenden bzw. eben gehaltenen Etappe. */
    etappenSold: number;
    /** Tiefste gehaltene Etappe dieses Einsatzes, 0 = keine. */
    gehalten: number;
    /** Atempause beim Eintritt in `stopp` (LP vorher/nachher), sonst null. */
    atempause: { vorher: number; nachher: number } | null;
    /** Sekunden bis zur nächsten Etappe, > 0 nur in `uebergang`. */
    uebergangRest: number;
    /** HL-79d: „Linie gehalten“ der eben beendeten Etappe (nur im Stopp belegt). */
    linie?: {
      readonly gehalten: number;
      readonly gesamt: number;
      readonly sold: number;
    };
    /** Funde dieses Einsatzes (HL-15), höchstens 4. */
    brotbeutel: readonly Fund[];
  };
  /**
   * Fundstellen der Etappe (HL-15): drei aus den Kandidaten des Abschnitts,
   * dazu ggf. was ein Brocken fallen ließ. `gefuellt: false` = beute.
   * Leer ohne `options.abschnitt`.
   */
  fundstellen: readonly {
    id: string;
    art: FundstellenArt;
    pos: Vec3;
    gefuellt: boolean;
  }[];
  /**
   * Der gewürfelte Abschnitt (HL-08): Requisiten, Fundstellen, Lichtstimmung.
   * Tief eingefroren und dieselbe Referenz, bis beim Vorrücken neu gewürfelt
   * wird (der Renderer baut nur bei neuer Referenz um). `null` ohne
   * `options.abschnitt`.
   */
  abschnitt: AbschnittWurf | null;
  /**
   * Ereignisse des letzten Ticks (HL-03), eingefroren; leer, wenn in diesem
   * Tick nichts passiert ist. Reihenfolge: zuerst ein vorgemerktes
   * `uebergangStart` (HL-08, im Tick nach dem Vorrücken), dann `ziehen`
   * (HL-12), dann `nachladen`/`leer`/`schuss` der Schusswaffe in der Hand, dann
   * `treffer`, dann `kill`; danach der Nahkampf (HL-04, ab HL-12 Spaten oder
   * Dolch): `schlag`, `treffer`, `wucht` (nur mit Wucht, Gegner überlebt)
   * bzw. `kill`; dann `segmentOffen`, danach
   * `segmentGeflickt` (HL-06), dann `fund` (HL-15); zuletzt
   * `welleStart`/`welleBricht` (HL-05). Dieselbe Referenz, bis der nächste Tick läuft.
   */
  ereignisse: readonly SimEreignis[];
  /** Abgeworfene Magazine am Boden (HL-28); bis zum Ende der Etappe. */
  magazine: readonly {
    id: number;
    waffe: string;
    kugeln: number;
    pos: Vec3;
  }[];
}

export interface EnemyView {
  id: number;
  pos: Vec3;
  hp: number;
  maxHp: number;
  zustand: EnemyZustand;
  defId: string;
  /** Tick des letzten HP-Rückgangs (Render-Trefferblitz). */
  letzterTreffer: number;
  /** Index der zugeteilten Nische (HL-06); −1 = keine (ohne Sektor). */
  nische: number;
  /** Aktueller Nav-Ziel-Knoten ("" ohne Sektor-Graph) — AP4-02. */
  zielKnoten: string;
  /** Betäubt nach einem Spatenschlag (HL-04) — Render zeigt das Taumeln. */
  betaeubt: boolean;
  /** Über die Brüstung in den Graben gekommen (HL-06) bzw. Nachzügler. */
  drinnen: boolean;
  /** Nachzügler aus dem Übergang (HL-08); zählt nicht in `wave.verbleibend`. */
  nachzuegler: boolean;
  /** Gewürfelte Eigenschaften (HL-27a). */
  wesen: Readonly<Wesen>;
  /** Gewürfelte Panzerung (HL-27b) oder `null`. */
  panzerung: Readonly<Panzerung> | null;
  /** Blickrichtung (waagerecht, HL-25). */
  blick: Readonly<{ x: number; z: number }>;
  /**
   * Körperbild (HL-33): Bewegung, Drehung, Zucken, Taumeln. Der Renderer
   * stellt die Figur genau so, die Trefferkörper folgen demselben Bild.
   * `null` für Tote.
   */
  bild: Readonly<KoerperBild> | null;
  /** Kriecht, weil ein Bein ab ist (HL-34); bleibt auch im Tod gesetzt. */
  kriecht: boolean;
  /** Was er gerade „denkt“ (HL-40): fürs Cheat-Menü. */
  ki: KiZustand;
  /** Abgeschossene Glieder (HL-34). */
  verloren: readonly Gliedmasse[];
  /** Veteran (HL-48): weicht dem lange gezielten Schuss aus. */
  veteran: boolean;
  /** Wie tief (m) er gerade geduckt ist (HL-48, Renderer); sonst 0. */
  duck: number;
}

/**
 * Kommando-Objekt, das der Sim pro Tick übergeben wird. Reines, JSON-fähiges
 * Objekt (siehe goldene Regel / `src/input`).
 */
export interface InputCommand {
  /** Lokale Bewegungsachsen, jeweils -1..1. `y` = vorwärts, `x` = rechts. */
  move: { x: number; y: number };
  /** Maus-Delta seit dem letzten `poll()` (Pixel). */
  look: { dx: number; dy: number };
  buttons: {
    fire: boolean;
    /**
     * Rechte Maustaste (HL-39): mit Schusswaffe in der Hand Zielen, mit dem
     * Nahkampf in der Hand (oder dem Dolch links, `dolchLinks`) ein Schlag.
     */
    aim: boolean;
    sprint: boolean;
    /**
     * Ruhig zielen (HL-65, Standard Umschalt): beim Zielen kein Schwanken und
     * näher heran, kostet Ausdauer wie der Sprint. Fehlt = nein.
     */
    luftAnhalten?: boolean;
    /** Schleichen (HL-25): langsam und fast lautlos. Fehlt = nein. */
    schleichen?: boolean;
    interact: boolean;
    ability: boolean;
    jump: boolean;
    reload: boolean;
    /** Leuchtrakete schießen (HL-14, Taste G). Fehlt = nein. */
    leuchtrakete?: boolean;
    /** Sperre bauen (#138, Taste B gehalten). Fehlt = nein. */
    sperre?: boolean;
    /**
     * Rechte Maustaste (HL-04): Schlag mit der Waffe im Nahkampf-Platz, aber
     * nur mit dem Nahkampf in der Hand (HL-43) oder dem Dolch links
     * (`dolchLinks`); gehalten = Schlag, sobald sie bereit ist.
     */
    nahkampf: boolean;
  };
  /**
   * Waffenwechsel (HL-12): Tasten 1/2/3 bzw. ein Schritt mit dem Mausrad.
   * Fehlt oder `null`: kein Wechsel.
   */
  wechsel?: Wechsel | null;
}

/** HL-78: Momentaufnahme der getragenen Munition, ohne Zugriff auf den internen Waffen-Zustand. */
export interface WaffenMunition {
  readonly hand: "langwaffe" | "nebenwaffe";
  readonly defId: string;
  readonly imLauf: number;
  readonly reserve: number;
  readonly reservePackungen: number;
  readonly einheit: ReserveEinheit;
}

export interface Sim {
  tick: (cmd: InputCommand, dt: number) => void;
  getState: () => Readonly<SimState>;
  /** Nur auf Abruf: keine zusätzlichen Daten pro Sim-Tick (HL-78). */
  getMunition: () => readonly WaffenMunition[];
  /**
   * Fügt dem Spieler Schaden zu. Externer/Test-Eingang; die Gegner rufen intern
   * `applyDamage` auf dem Kampfzustand auf.
   */
  applyDamage: (menge: number, quelle?: string) => void;
  /**
   * Spawnt einen Gegner. Externer/Test-Eingang; der Wave-Director (AP2-04)
   * nutzt ihn. `defId` unbekannt → No-op. `nische` = zugeteilte Nische
   * (Default: aus dem Nischen-Rng gewürfelt; ohne Sektor-Meta −1).
   */
  spawnEnemy: (defId: string, pos: Vec3, nische?: number) => void;
  /**
   * AP4-02-Testeingang: eine Nav-Kante direkt öffnen/schließen. Ungerichtet.
   * Kein Effekt ohne Sektor-Graph.
   */
  _setKanteOffen: (von: string, nach: string, offen: boolean) => void;
  /**
   * HL-06-Testeingang: setzt die Haltepunkte des Segments `index` (geklemmt
   * auf 0..maxHp); `offen` folgt (hp = 0). Kein Ereignis. Unbekannt → No-op.
   */
  _setSegmentHp: (index: number, hp: number) => void;
  /**
   * HL-05-Testeingang: fügt dem Gegner `id` direkt Schaden zu (`damageEnemy`),
   * ohne Schuss, Ereignis oder Sold. Unbekannte Id → No-op.
   */
  _schadeGegner: (id: number, menge: number) => void;
  /**
   * HL-08-Testeingang: bricht die Welle sofort — Warteschlange leer, Welle 4,
   * Phase `gebrochen`, alle Lebenden tot (ohne Kill-Sold, ohne Ereignis). Der
   * nächste Tick wechselt den Einsatz in `stopp`.
   */
  _brichWelle: () => void;
  /**
   * HL-13-Lastprobe (Cheat): füllt sofort bis `MAX_LEBENDE_GEGNER` lebende
   * Tote auf, abwechselnd Schlurfer, Läufer, Brocken, reihum an den
   * Spawnpunkten. Nur zum Messen: sie zählen nicht zu „noch X“, belegen
   * aber die 30er-Grenze — solange sie leben, spawnt die Welle nicht nach.
   */
  _lastprobe: () => void;
  /**
   * HL-48-Cheat: ein Veteran (Schlurfer, weicht zweimal aus) an einem
   * zufälligen Spawnpunkt, sofort und in jeder Etappe.
   */
  _veteran: () => void;
  /** #137-Cheat: `menge` Einsatz-Sold dazu (z. B. fürs Feldtelefon). */
  _gibEinsatzSold: (menge: number) => void;
  /**
   * Heimkehren (HL-08): am Stopp mit dem vollen Einsatz-Sold, nach dem Tod mit
   * der Gutschrift nach der Verlustregel. In `etappe`/`uebergang` wirft es.
   */
  heimkehren: () => EinsatzStand;
  /**
   * Vorrücken (HL-08), nur im `stopp`, sonst ein No-op: Übergang durch den
   * Verbindungsgraben. Leichen weg, Abschnitt neu gewürfelt, der Spieler
   * steht am Südende des Stummels; im nächsten Tick kommt `uebergangStart`.
   */
  vorruecken: () => void;
  /**
   * Umrüsten am Stopp (HL-16), nur im `stopp`, sonst `false`: übernimmt die
   * Ausrüstungs-Werte und den Brotbeutel. Eine Waffe mit gleicher Id behält
   * Magazin und Reserve, eine neue kommt voll geladen; ist die Hand leer
   * geworden, wird die erste belegte gezogen.
   */
  ruesteUm: (
    o: Pick<
      Required<SimOptions>,
      | "weapon"
      | "nachladeFaktor"
      | "nebenwaffe"
      | "nebenNachladeFaktor"
      | "nahkampf"
      | "tempoFaktor"
      | "ausdauer"
      | "erlittenFaktor"
    >,
    brotbeutel: readonly Fund[],
  ) => boolean;
  /**
   * AP5-02-Testeingang: Reservemunition der Schusswaffe in der Hand direkt
   * setzen (≥ 0, ganzzahlig); mit dem Nahkampf in der Hand ein No-op.
   */
  _setReserve: (menge: number) => void;
  /** HL-39: Zielen mit Halten oder Umschalten (Einstellung, gilt sofort). */
  setZielModus: (modus: ZielModus) => void;
  /**
   * HL-20-Testeingang (Cheat): an → jeder Schaden am Spieler wird ignoriert
   * (Gegner und `applyDamage`); aus → Schaden wirkt wieder.
   */
  _setUnverwundbar: (an: boolean) => void;
  /**
   * HL-20-Testeingang (Cheat): Magazin und Reserve jeder getragenen
   * Schusswaffe voll.
   */
  _fuelleMunition: () => void;
  /** HL-06-Testeingang: setzt den Spieler auf `pos` (Fußpunkt), vel 0. */
  _setSpielerPos: (pos: Vec3) => void;
}

// First-Person-Controller — Platzhalterwerte, Balancing kommt später.
const PLAYER_RADIUS = 0.35;
const PLAYER_HEIGHT = 1.8;
const PLAYER_EYE = 1.6;
export const WALK_SPEED = GEHEN_M_S;
export const SPRINT_SPEED = SPRINT_M_S;
const JUMP_SPEED = 7.2;
const LOOK_SENSITIVITY = 0.0022; // Radiant pro Maus-Pixel
/** Größter Auf-/Ab-Blick, Radiant (±89°); auch der Client klemmt darauf. */
export const PITCH_LIMIT = (89 * Math.PI) / 180;
const FALL_LIMIT = -40; // darunter: zurück zum Spawn

const EMPTY_LEVEL: LevelData = { boxes: [], spawnPoints: [] };

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/** Mitte einer Linie (Ereignis-Position). */
function mitteDer(l: { a: Vec3; b: Vec3 }): Vec3 {
  return {
    x: (l.a.x + l.b.x) / 2,
    y: (l.a.y + l.b.y) / 2,
    z: (l.a.z + l.b.z) / 2,
  };
}

/** Friert ein Ereignis samt seiner Vektoren ein (Snapshot-Disziplin). */
function deepFreezeEreignis(e: SimEreignis): SimEreignis {
  for (const v of Object.values(e)) {
    if (typeof v === "object" && v !== null) {
      Object.freeze(v);
    }
  }
  return Object.freeze(e);
}

/** Friert einen Abschnitts-Wurf tief ein (Snapshot-Disziplin, HL-08). */
function friereWurfEin(w: AbschnittWurf): AbschnittWurf {
  for (const r of w.requisiten) {
    Object.freeze(r.pos);
    Object.freeze(r);
  }
  for (const f of w.fundstellen) {
    Object.freeze(f);
  }
  Object.freeze(w.requisiten);
  Object.freeze(w.fundstellen);
  return Object.freeze(w);
}

function pickSpawn(level: LevelData, seed: number): Vec3 {
  const points = level.spawnPoints;
  if (points.length === 0) {
    return { x: 0, y: 2, z: 0 };
  }
  const rng = createRng(seed);
  const chosen = points[rng.int(0, points.length - 1)] ?? points[0];
  if (!chosen) {
    return { x: 0, y: 2, z: 0 };
  }
  return { x: chosen.x, y: chosen.y, z: chosen.z };
}

export interface SimOptions {
  /**
   * Langwaffe des Spielers. Default (`undefined`): `standardWaffe` aus
   * `src/data`. `null` (HL-11): keine Langwaffe.
   */
  weapon?: WeaponDef | null;
  /** HL-12: Nebenwaffe (die P08). Standard `null`: keine. */
  nebenwaffe?: WeaponDef | null;
  /** HL-12 (Nahkampfdrill an der P08): Faktor auf ihre Nachladezeit. Standard 1. */
  nebenNachladeFaktor?: number;
  /** HL-12: Waffe im Nahkampf-Platz. Standard `grabenspaten`. */
  nahkampf?: NahkampfDef;
  /** Gegner, die beim Start schon stehen (für Tests / gezieltes Debugging). */
  enemies?: ReadonlyArray<{ defId: string; pos: Vec3; nische?: number }>;
  /** Wellen aktivieren (im echten Spiel an; Tests opten ein). */
  waves?: boolean;
  /** Etappe, mit der die Sim startet (HL-05). Standard 1. */
  etappe?: number;
  /**
   * Der Abschnitt (HL-08): ohne ihn kein Wurf, kein Teleport beim Vorrücken
   * und keine Nachzügler-Plätze.
   */
  abschnitt?: AbschnittDef;
  /** HL-10 (Ladedrill): Faktor auf die Nachladezeit der Langwaffe. Standard 1. */
  nachladeFaktor?: number;
  /** HL-10 (Brüstung verstärken): Faktor auf die Segment-HP. Standard 1. */
  bruestungHpFaktor?: number;
  /** HL-11 (Gewicht): Faktor auf Geh- und Sprinttempo. Standard 1. */
  tempoFaktor?: number;
  /**
   * HL-41: Faktor auf Geh- und Sprinttempo je Hand (`HAND_TEMPO`), wirkt mal
   * `tempoFaktor`. Standard 1 für jede Hand.
   */
  handTempo?: Readonly<Record<Hand, number>>;
  /** HL-11: Takt der Ausdauer. Standard `ausdauerWerte(0)` (6 s / 4 s / ×1). */
  ausdauer?: AusdauerWerte;
  /** HL-11 (Stahlhelm): Faktor auf jeden erlittenen Schaden. Standard 1. */
  erlittenFaktor?: number;
  /** HL-14 (Stacheldraht): Wirkung im Draht. Standard: kein Draht. */
  draht?: DrahtWerte;
  /** HL-14: Leuchtraketen je Etappe. Standard 0 (G wirkungslos). */
  leuchtraketen?: number;
  /** HL-39: Zielen mit gehaltener Taste oder Umschalten. Standard halten. */
  zielModus?: ZielModus;
  /**
   * HL-39: Schüsse streuen (aus der Hüfte voll, gezielt ×0,4). Standard aus:
   * punktgenau wie vor HL-39 (Tests opten ein, wie bei `waves`); das Spiel
   * schaltet sie an.
   */
  streuung?: boolean;
  /**
   * HL-46: Der Zielpunkt schwankt beim Zielen, ruhig zielen (HL-65) wirkt.
   * Standard aus (Tests opten ein); das Spiel schaltet es an.
   */
  schwanken?: boolean;
  /** HL-73 (Ruhiger Atem): Faktor auf das Schwanken der Langwaffe. Standard 1. */
  schwankenFaktor?: number;
  /**
   * HL-23: Taste 2 nimmt mit P08 und Dolch beides, der Rechtsklick sticht.
   * Standard aus (HL-60: streng drei Plätze, der Rechtsklick zielt); gedacht
   * für einen späteren kaufbaren Perk (#199).
   */
  pistoleMitDolch?: boolean;
}

export function createSim(
  seed: number,
  level: LevelData = EMPTY_LEVEL,
  options: SimOptions = {},
): Sim {
  const world: CollisionWorld = createCollisionWorld(level);
  const spawn = pickSpawn(level, seed);
  // `undefined` → Standardwaffe (Golden-Anker), `null` → ohne Langwaffe.
  // HL-16: Ausrüstung und ihre Werte sind `let`, weil am Stopp umgerüstet
  // werden kann (`ruesteUm`).
  let langDef: WeaponDef | null =
    options.weapon === undefined ? standardWaffe : options.weapon;
  // HL-12: Nebenwaffe (Standard keine) und Nahkampf (Standard Spaten).
  let nebenDef: WeaponDef | null = options.nebenwaffe ?? null;
  let nahDef: NahkampfDef = options.nahkampf ?? grabenspaten;
  let tempoFaktor = options.tempoFaktor ?? 1;
  const handTempo = options.handTempo;
  let ausdauerTakt: AusdauerWerte = options.ausdauer ?? ausdauerWerte(0);
  let erlittenFaktor = options.erlittenFaktor ?? 1;
  // HL-14: Stacheldraht und Leuchtraketen.
  const draht: DrahtWerte = options.draht ?? KEIN_DRAHT;
  const leucht: LeuchtState = createLeuchtState(
    options.leuchtraketen ?? 0,
    LEUCHTRAKETE_DAUER_S,
  );
  let leuchtPrev = false;
  // #138: die selbst gebaute Sperre im Graben (ab Etappe 2, einmal je Etappe).
  const sperren: SperrenZustand = createSperrenZustand(options.etappe ?? 1);
  // #137: Artilleriefeuer am Feldtelefon, einmal je Etappe (ab der ersten).
  const artillerie: ArtillerieZustand = createArtillerie();
  artillerieNeueEtappe(artillerie);
  let telefonInReichweite = false;
  // HL-39: Zielen. Die Streuung hat einen eigenen Zufallsstrom, damit kein
  // anderer Wurf verschoben wird.
  const ziel = createZielState();
  let zielModus: ZielModus = options.zielModus ?? "halten";
  const streuRng = createRng((seed ^ 0x39393939) >>> 0);
  const mitStreuung = options.streuung === true;
  // HL-93: Schrote streuen immer, aus einem eigenen Strom (übrige unverändert).
  const schrotRng = createRng((seed ^ 0x93939393) >>> 0);
  // HL-46: Schwanken mit eigenem Zufallsstrom.
  const schwanken = createSchwankenState();
  const schwankenRng = createRng((seed ^ 0x46464646) >>> 0);
  const mitSchwanken = options.schwanken === true;
  const schwankenFaktor = options.schwankenFaktor ?? 1;
  // HL-23 hinter dem Schalter (HL-60).
  const pistoleMitDolch = options.pistoleMitDolch === true;
  // Restzeit des Ziehens nach einem Wechsel: so lange kein Zielen.
  let ziehRest = 0;
  // Ein gehaltener Rechtsklick, der gezielt hat, schlägt nach einem Wechsel
  // auf den Nahkampf erst nach dem Loslassen.
  let rechtsGesperrt = false;
  // HL-65: Umschalt war beim Beginn des Nachladens noch vom ruhigen Zielen
  // gehalten: kein Sprint (er bräche das Nachladen ab), bis geladen oder die
  // Taste los ist.
  let sprintNachLaden = false;

  let tickCount = 0;
  let firePrev = false;
  // Flanke für `interact` (E am Munitionsdepot).
  let interactPrev = false;
  // Ereignisse des zuletzt gelaufenen Ticks (HL-03), eingefroren.
  let ereignisse: readonly SimEreignis[] = Object.freeze([]);
  let depotInReichweite: string | null = null;
  // HL-53: Die Kiste füllt einmal je Welle auf; jede neue Welle macht sie voll.
  let kisteVoll = true;
  let magazinInReichweite: {
    id: number;
    waffe: string;
    kugeln: number;
  } | null = null;
  // HL-28: Abgeworfene Magazine am Boden.
  let magazineAmBoden: {
    id: number;
    waffe: string;
    kugeln: number;
    pos: Vec3;
  }[] = [];
  let naechsteMagazinId = 1;
  let nextEnemyId = 1;
  let enemies: EnemyEntity[] = [];
  // HL-33: Körperbild je lebendem Toten (Id → Bild).
  let bilder = new Map<number, KoerperBild>();
  const bildQuelle = (e: EnemyEntity) => ({
    defId: e.def.id,
    zustand: e.zustand,
    pos: e.pos,
    blick: e.blick,
    kletterRest: e.kletterRest,
    kletterDauer: e.kletterDauer,
    kriecht: e.kriecht,
    betaeubtRest: e.betaeubtRest,
    letzterTreffer: e.letzterTreffer,
  });
  const bildVon = (e: EnemyEntity): KoerperBild => {
    let b = bilder.get(e.id);
    if (!b) {
      b = neuesBild(bildQuelle(e));
      bilder.set(e.id, b);
    }
    return b;
  };
  // Jede Schusswaffe hat ihren eigenen Zustand und ihre eigene Munition.
  let lang: WeaponState | null =
    langDef === null
      ? null
      : createWeaponState(langDef, options.nachladeFaktor ?? 1);
  let neben: WeaponState | null =
    nebenDef === null
      ? null
      : createWeaponState(nebenDef, options.nebenNachladeFaktor ?? 1);
  /** Die getragenen Schusswaffen samt Def. */
  const schusswaffen = (): { state: WeaponState; def: WeaponDef }[] => [
    ...(lang !== null && langDef !== null
      ? [{ state: lang, def: langDef }]
      : []),
    ...(neben !== null && nebenDef !== null
      ? [{ state: neben, def: nebenDef }]
      : []),
  ];
  // Die belegten Hände (HL-12), Reihenfolge Lang → Neben → Nahkampf; der
  // Nahkampf ist immer belegt.
  const baueHaende = (): readonly { hand: Hand; defId: string }[] =>
    Object.freeze(
      [
        ...(langDef === null
          ? []
          : [{ hand: "langwaffe" as const, defId: langDef.id }]),
        ...(nebenDef === null
          ? []
          : [{ hand: "nebenwaffe" as const, defId: nebenDef.id }]),
        { hand: "nahkampf" as const, defId: nahDef.id },
      ].map((h) => Object.freeze(h)),
    );
  let haende = baueHaende();
  let belegt: readonly Hand[] = haende.map((h) => h.hand);
  // Start-Hand: die erste belegte (mit Standardoptionen das M98).
  let hand: Hand = startHand(belegt);
  /** Die Schusswaffe in der Hand samt Def; `null` mit dem Nahkampf in der Hand. */
  const aktiv = (): { state: WeaponState; def: WeaponDef } | null => {
    if (hand === "langwaffe" && lang !== null && langDef !== null) {
      return { state: lang, def: langDef };
    }
    if (hand === "nebenwaffe" && neben !== null && nebenDef !== null) {
      return { state: neben, def: nebenDef };
    }
    return null;
  };
  const dolchIstLinks = (): boolean =>
    istDolchLinks(pistoleMitDolch, hand, aktiv()?.def.id, nahDef.id);
  const nahkampf: NahkampfState = createNahkampfState();
  const combat: PlayerCombat = createPlayerCombat();
  // Ausdauer gehört zur Sim und beginnt jeden Einsatz voll (HL-11).
  const ausdauer: AusdauerState = createAusdauer();
  // Jeder Schaden am Spieler läuft hier durch: Gegner und `sim.applyDamage`.
  // HL-20: der Cheat „unverwundbar“ lässt jeden Schaden hier verpuffen.
  let unverwundbar = false;
  const erleide = (menge: number, quelle?: string): void => {
    if (unverwundbar) {
      return;
    }
    applyDamage(combat, menge * erlittenFaktor, quelle);
  };
  const wave: WaveState = createEtappenWellen(options.etappe ?? 1);
  // Ids der von den Wellen gespawnten Gegner (für `wave.verbleibend`).
  const wellenGegner = new Set<number>();
  // HL-79d: Segmente, die in dieser Etappe nie offen waren („Linie gehalten“).
  let segmentNieOffen: boolean[] = [];
  // HL-79d: Lebende der Welle 3 mit letzter Position; der Letzte lässt einen Fund.
  const welle3Lebend = new Map<number, Vec3>();
  let welle3Vergeben = false;
  let welle3LetztePos: Vec3 | null = null;
  const waveRng = createRng((seed ^ 0x5a5a5a5a) >>> 0);
  // Individuelle Tempo-/Spur-Streuung je Gegner (AP5-04) aus einem eigenen
  // Strom, damit die Spawnpunkt-Wahl (`waveRng`) nicht verschoben wird.
  const gegnerRng = createRng((seed ^ 0x2b2b2b2b) >>> 0);
  // Nischen-Zuteilung (HL-06) aus einem eigenen Strom: die übrigen Ströme
  // bleiben unverschoben.
  const nischenRng = createRng((seed ^ 0x3c3c3c3c) >>> 0);
  // HL-25: Streif-Ziele der Toten im Graben aus einem eigenen Strom.
  const streifRng = createRng((seed ^ 0x4e4e4e4e) >>> 0);
  // HL-40: Pausen und Umdrehen der Schlurfer (eigener Strom).
  const kiRng = createRng((seed ^ 0x40404040) >>> 0);
  // HL-27a: Eigenschaften der Toten aus einem eigenen Strom.
  const wesenRng = createRng((seed ^ 0x6f6f6f6f) >>> 0);
  // Eigener Strom für die Panzerung (HL-27b), damit Wesen unverändert bleiben.
  const panzerRng = createRng((seed ^ 0x5a5a5a5a) >>> 0);
  // HL-48: Veteranen würfeln und ausweichen (eigener Strom).
  const veteranRng = createRng((seed ^ 0x48484848) >>> 0);
  // #137: eigener Strom für die Einschläge (Streuung, Ersatzziel).
  const artillerieRng = createRng((seed ^ 0x41524954) >>> 0);
  // HL-25: Lärm des Spielers im laufenden Tick.
  let tickLaerm: Laerm[] = [];
  let schleicht = false;
  // HL-08: Übergang (Dauer, Nachzügler-Zahl und -Platz) und Abschnitts-Wurf
  // aus eigenen Strömen — die übrigen bleiben unverschoben.
  const einsatzRng = createRng((seed ^ 0x1d1d1d1d) >>> 0);
  const abschnittRng = createRng((seed ^ 0x7e7e7e7e) >>> 0);
  const abschnittDef: AbschnittDef | undefined = options.abschnitt;
  let abschnittWurf: AbschnittWurf | null = abschnittDef
    ? friereWurfEin(wuerfleAbschnitt(abschnittDef, 1, abschnittRng))
    : null;
  // HL-15: Fundstellen, Funde und Brocken-Beute aus einem eigenen Strom.
  const fundeRng = createRng((seed ^ 0x5e5e5e5e) >>> 0);
  // Ereignisse, die erst im nächsten Tick gemeldet werden (`uebergangStart`).
  let vorgemerkt: SimEreignis[] = [];
  const enemySpawnPunkte = level.enemySpawnPoints ?? level.spawnPoints;
  const flankenSpawnPunkte = level.flankenSpawnPoints ?? [];
  // Nische des zuletzt gespawnten Trupp-Anführers (HL-40).
  let truppNische: number | undefined;
  /** HL-90: Ist der zuletzt gespawnte Trupp stur gegen ferne Schüsse? */
  let truppStur = false;
  const sturRng = createRng((seed ^ 0x53545552) >>> 0);
  // HL-79a: Sekunden, bis ein Segment wieder „Schläge“ melden darf.
  const schlagUhr: number[] = [];

  const player = {
    pos: { x: spawn.x, y: spawn.y, z: spawn.z },
    vel: { x: 0, y: 0, z: 0 },
    yaw: 0,
    pitch: 0,
    onGround: false,
  };

  // --- Nav + Brüstung (AP4-02, HL-06) ---------------------------------------
  // Eigene Graph-Kopie: die Kanten-Offen-Flags sind pro Sim veränderlich, die
  // exportierte `sektorGreybox` darf nicht mutiert werden.
  const sektorMeta = (level as Partial<SektorData>).meta;
  // Audit N2: genau eine wohlgeformte Frontlinie und gültige Nischen.
  if (sektorMeta) {
    pruefeSektorMeta(sektorMeta);
  }
  const frontMeta: FrontLinie | undefined = sektorMeta?.frontLinie;
  const navGraph: NavGraph | undefined = sektorMeta
    ? {
        knoten: sektorMeta.navGraph.knoten,
        kanten: sektorMeta.navGraph.kanten.map((k) => ({ ...k })),
      }
    : undefined;
  const linien: readonly FrontLinie[] = frontMeta ? [frontMeta] : [];
  // Die Brüstung: je Nische ein Segment, voll und zu (HL-06).
  const nischen: readonly NischeDef[] = sektorMeta?.nischen ?? [];
  const zonen: readonly DrahtZone[] = Object.freeze(
    drahtZonen(nischen, draht).map((z) => Object.freeze({ ...z })),
  );
  const segmente: SegmentZustand[] = createBruestung(
    nischen,
    options.bruestungHpFaktor ?? 1,
  );
  // Je Tick vor dem Gegner-Update gesetzt: steht der lebende Spieler dort?
  const spielerAmSegment: boolean[] = nischen.map(() => false);
  let flicken: SimState["player"]["flicken"] = null;
  const bruestungKontext: BruestungsKontext | undefined =
    nischen.length > 0
      ? {
          nischen,
          segmente,
          spielerAmSegment,
          sperre: sperren,
        }
      : undefined;
  // Einsatz über Etappen (HL-08): etappe → stopp → uebergang → etappe …;
  // Tod → gefallen.
  const einsatzState: EinsatzState = createEinsatzState(options.etappe ?? 1);
  // HL-15: die Fundstellen der ersten Etappe auf den gewürfelten Plätzen.
  if (abschnittWurf !== null) {
    einsatzState.fundstellen = legeFundstellen(
      abschnittWurf.fundstellen,
      einsatzState.etappe,
      abschnittWurf.nummer,
      fundeRng,
      schusswaffen().length > 0,
    );
  }
  let pluendern: PluenderStatus | null = null;
  // HL-15: Ein gefallener Brocken lässt mit 5 % etwas fallen.
  const beiKill = (e: EnemyEntity): void => {
    if (e.def.id !== "brocken") {
      return;
    }
    const fund = brockenFund(
      fundeRng,
      einsatzState.etappe,
      schusswaffen().length > 0,
    );
    if (fund !== null) {
      einsatzState.fundstellen.push({
        id: `b${e.id}`,
        art: "leiche",
        pos: { x: e.pos.x, y: e.pos.y, z: e.pos.z },
        fund,
        zeit: 0,
      });
    }
  };
  // HL-50: Wege auf die Traversen und ins Vorfeld.
  const traversenWege: TraversenKontext | undefined =
    sektorMeta?.traversen && sektorMeta.vorderkante
      ? {
          traversen: sektorMeta.traversen,
          vorderkante: sektorMeta.vorderkante,
        }
      : undefined;
  const navKontext: NavKontext | undefined =
    navGraph && frontMeta
      ? {
          graph: navGraph,
          // Draußen: der Knoten vor der eigenen Nische; drinnen (nach dem
          // Klettern, Task 3): der Knoten in der Nische.
          zielFuer: (e) => {
            // Nachzügler (HL-08): zur Stummel-Mündung, von dort zum Spieler.
            if (e.nachzuegler && e.drinnen) {
              return abschnittDef?.uebergangKnoten ?? "";
            }
            const n = nischen[e.nische];
            if (!n) {
              return "";
            }
            return e.drinnen ? n.grabenKnoten : n.vorKnoten;
          },
          // Verdeckter Reloc-Knoten für den Watchdog.
          reinfKnoten: frontMeta.reinfKnoten,
          traversen: traversenWege,
          // Kein `onDespawn` (HL-05, Setzung): ein vom Watchdog entfernter
          // Gegner zählt als erledigt (kein Sold, kein Nachspawn) —
          // sonst hinge die Etappe an einem kaputten Spawnpunkt fest.
        }
      : undefined;

  // Wahrnehmung der Toten im Graben (HL-25). Streif-Ziele: ein zufälliger
  // Knoten im Graben (Zone `frontlinie`), nicht der, an dem er gerade steht.
  const grabenKnoten: readonly string[] = navGraph
    ? navGraph.knoten.filter((k) => k.zone === "frontlinie").map((k) => k.id)
    : [];
  const wahrnehmung: WahrnehmungsKontext | undefined =
    navGraph && grabenKnoten.length > 1
      ? {
          get laerm() {
            return tickLaerm;
          },
          get faktor() {
            return sinnesFaktor(einsatzState.etappe);
          },
          neuesStreifZiel: (e) => {
            const imGraben = (k: { id: string }) => grabenKnoten.includes(k.id);
            const hier = naechsterNavKnoten(navGraph, e.pos, imGraben);
            // HL-50: Nach langem Streifen sucht er beim Spieler weiter.
            if (e.streifZeit >= STREIF_GEDULD_S) {
              e.streifZeit = 0;
              // Oben auf einer Traverse oder draußen: Er wittert ihn dort und
              // klettert nach.
              if (
                traversenWege &&
                ortVon(player.pos, traversenWege) !== "graben"
              ) {
                e.faehrte = { ...player.pos };
                e.gedaechtnis = STREIF_SPUR_S;
                return hier;
              }
              const dort = naechsterNavKnoten(navGraph, player.pos, imGraben);
              if (dort !== hier) return dort;
            }
            // Weder der nächste noch der gerade erreichte Knoten.
            const andere = grabenKnoten.filter(
              (id) => id !== hier && id !== e.ziel,
            );
            return andere[streifRng.int(0, andere.length - 1)] ?? hier;
          },
        }
      : undefined;
  // HL-40: Zombie-KI draußen – nur mit Sinnen und Nischen (Sektor).
  const kiKontext: KiKontext | undefined =
    wahrnehmung && nischen.length > 0
      ? {
          wahrnehmung,
          nischen,
          zufall: () => kiRng.next(),
          ...(traversenWege
            ? { imFeld: (p: Vec3) => ortVon(p, traversenWege) === "feld" }
            : {}),
        }
      : undefined;

  const setKanteOffen = (von: string, nach: string, offen: boolean): void => {
    if (!navGraph) {
      return;
    }
    for (const k of navGraph.kanten) {
      if (
        (k.von === von && k.nach === nach) ||
        (k.von === nach && k.nach === von)
      ) {
        k.offen = offen;
      }
    }
  };

  const spawnEnemyById = (
    defId: string,
    pos: Vec3,
    hpFaktor = 1,
    nische?: number,
    veteranErzwingen = false,
  ): void => {
    const def = gegnerDefs.find((d) => d.id === defId);
    if (!def) {
      return;
    }
    // Nische vorgegeben oder aus der eigenen Lage gewählt (HL-49: keine
    // Zuteilung mehr, meist der nächste Grabenteil, mit etwas Zufall).
    // Nur mit Nischen, damit der Strom ohne Sektor unberührt bleibt.
    const n = nische ?? zielNische(nischen, pos, nischenRng);
    enemies.push(
      spawnEnemy(
        def,
        nextEnemyId,
        pos,
        hpFaktor,
        n,
        {
          tempo: gegnerRng.next(),
          spur: gegnerRng.next(),
        },
        wuerfleWesen(wesenRng),
        wuerflePanzerung(panzerRng, einsatzState.etappe),
      ),
    );
    // HL-48: selten ein Veteran (ab Etappe 3), aus eigenem Strom.
    const neu = enemies.at(-1);
    if (neu) {
      neu.veteran = wuerfleVeteran(
        veteranRng,
        einsatzState.etappe,
        veteranErzwingen,
      );
    }
    nextEnemyId += 1;
  };

  for (const s of options.enemies ?? []) {
    spawnEnemyById(s.defId, s.pos, 1, s.nische);
  }

  // Nachzügler im Übergang (HL-08): ein Schlurfer der kommenden Etappe an
  // einem zufälligen Nachzügler-Platz, schon im Graben. Ohne Plätze No-op.
  const spawneNachzuegler = (): void => {
    const plaetze = abschnittDef?.nachzueglerPunkte ?? [];
    if (plaetze.length === 0) {
      return;
    }
    const pos = plaetze[einsatzRng.int(0, plaetze.length - 1)] ?? plaetze[0];
    if (!pos) {
      return;
    }
    const id = nextEnemyId;
    spawnEnemyById("schlurfer", pos, hpFaktor(einsatzState.etappe + 1), -1);
    const e = enemies.find((x) => x.id === id);
    if (e) {
      e.drinnen = true;
      e.nachzuegler = true;
    }
  };

  const rueckeVor = (): void => {
    if (einsatzState.phase !== "stopp") {
      return;
    }
    vorruecken(einsatzState, einsatzRng);
    // Die Leichen der Etappe verschwinden mit dem Wechsel des Abschnitts.
    enemies = [];
    wellenGegner.clear();
    welle3Lebend.clear();
    welle3LetztePos = null;
    if (abschnittWurf !== null && abschnittDef) {
      abschnittWurf = friereWurfEin(
        wuerfleAbschnitt(abschnittDef, abschnittWurf.nummer + 1, abschnittRng),
      );
      // HL-15: neue Fundstellen für die kommende Etappe; der Brotbeutel bleibt.
      einsatzState.fundstellen = legeFundstellen(
        abschnittWurf.fundstellen,
        einsatzState.etappe + 1,
        abschnittWurf.nummer,
        fundeRng,
        schusswaffen().length > 0,
      );
    }
    const ende = abschnittDef?.uebergangStrecke.at(-1);
    if (ende) {
      // Südende des Stummels, Blick nach Norden (y wie `spielerSpawn`).
      player.pos = { x: ende.x, y: ende.y + 0.4, z: ende.z };
      player.vel = { x: 0, y: 0, z: 0 };
      player.yaw = 0;
      player.pitch = 0;
    }
    vorgemerkt.push({ art: "uebergangStart", etappe: einsatzState.etappe + 1 });
  };

  /** Stand der Munitionskiste (HL-53). */
  const kistenStand = (): SimState["player"]["munitionskiste"] => {
    if (!kisteVoll) {
      return "leer";
    }
    return schusswaffen().some((w) => w.state.reserve < w.def.reserve)
      ? "bereit"
      : "reserveVoll";
  };

  const step = (cmd: InputCommand, dt: number): void => {
    tickCount += 1;
    // Stopp (HL-08): die Sim steht still — nur der Tick zählt, keine
    // Ereignisse, keine Bewegung, keine Gegner, keine Wellen.
    if (einsatzState.phase === "stopp") {
      // Flanken-Merker mitführen: ein im Stopp gedrückter Knopf löst nach dem
      // Vorrücken nichts aus, und ein im Stopp losgelassener wird beim
      // nächsten Druck wieder als Klick erkannt. (Der Spaten hat keine
      // Flanke — er schlägt, solange gehalten und bereit.)
      firePrev = cmd.buttons.fire;
      interactPrev = cmd.buttons.interact;
      leuchtPrev = cmd.buttons.leuchtrakete === true;
      ereignisse = Object.freeze([]);
      return;
    }
    // Frisch je Tick; Reihenfolge: vorgemerkt (uebergangStart) →
    // nachladen/leer/schuss → treffer → kill.
    const tickEreignisse: SimEreignis[] = vorgemerkt;
    vorgemerkt = [];
    const neu = (e: SimEreignis): void => {
      tickEreignisse.push(e);
    };
    const alive = !combat.tot;

    if (alive) {
      // Blickrichtung aus dem Maus-Delta.
      player.yaw += cmd.look.dx * LOOK_SENSITIVITY;
      player.pitch = clamp(
        player.pitch - cmd.look.dy * LOOK_SENSITIVITY,
        -PITCH_LIMIT,
        PITCH_LIMIT,
      );
    }

    // Gewünschte horizontale Geschwindigkeit relativ zu yaw (0 im Tod).
    let wishX = 0;
    let wishZ = 0;
    if (alive) {
      const sinY = Math.sin(player.yaw);
      const cosY = Math.cos(player.yaw);
      wishX = cosY * cmd.move.x + sinY * cmd.move.y;
      wishZ = -sinY * cmd.move.x + cosY * cmd.move.y;
      const wishLen = Math.hypot(wishX, wishZ);
      if (wishLen > 1) {
        wishX /= wishLen;
        wishZ /= wishLen;
      }
      if (player.onGround && cmd.buttons.jump) {
        player.vel.y = JUMP_SPEED;
      }
    }
    // Sprinten = Sprinttaste, Bewegung und Ausdauer übrig (HL-11). Nur dieses
    // echte Sprinten verbraucht Ausdauer und bricht das Nachladen ab.
    // Schleichen (HL-25) geht vor dem Sprint: langsam und fast lautlos.
    const bewegtSich = cmd.move.x !== 0 || cmd.move.y !== 0;
    schleicht = alive && cmd.buttons.schleichen === true;
    // HL-65: Zielen geht vor dem Sprint, auch mit gehaltener Sprinttaste.
    const vorher = aktiv();
    if (!cmd.buttons.sprint || vorher?.state.reloading !== true) {
      sprintNachLaden = false;
    }
    const zielWunsch = willZielen(ziel, {
      taste: cmd.buttons.aim,
      modus: zielModus,
      moeglich: zielenMoeglich(hand, vorher?.def.id, dolchIstLinks()),
    });
    const sprintet = advanceAusdauer(
      ausdauer,
      ausdauerTakt,
      alive &&
        cmd.buttons.sprint &&
        !schleicht &&
        bewegtSich &&
        !zielWunsch &&
        !sprintNachLaden,
      dt,
      schwanken.luft,
    );
    // HL-39: Beim Zielen geht man langsamer (Anteil vom letzten Tick).
    const speed =
      (sprintet ? SPRINT_SPEED : WALK_SPEED * zielTempo(ziel.anteil)) *
      (schleicht ? SCHLEICH_TEMPO : 1) *
      tempoFaktor *
      (handTempo === undefined
        ? 1
        : (aktiv()?.def.handTempo ?? handTempo[hand]));
    player.vel.x = wishX * speed;
    player.vel.z = wishZ * speed;

    // Integration + Kollision laufen immer (Schwerkraft gilt auch für die Leiche).
    const moved = moveCapsule(
      world,
      player.pos,
      player.vel,
      PLAYER_RADIUS,
      PLAYER_HEIGHT,
      dt,
    );
    player.pos = moved.pos;
    player.vel = moved.vel;
    player.onGround = moved.onGround;
    // Schritte machen Lärm (HL-25): Sprinten 8 m, Gehen 4 m, Schleichen 1 m.
    tickLaerm = [];
    const schritt = schrittLaerm(
      alive && bewegtSich && player.onGround,
      sprintet,
      schleicht,
    );
    if (schritt > 0) {
      tickLaerm.push({ pos: { ...player.pos }, radius: schritt });
    }

    if (player.pos.y < FALL_LIMIT) {
      player.pos = { x: spawn.x, y: spawn.y, z: spawn.z };
      player.vel = { x: 0, y: 0, z: 0 };
    }

    // Waffen-Timer laufen immer, für jede getragene Schusswaffe und den
    // Nahkampf; Nachladen und Feuern nur lebendig und nur mit der Waffe in der
    // Hand. Mit dem Nahkampf in der Hand (HL-12) entfällt der
    // Schusswaffen-Block. Die Timer laufen vor dem Wechsel, damit das Ziehen
    // volle `ZIEHEN_S` dauert.
    for (const { state, def } of schusswaffen()) {
      const vorher = state.reloadRest;
      advanceWeapon(state, def, dt);
      // HL-71: Jeder weitere Block (zweiter Streifen, nächste Patrone) meldet
      // sich wieder, damit man ihn hört.
      if (state.reloading && state.reloadRest > vorher) {
        neu({ art: "nachladen", waffe: def.id, dauerS: state.reloadRest });
      }
    }
    advanceNahkampf(nahkampf, dt);
    // HL-28: Abgeworfene Magazine liegen vor den Füßen (leicht versetzt, damit
    // mehrere nicht aufeinander liegen).
    for (const [state, def] of [
      [lang, langDef],
      [neben, nebenDef],
    ] as const) {
      if (state === null || def === null) continue;
      for (const kugeln of state.abwurf) {
        const n = magazineAmBoden.length % 3;
        const gier = player.yaw + (n - 1) * 0.5;
        magazineAmBoden.push({
          id: naechsteMagazinId++,
          waffe: def.id,
          kugeln,
          pos: {
            x: player.pos.x + Math.sin(gier) * MAGAZIN_ABSTAND,
            y: player.pos.y,
            z: player.pos.z + Math.cos(gier) * MAGAZIN_ABSTAND,
          },
        });
      }
      state.abwurf.length = 0;
    }

    // Waffenwechsel (HL-12): auch im Sprint, nicht im Tod. Die weggesteckte
    // Schusswaffe hört auf nachzuladen (geladene Blöcke bleiben), die
    // gezogene ist erst nach `ZIEHEN_S` bereit.
    let gewechselt = false;
    if (alive && cmd.wechsel) {
      const neueHand = waehleHand(hand, belegt, cmd.wechsel);
      if (neueHand !== hand) {
        gewechselt = true;
        const alt = aktiv();
        if (alt !== null) {
          brichNachladenAb(alt.state, alt.def);
        }
        hand = neueHand;
        brichSchlagAb(nahkampf);
        const neuInHand = aktiv();
        const ziehen = neuInHand?.def.ziehenS ?? ZIEHEN_S[hand];
        ziehRest = ziehen;
        if (neuInHand !== null) {
          neuInHand.state.cooldown = Math.max(neuInHand.state.cooldown, ziehen);
        } else {
          nahkampf.cooldown = Math.max(nahkampf.cooldown, ziehen);
        }
        neu({
          art: "ziehen",
          hand,
          waffe: neuInHand?.def.id ?? nahDef.id,
        });
      }
    }

    const inHand = aktiv();
    // HL-39: Rechtsklick zielt mit einer Schusswaffe in der Hand; mit dem
    // Nahkampf in der Hand oder dem Dolch links schlägt er (siehe unten).
    const dolchLinks = dolchIstLinks();
    const kannZielen =
      alive && zielenMoeglich(hand, inHand?.def.id, dolchLinks);
    if (!cmd.buttons.aim) {
      rechtsGesperrt = false;
    } else if (kannZielen) {
      rechtsGesperrt = true;
    }
    const zieht = ziehRest > 0;
    ziehRest = Math.max(0, ziehRest - dt);
    // Echtes Sprinten (Spieltest 10.12., HL-11) bricht ein laufendes
    // Nachladen ab und lässt keins beginnen.
    if (alive && inHand !== null) {
      const weapon = inHand.state;
      const weaponDef = inHand.def;
      if (sprintet && weapon.reloading) {
        brichNachladenAb(weapon, weaponDef);
      }
      if (!sprintet && cmd.buttons.reload && reload(weapon, weaponDef)) {
        sprintNachLaden = ziel.zielt && cmd.buttons.sprint;
        neu({
          art: "nachladen",
          waffe: weaponDef.id,
          dauerS: weapon.reloadRest,
        });
      }
      advanceZielen(
        ziel,
        {
          taste: cmd.buttons.aim,
          modus: zielModus,
          moeglich: kannZielen,
          blockiert: sprintet || weapon.reloading || zieht,
          wechsel: gewechselt,
        },
        dt,
      );
      const flanke = cmd.buttons.fire && !firePrev;
      const eye: Vec3 = {
        x: player.pos.x,
        y: player.pos.y + PLAYER_EYE,
        z: player.pos.z,
      };
      // HL-39: Jeder Schuss streut, beim Zielen ×0,4. Gewürfelt wird nur,
      // solange der Abzug gedrückt ist.
      if (mitSchwanken) {
        advanceSchwanken(
          schwanken,
          {
            zielt: ziel.zielt,
            zielAnteil: ziel.anteil,
            luftTaste: cmd.buttons.luftAnhalten === true,
            sprintet,
            gewichtKg: weaponDef.gewichtKg,
            waffenFaktor:
              weaponDef.category === "pistole" ? 1 : LANGWAFFE_FAKTOR,
            daempfung:
              schwankenDaempfung(ausdauerTakt.sprintS, SPRINT_DAUER_S) *
              (hand === "langwaffe" ? schwankenFaktor : 1),
            ausdauer,
          },
          dt,
          schwankenRng,
        );
      }
      const blick = dirFromYawPitch(
        player.yaw + schwanken.yaw,
        player.pitch + schwanken.pitch,
      );
      // HL-48: Veteranen merken, wer sie gezielt im Visier hat. Wer jetzt
      // ausweichen darf, ist für diesen Schuss kein Ziel; geht der Schuss
      // wirklich los, weicht er aus.
      const gezielt = ziel.zielt && ziel.anteil >= 1;
      const ausweicher: EnemyEntity[] = [];
      for (const e of enemies) {
        if (e.veteran === null || e.zustand === "tot") continue;
        const sieht = imVisier(eye, blick, e, world);
        beobachteVisier(e, sieht, gezielt, player.pos, dt);
        if (cmd.buttons.fire && sieht && kannAusweichen(e, gezielt)) {
          ausweicher.push(e);
        }
      }
      const dir =
        mitStreuung && cmd.buttons.fire
          ? streueRichtung(blick, streuWinkel(weaponDef, ziel.anteil), streuRng)
          : blick;
      const ziele = enemies
        .filter(
          (e) =>
            e.zustand !== "tot" && !ungreifbar(e) && !ausweicher.includes(e),
        )
        .map((e) => ({
          id: e.id,
          pos: e.pos,
          radius: ENEMY_RADIUS,
          height: e.kriecht ? KRIECH_HOEHE_M : ENEMY_HEIGHT,
          koerper: () =>
            koerperVon(e.def.id, {
              zustand: e.zustand,
              pos: e.pos,
              bild: bildVon(e),
              verloren: verloreneGlieder(e),
            }),
        }));
      const shot = fire(
        weapon,
        world,
        eye,
        dir,
        weaponDef,
        { gedrueckt: cmd.buttons.fire, flanke },
        ziele,
      );
      if (shot.leer) {
        neu({ art: "leer", waffe: weaponDef.id });
      }
      if (shot.schuss) {
        for (const e of ausweicher) weicheAus(e, player.pos, veteranRng);
        const reichweite = weaponDef.handling.reichweiteMax;
        // HL-93: Die Flinte schickt weitere Schrote um die Zielmitte herum.
        const bahnen = [
          { dir, treffer: shot.treffer, ziele: shot.gegnerTreffer },
        ];
        const schrote = weaponDef.schrote;
        for (let i = 1; i < (schrote?.zahl ?? 1); i++) {
          const d = streueRichtung(dir, schrote!.kegelRad, schrotRng);
          const b = verfolge(world, eye, d, weaponDef, ziele);
          bahnen.push({ dir: d, treffer: b.treffer, ziele: b.gegnerTreffer });
        }
        const enden = bahnen.map((b): Vec3 =>
          b.treffer
            ? { ...b.treffer.punkt }
            : {
                x: eye.x + b.dir.x * reichweite,
                y: eye.y + b.dir.y * reichweite - abfall(weaponDef, reichweite),
                z: eye.z + b.dir.z * reichweite,
              },
        );
        // Der Schuss lockt an, je nach Waffe (HL-25).
        tickLaerm.push({
          pos: { ...player.pos },
          radius: schussLaerm(weaponDef.id),
          schuss: true,
        });
        neu({
          art: "schuss",
          waffe: weaponDef.id,
          pos: { ...eye },
          richtung: { ...dir },
          nach: { ...enden[0]! },
          ...(schrote ? { schrote: enden } : {}),
        });
        // HL-26: Durchschlagskette. Die Treffer (nach Entfernung sortiert, bis
        // zur Level-Geometrie, Leichen sind kein Ziel) verbrauchen die
        // Durchschlagskraft der Waffe zonenweise; der Schaden sinkt mit der
        // Restkraft.
        const einzeln: EinzelTreffer[] = [];
        for (const bahn of bahnen) {
          const kandidaten: {
            distanz: number;
            enemyId: number;
            punkt: Vec3;
            zone: Zone;
            panzer?: ZonenSchutz | undefined;
            glied?: Glied | undefined;
          }[] = [];
          for (const t of bahn.ziele ?? []) {
            const g =
              t.enemyId !== undefined
                ? enemies.find((e) => e.id === t.enemyId)
                : undefined;
            if (!g) continue;
            // HL-33: Zone = getroffener Körperteil des Trefferkörpers.
            const zone = t.glied
              ? GLIED_ZONE[t.glied]
              : zoneDesTreffers(
                  t.punkt.y,
                  g.pos.y,
                  seitlicherAbstand(eye, bahn.dir, g.pos),
                );
            kandidaten.push({
              distanz: t.distanz,
              enemyId: g.id,
              punkt: t.punkt,
              zone,
              panzer: g.panzerung?.schutz[zone],
              glied: t.glied,
            });
          }
          // Die Kette liefert ihre Treffer in derselben Reihenfolge.
          durchschlagsKette(weaponDef, kandidaten).forEach((k, i) =>
            einzeln.push({
              enemyId: k.enemyId,
              kopf: k.zone === "kopf",
              schaden: k.schaden,
              punkt: k.punkt,
              glied: kandidaten[i]?.glied,
            }),
          );
        }
        for (const w of buendle(einzeln)) {
          const getroffen = enemies.find((e) => e.id === w.enemyId);
          if (!getroffen) continue;
          const { kopf } = w;
          const toedlich = damageEnemy(getroffen, w.schaden, tickCount);
          // HL-34: Arme und Beine lassen sich abschießen.
          if (!toedlich) {
            for (const [glied, menge] of w.glieder) {
              trifftGlied(getroffen, glied, menge);
            }
          }
          neu({
            art: "treffer",
            gegnerId: getroffen.id,
            kopf,
            pos: { ...w.punkt },
            schaden: w.schaden,
          });
          if (toedlich) {
            schreibeKillGut(einsatzState, kopf ? "kopf" : "koerper");
            beiKill(getroffen);
            neu({
              art: "kill",
              gegnerId: getroffen.id,
              kopf,
              nahkampf: false,
              pos: { ...getroffen.pos },
            });
          }
        }
      }
    } else {
      // Ohne Schusswaffe in der Hand (oder im Tod) kein Zielen.
      // HL-48: Die Zielzeit der Veteranen baut sich ab.
      for (const e of enemies) {
        if (e.veteran !== null && e.zustand !== "tot") {
          beobachteVisier(e, false, false, player.pos, dt);
        }
      }
      advanceZielen(
        ziel,
        {
          taste: cmd.buttons.aim,
          modus: zielModus,
          moeglich: false,
          blockiert: false,
          wechsel: gewechselt,
        },
        dt,
      );
      if (mitSchwanken) {
        advanceSchwanken(
          schwanken,
          {
            zielt: false,
            zielAnteil: 0,
            luftTaste: false,
            sprintet,
            gewichtKg: 0,
            daempfung: 1,
            ausdauer,
          },
          dt,
          schwankenRng,
        );
      }
    }
    // Flanke nie über den Tod hinweg aufstauen.
    firePrev = cmd.buttons.fire;

    // Nahkampf (HL-04; HL-12 Spaten oder Dolch; HL-43 sonst Fäuste): nur mit
    // dem Nahkampf in der Hand (Links- oder Rechtsklick). Mit Schusswaffe in
    // der Hand zielt der Rechtsklick (HL-39); nur mit eingeschalteter Kombi
    // P08 + Dolch (HL-23, `pistoleMitDolch`) sticht er. Nicht, während die
    // Waffe in der Hand nachlädt (Spieltest 10.12.). Ein Rechtsklick, der
    // gezielt hat, schlägt nach einem Wechsel erst nach dem Loslassen.
    const rechtsSchlag =
      cmd.buttons.nahkampf || (cmd.buttons.aim && !rechtsGesperrt);
    const schlagWunsch =
      (hand === "nahkampf" && (cmd.buttons.fire || rechtsSchlag)) ||
      (dolchLinks && rechtsSchlag);
    if (!alive) brichSchlagAb(nahkampf);
    if (
      alive &&
      schlage(
        nahkampf,
        nahDef,
        schlagWunsch && !(inHand?.state.reloading ?? false),
      )
    ) {
      neu({ art: "schlag", waffe: nahDef.id, ausholenS: nahDef.ausholenS });
      // Nahkampf ist leise, aber nicht stumm (HL-25).
      tickLaerm.push({ pos: { ...player.pos }, radius: LAERM_NAHKAMPF_M });
    }
    // HL-84: Getroffen wird nach dem Ausholen, dort, wohin man dann schaut.
    if (trifftJetzt(nahkampf)) {
      const auge: Vec3 = {
        x: player.pos.x,
        y: player.pos.y + PLAYER_EYE,
        z: player.pos.z,
      };
      const sieht = (p: Vec3, hoehe: number) =>
        sichtlinie(world, auge, { x: p.x, y: p.y + hoehe, z: p.z });
      const ziele = waehleZiele(
        player.pos,
        player.yaw,
        enemies
          .filter((e) => e.zustand !== "tot")
          .map((e) => ({
            id: e.id,
            pos: e.pos,
            anBruestung: e.zustand === "an_bruestung",
            gegner: e,
          })),
        nahDef,
        // Rumpf oder Kopf frei: Über die Sandsäcke ragt oft nur der Kopf.
        (z) =>
          sieht(z.pos, ENEMY_HEIGHT / 2) ||
          (!z.gegner.kriecht && sieht(z.pos, ENEMY_HEIGHT - KOPF_ZONE_M)),
      );
      ziele.forEach(({ gegner: getroffen }, i) => {
        const schaden = schlagSchadenAn(nahDef, i);
        const toedlich = damageEnemy(getroffen, schaden, tickCount);
        neu({
          art: "treffer",
          gegnerId: getroffen.id,
          kopf: false,
          pos: {
            x: getroffen.pos.x,
            y: getroffen.pos.y + ENEMY_HEIGHT / 2,
            z: getroffen.pos.z,
          },
          schaden,
          nahkampf: nahDef.id,
        });
        if (toedlich) {
          // Nahkampf-Kill zahlt am besten (design.md §16.1, HL-22).
          schreibeKillGut(einsatzState, "nahkampf");
          beiKill(getroffen);
          neu({
            art: "kill",
            gegnerId: getroffen.id,
            kopf: false,
            nahkampf: true,
            pos: { ...getroffen.pos },
          });
        } else if (nahDef.wucht && getroffen.zustand !== "klettern") {
          // Ein Kletterer (HL-06) nimmt Schaden, wird aber nicht gestoßen.
          // Stoßrichtung waagerecht vom Spieler weg; steht der Gegner exakt
          // auf dem Spieler, in Blickrichtung.
          const rx = getroffen.pos.x - player.pos.x;
          const rz = getroffen.pos.z - player.pos.z;
          const rl = Math.hypot(rx, rz);
          const richtung: Vec3 =
            rl > 1e-6
              ? { x: rx / rl, y: 0, z: rz / rl }
              : { x: Math.sin(player.yaw), y: 0, z: Math.cos(player.yaw) };
          stosseZurueck(getroffen, richtung, nahDef.wucht);
          neu({
            art: "wucht",
            gegnerId: getroffen.id,
            pos: { ...getroffen.pos },
            richtung,
          });
        }
      });
    }

    // Leuchtrakete (HL-14): G als Flanke, nur lebendig. Sie steht über dem
    // Vorfeld vor dem Spieler und brennt `LEUCHTRAKETE_DAUER_S`.
    brenne(leucht, dt);
    const leuchtWunsch = cmd.buttons.leuchtrakete === true;
    if (
      alive &&
      leuchtWunsch &&
      !leuchtPrev &&
      zuende(leucht, {
        x: player.pos.x,
        y: 0,
        z: player.pos.z + LEUCHTRAKETE_VORAUS_M,
      }) &&
      leucht.pos !== null
    ) {
      neu({ art: "leuchtrakete", pos: { ...leucht.pos } });
    }
    leuchtPrev = leuchtWunsch;

    // #138: Sperre bauen – B halten zeigt den Platz, 3 s stillstehen baut.
    const sperreHalten = cmd.buttons.sperre === true;
    const sperreDarf =
      alive && player.onGround && einsatzState.phase === "etappe";
    baueSperre(
      sperren,
      sperreHalten,
      sperreDarf,
      bewegtSich,
      sperreHalten && sperreDarf && sperren.verfuegbar && !sperren.steht
        ? sperrenPlatz(
            player.pos,
            player.yaw,
            world,
            enemies
              .filter((e) => e.zustand !== "tot")
              .map((e) => ({ pos: e.pos, radius: ENEMY_RADIUS })),
          )
        : null,
      dt,
    );

    // Stacheldraht (HL-14): bremst die Toten draußen im Draht.
    for (const e of enemies) {
      e.drahtFaktor =
        e.zustand !== "tot" && !e.drinnen
          ? drahtWirkung(zonen, draht, e.pos).tempoFaktor
          : 1;
    }

    // Gegner bewegen / angreifen / auf die Brüstung schlagen; verwehte
    // Leichen fallen raus.
    const warOffen = segmente.map((sg) => sg.offen);
    if (segmentNieOffen.length !== segmente.length) {
      segmentNieOffen = segmente.map(() => true);
    }
    const hpVorher = segmente.map((sg) => sg.hp);
    const amSegmentVorher = combat.tot
      ? -1
      : segmentAmSpieler(nischen, player.pos);
    spielerAmSegment.forEach((_, i) => {
      spielerAmSegment[i] = i === amSegmentVorher;
    });
    enemies = updateEnemies(
      enemies,
      world,
      player.pos,
      !combat.tot,
      (menge) => erleide(menge, "nahkampf"),
      dt,
      navKontext,
      bruestungKontext,
      wahrnehmung,
      kiKontext,
    );
    // Stacheldraht (HL-14): Schaden je Sekunde, nur im Drahtbereich, ohne
    // Trefferblitz. Ein Draht-Kill zahlt wie ein Schuss (Setzung).
    if (zonen.length > 0 && draht.schadenProS > 0) {
      for (const e of enemies) {
        if (e.zustand === "tot" || e.drinnen || !imDraht(zonen, e.pos)) {
          continue;
        }
        if (damageEnemy(e, draht.schadenProS * dt, tickCount, false)) {
          schreibeKillGut(einsatzState, "koerper");
          beiKill(e);
          neu({
            art: "kill",
            gegnerId: e.id,
            kopf: false,
            nahkampf: false,
            pos: { ...e.pos },
          });
        }
      }
    }

    // #137: Artilleriefeuer. Jede Granate sucht sich die dichteste Gruppe
    // draußen; ein Kill zahlt wie ein Schuss (wie der Draht, Setzung).
    for (const einschlag of artillerieTick(artillerie, dt, () =>
      waehleEinschlag(
        enemies,
        nischen,
        player.pos,
        abschnittDef?.spawnPunkte ?? [],
        artillerieRng,
      ),
    )) {
      neu({ art: "einschlag", pos: { ...einschlag.pos } });
      for (const t of granatenSchaden(enemies, einschlag.pos)) {
        if (damageEnemy(t.gegner, t.menge, tickCount)) {
          schreibeKillGut(einsatzState, "koerper");
          beiKill(t.gegner);
          neu({
            art: "kill",
            gegnerId: t.gegner.id,
            kopf: false,
            nahkampf: false,
            pos: { ...t.gegner.pos },
          });
        }
      }
    }

    // HL-33: Körperbilder fortschreiben; Tote und Verschwundene fallen raus.
    const naechsteBilder = new Map<number, KoerperBild>();
    for (const e of enemies) {
      if (e.zustand === "tot") continue;
      const b = bildVon(e);
      schreibeBild(b, bildQuelle(e), player.pos, dt);
      naechsteBilder.set(e.id, b);
    }
    bilder = naechsteBilder;

    // HL-79a: Schläge auf ein Segment (höchstens einer je `SEGMENT_SCHLAG_TAKT_S`).
    segmente.forEach((sg, i) => {
      const n = nischen[i];
      const uhr = Math.max(0, (schlagUhr[i] ?? 0) - dt);
      schlagUhr[i] = uhr;
      if (n && uhr <= 0 && sg.hp < (hpVorher[i] ?? sg.hp) - 1e-9) {
        schlagUhr[i] = SEGMENT_SCHLAG_TAKT_S;
        neu({
          art: "segmentSchlag",
          segment: sg.id,
          pos: mitteDer(n.bruestungsLinie),
        });
      }
    });

    // Segment in diesem Tick durchbrochen (HL-06): einmal melden.
    segmente.forEach((sg, i) => {
      const n = nischen[i];
      if (sg.offen && !warOffen[i] && n) {
        neu({
          art: "segmentOffen",
          segment: sg.id,
          pos: mitteDer(n.bruestungsLinie),
        });
      }
    });

    // Flicken (HL-06): E gehalten am Segment, lebend. Unter Druck steht ein
    // Toter an diesem Segment (an der Brüstung oder kletternd) oder einer ist
    // nah am Spieler. Jedes andere Segment verliert seine angefangene Lage.
    const amSegment = combat.tot ? -1 : segmentAmSpieler(nischen, player.pos);
    const druckGegner: DruckGegner[] = enemies.map((e) => ({
      pos: e.pos,
      zustand: e.zustand,
      nische:
        e.zustand === "an_bruestung" || (e.zustand === "klettern" && !e.drinnen)
          ? e.nische
          : -1,
    }));
    const unterDruck =
      amSegment >= 0 && istUnterDruck(amSegment, player.pos, druckGegner);
    // Plündern (HL-15): E an einer gefüllten Fundstelle geht vor dem Flicken.
    const beute = combat.tot
      ? { status: null, gefunden: null }
      : pluenderSchritt(einsatzState, player.pos, cmd.buttons.interact, dt);
    pluendern = beute.status;
    // Mit vollem Brotbeutel bleibt E fürs Flicken frei.
    const flickWunsch =
      cmd.buttons.interact &&
      (pluendern === null || pluendern.voll) &&
      beute.gefunden === null;
    segmente.forEach((sg, i) => {
      const n = nischen[i];
      if (i === amSegment && flickWunsch) {
        const gelegt = flicke(sg, dt, unterDruck);
        if (gelegt > 0 && n) {
          neu({
            art: "segmentGeflickt",
            segment: sg.id,
            hp: sg.hp,
            pos: mitteDer(n.bruestungsLinie),
          });
        }
      } else {
        sg.flickZeit = 0;
      }
    });
    const flickSegment = segmente[amSegment];
    flicken =
      flickSegment && flickSegment.hp < flickSegment.maxHp
        ? {
            segment: flickSegment.id,
            anteil: flickSegment.flickZeit / FLICKEN_INTERVALL_S,
            unterDruck,
          }
        : null;
    if (beute.gefunden !== null) {
      const { fund } = beute.gefunden;
      // HL-74: Ein Sammelstück meldet sich als solches.
      let name = fund.sammelstueck === undefined ? fund.name : fundText(fund);
      if (fund.art === "munition") {
        // HL-53: sofort in die Reserve, auch über das Maximum hinaus.
        name = schusswaffen()
          .map(({ state, def }) => {
            const schuss = munitionsFund(def);
            state.reserve += schuss;
            return `${schuss} Schuss ${def.name}`;
          })
          .join(" und ");
      }
      neu({
        art: "fund",
        fundArt: fund.art,
        name,
        pos: beute.gefunden.pos,
      });
    }

    // Wellen der Etappe: spawnen neue Gegner (erst ab nächstem Tick aktiv).
    // Nur in Phase `etappe` — nach dem Tod spawnt nichts mehr (HL-05), im
    // Übergang kommen nur Nachzügler (HL-08).
    if (options.waves && einsatzState.phase === "etappe" && !combat.tot) {
      updateWave(
        wave,
        {
          lebendeGegner: zaehleLebende(enemies),
          spawnPunkte: enemySpawnPunkte,
          flankenPunkte: flankenSpawnPunkte,
          rng: waveRng,
          spawn: (defId, pos, faktor, folgt) => {
            const id = nextEnemyId;
            // HL-40: Ein Trupp geht geschlossen zur Nische seines ersten.
            // HL-79a: Der erste Tote jedes Trupps zielt zuerst auf die Nische
            // seiner Seite (seitlich am nächsten, ohne Streuung).
            spawnEnemyById(
              defId,
              pos,
              faktor,
              folgt ? truppNische : seitlichNaechsteNische(nischen, pos.x),
            );
            truppNische = enemies.at(-1)?.nische ?? truppNische;
            if (!folgt) {
              truppStur = sturRng.next() < STUR_ANTEIL;
            }
            const neuer = enemies.at(-1);
            if (neuer && nextEnemyId !== id) {
              neuer.stur = truppStur;
            }
            if (nextEnemyId !== id) {
              wellenGegner.add(id);
              if (wave.welle === 3) {
                welle3Lebend.set(id, { ...pos });
              }
            }
          },
          melde: (e) => {
            if (e.art === "welleStart") {
              kisteVoll = true;
            }
            neu(e);
          },
        },
        dt,
      );
    }

    // Munitionsdepot in Reichweite (AP5-02)? Nur lebendig — nach den Gegner-
    // Treffern dieses Ticks geprüft, damit HUD-Hinweis und Tod nie zusammen
    // stehen.
    // Ohne jede Schusswaffe gibt es nichts aufzufüllen (HL-11, HL-12).
    depotInReichweite =
      combat.tot || (lang === null && neben === null)
        ? null
        : naechstesDepot(linien, player.pos, DEPOT_REICHWEITE);

    // HL-28: Aufhebbares Magazin in Reichweite: das nächste mit Kugeln, das zu
    // einer getragenen Waffe gehört. Es geht dem Depot vor.
    magazinInReichweite = null;
    if (!combat.tot) {
      let beste = Number.POSITIVE_INFINITY;
      for (const m of magazineAmBoden) {
        if (m.kugeln <= 0) continue;
        if (m.waffe !== langDef?.id && m.waffe !== nebenDef?.id) continue;
        const d = Math.hypot(m.pos.x - player.pos.x, m.pos.z - player.pos.z);
        if (d <= MAGAZIN_REICHWEITE && d < beste) {
          beste = d;
          magazinInReichweite = { id: m.id, waffe: m.waffe, kugeln: m.kugeln };
        }
      }
    }

    // #137: Feldtelefon in Reichweite? Nur lebendig und mitten in der Etappe.
    const telefon = abschnittDef?.feldtelefon ?? null;
    telefonInReichweite =
      telefon !== null &&
      !combat.tot &&
      einsatzState.phase === "etappe" &&
      Math.hypot(player.pos.x - telefon.x, player.pos.z - telefon.z) <=
        FELDTELEFON_REICHWEITE_M;

    // E am Munitionsdepot (Flanke, damit ein gehaltener Knopf nicht mehrfach
    // zündet).
    const interactFlanke = cmd.buttons.interact && !interactPrev;
    interactPrev = cmd.buttons.interact;
    if (interactFlanke && magazinInReichweite !== null) {
      const ziel = magazinInReichweite;
      const zustand = ziel.waffe === langDef?.id ? lang : neben;
      const wdef = ziel.waffe === langDef?.id ? langDef : nebenDef;
      if (zustand !== null && wdef !== null) {
        hebeMagazinAuf(zustand, wdef, ziel.kugeln);
        magazineAmBoden = magazineAmBoden.filter((m) => m.id !== ziel.id);
        magazinInReichweite = null;
      }
    } else if (
      interactFlanke &&
      depotInReichweite !== null &&
      // HL-53: Plündern geht vor, sonst wäre die Füllung der Welle nebenbei weg.
      (pluendern === null || pluendern.voll)
    ) {
      // Munition auffüllen (AP5-02): volle Reserve jeder getragenen
      // Schusswaffe (HL-12), keine Kosten, einmal je Welle (HL-53). Ist
      // nichts aufzufüllen, bleibt die Kiste voll; gefundene Munition über dem
      // Maximum bleibt erhalten. Ein laufendes Nachladen läuft weiter und
      // liest die Reserve beim nächsten Block; das Magazin bleibt.
      if (kistenStand() === "bereit") {
        for (const w of schusswaffen()) {
          if (w.state.reserve < w.def.reserve) {
            fuelleReserve(w.state, w.def);
          }
        }
        kisteVoll = false;
      }
    } else if (interactFlanke && telefonInReichweite) {
      // #137: Artillerie anfordern, bezahlt aus dem Einsatz-Sold.
      const rest = fordereArtillerieAn(artillerie, einsatzState.einsatzSold);
      if (rest !== null) {
        einsatzState.einsatzSold = rest;
        neu({ art: "artillerieAngefordert" });
      }
    }

    // HL-79d: Segmente merken, die offen waren; Flicken gibt nichts zurück.
    segmente.forEach((sg, i) => {
      if (sg.offen) {
        segmentNieOffen[i] = false;
      }
    });
    // HL-79d „Fund des Letzten“: Stirbt der Letzte der Welle 3 (auch erst in der
    // Krise), bleibt an seiner Stelle ein Fund wie bei einem Gefallenen liegen.
    if (welle3Lebend.size > 0 && !welle3Vergeben) {
      for (const [id, pos] of [...welle3Lebend]) {
        const g = enemies.find((e) => e.id === id);
        if (g && g.zustand !== "tot") {
          pos.x = g.pos.x;
          pos.y = g.pos.y;
          pos.z = g.pos.z;
        } else {
          welle3Lebend.delete(id);
          welle3LetztePos = pos;
        }
      }
      const w3Fertig =
        wave.welle > 3 ||
        (wave.welle === 3 &&
          wave.warteschlange.length === 0 &&
          wave.plan.length === 0);
      if (welle3Lebend.size === 0 && welle3LetztePos !== null && w3Fertig) {
        welle3Vergeben = true;
        einsatzState.fundstellen.push({
          id: `l${einsatzState.etappe}`,
          art: "leiche",
          pos: {
            x: welle3LetztePos.x,
            y: welle3LetztePos.y,
            z: welle3LetztePos.z,
          },
          fund: wuerfleFund(
            fundeRng,
            einsatzState.etappe,
            "leiche",
            schusswaffen().length > 0,
          ),
          zeit: 0,
        });
      }
    }

    // Einsatz (HL-08): Welle gebrochen → stopp (Grundsold); Tod → gefallen.
    // Kein Respawn: tot bleibt tot.
    const phaseVorher = einsatzState.phase;
    updateEinsatz(einsatzState, {
      wavePhase: wave.phase,
      spielerTot: combat.tot,
      dt,
      spawneNachzuegler,
      linie: {
        gehalten: segmentNieOffen.filter(Boolean).length,
        gesamt: segmente.length,
      },
    });
    // Cast: TS hält die Verengung vom Stopp-Return oben über den Aufruf hinweg.
    const phaseNachher = einsatzState.phase as EinsatzPhase;
    if (phaseVorher === "etappe" && phaseNachher === "stopp") {
      // Atempause beim Eintritt in den Stopp (design.md §16).
      einsatzState.atempause = atempause(combat);
    }
    if (phaseVorher === "uebergang" && phaseNachher === "etappe") {
      // Etappe n+1 beginnt (HL-08): frische Wellen mit 5 s Aufbau, die
      // Brüstung ist wieder ganz. Lebende Nachzügler bleiben und zählen nicht
      // in `wave.verbleibend`.
      Object.assign(wave, createEtappenWellen(einsatzState.etappe));
      wellenGegner.clear();
      welle3Lebend.clear();
      welle3LetztePos = null;
      welle3Vergeben = false;
      segmentNieOffen = segmente.map(() => true);
      fuelleBruestung(segmente);
      fuelleRaketen(leucht);
      sperreNeueEtappe(sperren, einsatzState.etappe);
      artillerieNeueEtappe(artillerie);
    }
    // #138: Mit dem Ende der Etappe verschwindet die Sperre.
    if (phaseVorher === "etappe" && phaseNachher !== "etappe") {
      sperreWeg(sperren);
      artillerieWeg(artillerie);
    }
    // HL-28: Die Magazine liegen bis zum Ende der Etappe.
    if (phaseVorher !== phaseNachher) {
      magazineAmBoden = [];
      magazinInReichweite = null;
    }

    ereignisse = Object.freeze(
      tickEreignisse.map((e) => deepFreezeEreignis(e)),
    );
  };

  const snapshot = (): Readonly<SimState> => {
    const waffeAktiv = aktiv();
    const weapon = waffeAktiv?.state ?? null;
    return Object.freeze({
      tick: tickCount,
      player: Object.freeze({
        pos: Object.freeze({ ...player.pos }),
        vel: Object.freeze({ ...player.vel }),
        yaw: player.yaw,
        pitch: player.pitch,
        onGround: player.onGround,
        hp: combat.hp,
        maxHp: combat.maxHp,
        tot: combat.tot,
        respawnRest: combat.respawnRest,
        depotInReichweite,
        munitionskiste: kistenStand(),
        magazinInReichweite:
          magazinInReichweite === null
            ? null
            : Object.freeze({ ...magazinInReichweite }),
        flicken: flicken === null ? null : Object.freeze({ ...flicken }),
        pluendern: pluendern === null ? null : Object.freeze({ ...pluendern }),
        weapon:
          weapon === null || waffeAktiv === null
            ? null
            : Object.freeze({
                defId: weapon.defId,
                imLauf: weapon.imLauf,
                reserve: weapon.reserve,
                reservePackungen: reservePackungen(weapon, waffeAktiv.def),
                kugelnGesamt: kugelnGesamt(weapon),
                einheit: reserveEinheit(waffeAktiv.def),
                reloading: weapon.reloading,
                ladeFortschritt: weapon.reloading
                  ? Math.max(
                      0,
                      1 -
                        weapon.reloadRest /
                          (nachladeBlockS(waffeAktiv.def) *
                            weapon.nachladeFaktor),
                    )
                  : 0,
              }),
        ausdauer: Object.freeze({
          anteil: ausdauer.anteil,
          erschoepft: ausdauer.erschoepft,
        }),
        schleicht,
        zielen: ziel.anteil,
        schwanken: Object.freeze({
          yaw: schwanken.yaw,
          pitch: schwanken.pitch,
        }),
        luftAnhalten: schwanken.luft,
        genau: schwanken.genau,
        streuung: (() => {
          const w = aktiv();
          return mitStreuung && !combat.tot && w
            ? streuWinkel(w.def, ziel.anteil)
            : 0;
        })(),
        hand,
        haende,
        dolchLinks: dolchIstLinks(),
      }),
      enemies: Object.freeze(
        enemies.map((e) =>
          Object.freeze({
            id: e.id,
            pos: Object.freeze({ ...e.pos }),
            hp: e.hp,
            maxHp: e.maxHp,
            zustand: e.zustand,
            defId: e.def.id,
            letzterTreffer: e.letzterTreffer,
            nische: e.nische,
            zielKnoten: e.ziel,
            wesen: Object.freeze({ ...e.wesen }),
            panzerung: e.panzerung,
            betaeubt: e.betaeubtRest > 0,
            drinnen: e.drinnen,
            nachzuegler: e.nachzuegler,
            blick: Object.freeze({ ...e.blick }),
            bild: e.zustand === "tot" ? null : Object.freeze({ ...bildVon(e) }),
            kriecht: e.kriecht,
            ki: e.ki,
            verloren: Object.freeze(verloreneGlieder(e)),
            veteran: e.veteran !== null,
            duck: duckTiefe(e.veteran),
          }),
        ),
      ),
      wave: Object.freeze({
        etappe: wave.etappe,
        welle: wave.welle,
        wellenAnzahl: WELLEN_ANZAHL,
        phase: wave.phase,
        verbleibend:
          ausstehend(wave) +
          zaehleLebende(enemies.filter((e) => wellenGegner.has(e.id))),
        nachzuegler: zaehleLebende(enemies.filter((e) => e.nachzuegler)),
      }),
      stellung: Object.freeze({
        drahtZonen: zonen,
        raketen: leucht.uebrig,
        raketenJeEtappe: leucht.jeEtappe,
        sperre: Object.freeze({
          steht: sperren.steht
            ? Object.freeze({
                box: Object.freeze({ ...sperren.steht.box }),
                hp: sperren.steht.hp,
                maxHp: sperren.steht.maxHp,
              })
            : null,
          verfuegbar: sperren.verfuegbar,
          vorschau: sperren.vorschau
            ? Object.freeze({
                box: Object.freeze({ ...sperren.vorschau }),
                ok: sperren.vorschauOk,
                anteil: Math.min(1, sperren.bau / SPERRE_BAU_S),
              })
            : null,
        }),
        leuchtrakete:
          leucht.pos === null
            ? null
            : Object.freeze({
                pos: Object.freeze({ ...leucht.pos }),
                rest: leucht.brennt,
                dauer: leucht.dauer,
              }),
      }),
      bruestung: Object.freeze(
        segmente.map((sg) =>
          Object.freeze({
            id: sg.id,
            hp: sg.hp,
            maxHp: sg.maxHp,
            offen: sg.offen,
          }),
        ),
      ),
      artillerie: Object.freeze({
        telefon:
          abschnittDef === undefined
            ? null
            : Object.freeze({ ...abschnittDef.feldtelefon }),
        inReichweite: telefonInReichweite,
        verfuegbar: artillerie.verfuegbar,
        preis: ARTILLERIE_PREIS,
        laeuft: artillerieLaeuft(artillerie),
        bisEinschlag: artillerie.bisEinschlag,
        einschlaege: Object.freeze(
          artillerie.einschlaege.map((e) =>
            Object.freeze({
              id: e.id,
              pos: Object.freeze({ ...e.pos }),
              alter: e.alter,
            }),
          ),
        ),
      }),
      einsatz: Object.freeze({
        phase: einsatzState.phase,
        etappe: einsatzState.etappe,
        einsatzSold: einsatzState.einsatzSold,
        etappenSold: einsatzState.etappenSold,
        gehalten: einsatzState.gehalten,
        atempause:
          einsatzState.atempause === null
            ? null
            : Object.freeze({ ...einsatzState.atempause }),
        uebergangRest: einsatzState.uebergangRest,
        linie: Object.freeze({ ...einsatzState.linie }),
        brotbeutel: Object.freeze(
          einsatzState.brotbeutel.map((f) => Object.freeze({ ...f })),
        ),
      }),
      fundstellen: Object.freeze(
        einsatzState.fundstellen.map((f) =>
          Object.freeze({
            id: f.id,
            art: f.art,
            pos: Object.freeze({ ...f.pos }),
            gefuellt: f.fund !== null,
          }),
        ),
      ),
      abschnitt: abschnittWurf,
      ereignisse,
      magazine: Object.freeze(
        magazineAmBoden.map((m) =>
          Object.freeze({ ...m, pos: Object.freeze({ ...m.pos }) }),
        ),
      ),
    });
  };

  return {
    tick: step,
    getState: snapshot,
    getMunition: () => {
      const aus: WaffenMunition[] = [];
      const fuegeHinzu = (
        hand: WaffenMunition["hand"],
        state: WeaponState | null,
        def: WeaponDef | null,
      ) => {
        if (state === null || def === null) return;
        aus.push(
          Object.freeze({
            hand,
            defId: state.defId,
            imLauf: state.imLauf,
            reserve: state.reserve,
            reservePackungen: reservePackungen(state, def),
            einheit: reserveEinheit(def),
          }),
        );
      };
      fuegeHinzu("langwaffe", lang, langDef);
      fuegeHinzu("nebenwaffe", neben, nebenDef);
      return Object.freeze(aus);
    },
    applyDamage: (menge, quelle) => erleide(menge, quelle),
    spawnEnemy: (defId, pos, nische) => spawnEnemyById(defId, pos, 1, nische),
    _setKanteOffen: setKanteOffen,
    _setSegmentHp: (index, hp) => {
      const sg = segmente[index];
      if (sg) {
        // NaN zählt als 0 (Segment offen); ±Unendlich klemmt `clamp`.
        sg.hp = Number.isNaN(hp) ? 0 : clamp(hp, 0, sg.maxHp);
        sg.offen = sg.hp <= 0;
      }
    },
    _schadeGegner: (id, menge) => {
      const e = enemies.find((x) => x.id === id);
      if (e) {
        damageEnemy(e, menge, tickCount);
      }
    },
    _lastprobe: () => {
      const arten = ["schlurfer", "laeufer", "brocken"];
      let i = 0;
      while (
        zaehleLebende(enemies) < MAX_LEBENDE_GEGNER &&
        enemySpawnPunkte.length > 0 &&
        i < MAX_LEBENDE_GEGNER * 2
      ) {
        const p = enemySpawnPunkte[i % enemySpawnPunkte.length];
        const art = arten[i % arten.length];
        if (p && art) {
          spawnEnemyById(art, p);
          const neuer = enemies.at(-1);
          if (neuer) neuer.stur = sturRng.next() < STUR_ANTEIL;
        }
        i += 1;
      }
    },
    _veteran: () => {
      const sp = enemySpawnPunkte[0];
      if (!sp) return;
      // Test S4MW: Die Spawnplätze liegen außer Sicht, 40 m weit weg. Der
      // Cheat stellt ihn deshalb sichtbar ins Niemandsland vor den Spieler:
      // seitlich auf Höhe des Spielers, `VETERAN_CHEAT_VOR_M` vor der
      // Brüstung (ohne Sektor: so weit vor dem Spieler).
      const n = nischen[naechsteNische(nischen, player.pos)];
      const linieZ = n
        ? (n.angriffsLinie.a.z + n.angriffsLinie.b.z) / 2
        : player.pos.z;
      const xs = nischen.flatMap((m) => [
        m.angriffsLinie.a.x,
        m.angriffsLinie.b.x,
      ]);
      const x =
        xs.length > 0
          ? Math.min(Math.max(...xs), Math.max(Math.min(...xs), player.pos.x))
          : player.pos.x;
      const richtung = sp.z >= linieZ ? 1 : -1;
      const p = { x, y: sp.y, z: linieZ + richtung * VETERAN_CHEAT_VOR_M };
      spawnEnemyById(
        "schlurfer",
        p,
        hpFaktor(einsatzState.etappe),
        undefined,
        true,
      );
      const v = enemies.at(-1)?.veteran;
      if (v) v.rest = 2;
    },
    _brichWelle: () => {
      wave.warteschlange.length = 0;
      wave.welle = WELLEN_ANZAHL;
      wave.phase = "gebrochen";
      for (const e of enemies) {
        if (e.zustand !== "tot") {
          damageEnemy(e, e.hp, tickCount);
        }
      }
    },
    heimkehren: () => heimkehren(einsatzState),
    vorruecken: rueckeVor,
    ruesteUm: (o, brotbeutel) => {
      if (einsatzState.phase !== "stopp") {
        return false;
      }
      // Gleiche Waffe (Id) behält Magazin und Reserve, eine neue kommt voll.
      const behalte = (
        alt: WeaponState | null,
        def: WeaponDef | null,
        faktor: number,
      ): WeaponState | null => {
        if (def === null) {
          return null;
        }
        if (alt !== null && alt.defId === def.id) {
          alt.nachladeFaktor = faktor;
          return alt;
        }
        return createWeaponState(def, faktor);
      };
      lang = behalte(lang, o.weapon, o.nachladeFaktor);
      neben = behalte(neben, o.nebenwaffe, o.nebenNachladeFaktor);
      langDef = o.weapon;
      nebenDef = o.nebenwaffe;
      nahDef = o.nahkampf;
      tempoFaktor = o.tempoFaktor;
      ausdauerTakt = o.ausdauer;
      erlittenFaktor = o.erlittenFaktor;
      haende = baueHaende();
      belegt = haende.map((h) => h.hand);
      if (!belegt.includes(hand)) {
        hand = startHand(belegt);
      }
      einsatzState.brotbeutel = brotbeutel.map((f) => ({ ...f }));
      return true;
    },
    // Wirkt auf die Schusswaffe in der Hand (HL-12), sonst ein No-op.
    _setReserve: (menge) => {
      const inHand = aktiv();
      if (inHand !== null) {
        setzeReserve(inHand.state, Math.max(0, Math.floor(menge)));
      }
    },
    setZielModus: (modus) => {
      zielModus = modus;
    },
    _setUnverwundbar: (an) => {
      unverwundbar = an;
    },
    _fuelleMunition: () => {
      if (lang !== null && langDef !== null) {
        lang.imLauf = langDef.magazin;
        fuelleReserve(lang, langDef);
        brichNachladenAb(lang);
      }
      if (neben !== null && nebenDef !== null) {
        neben.imLauf = nebenDef.magazin;
        fuelleReserve(neben, nebenDef);
        brichNachladenAb(neben);
      }
    },
    _gibEinsatzSold: (menge) => {
      einsatzState.einsatzSold += Math.max(0, menge);
    },
    _setSpielerPos: (pos) => {
      player.pos = { x: pos.x, y: pos.y, z: pos.z };
      player.vel = { x: 0, y: 0, z: 0 };
    },
  };
}
