import { describe, expect, it, vi } from "vitest";
import { abschnitt, sektorGreybox } from "../data/sektor";
import {
  EINSATZ_HINWEISE,
  HINWEIS_IDS,
  type HinweisId,
} from "../input/steuerung";
import { createSim, type SimEreignis, type SimState } from "../sim";
import {
  createEinsatzHinweise,
  HINWEIS_DAUER_S,
  HINWEIS_PAUSE_S,
} from "./einsatz-hinweise";

const grund = createSim(1, sektorGreybox, {
  waves: true,
  abschnitt,
}).getState();
type Teile = {
  player?: Partial<SimState["player"]>;
  phase?: SimState["einsatz"]["phase"];
  gegnerAbstand?: number;
  bruestungKaputt?: boolean;
};
function lage(t: Teile = {}): SimState {
  const player = { ...grund.player, ...t.player };
  return {
    ...grund,
    player,
    einsatz: { ...grund.einsatz, phase: t.phase ?? "etappe" },
    enemies:
      t.gegnerAbstand === undefined
        ? []
        : [
            {
              zustand: "laufen",
              pos: { ...player.pos, z: player.pos.z + t.gegnerAbstand },
            } as unknown as SimState["enemies"][number],
          ],
    bruestung: grund.bruestung.map((sg, i) =>
      t.bruestungKaputt && i === 0 ? { ...sg, hp: sg.maxHp - 1 } : sg,
    ),
  };
}
const waffe = (imLauf: number, gesamt = 50) => ({
  weapon: { ...grund.player.weapon!, imLauf, kugelnGesamt: gesamt },
});
const ereignis = (art: SimEreignis["art"]) => [{ art } as SimEreignis];
const LAUFEN = { player: { vel: { x: 2, y: 0, z: 0 } } };

function aufbau(erledigt: readonly HinweisId[] = []) {
  const merken = vi.fn<(e: readonly HinweisId[]) => void>();
  const h = createEinsatzHinweise({ erledigt, merken });
  let tick = 0;
  /** Lässt `s` Sekunden vergehen; liefert den Hinweis am Ende. */
  const nach = (
    s: number,
    l: Teile = {},
    e: readonly SimEreignis[] = [],
  ): HinweisId | null => {
    let r = h.update(lage(l), e, tick);
    const bis = tick + Math.round(s * 60);
    while (tick < bis) r = h.update(lage(l), [], ++tick);
    return HINWEIS_IDS.find((id) => EINSATZ_HINWEISE[id] === r) ?? null;
  };
  return { h, nach, merken };
}
const ausser = (...ids: HinweisId[]) =>
  HINWEIS_IDS.filter((id) => !ids.includes(id));

describe("einsatz-hinweise (HL-63)", () => {
  it("führt nacheinander durch Laufen, Schießen und Nachladen", () => {
    const { nach, merken } = aufbau();
    const feind = { gegnerAbstand: 30 };
    expect(nach(0, feind)).toBe("bewegen");
    expect(nach(0.7, { ...feind, ...LAUFEN })).toBeNull();
    expect(merken).toHaveBeenLastCalledWith(["bewegen"]);
    expect(nach(HINWEIS_PAUSE_S, feind)).toBe("schiessen");
    expect(nach(0, feind, ereignis("schuss"))).toBeNull();
    expect(nach(3, feind)).toBeNull();
    expect(nach(0, { player: waffe(1) })).toBe("nachladen");
    expect(nach(0, { player: waffe(1) }, ereignis("nachladen"))).toBeNull();
    expect(merken).toHaveBeenLastCalledWith([
      "bewegen",
      "schiessen",
      "nachladen",
    ]);
  });

  it("verschwindet spätestens nach einigen Sekunden und kommt nicht wieder", () => {
    const { nach, merken } = aufbau();
    expect(nach(HINWEIS_DAUER_S - 0.1)).toBe("bewegen");
    expect(nach(0.2)).toBeNull();
    expect(nach(10)).toBeNull();
    expect(merken).toHaveBeenCalledTimes(1);
  });

  it("zeigt Nahkampf und Flicken nur, wenn es passt", () => {
    const nah = aufbau(ausser("nahkampf"));
    expect(nah.nach(2, { gegnerAbstand: 12 })).toBeNull();
    expect(nah.nach(0, { gegnerAbstand: 3 })).toBe("nahkampf");
    expect(nah.nach(0, { gegnerAbstand: 3 }, ereignis("schlag"))).toBeNull();
    const flick = aufbau(ausser("flicken"));
    expect(flick.nach(2)).toBeNull();
    expect(flick.nach(0, { bruestungKaputt: true })).toBe("flicken");
    expect(
      flick.nach(0, { bruestungKaputt: true }, ereignis("segmentGeflickt")),
    ).toBeNull();
  });

  it("rät nicht zum Nachladen ohne Reserve, beim Laden oder mit dem Spaten", () => {
    const { nach } = aufbau(ausser("nachladen"));
    expect(nach(1, { player: waffe(0, 0) })).toBeNull();
    expect(nach(1, { player: { weapon: null } })).toBeNull();
    const laedt = { ...waffe(0).weapon, reloading: true };
    expect(nach(1, { player: { weapon: laedt } })).toBeNull();
  });

  it("was man schon kann, wird gar nicht erst erklärt", () => {
    const { nach } = aufbau(ausser("bewegen", "schiessen"));
    nach(0.1, { gegnerAbstand: 30 }, ereignis("schuss"));
    expect(nach(0.7, LAUFEN)).toBeNull();
    expect(nach(5, { gegnerAbstand: 30 })).toBeNull();
  });

  it("zeigt am Stopp und nach dem Tod nichts und hakt den offenen ab", () => {
    for (const ende of [
      { phase: "stopp" as const },
      { player: { tot: true } },
    ]) {
      const { nach, merken } = aufbau();
      expect(nach(0)).toBe("bewegen");
      expect(nach(0, ende)).toBeNull();
      expect(merken).toHaveBeenLastCalledWith(["bewegen"]);
    }
  });

  it("alles erledigt: nichts; zurücksetzen zeigt wieder von vorn", () => {
    const { h, nach, merken } = aufbau(HINWEIS_IDS);
    expect(nach(5, { gegnerAbstand: 2, bruestungKaputt: true })).toBeNull();
    expect(merken).not.toHaveBeenCalled();
    h.zuruecksetzen();
    expect(merken).toHaveBeenLastCalledWith([]);
    expect(nach(0)).toBe("bewegen");
  });
});
