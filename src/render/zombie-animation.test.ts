import { describe, expect, it } from "vitest";
import type { EnemyView } from "../sim";
import { gelenkStand, zombieDauer } from "../sim/zombie-pose";
import { NORMALES_WESEN } from "../sim/wesen";
import { KLETTERN_S } from "../data/wirtschaft";
import {
  animationFuer,
  ZombieBewegung,
  SterbeUebergang,
  blickWinkel,
  sterbeArt,
  sterbeBlick,
  tempoFaktor,
  zuckLage,
  ZOMBIE_ANIMATIONEN,
  ZOMBIE_DAUER_S,
  ZOMBIE_SCHLEIFE,
  ZUCK_SCHICHT,
  ZUCKEN_S,
  zuckRuck,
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
  blick: { x: 0, z: -1 },
  bild: null,
  kriecht: false,
  ki: "schlurfen",
  verloren: [],
  veteran: false,
  duck: 0,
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

  it("es gibt zehn Animationen, drei davon zum Sterben (HL-13), zwei zum Kriechen (HL-34)", () => {
    expect([...ZOMBIE_ANIMATIONEN].sort()).toEqual(
      [
        "gehen",
        "klettern",
        "rennen",
        "schlagen",
        "sterben",
        "sterbenKopf",
        "sterbenVorn",
        "zucken",
        "kriechen",
        "kriechSchlag",
      ].sort(),
    );
  });

  it("tot → die beim Kill gewählte Sterbe-Art (HL-13)", () => {
    const tot = view({ zustand: "tot" });
    expect(animationFuer(tot)).toBe("sterben");
    expect(animationFuer(tot, "sterbenKopf")).toBe("sterbenKopf");
    expect(animationFuer(tot, "sterbenVorn")).toBe("sterbenVorn");
    // Lebende ignorieren die Sterbe-Art.
    expect(animationFuer(view({ zustand: "klettern" }), "sterbenKopf")).toBe(
      "klettern",
    );
  });
});

describe("Klettern (HL-13)", () => {
  it("dauert so lange wie das Klettern der Sim und läuft einmal", () => {
    expect(ZOMBIE_DAUER_S.klettern).toBe(KLETTERN_S);
    expect(ZOMBIE_SCHLEIFE.klettern).toBe(false);
  });
});

describe("zuckLage (HL-13)", () => {
  it("Treffer-Ereignis → zucken für 0,25 s, danach vorige Animation", () => {
    expect(ZUCKEN_S).toBe(0.25);
    expect(zuckLage("gehen", null)).toEqual({ grund: "gehen", zucken: false });
    expect(zuckLage("gehen", 0)).toEqual({ grund: "gehen", zucken: true });
    expect(zuckLage("klettern", 0.24)).toEqual({
      grund: "klettern",
      zucken: true,
    });
    expect(zuckLage("gehen", 0.25)).toEqual({ grund: "gehen", zucken: false });
    expect(zuckLage("schlagen", 3)).toEqual({
      grund: "schlagen",
      zucken: false,
    });
  });

  it("Tote zucken nicht mehr", () => {
    expect(zuckLage("sterben", 0.1).zucken).toBe(false);
    expect(zuckLage("sterbenKopf", 0.1).zucken).toBe(false);
    expect(zuckLage("sterbenVorn", 0.1).zucken).toBe(false);
  });

  it("die Zuck-Animation dauert 0,25 s", () => {
    expect(ZOMBIE_DAUER_S.zucken).toBe(ZUCKEN_S);
  });
});

describe("zuckRuck (HL-13)", () => {
  it("0 vor und nach dem Zucken, voll nach einem Viertel", () => {
    expect(zuckRuck(-0.01)).toBe(0);
    expect(zuckRuck(0)).toBe(0);
    expect(zuckRuck(ZUCKEN_S / 4)).toBeCloseTo(1);
    expect(zuckRuck(ZUCKEN_S / 2)).toBeGreaterThan(0);
    expect(zuckRuck(ZUCKEN_S / 2)).toBeLessThan(1);
    expect(zuckRuck(ZUCKEN_S)).toBe(0);
    expect(zuckRuck(1)).toBe(0);
  });

  it("die Schicht beugt Oberkörper und Kopf zurück", () => {
    expect(ZUCK_SCHICHT.rumpf?.[0]).toBeLessThan(0);
    expect(ZUCK_SCHICHT.kopf?.[0]).toBeLessThan(0);
  });
});

