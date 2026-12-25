// HL-71: Enfeld, Karabiner und Webbley – Kauf, Umrüsten, Upgrades, Nachladen,
// Handhabung und das Gleichgewicht im Rechenmodell.
import { describe, expect, it } from "vitest";
import { HAND_TEMPO, WAHLWAFFEN, ZIEHEN_S } from "../data/mann";
import { enfeldMk3, karabinerM98, webbleyMk6 } from "../data/neue-waffen";
import { UPGRADES, type UpgradeId } from "../data/upgrades";
import {
  alleSchusswaffen,
  langgewehrM98,
  pistoleP08,
  tankgewehrM1918,
} from "../data/waffen";
import {
  createSim,
  type Hand,
  type InputCommand,
  type LevelData,
  type SimOptions,
} from "./index";
import {
  migriere,
  neuerFortschritt,
  ruesteUm,
  startAusruestung,
  type Ausruestung,
  type Fortschritt,
} from "./fortschritt";
import { tempoFaktor, tempoMitHand } from "./gewicht";
import { bewerteEtappe, tiefsteHaltbareEtappe } from "./rechenmodell";
import { kampfwerte, kaufe, simOptionen, vollausbau } from "./upgrades";
import {
  advanceWeapon,
  createWeaponState,
  reload,
  type WeaponState,
} from "./weapon";
import type { WeaponDef } from "../data/schema";

const NEU = [enfeldMk3, karabinerM98, webbleyMk6];
const ref = (id: string) => ({ art: "gekauft" as const, id });

function gekauft(f: Fortschritt, id: UpgradeId): Fortschritt {
  const r = kaufe(f, id);
  if (!r.ok) throw new Error(r.grund);
  return r.f;
}

const reich = (): Fortschritt => ({ ...neuerFortschritt(), sold: 1000 });

describe("Neue Waffen: Kauf und Ausrüstung (HL-71)", () => {
  it("höchstens drei, alle als Schusswaffe mit Id bekannt", () => {
    expect(Object.keys(WAHLWAFFEN)).toHaveLength(3);
    expect(UPGRADES.filter((u) => u.wahl).map((u) => u.id)).toEqual(
      Object.keys(WAHLWAFFEN),
    );
    for (const w of NEU) expect(alleSchusswaffen).toContain(w);
  });

  it.each([
    ["enfeld", "langwaffe", enfeldMk3.id],
    ["karabiner", "langwaffe", karabinerM98.id],
    ["webbley", "nebenwaffe", webbleyMk6.id],
  ] as const)("%s: Kauf legt sie in den Platz", (id, platz, waffe) => {
    const vorher = reich();
    expect(ruesteUm(vorher, platz, waffe)).toBe(vorher);
    const f = gekauft(vorher, id);
    expect(f.sold).toBeLessThan(vorher.sold);
    expect(f.ausruestung[platz]).toEqual(ref(waffe));
    // Übersteht Speichern und Laden.
    expect(migriere(JSON.parse(JSON.stringify(f)))?.ausruestung).toEqual(
      f.ausruestung,
    );
  });

  it("ohne Kauf fliegt sie beim Laden aus dem Platz", () => {
    const f = reich();
    f.ausruestung.nebenwaffe = ref(webbleyMk6.id);
    expect(
      migriere(JSON.parse(JSON.stringify(f)))?.ausruestung.nebenwaffe,
    ).toBeNull();
  });

  it("Webbley ersetzt die gekaufte P08, ein getragener Fund bleibt", () => {
    const mitP08 = gekauft(reich(), "pistole");
    expect(gekauft(mitP08, "webbley").ausruestung.nebenwaffe).toEqual(
      ref(webbleyMk6.id),
    );
    const fund = {
      art: "fund" as const,
      fund: { art: "pistole" as const, zustand: 0.5 },
    };
    const f = reich();
    f.ausruestung.nebenwaffe = fund;
    expect(gekauft(f, "webbley").ausruestung.nebenwaffe).toEqual(fund);
  });

  it("Webbley geht ohne P08-Kauf in die Sim, ungekauft nicht", () => {
    const a: Ausruestung = {
      ...startAusruestung(),
      nebenwaffe: ref(webbleyMk6.id),
    };
    expect(
      simOptionen(kampfwerte({ upgrades: { webbley: 1 } }, a)).nebenwaffe,
    ).toBe(webbleyMk6);
    expect(
      simOptionen(kampfwerte({ upgrades: { pistole: 1 } }, a)).nebenwaffe,
    ).toBeNull();
  });
});

