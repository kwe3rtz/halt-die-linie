import { describe, expect, it } from "vitest";
import type { EnemyView } from "../sim";
import { NORMALES_WESEN } from "../sim/wesen";
import {
  animationFuer,
  blickWinkel,
  tempoFaktor,
  ZOMBIE_ANIMATIONEN,
} from "./zombie-animation";

const view = (over: Partial<EnemyView>): EnemyView => ({
  id: 1,
  pos: { x: 0, y: 0, z: 0 },
  hp: 100,
  maxHp: 100,
  zustand: "anmarsch",
  defId: "schlurfer",
  letzterTreffer: -1,
  nische: 0,
  zielKnoten: "",
  betaeubt: false,
  drinnen: false,
  nachzuegler: false,
  wesen: NORMALES_WESEN,
  panzerung: null,
  ...over,
});

describe("animationFuer (HL-07)", () => {
  it("anmarsch schlurfer → gehen; anmarsch laeufer → rennen; brocken → gehen", () => {
    expect(animationFuer(view({ defId: "schlurfer" }))).toBe("gehen");
    expect(animationFuer(view({ defId: "laeufer" }))).toBe("rennen");
    expect(animationFuer(view({ defId: "brocken" }))).toBe("gehen");
  });

  it("an_bruestung und angriff → schlagen", () => {
    expect(animationFuer(view({ zustand: "an_bruestung" }))).toBe("schlagen");
    expect(animationFuer(view({ zustand: "angriff" }))).toBe("schlagen");
  });

  it("klettern → klettern, tot → sterben", () => {
    expect(animationFuer(view({ zustand: "klettern" }))).toBe("klettern");
    expect(animationFuer(view({ zustand: "tot", defId: "laeufer" }))).toBe(
      "sterben",
    );
  });

  it("im Graben laufen sie wie im Anmarsch", () => {
    expect(animationFuer(view({ zustand: "im_graben" }))).toBe("gehen");
    expect(
      animationFuer(view({ zustand: "im_graben", defId: "laeufer" })),
    ).toBe("rennen");
  });

  it("unbekannte Art geht", () => {
    expect(animationFuer(view({ defId: "gibtsnicht" }))).toBe("gehen");
  });

  it("es gibt genau sechs Animationen", () => {
    expect([...ZOMBIE_ANIMATIONEN].sort()).toEqual(
      ["gehen", "klettern", "rennen", "schlagen", "sterben", "zucken"].sort(),
    );
  });
});

describe("tempoFaktor", () => {
  it("passt die Schrittfrequenz ans echte Tempo an, begrenzt 0,6 bis 1,6", () => {
    expect(tempoFaktor(2.6, 2.6)).toBeCloseTo(1);
    expect(tempoFaktor(3.25, 2.6)).toBeCloseTo(1.25);
    expect(tempoFaktor(0, 2.6)).toBe(0.6);
    expect(tempoFaktor(20, 2.6)).toBe(1.6);
  });
});

describe("blickWinkel", () => {
  it("Modell schaut entlang +z; Drehung um y zeigt in Laufrichtung", () => {
    expect(blickWinkel({ x: 0, z: 1 })).toBeCloseTo(0);
    expect(blickWinkel({ x: 1, z: 0 })).toBeCloseTo(Math.PI / 2);
    expect(blickWinkel({ x: 0, z: -1 })).toBeCloseTo(Math.PI);
  });
});
