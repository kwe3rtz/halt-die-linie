import { describe, expect, it } from "vitest";
import { createCollisionWorld, type CollisionWorld } from "./collision";
import {
  advanceWeapon,
  brichNachladenAb,
  createWeaponState,
  fire,
  fuelleReserve,
  hebeMagazinAuf,
  kugelnGesamt,
  nachladeBlockS,
  nachladeVollS,
  packungGroesse,
  reload,
  reserveEinheit,
  reservePackungen,
  type FireButtons,
} from "./weapon";
import type { WeaponDef } from "../data/schema";
import {
  alleSchusswaffen,
  langgewehrM98,
  pistoleP08,
  sturmMp18,
  tankgewehrM1918,
} from "../data/waffen";

const DT = 1 / 60;

function makeDef(over: Partial<WeaponDef> = {}): WeaponDef {
  return {
    id: "test",
    name: "Testwaffe",
    category: "repetiergewehr",
    feuerModus: "repetierer",
    basisSchaden: 50,
    durchschlag: 100,
    durchschlagZiele: 2,
    kadenz: 60, // cooldown = 1 s
    magazin: 5,
    reserve: 20,
    nachladeArt: "ladestreifen",
    handling: {
      reichweiteOptimal: 30,
      muendungsV: 420,
      schadenAbfallMin: 0.8,
      reichweiteMax: 100,
      streuung: 0,
      rueckstoss: 0,
    },
    nation: "neutral",
    wandwaffe: false,
    feelTags: [],
    gefuehl: {
      rueckstoss: {
        rad: 0.05,
        dauerMs: 220,
        seit: 0.3,
        streuung: 0.25,
        klettern: 0.004,
        kletternAbklingMs: 600,
      },
    },
    gewichtKg: 0,
    ...over,
  };
}

const emptyWorld: CollisionWorld = createCollisionWorld({
  boxes: [],
  spawnPoints: [],
});
const origin = { x: 0, y: 0, z: 0 };
const forward = { x: 0, y: 0, z: 1 };
const PRESS: FireButtons = { gedrueckt: true, flanke: true };
const HOLD: FireButtons = { gedrueckt: true, flanke: false };
const NICHTS: FireButtons = { gedrueckt: false, flanke: false };

function shoot(state: Parameters<typeof fire>[0], def: WeaponDef, btn = PRESS) {
  return fire(state, emptyWorld, origin, forward, def, btn);
}

describe("weapon — feuern & cooldown", () => {
  it("feuert bei der Flanke und sperrt bis der Cooldown abgelaufen ist", () => {
    const def = makeDef();
    const state = createWeaponState(def);

    expect(shoot(state, def).schuss).toBe(true);
    expect(state.imLauf).toBe(4);
    expect(state.cooldown).toBeCloseTo(1, 5);

    // Sofort nochmal: Cooldown blockt.
    expect(shoot(state, def).schuss).toBe(false);
    expect(state.imLauf).toBe(4);

    advanceWeapon(state, def, 1);
    expect(state.cooldown).toBe(0);
    expect(shoot(state, def).schuss).toBe(true);
    expect(state.imLauf).toBe(3);
  });

  it("Repetierer feuert nur auf Flanke, nicht im Halten", () => {
    const def = makeDef();
    const state = createWeaponState(def);
    expect(shoot(state, def, HOLD).schuss).toBe(false);
  });

  it("Vollauto feuert solange gehalten (nach Cooldown)", () => {
    const def = makeDef({ feuerModus: "vollauto", kadenz: 600 });
    const state = createWeaponState(def);
    expect(shoot(state, def, HOLD).schuss).toBe(true);
    advanceWeapon(state, def, 0.1);
    expect(shoot(state, def, HOLD).schuss).toBe(true);
    expect(state.imLauf).toBe(3);
  });

  it("Sturm-MP 18 (AP6-06, echte Def): Vollauto hält Feuer, Kadenz-Cooldown greift", () => {
    // Die Testwaffe aus dem Spielpfad — hier durch dieselbe Feuerlogik wie der
    // Default. Vollauto: feuert bei gedrückter Taste, danach sperrt der aus der
    // Kadenz (450/min) abgeleitete Cooldown (60/450 ≈ 0,133 s).
    const state = createWeaponState(sturmMp18);
    expect(state.imLauf).toBe(20);
    expect(shoot(state, sturmMp18, HOLD).schuss).toBe(true);
    expect(state.cooldown).toBeCloseTo(60 / 450, 5);
    // Taste bleibt gedrückt, aber der Cooldown läuft noch.
    expect(shoot(state, sturmMp18, HOLD).schuss).toBe(false);
    advanceWeapon(state, sturmMp18, 60 / 450);
    expect(shoot(state, sturmMp18, HOLD).schuss).toBe(true);
    expect(state.imLauf).toBe(18);
    // Magazin-Nachladen (HL-21): Restmunition verfällt erst am Blockende.
    reload(state, sturmMp18);
    expect(state.imLauf).toBe(18);
    advanceWeapon(state, sturmMp18, 2.2);
    expect(state.imLauf).toBe(20);
    expect(state.reserve).toBe(100);
  });

  it("leergeschossen: kein Schuss mehr ohne Nachladen", () => {
    const def = makeDef();
    const state = createWeaponState(def);
    for (let i = 0; i < 5; i += 1) {
      expect(shoot(state, def).schuss).toBe(true);
      advanceWeapon(state, def, 1);
    }
    expect(state.imLauf).toBe(0);
    expect(shoot(state, def).schuss).toBe(false);
  });
});

