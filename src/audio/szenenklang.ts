import { inZone } from "../sim/stellung";
// HL-47: nur beobachtbare Zustandswechsel und zurückgelegte Strecke. Keine
// Änderung an der Sim, keine vermuteten Angriffs- oder Aufprallzeitpunkte.
import type { SimState } from "../sim";
import type { DateiGruppe } from "./dateien";

type Punkt = { x: number; z: number };
export interface Szenenklang {
  gruppe: DateiGruppe;
  pegel: number;
  pos?: Punkt;
  /** Nur diesen Teil der Datei spielen, in s. */
  ausschnitt?: { ab: number; dauer: number };
}
const dist = (a: Punkt, b: Punkt) => Math.hypot(a.x - b.x, a.z - b.z);
const NAH_M = 18;

// Schrittweite in m: zügig und bewusst selten (Rückmeldung 22.12.2026), im
// Sprint dichter als beim Gehen, Schleichen kleinschrittig und sehr leise.
const SCHRITT_M = { schleichen: 1.05, gehen: 1.85, sprint: 2.4 } as const;
/** Ab diesem Tempo klingt es nach Sprint (zwischen Gehen und Sprint). */
const SPRINT_AB_M_S = 5.3;
const SCHRITT_PEGEL = {
  schleichen: 0.035,
  gehen: 0.11,
  sprint: 0.135,
} as const;
/** Mindestabstand 18 Sim-Ticks (0,3 s bei 60 Hz): nichts stapeln. */
const SCHRITT_MIN_TICKS = 18;

// Die Aufnahme „luft-anhalten“: Einatmen, Stille, ab 1,0 s Ausatmen. Beim
// ruhigen Zielen (HL-65) hält man sie, solange die Ausdauer reicht; deshalb
// kommt das Ausatmen getrennt am Ende. Lief die Ausdauer leer, hört man
// stattdessen das Keuchen („spieler-atmen“).
const EINATMEN = { ab: 0, dauer: 0.7 };
const AUSATMEN = { ab: 0.95, dauer: 1.3 };
/** Kürzer angetippt (0,5 s): kein Ausatmen hinterher. */
const AUSATMEN_AB_TICKS = 30;

