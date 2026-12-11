import type { Vec3 } from "./math";
import { dirFromYawPitch } from "./math";
import { createRng } from "./rng";
import {
  createCollisionWorld,
  moveCapsule,
  setKolliderAktiv,
  sichtlinie,
  type CollisionWorld,
  type LevelData,
} from "./collision";
import { grabenspaten, standardWaffe } from "../data/waffen";
import {
  advanceNahkampf,
  createNahkampfState,
  schlage,
  waehleZiel,
  type NahkampfState,
} from "./nahkampf";
import { KOPFTREFFER_FAKTOR } from "../data/treffer";
import { istKopftreffer, type SimEreignis } from "./ereignisse";
import type { WeaponDef } from "../data/schema";
import {
  advanceWeapon,
  brichNachladenAb,
  createWeaponState,
  fire,
  reload,
  type WeaponState,
} from "./weapon";
import { applyDamage, createPlayerCombat, type PlayerCombat } from "./player";
import {
  damageEnemy,
  ENEMY_HEIGHT,
  ENEMY_RADIUS,
  NACHSCHUB_PRO_KILL,
  spawnEnemy,
  stosseZurueck,
  updateEnemies,
  zaehleLebende,
  type EnemyEntity,
  type EnemyZustand,
  type NavKontext,
} from "./enemies";
import type { FrontLinie, NavGraph, SektorData } from "./sektor";
import {
  brescheTag,
  naechstesDepot,
  pruefeSektorMeta,
  DEPOT_REICHWEITE,
} from "./sektor";
import {
  createFrontState,
  updateFront,
  type LinienFront,
  type LinienZustand,
} from "./front";
import {
  createEinsatzState,
  updateEinsatz,
  type EinsatzPhase,
  type EinsatzState,
} from "./einsatz";
import { gegnerDefs } from "../data/gegner";
import {
  ausstehend,
  createEtappenWellen,
  updateWave,
  WELLEN_ANZAHL,
  type WavePhase,
  type WaveState,
} from "./wave";

export type { Vec3 } from "./math";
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
} from "./sektor";
export { zoneAt, inBoundsXZ, brescheTag } from "./sektor";
export { kuerzesterPfad, naechsterKnoten } from "./navgraph";
export type { LinienZustand, LinienFront, BreschenZustand } from "./front";
export type { EinsatzPhase } from "./einsatz";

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
    /** Waffenzustand für HUD/Render. */
    weapon: {
      defId: string;
      imLauf: number;
      reserve: number;
      reloading: boolean;
    };
  };
  /** Gegner, eingefroren nach außen (wie `player`). */
  enemies: readonly EnemyView[];
  /** Einsatz-Währung (`KONZEPT.md` §7). Gutschrift pro Kill. */
  nachschub: number;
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
     * Manuell gespawnte Gegner (`spawnEnemy`, `options.enemies`) zählen nicht.
     */
    verbleibend: number;
  };
  /**
   * Die Frontlinie: Besitz-/Bruchzustand (AP4-03) für HUD/Render. Als
   * Ein-Element-Liste (genau eine Linie) — leer ohne Sektor-Meta.
   */
  front: readonly {
    id: string;
    zustand: LinienZustand;
    /** Anzahl offener Breschen der Linie. */
    breschenOffen: number;
    /** Offen-Status je Bresche in Daten-Reihenfolge (Render). */
    breschen: readonly boolean[];
  }[];
  /**
   * Einsatz der Etappe (HL-05): `laeuft`, bis die Welle bricht (`gehalten`)
   * oder der Mann fällt (`gefallen`).
   */
  einsatz: {
    phase: EinsatzPhase;
  };
  /**
   * Ereignisse des letzten Ticks (HL-03), eingefroren; leer, wenn in diesem
   * Tick nichts passiert ist. Reihenfolge: `nachladen`/`leer`/`schuss`, dann
   * `treffer`, dann `kill`; danach der Spaten (HL-04): `schlag`, `treffer`,
   * `wucht` (Gegner überlebt) bzw. `kill`; zuletzt `welleStart`/`welleBricht`
   * (HL-05). Dieselbe Referenz, bis der nächste Tick läuft.
   */
  ereignisse: readonly SimEreignis[];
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
  /** Zugewiesene Linie ("front", oder "" bei manuellem Spawn ohne Sektor) — AP4-02. */
  abschnitt: string;
  /** Aktueller Nav-Ziel-Knoten ("" ohne Sektor-Graph) — AP4-02. */
  zielKnoten: string;
  /** Betäubt nach einem Spatenschlag (HL-04) — Render zeigt das Taumeln. */
  betaeubt: boolean;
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
    aim: boolean;
    sprint: boolean;
    interact: boolean;
    ability: boolean;
    jump: boolean;
    reload: boolean;
    /** Grabenspaten (HL-04): gehalten = Schlag, sobald der Spaten bereit ist. */
    nahkampf: boolean;
  };
}

