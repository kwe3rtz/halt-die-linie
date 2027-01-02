// Nur, was ein Mensch im HUD sehen oder als Richtung hören könnte.
// Keine Gegnerlisten und keine Weltkoordinaten der Toten.
import { panFuerPeilung, relPeilung } from "../audio";
import type { SimEreignis, SimState } from "../sim";

export interface SichtGeraeusch {
  art: string;
  richtung: string;
}

export interface ZugSicht {
  tot: boolean;
  hp: number;
  maxHp: number;
  ausdauer: number;
  erschoepft: boolean;
  waffe: string | null;
  imLauf: number | null;
  reserve: number | null;
  nachladen: boolean;
  zielen: number;
  welle: number;
  etappe: number;
  phase: string;
  einsatzPhase: string;
  eHinweis: string | null;
  geraeusche: SichtGeraeusch[];
  tonSelbstGehoert: false;
  hinweisTon: string;
}

function richtungWort(rel: number): string {
  const pan = panFuerPeilung(rel);
  const vorn = Math.cos(rel) >= 0;
  if (Math.abs(pan) < 0.35) return vorn ? "vorn" : "hinten";
  if (pan > 0) return vorn ? "vorn rechts" : "hinten rechts";
  return vorn ? "vorn links" : "hinten links";
}

function eventRichtung(
  state: Readonly<SimState>,
  pos: { x: number; z: number } | undefined,
): string {
  if (!pos) return "unbekannt";
  return richtungWort(relPeilung(state.player.pos, state.player.yaw, pos));
}

export function sichtAus(
  state: Readonly<SimState>,
  ereignisse: readonly SimEreignis[],
): ZugSicht {
  const w = state.player.weapon;
  const geraeusche: SichtGeraeusch[] = [];
  for (const e of ereignisse) {
    if (e.art === "schuss") {
      geraeusche.push({ art: "eigener Schuss", richtung: "bei mir" });
    } else if (e.art === "stossBeginn") {
      geraeusche.push({
        art: "Stoß beginnt",
        richtung: eventRichtung(state, e.pos),
      });
    } else if (e.art === "segmentSchlag") {
      geraeusche.push({
        art: "Schlag gegen die Brustwehr",
        richtung: eventRichtung(state, e.pos),
      });
    } else if (e.art === "einschlag") {
      geraeusche.push({
        art: "Einschlag",
        richtung: eventRichtung(state, e.pos),
      });
    } else if (e.art === "welleStart") {
      geraeusche.push({ art: "Welle beginnt", richtung: "unklar" });
    } else if (e.art === "leer") {
      geraeusche.push({ art: "Waffe leer", richtung: "bei mir" });
    }
  }

  // Nächstes Laufgeräusch, nur Richtung: so würde der Ton räumlich liegen.
  let naechste: { dist: number; rel: number } | null = null;
  for (const g of state.enemies) {
    if (g.zustand === "tot") continue;
    const dist = Math.hypot(
      g.pos.x - state.player.pos.x,
      g.pos.z - state.player.pos.z,
    );
    if (dist > 18) continue;
    const rel = relPeilung(state.player.pos, state.player.yaw, g.pos);
    if (!naechste || dist < naechste.dist) naechste = { dist, rel };
  }
  if (naechste) {
    geraeusche.push({
      art: "nahe Bewegung",
      richtung: richtungWort(naechste.rel),
    });
  }

  let eHinweis: string | null = null;
  if (state.player.depotInReichweite) eHinweis = "Munition holen mit E";
  else if (state.player.magazinInReichweite)
    eHinweis = "Magazin aufheben mit E";
  else if (state.player.flicken) eHinweis = "Flicken mit E";
  else if (state.player.pluendern) eHinweis = "Plündern mit E";

  return {
    tot: state.player.tot,
    hp: state.player.hp,
    maxHp: state.player.maxHp,
    ausdauer: state.player.ausdauer.anteil,
    erschoepft: state.player.ausdauer.erschoepft,
    waffe: w?.defId ?? null,
    imLauf: w?.imLauf ?? null,
    reserve: w?.reserve ?? null,
    nachladen: w?.reloading ?? false,
    zielen: state.player.zielen,
    welle: state.wave.welle,
    etappe: state.wave.etappe,
    phase: state.wave.phase,
    einsatzPhase: state.einsatz.phase,
    eHinweis,
    geraeusche,
    tonSelbstGehoert: false,
    hinweisTon:
      "Töne kann ich nicht hören. Richtungen sind aus denselben Ortsdaten abgeleitet, die das Spiel für Stereo nutzt.",
  };
}