export function erzeugeSzenenklang(zufall = Math.random) {
  const drahtAb = new Map<number, number>();
  let vorher: Readonly<SimState> | null = null;
  let spielerWeg = 0;
  let luftSeit: number | null = null;
  // Streuung ±14 %, damit die Schritte nicht wie ein Metronom kommen.
  const schrittweite = () => 0.86 + zufall() * 0.28;
  let spielerSchritt = schrittweite();
  let letzterSchritt = -Infinity;
  const gegnerSchritt = new Map<number, number>();
  const gegnerWeg = new Map<number, number>();
  function zuruecksetzen() {
    drahtAb.clear();
    vorher = null;
    spielerWeg = 0;
    gegnerWeg.clear();
    gegnerSchritt.clear();
    spielerSchritt = schrittweite();
    letzterSchritt = -Infinity;
    luftSeit = null;
  }

  return {
    zuruecksetzen,
    abgleichen(state: Readonly<SimState>): Szenenklang[] {
      const alt = vorher;
      vorher = state;
      if (!alt || state.tick < alt.tick || state.tick - alt.tick > 30) {
        drahtAb.clear();
        spielerWeg = 0;
        gegnerWeg.clear();
        gegnerSchritt.clear();
        spielerSchritt = schrittweite();
        letzterSchritt = -Infinity;
        luftSeit = null;
        return [];
      }
      if (state.tick === alt.tick) return [];
      const aus: Szenenklang[] = [];
      const s = state.player;
      const p = alt.player;
      const weg = dist(s.pos, p.pos);
      if (s.onGround && weg < 2) {
        const gang = s.schleicht
          ? "schleichen"
          : (weg * 60) / (state.tick - alt.tick) >= SPRINT_AB_M_S
            ? "sprint"
            : "gehen";
        const schwelle = SCHRITT_M[gang] * spielerSchritt;
        spielerWeg = Math.min(spielerWeg + weg, schwelle * 1.2);
        if (
          weg > 0 &&
          spielerWeg >= schwelle &&
          state.tick - letzterSchritt >= SCHRITT_MIN_TICKS
        ) {
          letzterSchritt = state.tick;
          spielerWeg %= schwelle;
          spielerSchritt = schrittweite();
          aus.push({
            gruppe: "spieler-schritte",
            pegel: SCHRITT_PEGEL[gang] * (0.85 + zufall() * 0.3),
          });
        }
      } else spielerWeg = 0;
      if (s.hp < p.hp) aus.push({ gruppe: "spieler-getroffen", pegel: 0.5 });
      if (s.ausdauer.erschoepft && !p.ausdauer.erschoepft)
        aus.push({ gruppe: "spieler-atmen", pegel: 0.32 });
      if (s.luftAnhalten && !p.luftAnhalten) {
        luftSeit = state.tick;
        aus.push({
          gruppe: "luft-anhalten",
          pegel: 0.9,
          ausschnitt: EINATMEN,
        });
      } else if (!s.luftAnhalten && luftSeit !== null) {
        if (
          !s.ausdauer.erschoepft &&
          state.tick - luftSeit >= AUSATMEN_AB_TICKS
        )
          aus.push({
            gruppe: "luft-anhalten",
            pegel: 0.25,
            ausschnitt: AUSATMEN,
          });
        luftSeit = null;
      }

      state.stellung.drahtZonen.forEach((zone, i) => {
        const gegner = state.enemies.find(
          (e) => e.zustand !== "tot" && !e.drinnen && inZone(zone, e.pos),
        );
        if (!gegner) drahtAb.delete(i);
        else if (state.tick >= (drahtAb.get(i) ?? 0)) {
          aus.push({
            gruppe: "stacheldraht",
            pegel: 0.46,
            pos: gegner.pos,
            ausschnitt: { ab: 0, dauer: 0.95 },
          });
          drahtAb.set(i, state.tick + 60);
        }
      });
      const altGegner = new Map(alt.enemies.map((e) => [e.id, e]));
      const nahe = state.enemies
        .filter((e) => e.zustand !== "tot" && dist(s.pos, e.pos) <= NAH_M)
        .sort((a, b) => dist(s.pos, a.pos) - dist(s.pos, b.pos))
        .slice(0, 4);
      const ids = new Set(nahe.map((e) => e.id));
      for (const id of gegnerWeg.keys())
        if (!ids.has(id)) {
          gegnerWeg.delete(id);
          gegnerSchritt.delete(id);
        }
      for (const e of nahe) {
        const a = altGegner.get(e.id);
        if (!a || a.zustand === "tot") continue;
        const pegel = 0.42 / (1 + dist(s.pos, e.pos) / 7);

        if (e.zustand === "klettern" && a.zustand !== "klettern")
          aus.push({ gruppe: "tote-klettern", pegel, pos: e.pos });
        if (e.zustand === "angriff" && a.zustand !== "angriff")
          aus.push({ gruppe: "tote-angriff", pegel, pos: e.pos });
        const w = dist(e.pos, a.pos);
        if (w >= 2 || e.zustand === "klettern" || e.kriecht) {
          gegnerWeg.delete(e.id);
          gegnerSchritt.delete(e.id);
          continue;
        }
        const summe = (gegnerWeg.get(e.id) ?? 0) + w;
        const schwelle = gegnerSchritt.get(e.id) ?? 1.1 + zufall() * 0.5;
        gegnerWeg.set(e.id, summe % schwelle);
        gegnerSchritt.set(
          e.id,
          summe >= schwelle ? 1.1 + zufall() * 0.5 : schwelle,
        );
        if (summe >= schwelle)
          aus.push({
            gruppe: "tote-schritte",
            pegel: pegel * (0.22 + zufall() * 0.06),
            pos: e.pos,
          });
      }
      return aus.slice(0, 8);
    },
  };
}
