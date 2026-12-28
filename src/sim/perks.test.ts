// HL-73: Perks kaufen, anlegen, speichern und ihre Wirkung.
import { describe, expect, it } from "vitest";
import { PERKS, type PerkId } from "../data/perks";
import {
  langgewehrM98,
  pistoleP08,
  sturmMp18,
  tankgewehrM1918,
} from "../data/waffen";
import { migriere, neuerFortschritt, type Fortschritt } from "./fortschritt";
import {
  createSim,
  type InputCommand,
  type LevelData,
  type SimOptions,
} from "./index";
import {
  kaufePerk,
  keinePerks,
  legePerkAb,
  legePerkAn,
  mitBandelier,
  perkPlaetze,
} from "./perks";
import {
  bewerteEtappe,
  simuliereReferenzspieler,
  tiefsteHaltbareEtappe,
} from "./rechenmodell";
import {
  kampfwerte,
  simOptionen,
  traegtGekauftes,
  vollausbau,
} from "./upgrades";

const stand = (teil: Partial<Fortschritt> = {}): Fortschritt => ({
  ...neuerFortschritt(),
  ...teil,
});
const mitPerks = (...angelegt: PerkId[]): Fortschritt =>
  stand({ perks: { gekauft: angelegt, angelegt } });
const werte = (f: Fortschritt) => kampfwerte(f, f.ausruestung);

describe("Perks kaufen und anlegen", () => {
  it("ein Platz am Anfang, zwei ab Rekord Etappe 5", () => {
    expect([0, 4, 5, 9].map((rekord) => perkPlaetze({ rekord }))).toEqual([
      1, 1, 2, 2,
    ]);
  });

  it("Kauf zieht den Preis ab und legt an, wenn ein Platz frei ist", () => {
    const f = stand({ sold: 250 });
    const eins = kaufePerk(f, "bandelier");
    expect(eins.sold).toBe(160);
    expect(eins.perks).toEqual({
      gekauft: ["bandelier"],
      angelegt: ["bandelier"],
    });
    expect(f.perks).toEqual(keinePerks());
    // Zweiter Kauf: der eine Platz ist voll, der Perk bleibt nur gekauft.
    const zwei = kaufePerk(eins, "schnelllader");
    expect(zwei.sold).toBe(10);
    expect(zwei.perks).toEqual({
      gekauft: ["bandelier", "schnelllader"],
      angelegt: ["bandelier"],
    });
    expect(legePerkAn(zwei, "schnelllader")).toBe(zwei);
    const frei = legePerkAb(zwei, "bandelier");
    expect(legePerkAn(frei, "schnelllader").perks.angelegt).toEqual([
      "schnelllader",
    ]);
  });

  it("mit Rekord 5 passen zwei, der dritte nicht", () => {
    let f = stand({ sold: 999, rekord: 5 });
    for (const p of PERKS) f = kaufePerk(f, p.id);
    expect(f.perks.gekauft).toHaveLength(3);
    expect(f.perks.angelegt).toEqual(["bandelier", "ruhigerAtem"]);
  });

  it("Ungültiges ändert nichts", () => {
    const arm = stand({ sold: 89 });
    expect(kaufePerk(arm, "bandelier")).toBe(arm);
    const hat = stand({ sold: 500, perks: mitPerks("bandelier").perks });
    expect(kaufePerk(hat, "bandelier")).toBe(hat);
    expect(legePerkAn(hat, "bandelier")).toBe(hat);
    expect(legePerkAn(hat, "ruhigerAtem")).toBe(hat);
    expect(legePerkAb(hat, "ruhigerAtem")).toBe(hat);
  });
});

