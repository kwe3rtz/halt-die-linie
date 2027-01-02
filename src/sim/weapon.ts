// Waffen-Feuerlogik: Kadenz-Cooldown, Magazin + Reserve, Nachladen je
// Nachlade-Art. Hitscan gegen die statische Level-Geometrie.
//
// Getrieben von einem `WeaponDef` (`src/data`). Deterministisch: injizierte Zeit
// (`dt`), kein `Math.random`, kein Babylon, keine Browser-Globals (goldene Regel).
// Der Waffenzustand wird in-place fortgeschrieben (ein Objekt pro Spieler).
import type { Vec3 } from "./math";
import { raycast, raycastCylinder, type CollisionWorld } from "./collision";
import {
  strahlNaheKoerper,
  trefferImKoerper,
  type WeltKapsel,
} from "./trefferkoerper";
import type { Glied } from "../data/trefferkoerper-typen";
import type { NachladeArt, WeaponDef } from "../data/schema";
import {
  FALLBESCHLEUNIGUNG,
  BAHN_ABSCHNITT_M,
  FEUER_PUFFER_S,
  NACHLADE_BLOCK_S,
} from "../data/waffen";

export function abfall(def: WeaponDef, distanz: number): number {
  return 0.5 * FALLBESCHLEUNIGUNG * (distanz / def.handling.muendungsV) ** 2;
}

export interface WeaponState {
  defId: string;
  /** Geladene Schuss. */
  imLauf: number;
  /** Mitgeführte Reservemunition. */
  reserve: number;
  /** Sekunden bis der nächste Schuss möglich ist. */
  cooldown: number;
  /** Sekunden bis der laufende Nachlade-Block fertig ist. */
  reloadRest: number;
  reloading: boolean;
  /**
   * Restzeit (s) eines vorgemerkten Klicks (#34): Repetierer feuern, sobald die
   * Waffe bereit ist, solange die Vormerkung läuft. Vollauto: immer 0.
   */
  vorgemerkt: number;
  /**
   * HL-03: `leer` wurde für den laufenden Tastendruck schon gemeldet. Fällt
   * beim Loslassen zurück — so meldet auch gehaltenes Vollauto nur einmal.
   */
  leerGemeldet: boolean;
  /**
   * HL-10 (Ladedrill, Nahkampfdrill an der P08): Faktor auf jede Nachlade-
   * Block-Dauer. 1 = unverändert.
   */
  nachladeFaktor: number;
  /**
   * HL-21: Der laufende Nachlade-Block wirft beim Abschluss den Rest im
   * Gewehr/Magazin weg. Erst am Blockende wirksam — bei Abbruch bleibt alles.
   */
  verwerfen: boolean;
  /**
   * HL-28: Angebrochene Magazine in der Reserve (Kugeln je Magazin, alle
   * schon in `reserve` mitgezählt). Der Rest von `reserve` besteht aus vollen
   * Magazinen. Einzeln ladende Waffen führen die Liste nicht.
   */
  teilMagazine: number[];
  /**
   * HL-28: Magazine, die in diesem Tick zu Boden gefallen sind (Kugeln im
   * Magazin, auch 0). Die Sim leert die Liste und legt sie in die Welt.
   */
  abwurf: number[];
}

/** Einheit, in der die Reserve im HUD gezählt wird (HL-21). */
export type ReserveEinheit = "streifen" | "magazin" | "schuss";

/** Patronen je Packung: Streifen 5, einzeln 1, sonst ein Magazin. */
export function packungGroesse(def: WeaponDef): number {
  if (def.nachladeArt === "ladestreifen") return STREIFEN;
  if (def.nachladeArt === "einzeln") return 1;
  return def.magazin;
}

export function reserveEinheit(def: WeaponDef): ReserveEinheit {
  if (def.nachladeArt === "ladestreifen") return "streifen";
  if (def.nachladeArt === "einzeln") return "schuss";
  return "magazin";
}

function summe(liste: readonly number[]): number {
  let n = 0;
  for (const x of liste) n += x;
  return n;
}

