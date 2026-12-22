// #138: Die Sperre in der echten Sim – Taste B halten, Etappen.
import { describe, expect, it } from "vitest";
import { abschnitt, sektorGreybox } from "../data/sektor";
import { SPERRE_BAU_S } from "../data/sperre";
import { createSim, type InputCommand, type Sim } from "./index";

const DT = 1 / 60;
const LOOK_SENSITIVITY = 0.0022; // wie in src/sim/index.ts

function cmd(extra: Partial<InputCommand> = {}, sperre = false): InputCommand {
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
      sperre,
    },
    ...extra,
  };
}

/** Im Laufgang, Blick den Graben entlang nach Osten (+x). */
function imGraben(etappe: number): Sim {
  const s = createSim(1, sektorGreybox, { waves: false, abschnitt, etappe });
  for (let i = 0; i < 60; i++) s.tick(cmd(), DT);
  const yaw = s.getState().player.yaw;
  s.tick(
    cmd({ look: { dx: (Math.PI / 2 - yaw) / LOOK_SENSITIVITY, dy: 0 } }),
    DT,
  );
  return s;
}

function halteB(s: Sim, sekunden: number) {
  for (let t = 0; t < sekunden; t += DT) s.tick(cmd({}, true), DT);
}

describe("Sperre in der Sim (#138)", () => {
  it("Etappe 2: B halten zeigt den Platz, nach 3 s steht sie", () => {
    const s = imGraben(2);
    expect(s.getState().stellung.sperre.verfuegbar).toBe(true);
    halteB(s, 1);
    const v = s.getState().stellung.sperre.vorschau;
    expect(v?.ok).toBe(true);
    expect(v!.anteil).toBeGreaterThan(0.3);
    halteB(s, SPERRE_BAU_S);
    const st = s.getState().stellung.sperre;
    expect(st.steht).not.toBeNull();
    expect(st.verfuegbar).toBe(false);
    expect(st.vorschau).toBeNull();
    // Quer im Laufgang vor dem Spieler (östlich).
    const p = s.getState().player.pos;
    expect((st.steht!.box.minX + st.steht!.box.maxX) / 2).toBeGreaterThan(p.x);
  });

  it("Etappe 1: keine Sperre", () => {
    const s = imGraben(1);
    halteB(s, SPERRE_BAU_S + 1);
    expect(s.getState().stellung.sperre.steht).toBeNull();
    expect(s.getState().stellung.sperre.vorschau).toBeNull();
  });

  it("am Ende der Etappe ist sie weg", () => {
    const s = imGraben(2);
    halteB(s, SPERRE_BAU_S + 0.2);
    expect(s.getState().stellung.sperre.steht).not.toBeNull();
    s._brichWelle();
    for (let i = 0; i < 120 && s.getState().einsatz.phase === "etappe"; i++) {
      s.tick(cmd(), DT);
    }
    expect(s.getState().einsatz.phase).not.toBe("etappe");
    expect(s.getState().stellung.sperre.steht).toBeNull();
  });
});
