// Zug-Modus: übersetzt einfache Befehle in InputCommand-Folgen.
// Keine Spielregeln, nur dieselben Eingaben wie Maus und Tastatur.
import type { InputCommand, Wechsel } from "../sim";

const LOOK_SENSITIVITY = 0.0022;
const DT = 1 / 60;
export const MAX_ZUG_S = 2;

export interface ZugBefehl {
  art:
    | "drehen"
    | "zielen"
    | "schiessen"
    | "nachladen"
    | "laufen"
    | "sprinten"
    | "waffe"
    | "benutzen"
    | "warten";
  gierenGrad?: number;
  nickenGrad?: number;
  an?: boolean;
  vor?: number;
  rechts?: number;
  hand?: Wechsel;
  sekunden?: number;
}

export function leeresKommando(): InputCommand {
  return {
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
    wechsel: null,
  };
}

function lookPixel(grad: number): number {
  return (grad * Math.PI) / 180 / LOOK_SENSITIVITY;
}

export function dauerSekunden(befehl: ZugBefehl): number {
  const gewuenscht = befehl.sekunden ?? standardDauer(befehl);
  return Math.max(DT, Math.min(MAX_ZUG_S, gewuenscht));
}

function standardDauer(befehl: ZugBefehl): number {
  switch (befehl.art) {
    case "drehen":
      return 0.25;
    case "schiessen":
      return 0.4;
    case "zielen":
    case "waffe":
    case "benutzen":
      return 0.3;
    case "nachladen":
      return 2;
    default:
      return 1;
  }
}

/** Ein Kommando je Sim-Tick. Look nur im ersten Tick, Schuss als Flanke. */
export function kommandoFuerTick(
  befehl: ZugBefehl,
  tick: number,
  zielenGehalten: boolean,
): InputCommand {
  const cmd = leeresKommando();
  cmd.buttons.aim = zielenGehalten;
  if (befehl.art === "drehen" && tick === 0) {
    cmd.look.dx = lookPixel(befehl.gierenGrad ?? 0);
    cmd.look.dy = lookPixel(-(befehl.nickenGrad ?? 0));
  }
  if (befehl.art === "zielen") {
    cmd.buttons.aim = befehl.an ?? true;
  }
  if (befehl.art === "schiessen" && tick === 0) {
    cmd.buttons.fire = true;
  }
  if (befehl.art === "nachladen") {
    cmd.buttons.reload = true;
  }
  if (befehl.art === "laufen" || befehl.art === "sprinten") {
    cmd.move.x = clamp(befehl.rechts ?? 0);
    cmd.move.y = clamp(befehl.vor ?? 1);
    cmd.buttons.sprint = befehl.art === "sprinten";
  }
  if (befehl.art === "waffe" && tick === 0) {
    cmd.wechsel = befehl.hand ?? "langwaffe";
  }
  if (befehl.art === "benutzen") {
    cmd.buttons.interact = true;
  }
  return cmd;
}

function clamp(n: number): number {
  return Math.max(-1, Math.min(1, n));
}

/** Zahl aus dem Befehl; Unsinn wird abgelehnt, sonst zerstört NaN die Sicht. */
function zahl(text: string | undefined, standard: number): number {
  const n = text === undefined ? standard : Number(text);
  if (!Number.isFinite(n)) throw new Error(`Keine Zahl: „${text}“`);
  return n;
}

const RICHTUNGEN = ["vor", "zurueck", "links", "rechts"];

/** Unbekannte Befehle werfen einen Fehler, statt still zu warten. */
export function parseBefehl(roh: string): ZugBefehl {
  const teile = roh
    .trim()
    .toLowerCase()
    .replaceAll("ß", "ss")
    .replaceAll("ü", "ue")
    .split(/\s+/);
  const art = teile[0] ?? "";
  if (art === "drehen") {
    return {
      art: "drehen",
      gierenGrad: zahl(teile[1], 0),
      nickenGrad: zahl(teile[2], 0),
    };
  }
  if (art === "zielen") {
    return { art: "zielen", an: teile[1] !== "aus" };
  }
  if (art === "schiessen") return { art: "schiessen" };
  if (art === "nachladen") return { art: "nachladen" };
  if (art === "laufen" || art === "sprinten") {
    const dir = teile[1] ?? "vor";
    if (!RICHTUNGEN.includes(dir))
      throw new Error(`Unbekannte Richtung: „${dir}“`);
    const vor = dir === "zurueck" ? -1 : dir === "vor" ? 1 : 0;
    const rechts = dir === "rechts" ? 1 : dir === "links" ? -1 : 0;
    return { art, vor, rechts };
  }
  if (art === "waffe") {
    const n = teile[1] ?? "1";
    if (!["1", "2", "3"].includes(n))
      throw new Error(`Unbekannter Waffenplatz: „${n}“`);
    const hand: Wechsel =
      n === "2" ? "nebenwaffe" : n === "3" ? "nahkampf" : "langwaffe";
    return { art: "waffe", hand };
  }
  if (art === "e" || art === "benutzen") return { art: "benutzen" };
  if (art === "warten") return { art, sekunden: zahl(teile[1], 1) };
  throw new Error(`Unbekannter Befehl: „${roh}“`);
}
