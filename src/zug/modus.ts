// Zug-Modus: Spiel steht, ein Befehl, höchstens 2 Sekunden Sim, wieder Halt.
import type { InputCommand, SimEreignis, SimState } from "../sim";
import {
  dauerSekunden,
  kommandoFuerTick,
  parseBefehl,
  type ZugBefehl,
} from "./befehl";
import { sichtAus, type ZugSicht } from "./sicht";

const DT = 1 / 60;

export interface ZugHaken {
  tick: (cmd: InputCommand, dt: number) => void;
  getState: () => Readonly<SimState>;
  nachTicks: (
    state: Readonly<SimState>,
    ereignisse: readonly SimEreignis[],
  ) => void;
  bereit: () => void;
}

export interface ZugApi {
  bereit: () => void;
  sicht: () => ZugSicht;
  zug: (befehl: string | ZugBefehl) => ZugSicht;
}

declare global {
  interface Window {
    hdlZug?: ZugApi;
  }
}

export function starteZugModus(h: ZugHaken): ZugApi {
  let letzteEreignisse: SimEreignis[] = [];
  let zielenGehalten = false;

  const api: ZugApi = {
    bereit: () => {
      h.bereit();
    },
    sicht: () => sichtAus(h.getState(), letzteEreignisse),
    zug: (roh) => {
      const befehl = typeof roh === "string" ? parseBefehl(roh) : roh;
      if (befehl.art === "zielen") zielenGehalten = befehl.an ?? true;
      const ticks = Math.round(dauerSekunden(befehl) / DT);
      const gesammelt: SimEreignis[] = [];
      for (let i = 0; i < ticks; i++) {
        const cmd = kommandoFuerTick(befehl, i, zielenGehalten);
        h.tick(cmd, DT);
        gesammelt.push(...h.getState().ereignisse);
      }
      letzteEreignisse = gesammelt;
      const state = h.getState();
      h.nachTicks(state, gesammelt);
      return sichtAus(state, gesammelt);
    },
  };
  window.hdlZug = api;
  return api;
}