describe("weapon — nachladen", () => {
  function advanceUntilDone(
    state: ReturnType<typeof createWeaponState>,
    def: WeaponDef,
  ): void {
    for (let i = 0; i < 20000 && state.reloading; i += 1) {
      advanceWeapon(state, def, DT);
    }
  }

  it("ladestreifen: blockweise +5, unterbrechbar, Teilfortschritt bleibt", () => {
    const def = makeDef({
      nachladeArt: "ladestreifen",
      magazin: 10,
      reserve: 20,
    });
    const state = createWeaponState(def);
    state.imLauf = 0;

    reload(state, def);
    expect(state.reloading).toBe(true);

    // Ein Streifen fertig.
    advanceWeapon(state, def, 1.6);
    expect(state.imLauf).toBe(5);
    expect(state.reserve).toBe(15);
    expect(state.reloading).toBe(true); // zweiter Streifen läuft

    // Feuern unterbricht — die 5 geladenen bleiben.
    const res = shoot(state, def);
    expect(res.schuss).toBe(false);
    expect(state.reloading).toBe(false);
    expect(state.imLauf).toBe(5);

    // HL-21: Erneutes Nachladen wirft die 5 im Gewehr am Ende des ersten
    // Streifens weg; der zweite Streifen (Magazin 10) füllt wieder auf.
    reload(state, def);
    advanceUntilDone(state, def);
    expect(state.imLauf).toBe(10);
    expect(state.reserve).toBe(5);
  });

  it("magazin (HL-21): ein Block, Restmunition im alten Magazin verfällt am Blockende", () => {
    const def = makeDef({ nachladeArt: "magazin", magazin: 8, reserve: 20 });
    const state = createWeaponState(def);
    state.imLauf = 3;

    reload(state, def);
    expect(state.imLauf).toBe(3); // Rest bleibt bis zum Blockende

    advanceWeapon(state, def, 2.2);
    expect(state.imLauf).toBe(8);
    expect(state.reserve).toBe(12);
    expect(state.reloading).toBe(false);
  });

  it("ohne Reserve kein Nachladen", () => {
    const def = makeDef({ reserve: 0 });
    const state = createWeaponState(def);
    state.imLauf = 0;
    reload(state, def);
    expect(state.reloading).toBe(false);
    expect(state.imLauf).toBe(0);
  });

  it("volles Magazin: reload ist ein No-op", () => {
    const def = makeDef();
    const state = createWeaponState(def);
    reload(state, def);
    expect(state.reloading).toBe(false);
    expect(state.reserve).toBe(def.reserve);
  });

  it("letzter Streifen lädt nur so viel wie die Reserve hergibt", () => {
    const def = makeDef({
      nachladeArt: "ladestreifen",
      magazin: 10,
      reserve: 3,
    });
    const state = createWeaponState(def);
    state.imLauf = 0;
    reload(state, def);
    advanceWeapon(state, def, 1.6);
    expect(state.imLauf).toBe(3);
    expect(state.reserve).toBe(0);
    expect(state.reloading).toBe(false);
  });
});

