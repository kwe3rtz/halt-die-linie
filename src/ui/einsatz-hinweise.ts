// Hinweise beim ersten Einsatz (HL-63): einer nach dem anderen, passend zur
// Lage. Liest nur `SimState` und Ereignisse und zählt die Zeit in Sim-Ticks –
// so steht sie auch in der Pause. Kein DOM; die Anzeige macht das HUD.
import {
  EINSATZ_HINWEISE,
  HINWEIS_IDS,
  type HinweisId,
  type TastenText,
} from "../input/steuerung";
import type { SimEreignis, SimState } from "../sim";

/** So lange steht ein Hinweis höchstens. */
export const HINWEIS_DAUER_S = 8;
/** Luft zwischen zwei Hinweisen. */
export const HINWEIS_PAUSE_S = 1;
/** So lange muss man laufen, bis „Laufen“ als verstanden gilt. */
const LAUFEN_S = 0.6;
const LAUFEN_TEMPO = 0.5;
/** Ab diesem Abstand (m) lohnt der Hinweis auf den Nahkampf. */
const NAH_M = 4;

const TICKS_JE_S = 60;

export interface EinsatzHinweise {
  /**
   * Je Frame im Einsatz. `tick` ist der laufende Zähler des Loops (steht in
   * der Pause, läuft über Einsätze hinweg weiter).
   */
  update(
    state: Readonly<SimState>,
    ereignisse: readonly SimEreignis[],
    tick: number,
  ): readonly TastenText[] | null;
  /** „Hinweise erneut zeigen“: alles gilt wieder als neu. */
  zuruecksetzen(): void;
}

export function createEinsatzHinweise(t: {
  erledigt: readonly HinweisId[];
  /** Nach jeder Änderung mit allen erledigten Hinweisen. */
  merken(erledigt: readonly HinweisId[]): void;
}): EinsatzHinweise {
  const erledigt = new Set<HinweisId>(t.erledigt);
  let aktiv: HinweisId | null = null;
  let aktivSeit = 0;
  let freiAb = 0;
  let laufTicks = 0;
  let letzterTick: number | null = null;

  const hake = (id: HinweisId, tick: number): void => {
    if (aktiv === id) {
      aktiv = null;
      freiAb = tick + HINWEIS_PAUSE_S * TICKS_JE_S;
    }
    if (erledigt.has(id)) return;
    erledigt.add(id);
    t.merken(HINWEIS_IDS.filter((x) => erledigt.has(x)));
  };

  const passt = (id: HinweisId, s: Readonly<SimState>): boolean => {
    const p = s.player;
    const lebende = s.enemies.filter((e) => e.zustand !== "tot");
    switch (id) {
      case "bewegen":
        return true;
      case "schiessen":
        return p.weapon !== null && p.weapon.imLauf > 0 && lebende.length > 0;
      case "nachladen":
        return (
          p.weapon !== null &&
          !p.weapon.reloading &&
          p.weapon.imLauf <= 1 &&
          p.weapon.kugelnGesamt > p.weapon.imLauf
        );
      case "nahkampf":
        return lebende.some(
          (e) => Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) <= NAH_M,
        );
      case "flicken":
        return s.bruestung.some((sg) => sg.hp < sg.maxHp);
    }
  };

  return {
    update(state, ereignisse, tick) {
      if (erledigt.size === HINWEIS_IDS.length) return null;
      const schritt = letzterTick === null ? 0 : tick - letzterTick;
      letzterTick = tick;

      const { phase } = state.einsatz;
      if (state.player.tot || (phase !== "etappe" && phase !== "uebergang")) {
        // Stopp oder Tod: Was dastand, war zu sehen und kommt nicht wieder.
        if (aktiv !== null) hake(aktiv, tick);
        return null;
      }

      // Getan zählt immer, auch bevor der Hinweis dran war.
      const { x, z } = state.player.vel;
      if (Math.hypot(x, z) > LAUFEN_TEMPO) laufTicks += schritt;
      if (laufTicks >= LAUFEN_S * TICKS_JE_S) hake("bewegen", tick);
      for (const e of ereignisse) {
        if (e.art === "schuss") hake("schiessen", tick);
        else if (e.art === "nachladen") hake("nachladen", tick);
        else if (e.art === "schlag") hake("nahkampf", tick);
        else if (e.art === "segmentGeflickt") hake("flicken", tick);
      }
      if (aktiv !== null && tick - aktivSeit >= HINWEIS_DAUER_S * TICKS_JE_S) {
        hake(aktiv, tick);
      }

      if (aktiv === null && tick >= freiAb) {
        aktiv =
          HINWEIS_IDS.find((id) => !erledigt.has(id) && passt(id, state)) ??
          null;
        aktivSeit = tick;
      }
      return aktiv === null ? null : EINSATZ_HINWEISE[aktiv];
    },
    zuruecksetzen() {
      erledigt.clear();
      aktiv = null;
      freiAb = 0;
      laufTicks = 0;
      t.merken([]);
    },
  };
}