/** Magazine in der Reserve (HL-28): volle und angebrochene, je eins. */
export function reservePackungen(state: WeaponState, def: WeaponDef): number {
  if (def.nachladeArt === "einzeln") return state.reserve;
  const lose = Math.max(0, state.reserve - summe(state.teilMagazine));
  return Math.ceil(lose / packungGroesse(def)) + state.teilMagazine.length;
}

/** Kugeln gesamt (HL-28): im Gewehr/Magazin plus Reserve. */
export function kugelnGesamt(state: WeaponState): number {
  return state.imLauf + state.reserve;
}

/**
 * Reserve voll auffüllen (Depot): lauter volle Magazine (HL-28). Wer durch
 * aufgehobene Magazine schon mehr hat, behält alles.
 */
export function fuelleReserve(state: WeaponState, def: WeaponDef): void {
  if (state.reserve > def.reserve) {
    return;
  }
  state.reserve = def.reserve;
  state.teilMagazine = [];
}

/** Reserve setzen (Cheat): die Aufteilung in Magazine fällt weg. */
export function setzeReserve(state: WeaponState, menge: number): void {
  state.reserve = menge;
  state.teilMagazine = [];
}

/** Ein aufgehobenes Magazin mit `kugeln` kommt in die Reserve (HL-28). */
export function hebeMagazinAuf(
  state: WeaponState,
  def: WeaponDef,
  kugeln: number,
): void {
  if (kugeln <= 0) return;
  state.reserve += kugeln;
  if (def.nachladeArt !== "einzeln") state.teilMagazine.push(kugeln);
}

/**
 * Nimmt aus dem vollsten Magazin der Reserve bis zu `wollen` Kugeln (HL-28).
 * Was im Magazin übrig bleibt, bleibt als angebrochenes Magazin in der Reserve.
 */
function nimmAusReserve(
  state: WeaponState,
  def: WeaponDef,
  wollen: number,
): number {
  if (def.nachladeArt === "einzeln") {
    const g = Math.max(0, Math.min(wollen, state.reserve));
    state.reserve -= g;
    return g;
  }
  const pack = packungGroesse(def);
  const lose = Math.max(0, state.reserve - summe(state.teilMagazine));
  const voll = Math.floor(lose / pack);
  const rest = lose - voll * pack;
  let inhalt: number;
  let teilIndex = -1;
  if (voll > 0) {
    inhalt = pack;
  } else {
    inhalt = rest;
    state.teilMagazine.forEach((p, i) => {
      if (p > inhalt) {
        inhalt = p;
        teilIndex = i;
      }
    });
  }
  if (inhalt <= 0) return 0;
  const geladen = Math.max(0, Math.min(wollen, inhalt));
  if (teilIndex >= 0) state.teilMagazine.splice(teilIndex, 1);
  state.reserve -= geladen;
  if (inhalt - geladen > 0) state.teilMagazine.push(inhalt - geladen);
  return geladen;
}

const STREIFEN = 5;

/** Kleinere Restzeiten gelten als abgelaufen (Gleitkomma-Rest, keine Spielzahl). */
const ZEIT_EPS_S = 1e-9;

/** Dauer eines Nachlade-Blocks ohne Faktor: Waffenwert, sonst die Art-Dauer. */
export function nachladeBlockS(def: WeaponDef): number {
  return def.nachladeS ?? NACHLADE_BLOCK_S[def.nachladeArt];
}

/**
 * Leeres Magazin voll laden, ohne Faktor: Ladestreifen und Einzeln laden
 * blockweise (Blöcke × Dauer), alle anderen Arten in einem Block. M98: 1,6 s.
 */
export function nachladeVollS(def: WeaponDef): number {
  const menge = blockMenge(def.nachladeArt);
  const bloecke = Number.isFinite(menge) ? Math.ceil(def.magazin / menge) : 1;
  return bloecke * nachladeBlockS(def);
}

/** Ladestreifen und Einzelladen sind durch Feuern unterbrechbar. */
function istUnterbrechbar(art: NachladeArt): boolean {
  return art === "ladestreifen" || art === "einzeln";
}

/** Wie viele Schuss ein einzelner Nachlade-Block einlädt. */
function blockMenge(art: NachladeArt): number {
  if (art === "ladestreifen") return STREIFEN;
  if (art === "einzeln") return 1;
  return Number.POSITIVE_INFINITY; // voller Wechsel bis Magazin voll
}