describe("weapon — hitscan", () => {
  it("trifft eine Wand und liefert Punkt + Distanz", () => {
    const world = createCollisionWorld({
      boxes: [{ center: { x: 0, y: 0, z: 10 }, size: { x: 4, y: 4, z: 1 } }],
      spawnPoints: [],
    });
    const def = makeDef();
    const state = createWeaponState(def);
    const res = fire(state, world, origin, forward, def, PRESS);
    expect(res.schuss).toBe(true);
    expect(res.treffer).toBeDefined();
    expect(res.treffer?.distanz).toBeCloseTo(9.5, 5); // Wand-minZ
    expect(res.treffer?.punkt.z).toBeCloseTo(9.5, 5);
  });

  it("trifft nichts jenseits der maximalen Reichweite", () => {
    const world = createCollisionWorld({
      boxes: [{ center: { x: 0, y: 0, z: 500 }, size: { x: 4, y: 4, z: 1 } }],
      spawnPoints: [],
    });
    const def = makeDef();
    const state = createWeaponState(def);
    const res = fire(state, world, origin, forward, def, PRESS);
    expect(res.schuss).toBe(true);
    expect(res.treffer).toBeUndefined();
  });
});

describe("weapon — Vormerkung (#34)", () => {
  it("klick während des repetierens wird vorgemerkt und löst nach dem repetieren aus", () => {
    const def = makeDef();
    const state = createWeaponState(def);
    expect(shoot(state, def).schuss).toBe(true);
    advanceWeapon(state, def, 0.9);
    // Noch 0,1 s Cooldown: kein Schuss, aber vorgemerkt.
    expect(shoot(state, def).schuss).toBe(false);

    let ticks = 0;
    let geschossen = false;
    while (!geschossen && ticks < 60) {
      advanceWeapon(state, def, DT);
      ticks += 1;
      geschossen = shoot(state, def, NICHTS).schuss;
    }
    expect(geschossen).toBe(true);
    expect(ticks).toBeLessThanOrEqual(Math.ceil(0.1 / DT) + 1);
    expect(state.imLauf).toBe(3);
  });

  it("klick früher als der puffer verfällt", () => {
    const def = makeDef();
    const state = createWeaponState(def);
    expect(shoot(state, def).schuss).toBe(true);
    advanceWeapon(state, def, 0.5);
    // 0,5 s Cooldown übrig, die Vormerkung (0,2 s) verfällt vorher.
    expect(shoot(state, def).schuss).toBe(false);
    for (let i = 0; i < 60; i += 1) {
      advanceWeapon(state, def, DT);
      expect(shoot(state, def, NICHTS).schuss).toBe(false);
    }
    expect(state.imLauf).toBe(4);
  });

  it("gedrückt halten mit M98 ergibt nur einen schuss", () => {
    const def = langgewehrM98;
    const state = createWeaponState(def);
    expect(shoot(state, def, PRESS).schuss).toBe(true);
    for (let i = 0; i < 300; i += 1) {
      advanceWeapon(state, def, DT);
      shoot(state, def, HOLD);
    }
    expect(state.imLauf).toBe(def.magazin - 1);
  });

  it("vormerkung bricht das nachladen nicht ab", () => {
    const def = makeDef();
    const state = createWeaponState(def);
    state.imLauf = 2;
    expect(shoot(state, def).schuss).toBe(true);
    // Klick im Cooldown: vorgemerkt.
    expect(shoot(state, def).schuss).toBe(false);
    reload(state, def);
    expect(state.reloading).toBe(true);
    advanceWeapon(state, def, DT);
    expect(shoot(state, def, NICHTS).schuss).toBe(false);
    expect(state.reloading).toBe(true);
  });

  it("echter klick während des ladestreifen-nachladens bricht ab und der vorgemerkte schuss fällt im nächsten tick", () => {
    const def = makeDef({ nachladeArt: "ladestreifen" });
    const state = createWeaponState(def);
    state.imLauf = 2;
    reload(state, def);
    expect(state.reloading).toBe(true);
    // Echter Klick: bricht das Nachladen ab, in diesem Tick kein Schuss.
    const res = shoot(state, def, PRESS);
    expect(res.schuss).toBe(false);
    expect(state.reloading).toBe(false);
    // Nächster Tick ohne neuen Klick: die Vormerkung löst aus.
    advanceWeapon(state, def, DT);
    expect(shoot(state, def, NICHTS).schuss).toBe(true);
    expect(state.imLauf).toBe(1);
  });

  it("klick auf leeres magazin wird nicht vorgemerkt", () => {
    const def = makeDef();
    const state = createWeaponState(def);
    state.imLauf = 0;
    expect(shoot(state, def).schuss).toBe(false);
    expect(state.vorgemerkt).toBe(0);
  });

  it("MP 18 feuert beim halten weiter", () => {
    const state = createWeaponState(sturmMp18);
    let schuesse = 0;
    for (let i = 0; i < 60; i += 1) {
      if (i > 0) advanceWeapon(state, sturmMp18, DT);
      if (shoot(state, sturmMp18, i === 0 ? PRESS : HOLD).schuss) schuesse += 1;
    }
    expect(schuesse).toBeGreaterThan(3);
    expect(state.vorgemerkt).toBe(0);
  });
});

