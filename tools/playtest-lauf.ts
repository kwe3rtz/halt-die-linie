// Balance-Bot (HL-44/#139): spielt komplette Einsätze ohne Browser durch.
// Die Bots sehen nur den Zustand der Sim (`getState`) und handeln nur über
// `InputCommand`, genau wie ein Mensch an Maus und Tastatur. Kein Zugriff auf
// die `_`-Testeingänge. Alles deterministisch: feste Saat → gleiche Zahlen.
import { PLATZ_IDS } from "../src/data/mann";
import { abschnitt, sektorGreybox } from "../src/data/sektor";
import { createCollisionWorld, sichtlinie } from "../src/sim/collision";
import { neuerFortschritt } from "../src/sim/fortschritt";
import {
  createSim,
  type EnemyView,
  type InputCommand,
  type Sim,
  type SimState,
} from "../src/sim/index";
import { kuerzesterPfad, naechsterKnoten } from "../src/sim/navgraph";
import type { NavGraph } from "../src/sim/sektor";
import { kampfwerte, simOptionen } from "../src/sim/upgrades";

/** Bots spielen im halben Takt (30 Hz): halb so viel Rechenzeit, für Balance genau genug. */
const DT = 1 / 30;
/** Sim-eigene Maus-Empfindlichkeit (Radiant je Pixel), siehe `src/sim/index.ts`. */
const PIXEL_RAD = 0.0022;
/** Größte Drehgeschwindigkeit des Bots (rad/s): schnell, aber kein Aimbot. */
const DREH_MAX = 9;
/** Augenhöhe über dem Fußpunkt. */
const AUGE = 1.6;
/** Zielhöhe auf dem Toten: Brust. */
const ZIEL_HOEHE = 1.2;
/** Der Bot schießt höchstens so weit. */
const SCHUSS_REICHWEITE = 38;
/** Ein Einsatz endet spätestens nach so vielen Sim-Sekunden. */
export const MAX_SEKUNDEN = 3600;
/** Standard-Obergrenze der Etappen je Einsatz (danach heimkehren am Stopp). */
export const STANDARD_MAX_ETAPPEN = 2;

export type ProfilId =
  | "schuetze"
  | "nahkaempfer"
  | "gemischt"
  | "laeufer"
  | "linie-laeuft"
  | "linie-steht";

export interface Profil {
  id: ProfilId;
  name: string;
  /** Besondere Sim-Optionen (Waffen) über dem Startpaket. */
  waffen: "start" | "nur-nahkampf";
  /** Nur mit `--alle` bzw. `--profil` (spart Rechenzeit). */
  optional?: boolean;
  /** Bot-Verstand: ein Kommando je Tick. */
  neuerBot: () => Bot;
}

export interface Bot {
  entscheide: (s: Readonly<SimState>) => InputCommand;
}

const RUHE: InputCommand = {
  move: { x: 0, y: 0 },
  look: { dx: 0, dy: 0 },
  buttons: {
    fire: false,
    aim: false,
    sprint: false,
    interact: false,
    ability: false,
    jump: false,
    reload: false,
    nahkampf: false,
  },
};

function leer(): InputCommand {
  return {
    move: { x: 0, y: 0 },
    look: { dx: 0, dy: 0 },
    buttons: { ...RUHE.buttons },
  };
}

function wickle(w: number): number {
  let r = w;
  while (r > Math.PI) {
    r -= 2 * Math.PI;
  }
  while (r < -Math.PI) {
    r += 2 * Math.PI;
  }
  return r;
}

function begrenze(w: number, g: number): number {
  return Math.max(-g, Math.min(g, w));
}

/** Zielt auf einen Punkt; gibt den Restfehler (Radiant) zurück. */
function ziele(
  cmd: InputCommand,
  s: Readonly<SimState>,
  ziel: { x: number; y: number; z: number },
): number {
  const p = s.player;
  const dx = ziel.x - p.pos.x;
  const dz = ziel.z - p.pos.z;
  const dy = ziel.y - (p.pos.y + AUGE);
  const gewuenschtYaw = Math.atan2(dx, dz);
  const gewuenschtPitch = Math.atan2(dy, Math.hypot(dx, dz));
  const fy = wickle(gewuenschtYaw - p.yaw);
  const fp = gewuenschtPitch - p.pitch;
  const maxRad = DREH_MAX * DT;
  cmd.look.dx = begrenze(fy, maxRad) / PIXEL_RAD;
  // Pitch: positiver `dy` blickt nach unten (siehe Sim).
  cmd.look.dy = -begrenze(fp, maxRad) / PIXEL_RAD;
  return Math.hypot(fy, fp);
}