describe("Perks im Spielstand", () => {
  it("alter Stand ohne Perks lädt unverändert, mit leeren Perks", () => {
    const f = stand({ sold: 120, rekord: 6, upgrades: { ladedrill: 1 } });
    const alt: Partial<Fortschritt> = { ...f };
    delete alt.perks;
    expect(migriere(JSON.parse(JSON.stringify(alt)))).toEqual(f);
    expect(migriere({ ...alt, formatVersion: 1 })?.perks).toEqual(keinePerks());
  });

  it("Perks überleben Speichern und Laden", () => {
    const f = stand({
      perks: {
        gekauft: ["ruhigerAtem", "schnelllader"],
        angelegt: ["schnelllader"],
      },
    });
    expect(migriere(JSON.parse(JSON.stringify(f)))).toEqual(f);
  });

  it("Kaputtes wird bereinigt: Unbekanntes, Doppeltes, nicht Gekauftes, zu viele", () => {
    const lade = (perks: unknown, rekord = 0) =>
      migriere({ ...neuerFortschritt(), rekord, perks })?.perks;
    for (const kaputt of [null, 7, "x", [], { gekauft: "bandelier" }]) {
      expect(lade(kaputt)).toEqual(keinePerks());
    }
    expect(
      lade({
        gekauft: ["bandelier", "bandelier", "gasmaske"],
        angelegt: ["schnelllader", "bandelier", "bandelier"],
      }),
    ).toEqual({ gekauft: ["bandelier"], angelegt: ["bandelier"] });
    const alle = PERKS.map((p) => p.id);
    expect(lade({ gekauft: alle, angelegt: alle })?.angelegt).toHaveLength(1);
    expect(lade({ gekauft: alle, angelegt: alle }, 5)?.angelegt).toHaveLength(
      2,
    );
  });
});

describe("Wirkung der Perks", () => {
  it("gekauft, aber nicht angelegt wirkt nicht", () => {
    const f = stand({
      perks: { gekauft: PERKS.map((p) => p.id), angelegt: [] },
    });
    expect(simOptionen(werte(f))).toEqual(simOptionen(werte(stand())));
    expect(werte(f).langwaffe?.def).toBe(langgewehrM98);
  });

  it("Bandelier: +50 % Reserve in ganzen Packungen, nur die Langwaffe", () => {
    const reserve = (def: typeof langgewehrM98) =>
      mitBandelier(def, ["bandelier"]).reserve;
    expect(reserve(langgewehrM98)).toBe(70);
    expect(reserve(sturmMp18)).toBe(180);
    expect(reserve(tankgewehrM1918)).toBe(30);
    const f: Fortschritt = {
      ...mitPerks("bandelier"),
      upgrades: { pistole: 1, spitzgeschoss: 1 },
      ausruestung: {
        ...neuerFortschritt().ausruestung,
        nebenwaffe: { art: "gekauft", id: pistoleP08.id },
      },
    };
    const k = werte(f);
    expect(k.langwaffe?.def).toMatchObject({ reserve: 70, basisSchaden: 98 });
    expect(k.nebenwaffe?.def.reserve).toBe(pistoleP08.reserve);
  });

  it("Schnelllader: −30 % für jede Schusswaffe, mal Ladedrill und Nahkampfdrill", () => {
    const f: Fortschritt = {
      ...mitPerks("schnelllader"),
      upgrades: { pistole: 1, ladedrill: 2, nahkampfdrill: 1 },
      ausruestung: {
        ...neuerFortschritt().ausruestung,
        nebenwaffe: { art: "gekauft", id: pistoleP08.id },
      },
    };
    const o = simOptionen(werte(f));
    expect(o.nachladeFaktor).toBeCloseTo(0.6 * 0.7);
    expect(o.nebenNachladeFaktor).toBeCloseTo(0.8 * 0.7);
    const mp = werte({
      ...f,
      ausruestung: {
        ...f.ausruestung,
        langwaffe: { art: "gekauft", id: sturmMp18.id },
      },
    });
    expect(mp.langwaffe?.nachladeFaktor).toBeCloseTo(0.7);
  });
});