describe("weapon — leer und nachladen-rückgabe (HL-03)", () => {
  it("repetierer: jeder klick auf leeres magazin meldet leer, vormerkung nicht", () => {
    const def = makeDef();
    const state = createWeaponState(def);
    state.imLauf = 0;
    expect(shoot(state, def, PRESS).leer).toBe(true);
    expect(shoot(state, def, HOLD).leer).toBeUndefined();
    expect(shoot(state, def, NICHTS).leer).toBeUndefined();
    expect(shoot(state, def, PRESS).leer).toBe(true);
  });

  it("vollauto: gehalten nur ein leer, nach loslassen wieder", () => {
    const state = createWeaponState(sturmMp18);
    state.imLauf = 0;
    expect(shoot(state, sturmMp18, PRESS).leer).toBe(true);
    expect(shoot(state, sturmMp18, HOLD).leer).toBeUndefined();
    expect(shoot(state, sturmMp18, HOLD).leer).toBeUndefined();
    shoot(state, sturmMp18, NICHTS);
    expect(shoot(state, sturmMp18, PRESS).leer).toBe(true);
  });

  it("kein leer während des nachladens", () => {
    const state = createWeaponState(sturmMp18);
    state.imLauf = 3;
    expect(reload(state, sturmMp18)).toBe(true);
    expect(state.imLauf).toBe(3); // HL-21: Verlust erst am Blockende
    expect(shoot(state, sturmMp18, PRESS).leer).toBeUndefined();
  });

  it("vollauto: gehaltener abzug meldet leer erneut, wenn das magazin nach nachladen wieder leerläuft", () => {
    const state = createWeaponState(sturmMp18);
    state.imLauf = 0;
    expect(shoot(state, sturmMp18, PRESS).leer).toBe(true);
    expect(shoot(state, sturmMp18, HOLD).leer).toBeUndefined();
    // Nachladen fertig (Abzug bleibt gehalten), Magazin hat wieder 1 Schuss.
    state.imLauf = 1;
    state.cooldown = 0;
    expect(shoot(state, sturmMp18, HOLD).schuss).toBe(true);
    state.cooldown = 0;
    expect(shoot(state, sturmMp18, HOLD).leer).toBe(true);
  });

  it("reload meldet, ob ein nachladen gestartet wurde", () => {
    const def = makeDef();
    const state = createWeaponState(def);
    expect(reload(state, def)).toBe(false); // voll
    state.imLauf = 2;
    expect(reload(state, def)).toBe(true);
    expect(reload(state, def)).toBe(false); // läuft schon
    state.reloading = false;
    state.reserve = 0;
    expect(reload(state, def)).toBe(false); // keine Reserve
  });
});

describe("weapon — Nachladezeit und Faktor (HL-10)", () => {
  it("nachladeFaktor 0,8: Ladestreifen nach 1,28 s statt 1,6 s", () => {
    const state = createWeaponState(langgewehrM98, 0.8);
    expect(state.nachladeFaktor).toBe(0.8);
    state.imLauf = 0;
    expect(reload(state, langgewehrM98)).toBe(true);
    advanceWeapon(state, langgewehrM98, 1.27);
    expect(state.reloading).toBe(true);
    expect(state.imLauf).toBe(0);
    advanceWeapon(state, langgewehrM98, 0.02);
    expect(state.imLauf).toBe(5);
    expect(state.reloading).toBe(false);
  });

  it("ohne Faktor bleibt es bei 1,6 s je Streifen", () => {
    const state = createWeaponState(langgewehrM98);
    expect(state.nachladeFaktor).toBe(1);
    state.imLauf = 0;
    reload(state, langgewehrM98);
    advanceWeapon(state, langgewehrM98, 1.59);
    expect(state.reloading).toBe(true);
    advanceWeapon(state, langgewehrM98, 0.02);
    expect(state.imLauf).toBe(5);
  });

  it("nachladeBlockS / nachladeVollS: M98 1,6, P08 1,6 (eigene Dauer), MP 18 2,2", () => {
    expect(nachladeBlockS(langgewehrM98)).toBe(1.6);
    expect(nachladeVollS(langgewehrM98)).toBe(1.6);
    expect(nachladeBlockS(pistoleP08)).toBe(1.6);
    expect(nachladeVollS(pistoleP08)).toBe(1.6);
    expect(nachladeVollS(sturmMp18)).toBe(2.2);
    // Ladestreifen mit 10 Schuss: zwei Streifen.
    expect(nachladeVollS(makeDef({ magazin: 10 }))).toBeCloseTo(3.2, 9);
  });

  it("P08 lädt ihr Magazin in 1,6 s statt der Art-Dauer 2,2 s", () => {
    const state = createWeaponState(pistoleP08);
    state.imLauf = 3;
    reload(state, pistoleP08);
    advanceWeapon(state, pistoleP08, 1.59);
    expect(state.reloading).toBe(true);
    advanceWeapon(state, pistoleP08, 0.02);
    expect(state.imLauf).toBe(8);
    expect(state.reserve).toBe(40);
  });
});