describe("Neue Waffen: Upgrades (HL-71)", () => {
  it("Spitzgeschoss und Ladedrill gelten auch für Enfeld und Karabiner", () => {
    for (const def of [enfeldMk3, karabinerM98]) {
      const a = { ...startAusruestung(), langwaffe: ref(def.id) };
      const k = kampfwerte({ upgrades: { spitzgeschoss: 1, ladedrill: 1 } }, a);
      expect(k.langwaffe?.def.basisSchaden).toBeGreaterThan(def.basisSchaden);
      expect(k.langwaffe?.def.kadenz).toBeGreaterThan(def.kadenz);
      expect(k.langwaffe?.nachladeFaktor).toBeCloseTo(0.8);
    }
  });

  it("nicht für das Tankgewehr", () => {
    const a = { ...startAusruestung(), langwaffe: ref(tankgewehrM1918.id) };
    expect(kampfwerte({ upgrades: vollausbau() }, a).langwaffe?.def).toBe(
      tankgewehrM1918,
    );
  });

  it("Nahkampfdrill lädt auch den Webbley schneller", () => {
    const a = { ...startAusruestung(), nebenwaffe: ref(webbleyMk6.id) };
    const k = kampfwerte({ upgrades: { webbley: 1, nahkampfdrill: 2 } }, a);
    expect(k.nebenwaffe?.nachladeFaktor).toBeCloseTo(0.6);
    expect(k.nebenwaffe?.nachladeS).toBeCloseTo(6 * 0.5 * 0.6);
  });
});

/** Lädt bis zum Ende und liefert die abgeworfenen Packungen. */
function lade(s: WeaponState, def: WeaponDef): number[] {
  expect(reload(s, def)).toBe(true);
  for (let i = 0; i < 1000 && s.reloading; i++) advanceWeapon(s, def, 1 / 60);
  expect(s.reloading).toBe(false);
  return s.abwurf.splice(0);
}

describe("Enfeld: zwei Ladestreifen (HL-71)", () => {
  const stand = (imLauf: number): WeaponState => ({
    ...createWeaponState(enfeldMk3),
    imLauf,
  });

  it("leer: zwei Streifen", () => {
    const s = stand(0);
    expect(lade(s, enfeldMk3)).toEqual([0]);
    expect(s.imLauf).toBe(10);
    expect(s.reserve).toBe(40);
  });

  it("ab fünf freien Plätzen passt ein Streifen dazu, ohne Verlust", () => {
    const s = stand(5);
    expect(lade(s, enfeldMk3)).toEqual([0]);
    expect(s.imLauf).toBe(10);
    expect(s.reserve).toBe(45);

    const drei = stand(3);
    lade(drei, enfeldMk3);
    expect(drei.imLauf).toBe(8);
    expect(drei.reserve).toBe(45);
    expect(drei.teilMagazine).toEqual([]);
  });

  it("sonst müssen die Patronen heraus, höchstens fünf je Streifen", () => {
    const s = stand(8);
    expect(lade(s, enfeldMk3)).toEqual([5, 3]);
    expect(s.imLauf).toBe(10);
    expect(s.reserve).toBe(40);
  });

  it("nach dem ersten Streifen unterbrochen: der zweite geht ohne Verlust", () => {
    const s = stand(0);
    reload(s, enfeldMk3);
    advanceWeapon(s, enfeldMk3, 1.6);
    expect(s.imLauf).toBe(5);
    s.reloading = false;
    lade(s, enfeldMk3);
    expect(s.imLauf).toBe(10);
    expect(s.reserve).toBe(40);
  });

  it("M98 unverändert: der Rest fällt, auch der leere Streifen", () => {
    const s = { ...createWeaponState(langgewehrM98), imLauf: 2 };
    expect(lade(s, langgewehrM98)).toEqual([2]);
    s.imLauf = 0;
    expect(lade(s, langgewehrM98)).toEqual([0]);
  });
});

describe("Webbley: Patrone für Patrone (HL-71)", () => {
  it("lädt nach, ohne etwas zu verlieren oder fallen zu lassen", () => {
    const s = { ...createWeaponState(webbleyMk6), imLauf: 2 };
    expect(lade(s, webbleyMk6)).toEqual([]);
    expect(s.imLauf).toBe(6);
    expect(s.reserve).toBe(webbleyMk6.reserve - 4);
  });
});

const ebene: LevelData = {
  boxes: [{ center: { x: 0, y: -0.5, z: 0 }, size: { x: 200, y: 1, z: 200 } }],
  spawnPoints: [{ x: 0, y: 1, z: 0 }],
};
const cmd = (
  y = 0,
  wechsel: Hand | null = null,
  b: Partial<InputCommand["buttons"]> = {},
): InputCommand => ({
  move: { x: 0, y },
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
    ...b,
  },
  wechsel,
});