describe("sterbeArt (HL-13)", () => {
  it("Kopftreffer sackt zusammen, egal wohin er fällt", () => {
    expect(sterbeArt(true, false)).toBe("sterbenKopf");
    expect(sterbeArt(true, true)).toBe("sterbenKopf");
  });

  it("sonst: zum Schützen hin nach vorn, weg davon rücklings", () => {
    expect(sterbeArt(false, true)).toBe("sterbenVorn");
    expect(sterbeArt(false, false)).toBe("sterben");
  });
});

describe("sterbeBlick (HL-13)", () => {
  it("rücklings: Rücken zeigt in Fallrichtung; vorn und Kopf: Gesicht", () => {
    const nachX = { x: 1, y: 0, z: 0 };
    expect(sterbeBlick("sterben", nachX)).toBeCloseTo(-Math.PI / 2);
    expect(sterbeBlick("sterbenVorn", nachX)).toBeCloseTo(Math.PI / 2);
    expect(sterbeBlick("sterbenKopf", nachX)).toBeCloseTo(Math.PI / 2);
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

describe("HL-55b: Übergang aus der zuletzt gezeichneten Haltung", () => {
  it.each(["schlurfer", "laeufer", "brocken"] as const)(
    "%s: Klettern → Sterben startet ohne Sprung, endet unabhängig von der Bildrate",
    (art) => {
      const vorher = gelenkStand(art, "klettern", 0.6);
      const a = new ZombieBewegung(art);
      const b = new ZombieBewegung(art);
      a.stelle(vorher);
      b.stelle(vorher);
      expect(a.spiele("sterben", 1, 1000)).toEqual(vorher);
      expect(b.spiele("sterben", 1, 1000)).toEqual(vorher);
      for (let t = 1010; t < 1150; t += 10) a.spiele("sterben", 1, t);
      expect(a.spiele("sterben", 1, 1150)).toEqual(
        b.spiele("sterben", 1, 1150),
      );
      const ende = gelenkStand(art, "sterben", zombieDauer(art, "sterben"));
      expect(a.spiele("sterben", 1, 3000)).toEqual(ende);
      expect(a.spiele("sterben", 1, 3016)).toBeNull();
    },
  );

  it("nimmt beim lebenden Bild unverändert die Haltung der Sim und setzt die Animation zurück", () => {
    const bewegung = new ZombieBewegung("schlurfer");
    const bild = gelenkStand("schlurfer", "kriechen", 0.8);
    bewegung.spiele("gehen", 1, 0);
    bewegung.stelle(bild);
    expect(bewegung.spiele("sterbenKopf", 1, 10)).toEqual(bild);
  });

  it("dreht über die kurze Seite und folgt der fallenden Sim-Position", () => {
    const start = {
      ort: { x: 1, y: 1.8, z: 2 },
      dreh: Math.PI - 0.1,
      rollen: 0.2,
    };
    const ziel = {
      ort: { x: 1, y: 1.7, z: 2 },
      dreh: -Math.PI + 0.1,
      rollen: 0,
    };
    const u = new SterbeUebergang(start, ziel, 1000);
    expect(u.bild(ziel, 1000)).toEqual(start);
    const tiefer = { ...ziel, ort: { ...ziel.ort, y: 1 } };
    expect(u.bild(tiefer, 1070).ort.y).toBeLessThan(1.1);
    expect(Math.abs(u.bild(tiefer, 1070).dreh)).toBeGreaterThan(3);
    expect(u.bild(tiefer, 1200)).toEqual(tiefer);
  });
});