export function createWeaponState(
  def: WeaponDef,
  nachladeFaktor = 1,
): WeaponState {
  return {
    defId: def.id,
    imLauf: def.magazin,
    reserve: def.reserve,
    cooldown: 0,
    reloadRest: 0,
    reloading: false,
    vorgemerkt: 0,
    leerGemeldet: false,
    nachladeFaktor,
    verwerfen: false,
    teilMagazine: [],
    abwurf: [],
  };
}

export interface FireButtons {
  /** Feuertaste ist in diesem Tick gedrückt. */
  gedrueckt: boolean;
  /** Feuertaste wurde in diesem Tick neu gedrückt (Flanke). */
  flanke: boolean;
}

/** Ziel-Kapsel für den Hitscan (z. B. ein Gegner). */
export interface AimTarget {
  id: number;
  /** Fußpunkt der Kapsel. */
  pos: Vec3;
  radius: number;
  height: number;
  /**
   * HL-33: Trefferkörper (Kapseln je Körperteil), erst beim Schuss berechnet.
   * Fehlt er, gilt die Säule aus `radius` und `height`.
   */
  koerper?: () => readonly WeltKapsel[];
}

export interface WeaponHit {
  punkt: Vec3;
  distanz: number;
  /** Getroffene Ziel-Id, falls ein Ziel näher war als die Level-Geometrie. */
  enemyId?: number;
  /** HL-33: getroffener Körperteil (nur mit Trefferkörper). */
  glied?: Glied;
}

export interface FireResult {
  schuss: boolean;
  treffer?: WeaponHit;
  /**
   * HL-26: alle Gegner-Treffer entlang des Strahls vor der Level-Geometrie,
   * nach Entfernung sortiert (für die Durchschlagskette). `treffer` bleibt der
   * nächste Treffer.
   */
  gegnerTreffer?: WeaponHit[];
  /**
   * HL-03: echter Tastenwunsch auf leeres Magazin (nicht beim Nachladen) —
   * einmal je Tastendruck, die Vormerkung allein zählt nicht.
   */
  leer?: true;
}

/**
 * HL-33: Strahl gegen die Kapseln eines Ziels. Den Geschossabfall nimmt die
 * Prüfung als festen Versatz in der Entfernung des Ziels (auf einem Meter
 * Körpertiefe ändert er sich kaum).
 */
function koerperTreffer(
  origin: Vec3,
  richtung: Vec3,
  z: { id: number; pos: Vec3 },
  koerper: () => readonly WeltKapsel[],
  bestDist: number,
  def: WeaponDef,
): WeaponHit | undefined {
  const naeherung = Math.max(
    0,
    (z.pos.x - origin.x) * richtung.x + (z.pos.z - origin.z) * richtung.z,
  );
  const fall = abfall(def, naeherung);
  const o = { x: origin.x, y: origin.y - fall, z: origin.z };
  // Erst die Hülle: die Haltung nur für Tote nahe der Schusslinie rechnen.
  if (!strahlNaheKoerper(o, richtung, z.pos, bestDist)) return undefined;
  const k = trefferImKoerper(o, richtung, koerper(), bestDist);
  if (!k || k.distanz >= bestDist) return undefined;
  return {
    punkt: {
      x: o.x + richtung.x * k.distanz,
      y: o.y + richtung.y * k.distanz,
      z: o.z + richtung.z * k.distanz,
    },
    distanz: k.distanz,
    enemyId: z.id,
    glied: k.glied,
  };
}

/**
 * Versucht zu feuern. Mutiert `state` (imLauf/cooldown, ggf. Nachlade-Abbruch).
 * `richtung` muss normalisiert sein. Der Hitscan trifft die Level-Geometrie und
 * — falls näher — eines der `ziele`; der nächste Treffer gewinnt.
 */