describe("weapon — Pistole P08 (HL-12)", () => {
  it("P08: 34 Schaden, höchstens 3 Schuss/s, Magazin 8, Nachladen 1,6 s, Reserve 48, 0,9 kg", () => {
    expect(pistoleP08).toMatchObject({
      basisSchaden: 34,
      durchschlag: 35,
      feuerModus: "halbauto",
      magazin: 8,
      reserve: 48,
      gewichtKg: 0.9,
    });
    expect(nachladeVollS(pistoleP08)).toBe(1.6);

    // Reihenfolge wie in der Sim: erst die Timer, dann der Abzug.
    function schussTicks(knopf: (i: number) => FireButtons): number[] {
      const state = createWeaponState(pistoleP08);
      const ticks: number[] = [];
      for (let i = 0; i < 60; i += 1) {
        advanceWeapon(state, pistoleP08, DT);
        if (shoot(state, pistoleP08, knopf(i)).schuss) ticks.push(i);
      }
      return ticks;
    }
    // Flanke in jedem zweiten Tick: höchstens 3 Schuss in der Sekunde.
    expect(schussTicks((i) => (i % 2 === 0 ? PRESS : NICHTS))).toEqual([
      0, 20, 40,
    ]);
    // Halbauto: dauerhaft gehalten ist nur ein Schuss.
    expect(schussTicks((i) => (i === 0 ? PRESS : HOLD))).toEqual([0]);

    // Nach 3 Schüssen nachladen: voller Wechsel, der Rest verfällt.
    const state = createWeaponState(pistoleP08);
    state.imLauf = 5;
    expect(reload(state, pistoleP08)).toBe(true);
    for (let i = 0; i < 95; i += 1) advanceWeapon(state, pistoleP08, DT);
    expect(state.reloading).toBe(true);
    for (let i = 0; i < 2; i += 1) advanceWeapon(state, pistoleP08, DT);
    expect(state.reloading).toBe(false);
    expect(state.imLauf).toBe(8);
    expect(state.reserve).toBe(40);
  });
});

describe("Nachladen und Schussbereitschaft (Spieltest 14.12.)", () => {
  it("Tankgewehr: nach fertigem Nachladen sofort schussbereit, auch bei langsamem Verschluss", () => {
    const def = tankgewehrM1918;
    const state = createWeaponState(def);
    const r = fire(
      state,
      emptyWorld,
      { x: 0, y: 1, z: 0 },
      { x: 0, y: 0, z: 1 },
      def,
      {
        gedrueckt: true,
        flanke: true,
      },
    );
    expect(r.schuss).toBe(true);
    expect(reload(state, def)).toBe(true);
    let t = 0;
    while (state.reloading) {
      advanceWeapon(state, def, DT);
      t += DT;
    }
    expect(state.imLauf).toBe(1);
    expect(state.cooldown).toBe(0);
    expect(t).toBeCloseTo(nachladeBlockS(def), 1);
  });
});