/** Geht zu einem Punkt (x/z); gibt die Entfernung zurück. Blick vorher ausrichten. */
function gehe(
  cmd: InputCommand,
  s: Readonly<SimState>,
  x: number,
  z: number,
): number {
  const p = s.player;
  const dx = x - p.pos.x;
  const dz = z - p.pos.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.15) {
    return d;
  }
  // Yaw der Bewegungsrichtung; Bewegung relativ zum aktuellen Blick.
  const rel = wickle(Math.atan2(dx, dz) - p.yaw);
  cmd.move.x = Math.sin(rel);
  cmd.move.y = Math.cos(rel);
  return d;
}

function lebende(s: Readonly<SimState>): EnemyView[] {
  return s.enemies.filter((e) => e.zustand !== "tot");
}

function abstand(s: Readonly<SimState>, e: EnemyView): number {
  return Math.hypot(e.pos.x - s.player.pos.x, e.pos.z - s.player.pos.z);
}

function naechster(
  s: Readonly<SimState>,
  filter: (e: EnemyView) => boolean = () => true,
): EnemyView | null {
  let best: EnemyView | null = null;
  let bestD = Infinity;
  for (const e of lebende(s)) {
    if (!filter(e)) {
      continue;
    }
    const d = abstand(s, e);
    if (d < bestD) {
      best = e;
      bestD = d;
    }
  }
  return best;
}

/** Ab diesem Abstand zur Brustwehr steht man auf dem Feuertritt. */
const AN_DER_WAND = 0.4;
/** Der Bot hält die dritte Nische: Standplatz auf dem Feuertritt am Segment. */
const STAND = standAn(2);
const DEPOT = abschnitt.munitionskiste;

function standAn(i: number): { x: number; z: number } {
  const n = abschnitt.nischen[i]!;
  return { x: n.kletterPunkt.x, z: n.bruestungsLinie.a.z - AN_DER_WAND };
}

const WELT = createCollisionWorld(sektorGreybox);
const NETZ: NavGraph = (() => {
  const g = sektorGreybox.meta.navGraph;
  const knoten = g.knoten.filter((k) => k.zone === "frontlinie");
  const ids = new Set(knoten.map((k) => k.id));
  return {
    knoten,
    kanten: g.kanten.filter((k) => ids.has(k.von) && ids.has(k.nach)),
  };
})();

/** Kommt man geradeaus hin (Knie- und Schulterbreite, ohne Traverse dazwischen)? */
function direkt(
  von: { x: number; y: number; z: number },
  nach: { x: number; z: number },
): boolean {
  const l = Math.hypot(nach.x - von.x, nach.z - von.z);
  if (l < 0.5) return true;
  const q = {
    x: (-(nach.z - von.z) / l) * 0.35,
    z: ((nach.x - von.x) / l) * 0.35,
  };
  // Knapp über dem Feuertritt gemessen: Stufen zählen nicht als Wand.
  const y = -0.7;
  return [-1, 1].every((s) =>
    sichtlinie(
      WELT,
      { x: von.x + s * q.x, y, z: von.z + s * q.z },
      { x: nach.x + s * q.x, y, z: nach.z + s * q.z },
    ),
  );
}

/**
 * Weg durch den Graben: geradeaus, wenn frei, sonst über die Nav-Knoten um die
 * Traversen herum (wie ein Mensch, der den Graben kennt). Gibt die Luftlinie
 * zurück.
 */
function geheWeg(
  cmd: InputCommand,
  s: Readonly<SimState>,
  x: number,
  z: number,
): number {
  const p = s.player.pos;
  const luft = Math.hypot(x - p.x, z - p.z);
  if (direkt(p, { x, z })) {
    gehe(cmd, s, x, z);
    return luft;
  }
  const pfad = kuerzesterPfad(
    NETZ,
    naechsterKnoten(NETZ, p),
    naechsterKnoten(NETZ, { x, y: p.y, z }),
  ).map((id) => NETZ.knoten.find((k) => k.id === id)!.pos);
  // Der am weitesten vorn liegende Knoten, der frei erreichbar ist.
  const ziel = [...pfad].reverse().find((k) => direkt(p, k)) ??
    pfad[0] ?? { x, z };
  gehe(cmd, s, ziel.x, ziel.z);
  return luft;
}

/**
 * Vorsichtiger Schütze: stellt sich an die Brüstung der mittleren Nische,
 * schießt auf den nächsten Toten, lädt nach, holt Munition an der Kiste,
 * flickt das Segment, wenn nichts in der Nähe ist.
 */
export function neuerSchuetze(): Bot {
  let tick = 0;
  // Die Sim zählt nur die Flanke (Maustaste neu gedrückt): Abzug im Wechsel.
  let feuerPrev = false;
  return {
    entscheide(s) {
      tick += 1;
      const cmd = leer();
      const ergebnis = entscheideSchuetze(s, cmd, tick, feuerPrev);
      feuerPrev = ergebnis.buttons.fire;
      return ergebnis;
    },
  };
}