export function fire(
  state: WeaponState,
  world: CollisionWorld,
  origin: Vec3,
  richtung: Vec3,
  def: WeaponDef,
  buttons: FireButtons,
  ziele: readonly AimTarget[] = [],
): FireResult {
  const vollauto = def.feuerModus === "vollauto";
  // Echter Tastenwunsch in diesem Tick (Vollauto: gehalten, sonst Flanke).
  const echt = vollauto ? buttons.gedrueckt : buttons.flanke;
  if (!buttons.gedrueckt) {
    state.leerGemeldet = false;
  }
  if (!vollauto && buttons.flanke) {
    // #34: Klick vormerken, falls die Waffe gerade nicht bereit ist.
    state.vorgemerkt = FEUER_PUFFER_S;
  }
  const wantShot = echt || state.vorgemerkt > 0;
  if (!wantShot) {
    return { schuss: false };
  }

  if (state.reloading) {
    // Unterbrechbare Nachlade-Arten: nur ein echter Klick bricht ab (dieser
    // Tick ohne Schuss), bereits fertig geladene Blöcke bleiben. Die
    // Vormerkung bleibt stehen und löst im nächsten Tick aus; allein bricht
    // sie nie ab.
    if (echt && istUnterbrechbar(def.nachladeArt)) {
      brichNachladenAb(state, def);
    }
    return { schuss: false };
  }

  if (state.imLauf <= 0) {
    // Leeres Magazin: nichts vormerken.
    state.vorgemerkt = 0;
    if (echt && !state.leerGemeldet) {
      state.leerGemeldet = true;
      return { schuss: false, leer: true };
    }
    return { schuss: false };
  }

  if (state.cooldown > 0) {
    return { schuss: false };
  }

  state.imLauf -= 1;
  state.cooldown = 60 / def.kadenz;
  state.vorgemerkt = 0;
  // Nach einem echten Schuss darf ein erneutes Leerlaufen wieder melden,
  // auch bei gehaltenem Abzug.
  state.leerGemeldet = false;

  return { schuss: true, ...verfolge(world, origin, richtung, def, ziele) };
}

/**
 * Die Bahn einer Kugel (oder eines Schrots, HL-93) gegen Level und Ziele, ohne
 * die Waffe zu verändern.
 */
export function verfolge(
  world: CollisionWorld,
  origin: Vec3,
  richtung: Vec3,
  def: WeaponDef,
  ziele: readonly AimTarget[],
): Pick<FireResult, "treffer" | "gegnerTreffer"> {
  const maxD = def.handling.reichweiteMax;
  // Die Level-Boxen abschnittsweise prüfen. Der Strahlparameter bleibt
  // die Entfernung entlang der ursprünglichen Blickrichtung.
  let levelHit;
  for (let d = 0; d < maxD; d += BAHN_ABSCHNITT_M) {
    const laenge = Math.min(BAHN_ABSCHNITT_M, maxD - d);
    const fall = abfall(def, d);
    const start = {
      x: origin.x + richtung.x * d,
      y: origin.y + richtung.y * d - fall,
      z: origin.z + richtung.z * d,
    };
    const hit = raycast(
      world,
      start,
      {
        ...richtung,
        y: richtung.y - (abfall(def, d + laenge) - fall) / laenge,
      },
      laenge,
      d + laenge < maxD,
    );
    if (hit) {
      levelHit = { punkt: hit.punkt, distanz: d + hit.distanz };
      break;
    }
  }
  const bestDist = levelHit ? levelHit.distanz : maxD;
  let treffer: WeaponHit | undefined = levelHit
    ? { punkt: levelHit.punkt, distanz: levelHit.distanz }
    : undefined;

  const gegnerTreffer: WeaponHit[] = [];
  for (const z of ziele) {
    if (z.koerper) {
      const k = koerperTreffer(origin, richtung, z, z.koerper, bestDist, def);
      if (k) gegnerTreffer.push(k);
      continue;
    }
    const t = raycastCylinder(
      origin,
      richtung,
      z.pos,
      z.radius,
      z.height,
      bestDist,
      (d) => abfall(def, d),
    );
    if (t !== undefined && t < bestDist) {
      gegnerTreffer.push({
        punkt: {
          x: origin.x + richtung.x * t,
          y: origin.y + richtung.y * t - abfall(def, t),
          z: origin.z + richtung.z * t,
        },
        distanz: t,
        enemyId: z.id,
      });
    }
  }
  // Stabil nach Entfernung; der nächste Gegner ersetzt den Level-Treffer.
  gegnerTreffer.sort((a, b) => a.distanz - b.distanz);
  const naechster = gegnerTreffer[0];
  if (naechster) {
    treffer = naechster;
  }

  if (!treffer) return {};
  return gegnerTreffer.length > 0 ? { treffer, gegnerTreffer } : { treffer };
}