describe("Neue Waffen in der Sim (HL-71)", () => {
  const tempo = (o: SimOptions): number => {
    const s = createSim(1, ebene, { handTempo: HAND_TEMPO, ...o });
    for (let i = 0; i < 60; i++) s.tick(cmd(1), 1 / 60);
    const v = s.getState().player.vel;
    return Math.hypot(v.x, v.z);
  };

  it("mit dem Karabiner in der Hand ist man schneller als mit dem M98", () => {
    expect(
      tempo({ weapon: karabinerM98 }) / tempo({ weapon: langgewehrM98 }),
    ).toBeCloseTo(0.98 / HAND_TEMPO.langwaffe, 5);
    expect(tempoMitHand(5, "langwaffe", karabinerM98)).toBeCloseTo(
      tempoFaktor(5) * 0.98,
    );
    expect(tempoMitHand(5, "langwaffe", enfeldMk3)).toBe(
      tempoMitHand(5, "langwaffe"),
    );
  });

  it("der Karabiner ist schneller gezogen", () => {
    const ziehTicks = (weapon: WeaponDef): number => {
      const s = createSim(1, ebene, { weapon });
      s.tick(cmd(0, "nahkampf"), 1 / 60);
      s.tick(cmd(0, "langwaffe"), 1 / 60);
      for (let n = 1; n < 120; n++) {
        s.tick(cmd(0, null, { fire: n % 2 === 0 }), 1 / 60);
        if (s.getState().ereignisse.some((e) => e.art === "schuss")) {
          return n;
        }
      }
      return Infinity;
    };
    const karabiner = ziehTicks(karabinerM98) / 60;
    expect(karabiner).toBeLessThan(ZIEHEN_S.langwaffe);
    expect(karabiner).toBeGreaterThan(0.1);
    expect(ziehTicks(langgewehrM98)).toBeGreaterThan(karabiner * 60);
  });

  it("jeder Lade-Block meldet sich (zweiter Streifen, jede Patrone)", () => {
    const meldungen = (o: SimOptions, hand: Hand, schuss: number): number => {
      const s = createSim(1, ebene, o);
      if (hand !== "langwaffe") s.tick(cmd(0, hand), 1 / 60);
      let n = 0;
      const lauf = (ticks: number, c: (i: number) => InputCommand) => {
        for (let i = 0; i < ticks; i++) {
          s.tick(c(i), 1 / 60);
          n += s
            .getState()
            .ereignisse.filter((e) => e.art === "nachladen").length;
        }
      };
      while ((s.getState().player.weapon?.kugelnGesamt ?? 0) > schuss)
        lauf(1, () => cmd(0, null, { fire: s.getState().tick % 2 === 0 }));
      lauf(1, () => cmd(0, null, { reload: true }));
      lauf(400, () => cmd());
      return n;
    };
    expect(meldungen({ weapon: langgewehrM98 }, "langwaffe", 45)).toBe(1);
    expect(meldungen({ weapon: enfeldMk3 }, "langwaffe", 50)).toBe(2);
    expect(meldungen({ nebenwaffe: webbleyMk6 }, "nebenwaffe", 39)).toBe(3);
  });
});

describe("Gleichgewicht im Rechenmodell (HL-71)", () => {
  const ld = (
    upgrades: Fortschritt["upgrades"],
    a: Partial<Ausruestung>,
    etappe: number,
  ) =>
    bewerteEtappe(
      kampfwerte({ upgrades }, { ...startAusruestung(), ...a }),
      etappe,
      1,
    ).ld;

  it.each([
    [enfeldMk3, langgewehrM98, "langwaffe"],
    [karabinerM98, langgewehrM98, "langwaffe"],
    [webbleyMk6, pistoleP08, "nebenwaffe"],
  ] as const)("$name ist kein stärkerer Ersatz", (neu, alt, platz) => {
    const frei = { enfeld: 1, karabiner: 1, webbley: 1, pistole: 1 };
    for (const upgrades of [frei, vollausbau()]) {
      const basis = platz === "nebenwaffe" ? { langwaffe: null } : {};
      const trage = (d: WeaponDef) => ({ ...basis, [platz]: ref(d.id) });
      let summe = 0;
      for (let n = 1; n <= 9; n++) {
        const q = ld(upgrades, trage(neu), n) / ld(upgrades, trage(alt), n);
        expect(q, `Etappe ${n}`).toBeGreaterThan(0.75);
        expect(q, `Etappe ${n}`).toBeLessThan(1.25);
        summe += q / 9;
      }
      expect(summe).toBeGreaterThan(0.88);
      expect(summe).toBeLessThan(1.05);
      const tief = (d: WeaponDef) =>
        tiefsteHaltbareEtappe(
          kampfwerte({ upgrades }, { ...startAusruestung(), ...trage(d) }),
          1,
        );
      expect(Math.abs(tief(neu) - tief(alt))).toBeLessThanOrEqual(1);
    }
  });

  it("die Empfehlung am Stopp nennt nie eine Wahlwaffe", () => {
    for (const langwaffe of [ref(langgewehrM98.id), null])
      for (let n = 3; n <= 12; n++) {
        const k = kampfwerte(
          { upgrades: {} },
          { ...startAusruestung(), langwaffe },
        );
        const id = bewerteEtappe(k, n, 1).empfehlung;
        expect(id === null || WAHLWAFFEN[id] === undefined).toBe(true);
      }
  });
});
