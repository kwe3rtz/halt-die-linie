// HL-47: nur beobachtbare Zustandswechsel und zurückgelegte Strecke. Keine
// Änderung an der Sim, keine vermuteten Angriffs- oder Aufprallzeitpunkte.
import type { SimState } from "../sim";
import type { DateiGruppe } from "./dateien";

type Punkt = { x: number; z: number };
export interface Szenenklang {
  gruppe: DateiGruppe;
  pegel: number;
  pos?: Punkt;
}
const dist = (a: Punkt, b: Punkt) => Math.hypot(a.x - b.x, a.z - b.z);
const NAH_M = 18;

export function erzeugeSzenenklang(zufall = Math.random) {
  let vorher: Readonly<SimState> | null = null;
  let spielerWeg = 0;
  const schrittweite = () => 0.9 + zufall() * 0.3;
  let spielerSchritt = schrittweite();
  let letzterSchritt = -Infinity;
  const gegnerSchritt = new Map<number, number>();
  const gegnerWeg = new Map<number, number>();
  function zuruecksetzen() {
    vorher = null;
    spielerWeg = 0;
    gegnerWeg.clear();
    gegnerSchritt.clear();
    spielerSchritt = schrittweite();
    letzterSchritt = -Infinity;
  }

  return {
    zuruecksetzen,
    abgleichen(state: Readonly<SimState>): Szenenklang[] {
      const alt = vorher;
      vorher = state;
      if (!alt || state.tick < alt.tick || state.tick - alt.tick > 30) {
        spielerWeg = 0;
        gegnerWeg.clear();
        gegnerSchritt.clear();
        spielerSchritt = schrittweite();
        letzterSchritt = -Infinity;
        return [];
      }
      if (state.tick === alt.tick) return [];
      const aus: Szenenklang[] = [];
      const s = state.player;
      const p = alt.player;
      const weg = dist(s.pos, p.pos);
      if (s.onGround && weg < 2) {
        spielerWeg = Math.min(spielerWeg + weg, spielerSchritt * 1.2);
        // Schritte bei schnellen Bewegungen nicht übereinander stapeln
        // (18 Sim-Ticks = 0,3 s bei 60 Hz).
        if (
          weg > 0 &&
          spielerWeg >= spielerSchritt &&
          state.tick - letzterSchritt >= 18
        ) {
          letzterSchritt = state.tick;
          spielerWeg %= spielerSchritt;
          spielerSchritt = schrittweite();
          aus.push({
            gruppe: "spieler-schritte",
            pegel: (s.schleicht ? 0.035 : 0.135) * (0.85 + zufall() * 0.3),
          });
        }
      } else spielerWeg = 0;
      if (s.hp < p.hp) aus.push({ gruppe: "spieler-getroffen", pegel: 0.5 });
      if (s.ausdauer.erschoepft && !p.ausdauer.erschoepft)
        aus.push({ gruppe: "spieler-atmen", pegel: 0.32 });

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
        if (e.ki === "jagen" && a.ki !== "jagen")
          aus.push({ gruppe: "tote-schrei", pegel, pos: e.pos });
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