export interface Sim {
  tick: (cmd: InputCommand, dt: number) => void;
  getState: () => Readonly<SimState>;
  /**
   * Fügt dem Spieler Schaden zu. Externer/Test-Eingang; die Gegner rufen intern
   * `applyDamage` auf dem Kampfzustand auf.
   */
  applyDamage: (menge: number, quelle?: string) => void;
  /**
   * Spawnt einen Gegner. Externer/Test-Eingang; der Wave-Director (AP2-04)
   * nutzt ihn. `defId` unbekannt → No-op. `linie` = zugewiesene Linie
   * (Default: die Frontlinie; ohne Sektor-Meta `""`).
   */
  spawnEnemy: (defId: string, pos: Vec3, linie?: string) => void;
  /**
   * AP4-02-Testeingang: eine Nav-Kante direkt öffnen/schließen. Ungerichtet.
   * Kein Effekt ohne Sektor-Graph.
   */
  _setKanteOffen: (von: string, nach: string, offen: boolean) => void;
  /**
   * Testeingang (dünn über der AP4-03-Zustandsmaschine): erzwingt für die
   * Frontlinie (`"front"`) direkt den End-/Ausgangszustand. `true` =
   * `verloren`, `false` = zurück auf `stabil`.
   */
  _setLinieVerloren: (linie: "front", verloren: boolean) => void;
  /**
   * HL-05-Testeingang: fügt dem Gegner `id` direkt Schaden zu (`damageEnemy`),
   * ohne Schuss, Ereignis oder Nachschub. Unbekannte Id → No-op.
   */
  _schadeGegner: (id: number, menge: number) => void;
  /** AP5-02-Testeingang: Reservemunition direkt setzen (≥ 0, ganzzahlig). */
  _setReserve: (menge: number) => void;
}

// First-Person-Controller — Platzhalterwerte, Balancing kommt später.
const PLAYER_RADIUS = 0.35;
const PLAYER_HEIGHT = 1.8;
const PLAYER_EYE = 1.6;
export const WALK_SPEED = 4.5;
export const SPRINT_SPEED = 7.0;
const JUMP_SPEED = 7.2;
const LOOK_SENSITIVITY = 0.0022; // Radiant pro Maus-Pixel
/** Größter Auf-/Ab-Blick, Radiant (±89°); auch der Client klemmt darauf. */
export const PITCH_LIMIT = (89 * Math.PI) / 180;
const FALL_LIMIT = -40; // darunter: zurück zum Spawn

const EMPTY_LEVEL: LevelData = { boxes: [], spawnPoints: [] };

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/** Eingefrorene HUD/Render-Sicht auf eine Linie (AP4-03). */
function linieView(f: LinienFront) {
  return Object.freeze({
    id: f.id,
    zustand: f.zustand,
    breschenOffen: f.breschen.filter((b) => b.offen).length,
    breschen: Object.freeze(f.breschen.map((b) => b.offen)),
  });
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
  /** Startwaffe des Spielers. Default: `standardWaffe` aus `src/data`. */
  weapon?: WeaponDef;
  /** Gegner, die beim Start schon stehen (für Tests / gezieltes Debugging). */
  enemies?: ReadonlyArray<{ defId: string; pos: Vec3; abschnitt?: string }>;
  /** Wellen aktivieren (im echten Spiel an; Tests opten ein). */
  waves?: boolean;
  /** Etappe, mit der die Sim startet (HL-05). Standard 1. */
  etappe?: number;
}

