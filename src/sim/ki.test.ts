// HL-40: Zombie-KI im Niemandsland – Schlurfen, Hören, Sehen, Jagen, Rufen.
import { describe, expect, it } from "vitest";
import { createCollisionWorld } from "./collision";
import { spawnEnemy, type EnemyEntity } from "./enemies";
import { denkeDraussen, kiTempo, naechsteNische, type KiKontext } from "./ki";
import { schlurfer } from "../data/gegner";
import { sektorGreybox } from "../data/sektor";
import {
  GEDAECHTNIS_S,
  LOCK_AB_M,
  SCHLURF_PAUSE_MIN_S,
  SCHLURF_TEMPO,
  STUTZEN_MAX_S,
} from "../data/wahrnehmung";
import type { Laerm } from "./wahrnehmung";

const DT = 1 / 60;
const { nischen } = sektorGreybox.meta;
// Freies Feld ohne Wände: Sicht hängt nur an Weite und Blickwinkel.
const world = createCollisionWorld({
  boxes: [{ center: { x: 0, y: -0.5, z: 0 }, size: { x: 300, y: 1, z: 300 } }],
  spawnPoints: [{ x: 0, y: 0, z: 0 }],
});

function kontext(laerm: Laerm[] = [], zufall = () => 0.99): KiKontext {
  return {
    wahrnehmung: { laerm, faktor: 1, neuesStreifZiel: () => "" },
    nischen,
    zufall,
  };
}

let naechsteId = 1;
function toter(x: number, z: number): EnemyEntity {
  const e = spawnEnemy(schlurfer, naechsteId++, { x, y: 0, z }, 1, 0);
  return e;
}

// Spieler weit weg im Süden (Blick der Toten ist nach Süden, −z).
const SPIELER = { x: 0, y: 0, z: 0 };

