import { describe, expect, it } from "vitest";
import {
  advanceZielen,
  createZielState,
  streueRichtung,
  streuWinkel,
  istDolchLinks,
  zielenMoeglich,
  zielTempo,
  ZIELEN_EINBLENDEN_S,
  type ZielEingabe,
} from "./zielen";
import { createRng } from "./rng";
import {
  grabendolch,
  grabenspaten,
  langgewehrM98,
  pistoleP08,
} from "../data/waffen";
import { dirFromYawPitch } from "./math";

const DT = 1 / 60;

function eingabe(e: Partial<ZielEingabe> = {}): ZielEingabe {
  return {
    taste: false,
    modus: "halten",
    moeglich: true,
    blockiert: false,
    wechsel: false,
    ...e,
  };
}

function laufe(
  s: ReturnType<typeof createZielState>,
  e: ZielEingabe,
  sekunden: number,
) {
  for (let t = 0; t < sekunden - 1e-9; t += DT) {
    advanceZielen(s, e, DT);
  }
}

describe("zielen (HL-39): halten", () => {
  it("rechtsklick gehalten blendet in 0,2 s ein, loslassen blendet aus", () => {
    const s = createZielState();
    laufe(s, eingabe({ taste: true }), ZIELEN_EINBLENDEN_S / 2);
    expect(s.anteil).toBeCloseTo(0.5, 1);
    laufe(s, eingabe({ taste: true }), ZIELEN_EINBLENDEN_S);
    expect(s.anteil).toBe(1);
    expect(s.zielt).toBe(true);
    laufe(s, eingabe({ taste: false }), ZIELEN_EINBLENDEN_S);
    expect(s.anteil).toBe(0);
    expect(s.zielt).toBe(false);
  });

  it("sprint oder nachladen beenden das zielen, gehalten geht es danach weiter", () => {
    const s = createZielState();
    laufe(s, eingabe({ taste: true }), 0.3);
    advanceZielen(s, eingabe({ taste: true, blockiert: true }), DT);
    expect(s.zielt).toBe(false);
    laufe(s, eingabe({ taste: true, blockiert: true }), 0.3);
    expect(s.anteil).toBe(0);
    laufe(s, eingabe({ taste: true }), 0.3);
    expect(s.zielt).toBe(true);
    expect(s.anteil).toBe(1);
  });

  it("waffenwechsel setzt das bild sofort zurück", () => {
    const s = createZielState();
    laufe(s, eingabe({ taste: true }), 0.3);
    advanceZielen(s, eingabe({ taste: true, wechsel: true }), DT);
    expect(s.anteil).toBe(0);
  });

  it("ohne schusswaffe (nicht möglich) kein zielen", () => {
    const s = createZielState();
    laufe(s, eingabe({ taste: true, moeglich: false }), 0.3);
    expect(s.zielt).toBe(false);
    expect(s.anteil).toBe(0);
  });
});

describe("zielen (HL-39): umschalten", () => {
  const um = (e: Partial<ZielEingabe> = {}) =>
    eingabe({ modus: "umschalten", ...e });

  it("einmal drücken = rein, nochmal drücken = raus", () => {
    const s = createZielState();
    advanceZielen(s, um({ taste: true }), DT);
    laufe(s, um({ taste: false }), 0.3);
    expect(s.zielt).toBe(true);
    expect(s.anteil).toBe(1);
    advanceZielen(s, um({ taste: true }), DT);
    expect(s.zielt).toBe(false);
    // Gehalten schaltet nicht erneut um.
    laufe(s, um({ taste: true }), 0.3);
    expect(s.zielt).toBe(false);
    expect(s.anteil).toBe(0);
  });

  it("sprint, nachladen und wechsel beenden das zielen dauerhaft", () => {
    for (const abbruch of [{ blockiert: true }, { wechsel: true }]) {
      const s = createZielState();
      advanceZielen(s, um({ taste: true }), DT);
      laufe(s, um(), 0.3);
      advanceZielen(s, um(abbruch), DT);
      laufe(s, um(), 0.3);
      expect(s.zielt).toBe(false);
      expect(s.anteil).toBe(0);
    }
  });

  it("drücken, während es nicht geht, schaltet nichts ein", () => {
    const s = createZielState();
    advanceZielen(s, um({ taste: true, blockiert: true }), DT);
    laufe(s, um(), 0.3);
    expect(s.zielt).toBe(false);
  });
});