const DT = 1 / 60;
const ebene: LevelData = {
  boxes: [{ center: { x: 0, y: -0.5, z: 0 }, size: { x: 200, y: 1, z: 200 } }],
  spawnPoints: [{ x: 0, y: 1, z: 0 }],
};
const zielen = (wechsel?: InputCommand["wechsel"]): InputCommand => ({
  move: { x: 0, y: 0 },
  look: { dx: 0, dy: 0 },
  ...(wechsel === undefined ? {} : { wechsel }),
  buttons: {
    fire: false,
    aim: true,
    sprint: false,
    interact: false,
    ability: false,
    jump: false,
    reload: false,
    nahkampf: false,
  },
});

describe("Perks in der Sim", () => {
  it("Bandelier: Der Einsatz beginnt mit 70 Schuss Reserve", () => {
    const sim = createSim(1, ebene, simOptionen(werte(mitPerks("bandelier"))));
    expect(sim.getState().player.weapon?.reserve).toBe(70);
  });

  it("Ruhiger Atem: Langwaffe schwankt ×0,6, die Pistole wie immer", () => {
    /** Zielpunkt nach 3 s Zielen. */
    const yaw = (o: SimOptions, hand: "langwaffe" | "nebenwaffe") => {
      const sim = createSim(3, ebene, {
        ...o,
        nebenwaffe: pistoleP08,
        schwanken: true,
      });
      sim.tick(zielen(hand), DT);
      for (let i = 0; i < 180; i++) sim.tick(zielen(), DT);
      expect(sim.getState().player.hand).toBe(hand);
      return sim.getState().player.schwanken.yaw;
    };
    const ohne = simOptionen(werte(stand()));
    const mit = simOptionen(werte(mitPerks("ruhigerAtem")));
    expect(yaw(ohne, "langwaffe")).not.toBe(0);
    expect(yaw(mit, "langwaffe") / yaw(ohne, "langwaffe")).toBeCloseTo(0.6);
    expect(yaw(mit, "nebenwaffe")).toBe(yaw(ohne, "nebenwaffe"));
  });
});

describe("Perks im Rechenmodell", () => {
  it("Die Empfehlung rechnet mit den angelegten Perks weiter", () => {
    // Nur Ausdauer fehlt, und die bringt weniger als der Schnelllader: Fiele
    // der Perk beim Vergleich weg, gäbe es gar keine Empfehlung mehr.
    const u = { ...vollausbau(), ausdauer: 0 };
    const k = kampfwerte(
      { upgrades: u, perks: mitPerks("schnelllader").perks },
      traegtGekauftes(u, neuerFortschritt().ausruestung),
    );
    expect(bewerteEtappe(k, 12, 1).empfehlung).toBe("ausdauer");
  });

  it("Schnelllader macht die Startausrüstung nicht zu stark (Etappe 4 bleibt zu schwer)", () => {
    expect(
      tiefsteHaltbareEtappe(werte(mitPerks("schnelllader")), 1),
    ).toBeLessThan(4);
  });

  it("Vollausbau kommt mit Schnelllader höchstens eine Etappe tiefer", () => {
    const u = vollausbau();
    const a = traegtGekauftes(u, neuerFortschritt().ausruestung);
    const ohne = tiefsteHaltbareEtappe(kampfwerte({ upgrades: u }, a), 1);
    const mit = tiefsteHaltbareEtappe(
      kampfwerte({ upgrades: u, perks: mitPerks("schnelllader").perks }, a),
      1,
    );
    expect(mit - ohne).toBeGreaterThanOrEqual(0);
    expect(mit - ohne).toBeLessThanOrEqual(1);
  });

  it("Alle Perks kosten weniger als ein Fünftel aller Upgrades", () => {
    expect(PERKS.reduce((s, p) => s + p.preis, 0)).toBe(350);
    // Der Referenzspieler kauft keine Perks: Der Korridor bleibt (§16.4).
    expect(simuliereReferenzspieler(1).etappenBisAllesGekauft).toBeCloseTo(21);
  });
});