describe("Zombie-KI draußen (HL-40)", () => {
  it("ohne etwas zu bemerken schlurft er langsam", () => {
    const e = toter(0, 40);
    denkeDraussen([e], SPIELER, true, world, kontext(), DT);
    expect(e.ki).toBe("schlurfen");
    expect(kiTempo(e)).toBeCloseTo(SCHLURF_TEMPO, 10);
  });

  it("schlurfer bleiben ab und zu stehen und drehen sich um", () => {
    const e = toter(0, 40);
    // Zufall 0: Pause sofort, Dauer am unteren Rand, Blick auf +x.
    denkeDraussen(
      [e],
      SPIELER,
      true,
      world,
      kontext([], () => 0),
      DT,
    );
    expect(e.pauseRest).toBeCloseTo(SCHLURF_PAUSE_MIN_S, 10);
    expect(e.blick.x).toBeCloseTo(1, 10);
    for (let t = 0; t < SCHLURF_PAUSE_MIN_S + 0.1; t += DT) {
      denkeDraussen([e], SPIELER, true, world, kontext(), DT);
    }
    expect(e.pauseRest).toBe(0);
  });

  it("ein schuss in hörweite macht aufmerksam: volles tempo, keine pause, er geht zur stelle des geräuschs", () => {
    const e = toter(0, 50);
    e.nische = 0;
    const schuss = { x: 20, y: 0, z: 10 };
    denkeDraussen(
      [e],
      { x: 200, y: 0, z: 0 },
      true,
      world,
      kontext([{ pos: schuss, radius: 100 }]),
      DT,
    );
    expect(e.ki).toBe("aufmerksam");
    expect(e.faehrte).toEqual(schuss);
    // HL-49: keine eigene Nische mehr, sondern zum Grabenteil am Geräusch.
    expect(e.nische).toBe(naechsteNische(nischen, schuss));
    expect(e.nische).not.toBe(0);
    expect(kiTempo(e)).toBe(1);
    // Aufmerksam: keine Schlurf-Pause, auch wenn der Zufall sie wollte.
    denkeDraussen(
      [e],
      { x: 200, y: 0, z: 0 },
      true,
      world,
      kontext([{ pos: schuss, radius: 45 }], () => 0),
      DT,
    );
    expect(e.pauseRest).toBe(0);
  });

  it("wer den spieler sieht, jagt und ruft die anderen im umkreis von 10 m", () => {
    const seher = toter(0, 15);
    const nah = toter(0, 24); // 9 m dahinter, sieht ihn nicht (zu weit)
    nah.blick = { x: 0, z: 1 };
    const fern = toter(0, 26); // 11 m: hört den Ruf nicht
    fern.blick = { x: 0, z: 1 };
    denkeDraussen([seher, nah, fern], SPIELER, true, world, kontext(), DT);
    expect(seher.ki).toBe("jagen");
    expect(nah.ki).toBe("jagen");
    expect(nah.faehrte).toEqual(SPIELER);
    expect(fern.ki).toBe("schlurfen");
    expect(seher.pauseRest).toBe(0);
  });

  it("verliert er die spur, schlurft er nach dem gedächtnis von dort aus weiter", () => {
    const e = toter(0, 15);
    e.nische = 3;
    denkeDraussen([e], SPIELER, true, world, kontext(), DT);
    expect(e.ki).toBe("jagen");
    // Wer jagt, geht zur Nische am Spieler.
    expect(e.nische).toBe(naechsteNische(nischen, SPIELER));
    const weg = { x: 0, y: 0, z: -200 };
    for (let t = 0; t < GEDAECHTNIS_S * e.wesen.aggression + 0.1; t += DT) {
      denkeDraussen([e], weg, true, world, kontext(), DT);
    }
    expect(e.ki).toBe("schlurfen");
    expect(e.faehrte).toBeNull();
    // HL-49: nicht zurück zu einer alten Nische, sondern zum Graben vor ihm.
    expect(e.nische).toBe(naechsteNische(nischen, e.pos));
  });

  it("nur wer in hörweite ist, kommt zur schussstelle; die übrigen ziehen frei weiter", () => {
    const nah = toter(20, 40);
    nah.nische = 0;
    const fern = toter(-20, 40);
    fern.nische = 0;
    const schuss = { x: 21, y: 0, z: 25 };
    denkeDraussen(
      [nah, fern],
      { x: 200, y: 0, z: 0 },
      true,
      world,
      kontext([{ pos: schuss, radius: 35 }]),
      DT,
    );
    expect(nah.ki).toBe("aufmerksam");
    expect(nah.nische).toBe(3);
    expect(fern.ki).toBe("schlurfen");
    expect(fern.nische).toBe(0);
  });

  describe("Schüsse locken an (HL-90)", () => {
    const FERN = { x: 200, y: 0, z: 0 };
    const knall = { x: 21, y: 0, z: 25 };
    // 51 m bei 60 m Hörweite: gehört, aber im äußeren Ring.
    const schuss: Laerm = { pos: knall, radius: 60, schuss: true };
    const denke = (e: EnemyEntity, laerm: Laerm[] = []) =>
      denkeDraussen([e], FERN, true, world, kontext(laerm), DT);

    it("wer den schuss hört, stockt kurz, dreht sich hin und geht zur schussstelle", () => {
      const e = toter(-20, 56);
      e.nische = 0;
      denke(e, [schuss]);
      expect(e.ki).toBe("aufmerksam");
      expect(e.nische).toBe(naechsteNische(nischen, knall));
      expect(e.pauseRest).toBeGreaterThan(0);
      expect(e.blick.x).toBeCloseTo(41 / Math.hypot(41, 31), 6);
      for (let t = 0; t < STUTZEN_MAX_S + 0.1; t += DT) denke(e);
      expect(e.pauseRest).toBe(0);
      expect(e.ki).toBe("aufmerksam");
    });

    it("dauerfeuer hält niemanden fest: er stockt nur beim ersten schuss", () => {
      const e = toter(-20, 56);
      denke(e, [schuss]);
      for (let t = 0; t < STUTZEN_MAX_S + 0.1; t += DT) denke(e, [schuss]);
      expect(e.pauseRest).toBe(0);
    });

    it("er bleibt dabei, auch wenn er den schuss vergessen hat", () => {
      const e = toter(-20, 56);
      e.nische = 0;
      denke(e, [schuss]);
      for (let t = 0; t < GEDAECHTNIS_S * 1.5; t += DT) denke(e);
      expect(e.ki).toBe("schlurfen");
      expect(e.nische).toBe(naechsteNische(nischen, knall));
    });

    it("ein sturer wird nur zügig und behält seinen weg, aus der nähe kommt auch er", () => {
      const e = toter(-20, 56);
      e.nische = 0;
      e.stur = true;
      denke(e, [schuss]);
      expect(e.ki).toBe("aufmerksam");
      expect(e.nische).toBe(0);
      const nah = toter(20, 40);
      nah.nische = 0;
      nah.stur = true;
      denke(nah, [schuss]);
      expect(nah.nische).toBe(naechsteNische(nischen, knall));
    });

    it("wer schon fast an seinem grabenteil ist, lässt sich nicht weglocken", () => {
      const l = nischen[0]!.angriffsLinie;
      const e = toter((l.a.x + l.b.x) / 2, (l.a.z + l.b.z) / 2 + LOCK_AB_M - 2);
      e.nische = 0;
      denke(e, [{ pos: { x: 21, y: 0, z: 0 }, radius: 80, schuss: true }]);
      expect(e.ki).toBe("aufmerksam");
      expect(e.nische).toBe(0);
    });

    it("schritte an derselben stelle überdecken den schuss nicht", () => {
      const e = toter(-20, 56);
      e.nische = 0;
      denke(e, [{ pos: knall, radius: 60 }, schuss]);
      expect(e.nische).toBe(naechsteNische(nischen, knall));
    });
  });

  it("tote im graben und nachzügler bleiben außen vor", () => {
    const drin = toter(0, 15);
    drin.drinnen = true;
    drin.zustand = "im_graben";
    const nach = toter(0, 15);
    nach.nachzuegler = true;
    nach.drinnen = true; // draußen verhält er sich wie jeder andere (HL-50)
    denkeDraussen([drin, nach], SPIELER, true, world, kontext(), DT);
    expect(drin.ki).toBe("schlurfen");
    expect(nach.ki).toBe("schlurfen");
  });

  it("naechsteNische: die Nische, deren Angriffslinie am nächsten liegt", () => {
    for (let i = 0; i < nischen.length; i++) {
      const l = nischen[i]!.angriffsLinie;
      const mitte = {
        x: (l.a.x + l.b.x) / 2,
        y: 0,
        z: (l.a.z + l.b.z) / 2 + 3,
      };
      expect(naechsteNische(nischen, mitte)).toBe(i);
    }
  });
});