describe("zielen (HL-39): wann es geht", () => {
  it("jede Schusswaffe in der Hand: ja, auch mit Dolch im Gepäck", () => {
    expect(zielenMoeglich("langwaffe", langgewehrM98.id, false)).toBe(true);
    expect(zielenMoeglich("nebenwaffe", pistoleP08.id, false)).toBe(true);
    expect(zielenMoeglich("nahkampf", undefined, false)).toBe(false);
  });

  it("Dolch links (HL-23): kein Zielen, der Rechtsklick sticht", () => {
    expect(zielenMoeglich("nebenwaffe", pistoleP08.id, true)).toBe(false);
  });
});

describe("istDolchLinks (HL-23 hinter dem Schalter, HL-60)", () => {
  const p08 = pistoleP08.id;
  it("Schalter aus: nie", () => {
    expect(istDolchLinks(false, "nebenwaffe", p08, grabendolch.id)).toBe(false);
  });
  it("Schalter an: nur P08 in der Hand mit Dolch im Nahkampf-Platz", () => {
    expect(istDolchLinks(true, "nebenwaffe", p08, grabendolch.id)).toBe(true);
    expect(istDolchLinks(true, "nebenwaffe", p08, grabenspaten.id)).toBe(false);
    expect(
      istDolchLinks(true, "langwaffe", langgewehrM98.id, grabendolch.id),
    ).toBe(false);
    expect(istDolchLinks(true, "nahkampf", undefined, grabendolch.id)).toBe(
      false,
    );
  });
});

describe("zielen (HL-39): Streuung und Tempo", () => {
  it("streuung beim zielen ×0,4, gehtempo ×0,6, dazwischen linear", () => {
    const huefte = streuWinkel(langgewehrM98, 0);
    expect(huefte).toBeGreaterThan(0);
    expect(streuWinkel(langgewehrM98, 1)).toBeCloseTo(huefte * 0.4, 10);
    expect(streuWinkel(langgewehrM98, 0.5)).toBeCloseTo(huefte * 0.7, 10);
    expect(zielTempo(0)).toBe(1);
    expect(zielTempo(1)).toBeCloseTo(0.6, 10);
  });

  it("P08 streut aus der Hüfte stärker als das M98", () => {
    expect(streuWinkel(pistoleP08, 0)).toBeGreaterThan(
      streuWinkel(langgewehrM98, 0),
    );
  });

  it("kein schuss weicht weiter ab als der streuwinkel, im mittel gezielt ×0,4", () => {
    const dir = dirFromYawPitch(0.7, -0.2);
    const mittel = (winkel: number) => {
      const rng = createRng(42);
      let summe = 0;
      for (let i = 0; i < 4000; i++) {
        const d = streueRichtung(dir, winkel, rng);
        expect(Math.hypot(d.x, d.y, d.z)).toBeCloseTo(1, 10);
        const ab = Math.acos(
          Math.min(1, d.x * dir.x + d.y * dir.y + d.z * dir.z),
        );
        expect(ab).toBeLessThanOrEqual(winkel + 1e-9);
        summe += ab;
      }
      return summe / 4000;
    };
    const huefte = mittel(streuWinkel(langgewehrM98, 0));
    const gezielt = mittel(streuWinkel(langgewehrM98, 1));
    expect(gezielt / huefte).toBeCloseTo(0.4, 2);
  });

  it("winkel 0 lässt die richtung unverändert und zieht keine zufallszahl", () => {
    const dir = dirFromYawPitch(1, 0.3);
    let gezogen = 0;
    const rng = {
      next: () => {
        gezogen++;
        return 0.5;
      },
      range: () => 0,
      int: () => 0,
    };
    expect(streueRichtung(dir, 0, rng)).toEqual(dir);
    expect(gezogen).toBe(0);
  });
});
