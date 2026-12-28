// HL-40: Zombie-KI im echten Abschnitt – schlurfen, hören, belagern.
import { describe, expect, it } from "vitest";
import { createSim, type InputCommand, type Sim } from "./index";
import { sektorGreybox } from "../data/sektor";
import { BASIS_TEMPO, TEMPO_STREUUNG } from "./enemies";
import { SCHLURF_TEMPO } from "../data/wahrnehmung";

const DT = 1 / 60;
const feld = sektorGreybox.meta.feindAnmarsch[1]!.y;

function cmd(fire = false): InputCommand {
  return {
    move: { x: 0, y: 0 },
    look: { dx: 0, dy: 0 },
    buttons: {
      fire,
      aim: false,
      sprint: false,
      interact: false,
      ability: false,
      jump: false,
      reload: false,
      nahkampf: false,
    },
  };
}

function sim(): Sim {
  const s = createSim(3, sektorGreybox);
  for (let i = 0; i < 60; i++) s.tick(cmd(), DT);
  return s;
}

describe("Zombie-KI im Abschnitt (HL-40)", () => {
  it("ein Toter im Niemandsland schlurft langsam, solange er nichts bemerkt", () => {
    const s = sim();
    s.spawnEnemy("schlurfer", { x: 0, y: feld, z: 54 }, 1);
    const start = { ...s.getState().enemies[0]!.pos };
    for (let i = 0; i < 8 * 60; i++) s.tick(cmd(), DT);
    const e = s.getState().enemies[0]!;
    expect(e.ki).toBe("schlurfen");
    const weg = Math.hypot(e.pos.x - start.x, e.pos.z - start.z);
    expect(weg).toBeGreaterThan(1);
    expect(weg).toBeLessThan(
      BASIS_TEMPO * (1 + TEMPO_STREUUNG) * SCHLURF_TEMPO * 8 + 0.5,
    );
  });

  it("ein Schuss in Hörweite macht ihn aufmerksam, er kommt schneller", () => {
    const s = sim();
    s.spawnEnemy("schlurfer", { x: 0, y: feld, z: 50 }, 1);
    s.tick(cmd(true), DT);
    s.tick(cmd(), DT);
    const e = s.getState().enemies[0]!;
    expect(["aufmerksam", "jagen"]).toContain(e.ki);
  });

  it("ein Trupp geht geschlossen zur selben Nische", () => {
    let geprueft = 0;
    for (const seed of [1, 2, 3, 4, 5]) {
      const s = createSim(seed, sektorGreybox, { waves: true });
      for (let i = 0; i < 6 * 60; i++) s.tick(cmd(), DT);
      // Bei 6 s steht nur der erste Trupp (Spawn bei 5 s, der nächste
      // käme frühestens 1,9 s später).
      const st = s.getState();
      if (st.enemies.length > 1) {
        expect(new Set(st.enemies.map((e) => e.nische)).size).toBe(1);
        geprueft++;
      }
    }
    expect(geprueft).toBeGreaterThan(0);
  });

  it("beim Klettern zeigt er „belagern“", () => {
    const s = sim();
    const n = sektorGreybox.meta.nischen[2]!;
    const l = n.angriffsLinie;
    s.spawnEnemy(
      "schlurfer",
      { x: (l.a.x + l.b.x) / 2, y: 0.1, z: l.a.z + 0.2 },
      2,
    );
    s._setSegmentHp(2, 0);
    let geklettert = false;
    for (let i = 0; i < 120; i++) {
      s.tick(cmd(), DT);
      const e = s.getState().enemies[0]!;
      if (e.zustand === "klettern") {
        geklettert = true;
        expect(e.ki).toBe("belagern");
      }
    }
    expect(geklettert).toBe(true);
  });

  it("an der Brüstung belagert er", () => {
    const s = sim();
    const l = sektorGreybox.meta.nischen[2]!.angriffsLinie;
    s.spawnEnemy(
      "schlurfer",
      { x: (l.a.x + l.b.x) / 2, y: 0.1, z: l.a.z + 0.2 },
      2,
    );
    for (let i = 0; i < 30; i++) s.tick(cmd(), DT);
    const e = s.getState().enemies[0]!;
    expect(e.zustand).toBe("an_bruestung");
    expect(e.ki).toBe("belagern");
  });

  it("steht der Spieler selbst im Vorfeld, geht der Jagende direkt auf ihn zu (#217)", () => {
    // Am Westrand der Karte, 12 m vor ihm mit freier Sicht. Vorher liefen sie
    // auch hier zur nächsten Nische und an ihm vorbei.
    const s = sim();
    s._setSpielerPos({ x: -31, y: feld, z: 30 });
    s.spawnEnemy("schlurfer", { x: -29.5, y: feld, z: 41 }, 0);
    for (let i = 0; i < 9 * 60; i++) s.tick(cmd(), DT);
    expect(s.getState().player.hp).toBeLessThan(100);
  });
});