/**
 * Startet das Nachladen, falls sinnvoll. Mutiert `state`. Liefert `true`, wenn
 * ein Nachladen gestartet wurde (HL-03: `nachladen`-Ereignis).
 */
export function reload(state: WeaponState, def: WeaponDef): boolean {
  if (state.reloading || state.imLauf >= def.magazin || state.reserve <= 0) {
    return false;
  }
  // HL-21: Der Rest im Gewehr/Magazin verfällt erst am Blockende; nur
  // Einzelladen verwirft nichts.
  state.verwerfen = def.nachladeArt !== "einzeln";
  state.reloading = true;
  state.reloadRest = nachladeBlockS(def) * state.nachladeFaktor;
  return true;
}

/**
 * HL-28: Das alte Magazin fällt samt Rest zu Boden, auch ein leeres. Ein
 * Ladestreifen hält höchstens fünf: Was mehr im Gewehr war (Enfeld, HL-71),
 * fällt als zweiter Streifen.
 */
function wirfAltesAb(state: WeaponState, def: WeaponDef): void {
  const pack = packungGroesse(def);
  let rest = state.imLauf;
  do {
    state.abwurf.push(Math.min(rest, pack));
    rest -= pack;
  } while (rest > 0);
  state.imLauf = 0;
}

/**
 * Bricht ein laufendes Nachladen ab (Sprint, Spieltest 10.12.). Schon fertig
 * geladene Blöcke bleiben, der angefangene Block ist verloren. Mit `def` fällt
 * bei Waffen mit `abbruchVerliertPatrone` (HL-93) die Patrone aus der Hand zu
 * Boden. Mutiert `state`.
 */
export function brichNachladenAb(state: WeaponState, def?: WeaponDef): void {
  if (state.reloading && def?.abbruchVerliertPatrone && state.reserve > 0) {
    state.reserve -= 1;
    state.abwurf.push(1);
  }
  state.reloading = false;
  state.reloadRest = 0;
  state.verwerfen = false;
}

/** Zählt Cooldown/Vormerkung/Nachladen um `dt` herunter und schließt fertige Blöcke ab. */
export function advanceWeapon(
  state: WeaponState,
  def: WeaponDef,
  dt: number,
): void {
  if (state.cooldown > 0) {
    state.cooldown = state.cooldown - dt;
    // Rundungsrest (HL-12): 60/180 s minus 20 × 1/60 s bleibt sonst bei
    // ~5e-17 hängen, und die P08 schösse erst einen Tick später.
    if (state.cooldown < ZEIT_EPS_S) {
      state.cooldown = 0;
    }
  }
  // Vormerkung (#34) verfällt — auch während des Nachladens.
  if (state.vorgemerkt > 0) {
    state.vorgemerkt = Math.max(0, state.vorgemerkt - dt);
  }
  if (!state.reloading) {
    return;
  }

  state.reloadRest -= dt;
  while (state.reloading && state.reloadRest <= 0) {
    // Bei Ladestreifen-Waffen mit Magazin > 5 verwirft nur der erste Block (M98: 5).
    if (state.verwerfen) {
      wirfAltesAb(state, def);
      state.verwerfen = false;
    }
    const wollen = Math.min(packungGroesse(def), def.magazin - state.imLauf);
    const geladen = nimmAusReserve(state, def, wollen);
    state.imLauf += geladen;

    const weiter =
      istUnterbrechbar(def.nachladeArt) &&
      state.imLauf < def.magazin &&
      state.reserve > 0;
    if (weiter) {
      state.reloadRest += nachladeBlockS(def) * state.nachladeFaktor;
    } else {
      state.reloading = false;
      state.reloadRest = 0;
      // Spieltest 14.12.: Was die Anzeige als geladen zeigt, schießt auch.
      // Ein fertiges Nachladen schließt den Verschluss mit.
      state.cooldown = 0;
    }
  }
}