function entscheideSchuetze(
  s: Readonly<SimState>,
  cmd: InputCommand,
  tick: number,
  feuerPrev: boolean,
): InputCommand {
  {
    const p = s.player;
    if (p.tot) {
      return cmd;
    }
    const w = p.weapon;
    const gesamt = w?.kugelnGesamt ?? 0;
    const nah = naechster(s);
    const naheDrinnen =
      nah !== null && nah.zustand === "im_graben" && abstand(s, nah) < 6;

    // Munition holen, wenn alles verschossen ist und niemand im Graben ist.
    if (w !== null && gesamt <= 0 && !naheDrinnen) {
      const d = geheWeg(cmd, s, DEPOT.x, DEPOT.z);
      // Blick in Laufrichtung.
      ziele(cmd, s, { x: DEPOT.x, y: p.pos.y + AUGE, z: DEPOT.z });
      if (p.depotInReichweite !== null && tick % 2 === 0) {
        cmd.buttons.interact = true;
      } else if (d < 0.5 && p.depotInReichweite === null) {
        // Kiste leer/gesperrt: weiter an der Stellung ausharren.
        cmd.move.x = 0;
        cmd.move.y = 0;
      }
      return cmd;
    }

    // Stellung beziehen: am Segment, auf der Feuertritt-Bank.
    const dStand = Math.hypot(p.pos.x - STAND.x, p.pos.z - STAND.z);
    if (dStand > 0.35 && naheDrinnen === false) {
      geheWeg(cmd, s, STAND.x, STAND.z);
      ziele(cmd, s, { x: STAND.x, y: p.pos.y + AUGE, z: 40 });
      return cmd;
    }

    if (w === null || nah === null) {
      // Nichts zu tun: flicken, sonst nachladen.
      if (p.flicken !== null && !p.flicken.unterDruck) {
        cmd.buttons.interact = true;
      }
      if (w !== null && w.imLauf === 0 && w.reserve > 0) {
        cmd.buttons.reload = true;
      }
      return cmd;
    }

    if (abstand(s, nah) > SCHUSS_REICHWEITE) {
      if (w.imLauf === 0 && w.reserve > 0 && !w.reloading) {
        cmd.buttons.reload = true;
      }
      return cmd;
    }
    const fehler = ziele(cmd, s, {
      x: nah.pos.x,
      y: nah.pos.y + ZIEL_HOEHE,
      z: nah.pos.z,
    });
    if (w.imLauf === 0 && !w.reloading) {
      if (w.reserve > 0) {
        cmd.buttons.reload = true;
      }
    } else if (fehler < 0.02 && !w.reloading) {
      cmd.buttons.fire = !feuerPrev;
    }
    return cmd;
  }
}

/**
 * Aggressiver Nahkämpfer: ohne Schusswaffe, nur der Spaten. Läuft zum
 * nächsten Toten (im Graben oder an der Brüstung) und schlägt zu.
 */
export function neuerNahkaempfer(): Bot {
  return {
    entscheide(s) {
      const cmd = leer();
      const p = s.player;
      if (p.tot) {
        return cmd;
      }
      // Nur wer schon an der Brüstung oder im Graben ist (kein Hinauslaufen).
      const nah = naechster(s, (e) => e.zustand !== "anmarsch");
      if (nah === null) {
        // Warten an der Brüstung der mittleren Nische.
        geheWeg(cmd, s, STAND.x, STAND.z);
        if (p.flicken !== null && !p.flicken.unterDruck) {
          cmd.buttons.interact = true;
        }
        return cmd;
      }
      // Ziel im Graben: direkt hin. Draußen: an die Brüstung vor ihm.
      const imGraben = nah.zustand === "im_graben";
      const zielX = nah.pos.x;
      const wand = standAn(Math.max(0, nah.nische)).z;
      const zielZ = imGraben ? nah.pos.z : Math.min(nah.pos.z, wand);
      geheWeg(cmd, s, zielX, zielZ);
      const fehler = ziele(cmd, s, {
        x: nah.pos.x,
        y: nah.pos.y + 1.0,
        z: nah.pos.z,
      });
      cmd.buttons.sprint = abstand(s, nah) > 6;
      if (abstand(s, nah) < 2.0 && fehler < 0.35) {
        cmd.buttons.nahkampf = true;
      }
      return cmd;
    },
  };
}

/** Gemischt: schießt, bis ein Toter im Graben nah ist, dann der Spaten. */
export function neuerGemischter(): Bot {
  const schuetze = neuerSchuetze();
  const nahkaempfer = neuerNahkaempfer();
  return {
    entscheide(s) {
      const nah = naechster(s);
      const imNahbereich =
        nah !== null && nah.zustand === "im_graben" && abstand(s, nah) < 3.5;
      const cmd = imNahbereich
        ? nahkaempfer.entscheide(s)
        : schuetze.entscheide(s);
      cmd.wechsel = imNahbereich ? "nahkampf" : "langwaffe";
      return cmd;
    },
  };
}