describe("Hardcore-Nachladen (HL-21)", () => {
  function bisFertig(
    state: ReturnType<typeof createWeaponState>,
    def: WeaponDef,
  ): void {
    for (let i = 0; i < 20000 && state.reloading; i += 1) {
      advanceWeapon(state, def, DT);
    }
  }

  it("M98 mit 1 Patrone: nach 1,6 s 5 im Gewehr, Reserve 45→40, 1 Patrone verloren", () => {
    const state = createWeaponState(langgewehrM98);
    state.imLauf = 1;
    state.reserve = 45;
    expect(reload(state, langgewehrM98)).toBe(true);
    bisFertig(state, langgewehrM98);
    expect(state.imLauf).toBe(5);
    expect(state.reserve).toBe(40);
    expect(reservePackungen(state, langgewehrM98)).toBe(8);
  });

  it("P08 mit 3 Schuss: volles Magazin, 3 weg, Reserve −1 Magazin", () => {
    const state = createWeaponState(pistoleP08);
    state.imLauf = 3;
    state.reserve = 48;
    reload(state, pistoleP08);
    bisFertig(state, pistoleP08);
    expect(state.imLauf).toBe(8);
    expect(state.reserve).toBe(40);
    expect(reservePackungen(state, pistoleP08)).toBe(5);
  });

  it("Abbruch vor Blockende verliert nichts (M98)", () => {
    const state = createWeaponState(langgewehrM98);
    state.imLauf = 2;
    state.reserve = 45;
    reload(state, langgewehrM98);
    advanceWeapon(state, langgewehrM98, 1.0);
    brichNachladenAb(state);
    expect(state.imLauf).toBe(2);
    expect(state.reserve).toBe(45);
    expect(state.verwerfen).toBe(false);
  });

  it("Abbruch vor Blockende verliert nichts (P08)", () => {
    const state = createWeaponState(pistoleP08);
    state.imLauf = 3;
    reload(state, pistoleP08);
    advanceWeapon(state, pistoleP08, 1.0);
    brichNachladenAb(state);
    expect(state.imLauf).toBe(3);
    expect(state.reserve).toBe(48);
  });

  it("Klick bricht M98-Nachladen ab, Rest bleibt", () => {
    const state = createWeaponState(langgewehrM98);
    state.imLauf = 2;
    reload(state, langgewehrM98);
    advanceWeapon(state, langgewehrM98, 0.5);
    shoot(state, langgewehrM98, PRESS);
    expect(state.reloading).toBe(false);
    expect(state.verwerfen).toBe(false);
    expect(state.imLauf).toBe(2);
    expect(state.reserve).toBe(langgewehrM98.reserve);
    // Ein späteres Nachladen verwirft wieder erst am Ende.
    reload(state, langgewehrM98);
    advanceWeapon(state, langgewehrM98, 1.5);
    expect(state.imLauf).toBe(2);
    advanceWeapon(state, langgewehrM98, 0.2);
    expect(state.imLauf).toBe(5);
    expect(state.reserve).toBe(langgewehrM98.reserve - 5);
  });

  it("P08-Magazinwechsel ist per Klick nicht unterbrechbar", () => {
    const state = createWeaponState(pistoleP08);
    state.imLauf = 3;
    reload(state, pistoleP08);
    shoot(state, pistoleP08, PRESS);
    expect(state.reloading).toBe(true);
  });

  it("voll oder ohne Reserve startet kein Nachladen", () => {
    const voll = createWeaponState(langgewehrM98);
    expect(reload(voll, langgewehrM98)).toBe(false);
    expect(voll.verwerfen).toBe(false);
    expect(voll.imLauf).toBe(langgewehrM98.magazin);

    const leer = createWeaponState(langgewehrM98);
    leer.imLauf = 2;
    leer.reserve = 0;
    expect(reload(leer, langgewehrM98)).toBe(false);
    expect(leer.imLauf).toBe(2);
    expect(leer.reloading).toBe(false);
  });

  it("Reserve unter einer Packung lädt den Rest", () => {
    const state = createWeaponState(langgewehrM98);
    state.imLauf = 0;
    state.reserve = 3;
    reload(state, langgewehrM98);
    bisFertig(state, langgewehrM98);
    expect(state.imLauf).toBe(3);
    expect(state.reserve).toBe(0);
  });

  it("Depot-Auffüllen während des Nachladens: der Block nimmt eine volle Packung", () => {
    const state = createWeaponState(langgewehrM98);
    state.imLauf = 1;
    state.reserve = 3;
    reload(state, langgewehrM98);
    state.reserve = 45;
    bisFertig(state, langgewehrM98);
    expect(state.imLauf).toBe(5);
    expect(state.reserve).toBe(40);
  });

  it("packungGroesse/reserveEinheit: M98 5/streifen, P08 8/magazin, MP18 20/magazin", () => {
    expect(packungGroesse(langgewehrM98)).toBe(5);
    expect(reserveEinheit(langgewehrM98)).toBe("streifen");
    expect(packungGroesse(pistoleP08)).toBe(8);
    expect(reserveEinheit(pistoleP08)).toBe("magazin");
    expect(packungGroesse(sturmMp18)).toBe(20);
    expect(reserveEinheit(sturmMp18)).toBe("magazin");
    const einzeln = makeDef({ nachladeArt: "einzeln" });
    expect(packungGroesse(einzeln)).toBe(1);
    expect(reserveEinheit(einzeln)).toBe("schuss");
  });

  it("reservePackungen rundet auf", () => {
    const state = createWeaponState(langgewehrM98);
    state.reserve = 11;
    expect(reservePackungen(state, langgewehrM98)).toBe(3);
  });
});