export function createSim(
  seed: number,
  level: LevelData = EMPTY_LEVEL,
  options: SimOptions = {},
): Sim {
  const world: CollisionWorld = createCollisionWorld(level);
  const spawn = pickSpawn(level, seed);
  const weaponDef = options.weapon ?? standardWaffe;

  let tickCount = 0;
  let firePrev = false;
  // Flanke für `interact` (E am Munitionsdepot).
  let interactPrev = false;
  // Ereignisse des zuletzt gelaufenen Ticks (HL-03), eingefroren.
  let ereignisse: readonly SimEreignis[] = Object.freeze([]);
  let nachschub = 0;
  let depotInReichweite: string | null = null;
  let nextEnemyId = 1;
  let enemies: EnemyEntity[] = [];
  const weapon: WeaponState = createWeaponState(weaponDef);
  const nahkampf: NahkampfState = createNahkampfState();
  const combat: PlayerCombat = createPlayerCombat();
  const wave: WaveState = createEtappenWellen(options.etappe ?? 1);
  // Ids der von den Wellen gespawnten Gegner (für `wave.verbleibend`).
  const wellenGegner = new Set<number>();
  const waveRng = createRng((seed ^ 0x5a5a5a5a) >>> 0);
  // Individuelle Tempo-/Spur-Streuung je Gegner (AP5-04) aus einem eigenen
  // Strom, damit die Spawnpunkt-Wahl (`waveRng`) nicht verschoben wird.
  const gegnerRng = createRng((seed ^ 0x2b2b2b2b) >>> 0);
  const enemySpawnPunkte = level.enemySpawnPoints ?? level.spawnPoints;

  const player = {
    pos: { x: spawn.x, y: spawn.y, z: spawn.z },
    vel: { x: 0, y: 0, z: 0 },
    yaw: 0,
    pitch: 0,
    onGround: false,
  };

  // --- Nav + Linien (AP4-02/03, auf eine Frontlinie reduziert AP6-02) --------
  // Eigene Graph-Kopie: die Kanten-Offen-Flags sind pro Sim veränderlich, die
  // exportierte `sektorGreybox` darf nicht mutiert werden.
  const sektorMeta = (level as Partial<SektorData>).meta;
  // Audit N2: genau eine wohlgeformte Frontlinie beim Laden erzwingen.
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
  const verloreneLinien = new Set<string>();
  // Frontlinie-Zustandsmaschine (AP4-03). `undefined` ohne Sektor-Meta.
  const frontLinieState: LinienFront | undefined = frontMeta
    ? createFrontState(frontMeta)
    : undefined;
  const linien: readonly FrontLinie[] = frontMeta ? [frontMeta] : [];
  const linieMeta = (id: string): FrontLinie | undefined =>
    linien.find((l) => l.id === id);
  // Einsatz der Etappe (HL-05): läuft → gehalten / gefallen.
  const einsatzState: EinsatzState = createEinsatzState();
  const navKontext: NavKontext | undefined =
    navGraph && frontMeta
      ? {
          graph: navGraph,
          verloren: verloreneLinien,
          // Ziel-Nav-Knoten aus den Linien-Metadaten (Audit H2): solange die
          // Frontlinie hält, laufen die Gegner auf `frontZiel`; fällt sie,
          // fluten sie in den Laufgang (`grabenZiel`, HL-02).
          // `reinfKnoten` = verdeckter Reloc-Knoten.
          frontZiel: frontMeta.zielKnoten,
          grabenZiel: frontMeta.grabenZiel,
          reinfKnoten: frontMeta.reinfKnoten,
          // Kein `onDespawn` (HL-05, Setzung): ein vom Watchdog entfernter
          // Gegner zählt als erledigt (kein Nachschub, kein Nachspawn) —
          // sonst hinge die Etappe an einem kaputten Spawnpunkt fest.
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

  const setLinieVerloren = (id: string, verloren: boolean): void => {
    if (verloren) {
      verloreneLinien.add(id);
    } else {
      verloreneLinien.delete(id);
    }
    const meta = linieMeta(id);
    // Rückwege nach hinten öffnen/schließen (AP4-03) — aus `hintenKanten`.
    for (const [von, nach] of meta?.hintenKanten ?? []) {
      setKanteOffen(von, nach, verloren);
    }
    // Zurückgesetzt: auch den Bresche-Zugang aus dem Niemandsland wieder sperren.
    if (!verloren && meta?.brescheZugang) {
      setKanteOffen(
        meta.brescheZugang.davor,
        meta.brescheZugang.bresche,
        false,
      );
    }
  };

  // AP4-03: Übergang nach `verloren` verdrahtet das AP4-02-Verhalten.
  const onLinieVerloren = (id: string): void => {
    setLinieVerloren(id, true);
  };

  const linieState = (id: string): LinienFront | undefined =>
    frontLinieState?.id === id ? frontLinieState : undefined;

  // Welche Bresche (Index) hängt am Nav-Zugang der Linie? Die Kante ins
  // Niemandsland öffnet nur für genau diese Bresche (AP4-06, Audit M7) — die
  // Position des `brescheZugang.bresche`-Knotens entscheidet.
  const brescheAmZugang = new Map<string, number>();
  if (navGraph) {
    for (const l of linien) {
      if (!l.brescheZugang || l.parapetBreschen.length === 0) {
        continue;
      }
      const knoten = navGraph.knoten.find(
        (k) => k.id === l.brescheZugang?.bresche,
      );
      if (!knoten) {
        continue;
      }
      let best = 0;
      let bestD = Infinity;
      l.parapetBreschen.forEach((b, i) => {
        const d = Math.hypot(b.x - knoten.pos.x, b.z - knoten.pos.z);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      });
      brescheAmZugang.set(l.id, best);
    }
  }

  // AP4-06: eine offene Bresche ist ein echtes Loch — das getaggte Parapet-
  // Segment (`brescheTag`) verschwindet aus der Kollisionswelt, eine wieder
  // geschlossene (Reset-Testeingang) kommt zurück. Gleichzeitig öffnet die
  // Bresche am `brescheZugang` den Zugang aus dem Niemandsland im Nav-Graph
  // (KONZEPT.md §3: „durch eine Bresche strömt der Feind") — genau diese
  // Bresche, sonst führt die Kante in eine stehende Wand (Audit H1). Nur
  // öffnen; Schließen macht `setLinieVerloren(id, false)`. Idempotent, läuft
  // nach jedem `updateFront` und nach den direkten Zustandsänderungen, damit
  // Kollision und Nav nie auseinanderlaufen.
  const syncBreschen = (): void => {
    const f = frontLinieState;
    if (f) {
      f.breschen.forEach((b, i) =>
        setKolliderAktiv(world, brescheTag(f.id, i), !b.offen),
      );
      const zugang = linieMeta(f.id)?.brescheZugang;
      const i = brescheAmZugang.get(f.id);
      if (zugang && i !== undefined && f.breschen[i]?.offen) {
        setKanteOffen(zugang.davor, zugang.bresche, true);
      }
    }
  };

  const forceLinieVerloren = (id: string, verloren: boolean): void => {
    const f = linieState(id);
    if (f && verloren) {
      f.zustand = "verloren";
      for (const b of f.breschen) {
        b.offen = true;
      }
    } else if (f) {
      f.zustand = "stabil";
      f.druck = 0;
      f.angriffTimer = 0;
      f.verlorenTimer = 0;
      f.ruheTimer = 0;
      for (const b of f.breschen) {
        b.offen = false;
        b.hp = b.maxHp;
      }
    }
    setLinieVerloren(id, verloren);
    syncBreschen();
  };

  const spawnEnemyById = (
    defId: string,
    pos: Vec3,
    hpFaktor = 1,
    linie?: string,
  ): void => {
    const def = gegnerDefs.find((d) => d.id === defId);
    if (!def) {
      return;
    }
    // Jeder Sektor-Gegner gehört zu „der Frontlinie" (kein Abschnitts-Würfeln
    // mehr, AP6-02); ohne Sektor-Meta bleibt die Zuweisung leer.
    const a = linie ?? frontMeta?.id ?? "";
    let p = pos;
    // Infiltration: verlorene Linie → verdeckter Verstärkungs-Knoten. Der
    // Knoten liegt per Daten verdeckt im Niemandsland (feindseitig hinter
    // dem Mauerrest, von keiner Nische aus sichtbar — `src/data/sektor.ts`);
    // die alte Hinterland-Sichtkegel-Sperre ist mit dem Hinterland geparkt
    // (HL-02) — sie griff für diesen Knoten nie.
    const reinf = linieMeta(a)?.reinfKnoten;
    if (a !== "" && verloreneLinien.has(a) && navGraph && reinf) {
      const rk = navGraph.knoten.find((k) => k.id === reinf);
      if (rk) {
        p = rk.pos;
      }
    }
    enemies.push(
      spawnEnemy(def, nextEnemyId, p, hpFaktor, a, {
        tempo: gegnerRng.next(),
        spur: gegnerRng.next(),
      }),
    );
    nextEnemyId += 1;
  };

  for (const s of options.enemies ?? []) {
    spawnEnemyById(s.defId, s.pos, 1, s.abschnitt);
  }

  const step = (cmd: InputCommand, dt: number): void => {
    tickCount += 1;
    // Frisch je Tick; Reihenfolge: nachladen/leer/schuss → treffer → kill.
    const tickEreignisse: SimEreignis[] = [];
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
    const speed = cmd.buttons.sprint ? SPRINT_SPEED : WALK_SPEED;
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

    if (player.pos.y < FALL_LIMIT) {
      player.pos = { x: spawn.x, y: spawn.y, z: spawn.z };
      player.vel = { x: 0, y: 0, z: 0 };
    }

    // Waffen-Timer laufen immer; Nachladen/Feuern nur lebendig.
    advanceWeapon(weapon, weaponDef, dt);
    // Sprinten = Sprinttaste und Bewegung (Spieltest 10.12.): bricht ein
    // laufendes Nachladen ab und lässt keins beginnen.
    const sprintet =
      cmd.buttons.sprint && (cmd.move.x !== 0 || cmd.move.y !== 0);
    if (alive) {
      if (sprintet && weapon.reloading) {
        brichNachladenAb(weapon);
      }
      if (!sprintet && cmd.buttons.reload && reload(weapon, weaponDef)) {
        neu({ art: "nachladen", waffe: weaponDef.id });
      }
      const flanke = cmd.buttons.fire && !firePrev;
      const eye: Vec3 = {
        x: player.pos.x,
        y: player.pos.y + PLAYER_EYE,
        z: player.pos.z,
      };
      const dir = dirFromYawPitch(player.yaw, player.pitch);
      const ziele = enemies
        .filter((e) => e.zustand !== "tot")
        .map((e) => ({
          id: e.id,
          pos: e.pos,
          radius: ENEMY_RADIUS,
          height: ENEMY_HEIGHT,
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
        const reichweite = weaponDef.handling.reichweiteMax;
        const nach: Vec3 = shot.treffer
          ? shot.treffer.punkt
          : {
              x: eye.x + dir.x * reichweite,
              y: eye.y + dir.y * reichweite,
              z: eye.z + dir.z * reichweite,
            };
        neu({
          art: "schuss",
          waffe: weaponDef.id,
          pos: { ...eye },
          richtung: { ...dir },
          nach: { ...nach },
        });
        const treffer = shot.treffer;
        const getroffen =
          treffer?.enemyId !== undefined
            ? enemies.find((e) => e.id === treffer.enemyId)
            : undefined;
        if (treffer && getroffen) {
          // Kopftreffer (HL-03): obere `KOPF_ZONE_M` der Gegnerhöhe → ×2.
          const kopf = istKopftreffer(
            treffer.punkt.y,
            getroffen.pos.y,
            ENEMY_HEIGHT,
          );
          const schaden = kopf
            ? weaponDef.basisSchaden * KOPFTREFFER_FAKTOR
            : weaponDef.basisSchaden;
          const toedlich = damageEnemy(getroffen, schaden, tickCount);
          neu({
            art: "treffer",
            gegnerId: getroffen.id,
            kopf,
            pos: { ...treffer.punkt },
            schaden,
          });
          if (toedlich) {
            nachschub += NACHSCHUB_PRO_KILL;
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
    }
    // Flanke nie über den Tod hinweg aufstauen.
    firePrev = cmd.buttons.fire;

    // Grabenspaten (HL-04): unabhängig vom Schuss, aber nicht während des
    // Nachladens (Spieltest 10.12.).
    advanceNahkampf(nahkampf, dt);
    if (
      alive &&
      schlage(nahkampf, grabenspaten, cmd.buttons.nahkampf && !weapon.reloading)
    ) {
      neu({ art: "schlag", waffe: grabenspaten.id });
      const auge: Vec3 = {
        x: player.pos.x,
        y: player.pos.y + PLAYER_EYE,
        z: player.pos.z,
      };
      const ziel = waehleZiel(
        player.pos,
        player.yaw,
        enemies.filter((e) => e.zustand !== "tot"),
        grabenspaten,
        (z) =>
          sichtlinie(world, auge, {
            x: z.pos.x,
            y: z.pos.y + ENEMY_HEIGHT / 2,
            z: z.pos.z,
          }),
      );
      const getroffen =
        ziel !== null ? enemies.find((e) => e.id === ziel.id) : undefined;
      if (getroffen) {
        const schaden = grabenspaten.schaden;
        const trefferPos: Vec3 = {
          x: getroffen.pos.x,
          y: getroffen.pos.y + ENEMY_HEIGHT / 2,
          z: getroffen.pos.z,
        };
        const toedlich = damageEnemy(getroffen, schaden, tickCount);
        neu({
          art: "treffer",
          gegnerId: getroffen.id,
          kopf: false,
          pos: trefferPos,
          schaden,
        });
        if (toedlich) {
          nachschub += NACHSCHUB_PRO_KILL;
          neu({
            art: "kill",
            gegnerId: getroffen.id,
            kopf: false,
            nahkampf: true,
            pos: { ...getroffen.pos },
          });
        } else if (grabenspaten.wucht) {
          // Stoßrichtung waagerecht vom Spieler weg; steht der Gegner exakt
          // auf dem Spieler, in Blickrichtung.
          const rx = getroffen.pos.x - player.pos.x;
          const rz = getroffen.pos.z - player.pos.z;
          const rl = Math.hypot(rx, rz);
          const richtung: Vec3 =
            rl > 1e-6
              ? { x: rx / rl, y: 0, z: rz / rl }
              : { x: Math.sin(player.yaw), y: 0, z: Math.cos(player.yaw) };
          stosseZurueck(getroffen, richtung, grabenspaten.wucht);
          neu({
            art: "wucht",
            gegnerId: getroffen.id,
            pos: { ...getroffen.pos },
            richtung,
          });
        }
      }
    }

    // Gegner bewegen / angreifen; verwehte Leichen fallen raus.
    enemies = updateEnemies(
      enemies,
      world,
      player.pos,
      !combat.tot,
      (menge) => applyDamage(combat, menge, "nahkampf"),
      dt,
      navKontext,
    );

    // Frontlinie (AP4-03): Druck, Breschen, stabil→…→verloren.
    if (frontMeta && frontLinieState) {
      const spielerPositionen: Vec3[] = combat.tot ? [] : [player.pos];
      updateFront(
        frontLinieState,
        {
          enemies,
          linie: frontMeta,
          spielerPositionen,
          onVerloren: onLinieVerloren,
        },
        dt,
      );
      // Aufgerissene Breschen: Parapet-Segment raus, Niemandsland-Zugang auf (AP4-06).
      syncBreschen();
    }

    // Wellen der Etappe: spawnen neue Gegner (erst ab nächstem Tick aktiv).
    // Nur solange der Einsatz läuft — nach dem Tod spawnt nichts mehr (HL-05).
    if (options.waves && einsatzState.phase === "laeuft" && !combat.tot) {
      updateWave(
        wave,
        {
          lebendeGegner: zaehleLebende(enemies),
          spawnPunkte: enemySpawnPunkte,
          rng: waveRng,
          spawn: (defId, pos, faktor) => {
            const id = nextEnemyId;
            spawnEnemyById(defId, pos, faktor);
            if (nextEnemyId !== id) {
              wellenGegner.add(id);
            }
          },
          melde: neu,
        },
        dt,
      );
    }

    // Munitionsdepot in Reichweite (AP5-02)? Nur lebendig — nach den Gegner-
    // Treffern dieses Ticks geprüft, damit HUD-Hinweis und Tod nie zusammen
    // stehen. HL-02: Kiste bleibt, Brüstung kommt in HL-06 — auch nach dem
    // Fall der Front füllt die Kiste auf (einzige Munitionsquelle).
    depotInReichweite = combat.tot
      ? null
      : naechstesDepot(linien, player.pos, DEPOT_REICHWEITE);

    // E am Munitionsdepot (Flanke, damit ein gehaltener Knopf nicht mehrfach
    // zündet).
    const interactFlanke = cmd.buttons.interact && !interactPrev;
    interactPrev = cmd.buttons.interact;
    if (interactFlanke && depotInReichweite !== null) {
      // Munition auffüllen (AP5-02): volle Reserve, keine Kosten — die
      // Nachschub-Ökonomie (KONZEPT.md §9.6) kommt als eigenes Paket. Ein
      // laufendes Nachladen läuft weiter und liest die Reserve beim nächsten
      // Block; das Magazin bleibt, wie es ist.
      weapon.reserve = weaponDef.reserve;
    }

    // Einsatz (HL-05): Welle gebrochen → gehalten; Tod → gefallen. Kein
    // Respawn: tot bleibt tot.
    updateEinsatz(einsatzState, {
      wavePhase: wave.phase,
      spielerTot: combat.tot,
    });

    ereignisse = Object.freeze(
      tickEreignisse.map((e) => deepFreezeEreignis(e)),
    );
  };

  const snapshot = (): Readonly<SimState> =>
    Object.freeze({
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
        weapon: Object.freeze({
          defId: weapon.defId,
          imLauf: weapon.imLauf,
          reserve: weapon.reserve,
          reloading: weapon.reloading,
        }),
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
            abschnitt: e.abschnitt,
            zielKnoten: e.ziel,
            betaeubt: e.betaeubtRest > 0,
          }),
        ),
      ),
      nachschub,
      wave: Object.freeze({
        etappe: wave.etappe,
        welle: wave.welle,
        wellenAnzahl: WELLEN_ANZAHL,
        phase: wave.phase,
        verbleibend:
          ausstehend(wave) +
          zaehleLebende(enemies.filter((e) => wellenGegner.has(e.id))),
      }),
      // Als Ein-Element-Liste (genau eine Linie) — leer ohne Sektor-Meta.
      front: Object.freeze(frontLinieState ? [linieView(frontLinieState)] : []),
      einsatz: Object.freeze({ phase: einsatzState.phase }),
      ereignisse,
    });

  return {
    tick: step,
    getState: snapshot,
    applyDamage: (menge, quelle) => applyDamage(combat, menge, quelle),
    spawnEnemy: (defId, pos, linie) => spawnEnemyById(defId, pos, 1, linie),
    _setKanteOffen: setKanteOffen,
    _setLinieVerloren: forceLinieVerloren,
    _schadeGegner: (id, menge) => {
      const e = enemies.find((x) => x.id === id);
      if (e) {
        damageEnemy(e, menge, tickCount);
      }
    },
    _setReserve: (menge) => {
      weapon.reserve = Math.max(0, Math.floor(menge));
    },
  };
}