/**
 * HL-79a: Der Bot für die Linie. Wie „gemischt“ (Schütze, im Notfall der
 * Spaten), hält aber die ganze Linie. Sieht im Nebel (Welle 4, die Krise) nur
 * bis `SICHT_NEBEL_M`. Mit `laeuft` wechselt er in der Krise die Nische zu der,
 * an der er etwas hört (Tote nah, Schläge am Segment, Stöße von der Seite) und von der
 * er nichts sieht; ohne `laeuft` bleibt er an seiner Nische (Vergleich).
 * Fehlschüsse: 30 %. Deterministisch (eigener Zufallsstrom je Bot).
 */
const SICHT_KLAR_M = 38;
const SICHT_NEBEL_M = 22;
const FEHLSCHUSS = 0.3;
const STAMM_NISCHE = 2;

function zufallsStrom(saat: number): () => number {
  let z = (saat * 2654435761) >>> 0;
  return () => {
    z = (z + 0x6d2b79f5) >>> 0;
    let t = z;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function nischeVon(x: number): number {
  let best = 0;
  abschnitt.nischen.forEach((n, i) => {
    const b = abschnitt.nischen[best]!;
    if (Math.abs(n.kletterPunkt.x - x) < Math.abs(b.kletterPunkt.x - x)) {
      best = i;
    }
  });
  return best;
}

export function neuerLinienBot(laeuft: boolean): Bot {
  const r = zufallsStrom(79);
  const nah = neuerNahkaempfer();
  let feuerPrev = false;
  let platz = STAMM_NISCHE;
  let wechselZeit = 0;
  let geladenInWelle = 0;
  let vorherMunition = -1;
  let tick = 0;
  let uhr = 0;
  // Stöße, die der Bot gehört hat: Seite (X) und Zeit.
  const stoesse: { x: number; zeit: number }[] = [];
  // Dumpfe Schläge auf ein Segment: Nische (0-basiert) und Zeit.
  const schlaege: { nische: number; zeit: number }[] = [];
  return {
    entscheide(s) {
      tick += 1;
      uhr += DT;
      wechselZeit += DT;
      for (const e of s.ereignisse) {
        if (e.art === "stossBeginn") {
          stoesse.push({ x: e.pos.x, zeit: uhr });
        } else if (e.art === "segmentSchlag") {
          schlaege.push({
            nische: Number(e.segment.replace("nische-", "")) - 1,
            zeit: uhr,
          });
        }
      }
      const cmd = leer();
      const p = s.player;
      if (p.tot) {
        return cmd;
      }
      const krise = s.wave.welle === 4;
      const reichweite = krise ? SICHT_NEBEL_M : SICHT_KLAR_M;
      const auge = { x: p.pos.x, y: p.pos.y + AUGE, z: p.pos.z };
      const leb = lebende(s);
      const sicht = leb.filter(
        (e) =>
          abstand(s, e) <= reichweite &&
          sichtlinie(WELT, auge, {
            x: e.pos.x,
            y: e.pos.y + ZIEL_HOEHE,
            z: e.pos.z,
          }),
      );
      const w = p.weapon;
      const gesamt = w?.kugelnGesamt ?? 0;
      if (vorherMunition >= 0 && gesamt > vorherMunition + 5) {
        geladenInWelle = s.wave.welle;
      }
      vorherMunition = gesamt;
      const drin = leb
        .filter(
          (e) =>
            (e.zustand === "im_graben" && abstand(s, e) < 3.5) ||
            ((e.zustand === "angriff" || e.zustand === "klettern") &&
              abstand(s, e) < 2.4 &&
              (w?.imLauf ?? 0) === 0),
        )
        .sort((a, b) => abstand(s, a) - abstand(s, b));
      if (drin.length > 0) {
        const c = nah.entscheide(s);
        c.wechsel = "nahkampf";
        feuerPrev = false;
        return c;
      }
      cmd.wechsel = "langwaffe";
      if (laeuft && krise) {
        // Wohin kommt etwas, das man von hier nicht sieht, aber hört?
        const gewicht = abschnitt.nischen.map(() => 0);
        const naheHier = sicht.some((e) => abstand(s, e) < 14);
        for (const e of leb) {
          if (e.zustand === "im_graben") {
            continue;
          }
          const i = nischeVon(e.pos.x);
          const vor = Math.max(0, e.pos.z - 26);
          const gehoert =
            abstand(s, e) < 18 ||
            e.zustand === "angriff" ||
            e.zustand === "klettern";
          if (vor < 16 && (sicht.includes(e) || gehoert)) {
            if (i === platz || !sicht.includes(e)) {
              gewicht[i] = (gewicht[i] ?? 0) + 1 / (1 + vor / 6);
            }
          }
        }
        if (krise) {
          for (const t of stoesse) {
            const alt = uhr - t.zeit;
            if (alt > 1 && alt < 45) {
              const i = t.x < -5 ? 0 : t.x > 5 ? gewicht.length - 1 : 1;
              // Nur, wenn man diese Nische von hier aus nicht gut deckt.
              const weit =
                Math.abs(
                  (abschnitt.nischen[i]?.kletterPunkt.x ?? 0) - p.pos.x,
                ) >
                reichweite * 0.8;
              if (weit || i === platz) {
                gewicht[i] = (gewicht[i] ?? 0) + (alt < 8 ? 3 : 1.5);
              }
            }
          }
        }
        for (const sl of schlaege) {
          if (uhr - sl.zeit < 3 && sl.nische >= 0) {
            gewicht[sl.nische] = (gewicht[sl.nische] ?? 0) + 1;
          }
        }
        const hoechst = Math.max(...gewicht);
        const best = gewicht.indexOf(hoechst);
        if (wechselZeit > 4 && !naheHier) {
          if (best !== platz && hoechst > 1.3 * (gewicht[platz] ?? 0) + 0.05) {
            platz = best;
            wechselZeit = 0;
          } else if (
            platz !== STAMM_NISCHE &&
            hoechst === 0 &&
            wechselZeit > 6
          ) {
            platz = STAMM_NISCHE;
            wechselZeit = 0;
          }
        }
      }
      const gefahr = sicht.length > 0 || leb.some((e) => abstand(s, e) < 15);
      if (
        w !== null &&
        (gesamt <= 0 ||
          (!gefahr && gesamt <= 20 && geladenInWelle !== s.wave.welle))
      ) {
        geheWeg(cmd, s, DEPOT.x, DEPOT.z);
        ziele(cmd, s, { x: DEPOT.x, y: p.pos.y + AUGE, z: DEPOT.z });
        if (p.depotInReichweite !== null && tick % 2 === 0) {
          cmd.buttons.interact = true;
        }
        feuerPrev = false;
        return cmd;
      }
      const stand = standAn(platz);
      const dStand = Math.hypot(p.pos.x - stand.x, p.pos.z - stand.z);
      const ganzNah = sicht.some((e) => abstand(s, e) < 8);
      if (dStand > 0.35 && !(ganzNah && dStand < 6)) {
        geheWeg(cmd, s, stand.x, stand.z);
        ziele(cmd, s, { x: stand.x, y: p.pos.y + AUGE, z: 40 });
        cmd.buttons.sprint = dStand > 4;
        feuerPrev = false;
        if (w !== null && w.imLauf === 0 && w.reserve > 0) {
          cmd.buttons.reload = true;
        }
        return cmd;
      }
      const ziel = [...sicht].sort((a, b) => abstand(s, a) - abstand(s, b))[0];
      if (w === null || ziel === undefined) {
        if (p.flicken !== null && !p.flicken.unterDruck) {
          cmd.buttons.interact = true;
        }
        if (w !== null && w.imLauf === 0 && w.reserve > 0) {
          cmd.buttons.reload = true;
        }
        feuerPrev = false;
        return cmd;
      }
      const fehler = ziele(cmd, s, {
        x: ziel.pos.x,
        y: ziel.pos.y + ZIEL_HOEHE,
        z: ziel.pos.z,
      });
      if (w.imLauf === 0 && !w.reloading) {
        if (w.reserve > 0) {
          cmd.buttons.reload = true;
        }
      } else if (fehler < 0.02 && !w.reloading) {
        cmd.buttons.fire = !feuerPrev;
        if (cmd.buttons.fire && r() < FEHLSCHUSS) {
          cmd.look.dx += ((r() < 0.5 ? -1 : 1) * 0.12) / PIXEL_RAD;
        }
      }
      feuerPrev = cmd.buttons.fire;
      return cmd;
    },
  };
}

/**
 * Die Runde des Läufers (HL-68): der westliche Rundweg über Durchgänge, vordere
 * Nischen und den hinteren Graben, an der Munitionskiste vorbei. Fehlen die
 * hinteren Knoten, pendelt er im vorderen Graben.
 */
const RUNDE = [
  "rl-b",
  "rl-b-w",
  "rl-b-w0",
  "rl-2",
  "rl-a-o0",
  "rl-a-o",
  "rl-a",
  "rl-a-w",
  "rl-a-w0",
  "rl-1",
  "va-0",
  "va-n",
  "va",
  "h-1",
  "h-1m",
  "h-2",
  "h-3",
  "h-4",
  "h-5",
  "h-6",
  "vb",
].flatMap((id) => NETZ.knoten.filter((k) => k.id === id).map((k) => k.pos));
/** Auf so weit (m) dreht er sich im Laufen um und schießt. */
const LAEUFER_SCHUSS_M = 16;
/** So nah vor ihm: Er kehrt um und läuft die Runde andersherum. */
const LAEUFER_KEHRT_M = 6;
const LAEUFER_NACHFUELLEN = 10;

/**
 * Läufer (HL-68): läuft ununterbrochen im Kreis, dreht sich dabei nach den
 * Verfolgern um und schießt. Versperrt ihm einer den Weg, kehrt er um. Prüft, ob
 * das Im-Kreis-Laufen ein sicherer Trick ist.
 */
export function neuerLaeufer(): Bot {
  let ziel = 0;
  let richtung = 1;
  let gekehrt = 0;
  let feuerPrev = false;
  const n = RUNDE.length;
  const istKreis = NETZ.knoten.some((k) => k.id === "vb");
  return {
    entscheide(s) {
      const cmd = leer();
      const p = s.player;
      if (p.tot) return cmd;
      gekehrt = Math.max(0, gekehrt - DT);
      const weiter = (): void => {
        if (!istKreis && (ziel + richtung < 0 || ziel + richtung >= n)) {
          richtung = -richtung;
        }
        ziel = (ziel + richtung + n) % n;
      };
      let w = RUNDE[ziel]!;
      if (Math.hypot(w.x - p.pos.x, w.z - p.pos.z) < 0.7) {
        weiter();
        w = RUNDE[ziel]!;
      }
      const sieht = (e: EnemyView): boolean =>
        sichtlinie(
          WELT,
          { x: p.pos.x, y: p.pos.y + AUGE, z: p.pos.z },
          { x: e.pos.x, y: e.pos.y + ZIEL_HOEHE, z: e.pos.z },
        );
      const voraus = (e: EnemyView): boolean =>
        (e.pos.x - p.pos.x) * (w.x - p.pos.x) +
          (e.pos.z - p.pos.z) * (w.z - p.pos.z) >
        0;
      const nah = naechster(s, (e) =>
        e.zustand === "im_graben" || e.zustand === "angriff"
          ? abstand(s, e) < LAEUFER_SCHUSS_M && sieht(e)
          : false,
      );
      if (
        nah !== null &&
        gekehrt === 0 &&
        abstand(s, nah) < LAEUFER_KEHRT_M &&
        voraus(nah)
      ) {
        richtung = -richtung;
        gekehrt = 2;
        weiter();
        w = RUNDE[ziel]!;
      }
      geheWeg(cmd, s, w.x, w.z);
      const waffe = p.weapon;
      if (
        waffe !== null &&
        waffe.kugelnGesamt <= LAEUFER_NACHFUELLEN &&
        p.depotInReichweite !== null
      ) {
        cmd.buttons.interact = true;
      }
      if (waffe !== null && nah !== null && waffe.imLauf > 0) {
        const fehler = ziele(cmd, s, {
          x: nah.pos.x,
          y: nah.pos.y + ZIEL_HOEHE,
          z: nah.pos.z,
        });
        cmd.buttons.fire = fehler < 0.03 && !waffe.reloading && !feuerPrev;
      } else {
        ziele(cmd, s, { x: w.x, y: p.pos.y + AUGE, z: w.z });
        if (
          waffe !== null &&
          waffe.imLauf === 0 &&
          waffe.reserve > 0 &&
          !waffe.reloading
        ) {
          cmd.buttons.reload = true;
        }
      }
      // Wer ihm den Weg versperrt und schon zuschlägt, bekommt den Spaten; ist
      // einer dicht dran, rennt er, solange die Ausdauer reicht.
      const dran = nah !== null ? abstand(s, nah) : Infinity;
      const spaten = nah !== null && dran < 2.1 && voraus(nah);
      cmd.wechsel = spaten ? "nahkampf" : "langwaffe";
      if (spaten) {
        cmd.buttons.fire = false;
        cmd.buttons.nahkampf = true;
      } else if (dran < 4) {
        cmd.buttons.sprint = true;
        cmd.buttons.fire = false;
        ziele(cmd, s, { x: w.x, y: p.pos.y + AUGE, z: w.z });
      }
      feuerPrev = cmd.buttons.fire;
      return cmd;
    },
  };
}

export const PROFILE: readonly Profil[] = [
  {
    id: "schuetze",
    name: "Vorsichtiger Schütze",
    waffen: "start",
    neuerBot: neuerSchuetze,
  },
  {
    id: "nahkaempfer",
    name: "Aggressiver Nahkämpfer",
    waffen: "nur-nahkampf",
    neuerBot: neuerNahkaempfer,
  },
  {
    id: "gemischt",
    name: "Gemischt",
    waffen: "start",
    optional: true,
    neuerBot: neuerGemischter,
  },
  {
    id: "laeufer",
    name: "Läufer im Kreis",
    waffen: "start",
    optional: true,
    neuerBot: neuerLaeufer,
  },
  {
    id: "linie-laeuft",
    name: "Linie halten, läuft zum Geräusch (HL-79a)",
    waffen: "start",
    optional: true,
    neuerBot: () => neuerLinienBot(true),
  },
  {
    id: "linie-steht",
    name: "Linie halten, bleibt stehen (HL-79a)",
    waffen: "start",
    optional: true,
    neuerBot: () => neuerLinienBot(false),
  },
];

export interface EinsatzErgebnis {
  saat: number;
  /** Etappe, in der der Einsatz endete (Tod) bzw. die letzte gespielte. */
  letzteEtappe: number;
  gefallen: boolean;
  /** Tiefste gehaltene Etappe. */
  gehalten: number;
  einsatzSold: number;
  /** Kugeln gesamt beim Ende; `null` ohne Schusswaffe. */
  muniUebrig: number | null;
  /** Anteil der Schusswaffe leer geschossen (Reserve und Magazin 0 irgendwann). */
  leerGeschossen: boolean;
  /** Gegnertyp, der beim Tod am nächsten stand; `null` ohne Tod. */
  todesursache: string | null;
  /** In welcher Etappe der Mann fiel (0 = nie). */
  gefallenInEtappe: number;
  /** Sim-Sekunden. */
  dauerS: number;
  /** Abbruch durch Zeitgrenze. */
  zeitAbbruch: boolean;
}

export interface LaufOptionen {
  maxEtappen: number;
  /** HL-71: andere Langwaffe als das M98 (Def-Id, `--waffe`). */
  langwaffe?: string | undefined;
}

/** Spielt einen Einsatz mit Saat `saat` bis Tod, Etappen-Grenze oder Zeitgrenze. */
export function spieleEinsatz(
  profil: Profil,
  saat: number,
  opt: LaufOptionen,
): EinsatzErgebnis {
  const f = neuerFortschritt();
  const ausruestung = { ...f.ausruestung };
  if (opt.langwaffe !== undefined) {
    if (!PLATZ_IDS.langwaffe.includes(opt.langwaffe)) {
      throw new Error(`Unbekannte Langwaffe: ${opt.langwaffe}`);
    }
    ausruestung.langwaffe = { art: "gekauft", id: opt.langwaffe };
  }
  const o = simOptionen(kampfwerte(f, ausruestung));
  const sim: Sim = createSim(saat, sektorGreybox, {
    waves: true,
    ...o,
    weapon: profil.waffen === "nur-nahkampf" ? null : o.weapon,
    abschnitt,
  });
  const bot = profil.neuerBot();
  let leerGeschossen = false;
  let todesursache: string | null = null;
  let gefallenInEtappe = 0;
  let zeitAbbruch = false;
  const maxTicks = Math.round(MAX_SEKUNDEN / DT);
  let letzterNah: string | null = null;
  let ticks = 0;
  for (; ticks < maxTicks; ticks += 1) {
    const s = sim.getState();
    const phase = s.einsatz.phase;
    if (phase === "gefallen") {
      gefallenInEtappe = s.einsatz.etappe;
      todesursache = letzterNah ?? "unbekannt";
      break;
    }
    if (phase === "stopp") {
      if (s.einsatz.etappe >= opt.maxEtappen) {
        break;
      }
      sim.vorruecken();
    }
    const w = s.player.weapon;
    if (w !== null && w.kugelnGesamt === 0) {
      leerGeschossen = true;
    }
    const nah = naechster(s);
    if (nah !== null && !s.player.tot) {
      letzterNah = nah.defId;
    }
    sim.tick(bot.entscheide(s), DT);
  }
  if (ticks >= maxTicks) {
    zeitAbbruch = true;
  }
  const s = sim.getState();
  const gefallen = s.einsatz.phase === "gefallen";
  // Das Sim-Ende kann im selben Tick liegen: nachtragen.
  const stand = gefallen ? sim.heimkehren() : null;
  return {
    saat,
    letzteEtappe: s.einsatz.etappe,
    gefallen,
    gehalten: s.einsatz.gehalten,
    einsatzSold: stand?.einsatzSold ?? s.einsatz.einsatzSold,
    muniUebrig: s.player.weapon?.kugelnGesamt ?? null,
    leerGeschossen,
    todesursache: gefallen ? (todesursache ?? "unbekannt") : null,
    gefallenInEtappe,
    dauerS: Math.round(ticks * DT * 10) / 10,
    zeitAbbruch,
  };
}

export interface ProfilAuswertung {
  profil: ProfilId;
  name: string;
  einsaetze: number;
  /** Überlebensrate je Etappe: Anteil derer, die die Etappe hielten, von denen, die sie begannen. */
  ueberlebenJeEtappe: { etappe: number; begonnen: number; rate: number }[];
  soldDurchschnitt: number;
  /** Ø Kugeln übrig; `null` ohne Schusswaffe. */
  muniUebrigDurchschnitt: number | null;
  /** Anteil Einsätze, in denen alles verschossen wurde; `null` ohne Schusswaffe. */
  leerGeschossenAnteil: number | null;
  /** Häufigste Todesursache (Gegnertyp) und Anzahl; `null` ohne Tote. */
  haeufigsteTodesursache: { gegner: string; anzahl: number } | null;
  gehalteneEtappenDurchschnitt: number;
}

function schnitt(zahlen: readonly number[]): number {
  return zahlen.length === 0
    ? 0
    : zahlen.reduce((a, b) => a + b, 0) / zahlen.length;
}

function runde(x: number, stellen = 2): number {
  const f = 10 ** stellen;
  return Math.round(x * f) / f;
}

export function wertAus(
  profil: Profil,
  ergebnisse: readonly EinsatzErgebnis[],
): ProfilAuswertung {
  const maxE = Math.max(1, ...ergebnisse.map((e) => e.letzteEtappe));
  const jeEtappe: ProfilAuswertung["ueberlebenJeEtappe"] = [];
  for (let n = 1; n <= maxE; n += 1) {
    const begonnen = ergebnisse.filter((e) => e.letzteEtappe >= n).length;
    if (begonnen === 0) {
      continue;
    }
    const gefallenHier = ergebnisse.filter(
      (e) => e.gefallen && e.gefallenInEtappe === n,
    ).length;
    jeEtappe.push({
      etappe: n,
      begonnen,
      rate: runde((begonnen - gefallenHier) / begonnen, 4),
    });
  }
  const ursachen = new Map<string, number>();
  for (const e of ergebnisse) {
    if (e.todesursache !== null) {
      ursachen.set(e.todesursache, (ursachen.get(e.todesursache) ?? 0) + 1);
    }
  }
  const top = [...ursachen.entries()].sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
  )[0];
  const muni = ergebnisse
    .map((e) => e.muniUebrig)
    .filter((m): m is number => m !== null);
  return {
    profil: profil.id,
    name: profil.name,
    einsaetze: ergebnisse.length,
    ueberlebenJeEtappe: jeEtappe,
    soldDurchschnitt: runde(schnitt(ergebnisse.map((e) => e.einsatzSold))),
    muniUebrigDurchschnitt: muni.length === 0 ? null : runde(schnitt(muni)),
    leerGeschossenAnteil:
      profil.waffen === "nur-nahkampf"
        ? null
        : runde(
            ergebnisse.filter((e) => e.leerGeschossen).length /
              Math.max(1, ergebnisse.length),
            4,
          ),
    haeufigsteTodesursache:
      top === undefined ? null : { gegner: top[0], anzahl: top[1] },
    gehalteneEtappenDurchschnitt: runde(
      schnitt(ergebnisse.map((e) => e.gehalten)),
    ),
  };
}

/** Spielt `anzahl` Einsätze mit den Saaten 1..anzahl. */
export function spieleProfil(
  profil: Profil,
  anzahl: number,
  opt: LaufOptionen,
): ProfilAuswertung {
  const ergebnisse: EinsatzErgebnis[] = [];
  for (let saat = 1; saat <= anzahl; saat += 1) {
    ergebnisse.push(spieleEinsatz(profil, saat, opt));
  }
  return wertAus(profil, ergebnisse);
}

const zahl = (x: number, st = 1): string => x.toFixed(st).replace(".", ",");
const prozent = (x: number): string => `${zahl(x * 100, 0)} %`;

/** Konsolen-Tabelle (Markdown-artig). */
export function tabelle(auswertungen: readonly ProfilAuswertung[]): string {
  const zeilen: string[] = [];
  for (const a of auswertungen) {
    zeilen.push(`\n${a.name} (${a.einsaetze} Einsätze)`);
    zeilen.push("| Etappe | begonnen | überlebt |");
    zeilen.push("| ------ | -------- | -------- |");
    for (const e of a.ueberlebenJeEtappe) {
      zeilen.push(`| ${e.etappe} | ${e.begonnen} | ${prozent(e.rate)} |`);
    }
    zeilen.push(
      `Ø Sold je Einsatz: ${zahl(a.soldDurchschnitt)} · Ø gehaltene Etappen: ${zahl(a.gehalteneEtappenDurchschnitt)}`,
    );
    zeilen.push(
      a.muniUebrigDurchschnitt === null
        ? "Munition: – (ohne Schusswaffe)"
        : `Ø Munition übrig: ${zahl(a.muniUebrigDurchschnitt)} · leer geschossen in ${prozent(a.leerGeschossenAnteil ?? 0)} der Einsätze`,
    );
    zeilen.push(
      a.haeufigsteTodesursache === null
        ? "Häufigste Todesursache: – (kein Tod)"
        : `Häufigste Todesursache: ${a.haeufigsteTodesursache.gegner} (${a.haeufigsteTodesursache.anzahl}×)`,
    );
  }
  return zeilen.join("\n");
}