describe("weapon — Gegner-Treffer entlang des Strahls (HL-26)", () => {
  const ziel = (id: number, z: number) => ({
    id,
    pos: { x: 0, y: -1.6, z },
    radius: 0.35,
    height: 1.8,
  });
  // Strahl aus (0,0,0) nach +z; Fuß bei y = −1,6 → Treffer auf Höhe 1,6 (Kopf).
  const schiesse = (
    ziele: ReturnType<typeof ziel>[],
    world: CollisionWorld = emptyWorld,
  ) => {
    const def = makeDef();
    return fire(
      createWeaponState(def),
      world,
      origin,
      forward,
      def,
      PRESS,
      ziele,
    );
  };

  it("liefert zwei hintereinander stehende Ziele nach Entfernung sortiert", () => {
    // Absichtlich in falscher Reihenfolge übergeben.
    const r = schiesse([ziel(2, 8), ziel(1, 4)]);
    expect(r.gegnerTreffer?.map((t) => t.enemyId)).toEqual([1, 2]);
    expect(r.gegnerTreffer?.[0]?.distanz).toBeLessThan(
      r.gegnerTreffer?.[1]?.distanz ?? 0,
    );
    expect(r.treffer?.enemyId).toBe(1);
  });

  it("ein Ziel hinter einer Wand wird nicht getroffen", () => {
    const wand = createCollisionWorld({
      boxes: [{ center: { x: 0, y: 0, z: 6 }, size: { x: 10, y: 10, z: 1 } }],
      spawnPoints: [],
    });
    const r = schiesse([ziel(1, 4), ziel(2, 9)], wand);
    expect(r.gegnerTreffer?.map((t) => t.enemyId)).toEqual([1]);
  });

  it("ohne Gegner-Treffer kein gegnerTreffer, treffer bleibt der Level-Treffer", () => {
    const wand = createCollisionWorld({
      boxes: [{ center: { x: 0, y: 0, z: 6 }, size: { x: 10, y: 10, z: 1 } }],
      spawnPoints: [],
    });
    const r = schiesse([ziel(2, 9)], wand);
    expect(r.gegnerTreffer).toBeUndefined();
    expect(r.treffer?.enemyId).toBeUndefined();
    expect(r.treffer?.distanz).toBeCloseTo(5.5, 5);
  });
});

describe("weapon — Tankgewehr M1918 (HL-26)", () => {
  it("hat die Setzungen und steht in alleSchusswaffen", () => {
    const d = tankgewehrM1918;
    expect(d.basisSchaden).toBe(200);
    expect(d.durchschlag).toBe(300);
    expect(d.kadenz).toBe(12);
    expect(d.magazin).toBe(1);
    expect(d.nachladeArt).toBe("einzeln");
    expect(d.nachladeS).toBe(4);
    expect(d.reserve).toBe(20);
    expect(d.handling.reichweiteOptimal).toBe(80);
    expect(d.handling.reichweiteMax).toBe(160);
    expect(d.handling.streuung).toBe(0.02);
    expect(d.gewichtKg).toBe(15.9);
    expect(d.gefuehl.rueckstoss.rad).toBeGreaterThan(
      langgewehrM98.gefuehl.rueckstoss.rad,
    );
    expect(alleSchusswaffen).toContain(tankgewehrM1918);
  });
});

describe("Magazine fallen lassen (HL-28)", () => {
  function nachladenFertig(
    state: ReturnType<typeof createWeaponState>,
    def: WeaponDef,
  ): void {
    reload(state, def);
    for (let i = 0; i < 600 && state.reloading; i++)
      advanceWeapon(state, def, DT);
  }

  it("M98 mit 2 Kugeln: Streifen mit 2 fällt, Reserve hat einen Streifen weniger", () => {
    const state = createWeaponState(langgewehrM98);
    state.imLauf = 2;
    nachladenFertig(state, langgewehrM98);
    expect(state.abwurf).toEqual([2]);
    expect(state.imLauf).toBe(5);
    expect(state.reserve).toBe(40);
    expect(reservePackungen(state, langgewehrM98)).toBe(8);
  });

  it("Aufheben: Reserve hat zusätzlich einen Streifen mit 2", () => {
    const state = createWeaponState(langgewehrM98);
    state.imLauf = 2;
    nachladenFertig(state, langgewehrM98);
    hebeMagazinAuf(state, langgewehrM98, 2);
    expect(state.reserve).toBe(42);
    expect(reservePackungen(state, langgewehrM98)).toBe(9);
    expect(kugelnGesamt(state)).toBe(47);
  });

  it("P08 mit 3 Kugeln: Magazin mit 3 fällt; leeres fällt auch", () => {
    const state = createWeaponState(pistoleP08);
    state.imLauf = 3;
    nachladenFertig(state, pistoleP08);
    state.imLauf = 0;
    nachladenFertig(state, pistoleP08);
    expect(state.abwurf).toEqual([3, 0]);
  });

  it("Nachladen nimmt das vollste Magazin", () => {
    const state = createWeaponState(pistoleP08);
    state.imLauf = 0;
    hebeMagazinAuf(state, pistoleP08, 3);
    nachladenFertig(state, pistoleP08);
    expect(state.imLauf).toBe(8);
    expect(state.teilMagazine).toEqual([3]);
    // Sind nur noch angebrochene da, kommt das vollste davon dran.
    state.reserve = 3 + 5;
    state.teilMagazine = [3, 5];
    state.imLauf = 0;
    nachladenFertig(state, pistoleP08);
    expect(state.imLauf).toBe(5);
    expect(state.teilMagazine).toEqual([3]);
    expect(state.reserve).toBe(3);
  });

  it("Abbruch lässt nichts fallen", () => {
    const state = createWeaponState(langgewehrM98);
    state.imLauf = 2;
    reload(state, langgewehrM98);
    advanceWeapon(state, langgewehrM98, DT);
    brichNachladenAb(state);
    expect(state.abwurf).toEqual([]);
    expect(state.imLauf).toBe(2);
  });

  it("Einzelladen wirft nichts ab", () => {
    const state = createWeaponState(tankgewehrM1918);
    state.imLauf = 0;
    nachladenFertig(state, tankgewehrM1918);
    expect(state.abwurf).toEqual([]);
    expect(state.imLauf).toBe(1);
  });

  it("Depot füllt auf volle Magazine auf", () => {
    const state = createWeaponState(pistoleP08);
    hebeMagazinAuf(state, pistoleP08, 3);
    state.reserve = 10;
    fuelleReserve(state, pistoleP08);
    expect(state.reserve).toBe(48);
    expect(state.teilMagazine).toEqual([]);
    expect(reservePackungen(state, pistoleP08)).toBe(6);
  });

  it("Depot nimmt nichts weg: mehr als die volle Reserve bleibt", () => {
    const state = createWeaponState(pistoleP08);
    hebeMagazinAuf(state, pistoleP08, 3);
    fuelleReserve(state, pistoleP08);
    expect(state.reserve).toBe(51);
    expect(state.teilMagazine).toEqual([3]);
  });
});

describe("Entfernung im Spiel (HL-32)", () => {
  for (const def of [pistoleP08, langgewehrM98]) {
    it(def.id + " prüft die abgesenkte Trefferhöhe bei 40 m", () => {
      const ziel = {
        id: 1,
        pos: { x: 0, y: -1.6, z: 40.35 },
        radius: 0.35,
        height: def === pistoleP08 ? 1.4 : 1.8,
      };
      const treffer = fire(
        createWeaponState(def),
        emptyWorld,
        origin,
        forward,
        def,
        PRESS,
        [ziel],
      ).treffer;
      expect(treffer?.enemyId).toBe(1);
      expect(treffer?.punkt.y).toBeCloseTo(
        def === pistoleP08 ? -0.272 : -0.0445,
        3,
      );
    });
  }
});

it("eine niedrige Deckung fängt die abgesenkte Flugbahn ab", () => {
  const welt = createCollisionWorld({
    boxes: [{ center: { x: 0, y: -0.7, z: 40.5 }, size: { x: 2, y: 1, z: 1 } }],
    spawnPoints: [],
  });
  const ziel = {
    id: 1,
    pos: { x: 0, y: -1.6, z: 45 },
    radius: 0.35,
    height: 1.8,
  };
  const r = fire(
    createWeaponState(pistoleP08),
    welt,
    origin,
    forward,
    pistoleP08,
    PRESS,
    [ziel],
  );
  expect(r.treffer?.distanz).toBeCloseTo(40);
  expect(r.gegnerTreffer).toBeUndefined();
});
