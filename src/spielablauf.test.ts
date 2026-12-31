// HL-09, Task 3: Spielablauf mit Speicherpunkten. Echte Sektor-Sim, Speicher
// als Attrappe (zählt `speichern`) oder als lokaler Speicher auf einer
// gemeinsamen Storage-Attrappe (für das Neuladen).
import { describe, expect, it } from "vitest";
import { abschnitt, sektorGreybox } from "./data/sektor";
import type { Einstellungen } from "./data/einstellungen";
import {
  createLokalerSpeicher,
  SPIELSTAND_SCHLUESSEL,
  SpielstandDefekt,
  type SpielstandSpeicher,
} from "./platform/spielstand";
import { neuerFortschritt, type Fortschritt } from "./sim/fortschritt";
import { createSim, type InputCommand, type Sim } from "./sim/index";
import { kampfwerte, simOptionen } from "./sim/upgrades";
import { mitCheatSold } from "./cheats";
import { starteSpielablauf, type Spielablauf } from "./spielablauf";

const DT = 1 / 60;
const SEED = 1;

const P08_FUND = {
  art: "pistole" as const,
  name: "P08",
  zustand: 0.5,
  wertSold: null,
};
const P08_GETRAGEN = { art: "fund", fund: { art: "pistole", zustand: 0.5 } };

const RUHE: InputCommand = {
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
  },
};

// HL-43: Geschlagen wird nur mit dem Nahkampf in der Hand (Taste 3).
const SCHLAG: InputCommand = {
  ...RUHE,
  wechsel: "nahkampf",
  buttons: { ...RUHE.buttons, nahkampf: true },
};

// Wie die App (HL-10): Upgrades wirken über `simOptionen(kampfwerte(…))`.
const neueSim = (nr: number, f: Readonly<Fortschritt>): Sim =>
  createSim(SEED + nr, sektorGreybox, {
    waves: true,
    abschnitt,
    ...simOptionen(kampfwerte(f, f.ausruestung)),
  });

/** Speicher-Attrappe: zählt `speichern`, merkt den letzten Stand. */
function zaehlSpeicher(
  laden: () => Promise<Fortschritt | null> = () => Promise.resolve(null),
) {
  const z = { anzahl: 0, letzter: null as Fortschritt | null };
  const speicher: SpielstandSpeicher = {
    laden,
    speichern(f) {
      z.anzahl += 1;
      z.letzter = structuredClone(f);
      return Promise.resolve();
    },
    dauerhaft: () => true,
  };
  return { z, speicher };
}

/** Storage-Attrappe auf einer Map. */
function storageAttrappe(): Storage {
  const daten = new Map<string, string>();
  return {
    get length() {
      return daten.size;
    },
    clear: () => daten.clear(),
    key: (i: number) => [...daten.keys()][i] ?? null,
    getItem: (k: string) => daten.get(k) ?? null,
    setItem: (k: string, v: string) => {
      daten.set(k, v);
    },
    removeItem: (k: string) => {
      daten.delete(k);
    },
  };
}

function lokal(storage: Storage): Promise<Spielablauf<Sim>> {
  return starteSpielablauf({
    speicher: createLokalerSpeicher(storage),
    neueSim,
  });
}

function tick(a: Spielablauf<Sim>): void {
  a.sim().tick(RUHE, DT);
  a.beobachte();
}

/** Bricht die laufende Welle; ein Tick + `beobachte` → Stopp. */
function zumStopp(a: Spielablauf<Sim>): void {
  a.sim()._brichWelle();
  tick(a);
  expect(a.sim().getState().einsatz.phase).toBe("stopp");
}

/** Vorrücken und den Übergang durchlaufen; Nachzügler fallen nah am Mann. */
function durchDenUebergang(a: Spielablauf<Sim>): void {
  const sim = a.sim();
  sim.vorruecken();
  tick(a);
  let ticks = 0;
  while (sim.getState().einsatz.phase === "uebergang" && ticks < 40 * 60) {
    toeteNahe(sim);
    tick(a);
    ticks += 1;
  }
  expect(sim.getState().einsatz.phase).toBe("etappe");
}

/**
 * Kill-Sold im Übergang: ein Schlurfer direkt vor dem Mann (Blick +z), der
 * Spaten schlägt zu, bis der Kill gutgeschrieben ist (`_schadeGegner` bringt
 * keinen Sold).
 */
function spatenKill(a: Spielablauf<Sim>): void {
  const sim = a.sim();
  expect(sim.getState().einsatz.phase).toBe("uebergang");
  const p = sim.getState().player.pos;
  sim.spawnEnemy("schlurfer", { x: p.x, y: p.y, z: p.z + 1.2 });
  const vorher = sim.getState().einsatz.einsatzSold;
  let ticks = 0;
  while (sim.getState().einsatz.einsatzSold === vorher && ticks < 240) {
    sim.tick(SCHLAG, DT);
    a.beobachte();
    ticks += 1;
  }
  expect(sim.getState().einsatz.phase).toBe("uebergang");
}

/** Wer nahe am Mann ist, fällt per Schuss-Ersatz (`_schadeGegner`, ohne Kill-Sold). */
function toeteNahe(sim: Sim): void {
  const s = sim.getState();
  for (const e of s.enemies) {
    if (e.zustand === "tot") continue;
    const d = Math.hypot(e.pos.x - s.player.pos.x, e.pos.z - s.player.pos.z);
    if (d <= 2) sim._schadeGegner(e.id, 1e6);
  }
}

describe("Spielablauf (HL-09)", () => {
  it("gespeichert wird beim Betreten des Unterstands, beim Start, an jedem Stopp", async () => {
    const { z, speicher } = zaehlSpeicher();
    const a = await starteSpielablauf({ speicher, neueSim });
    expect(a.ort()).toBe("unterstand");
    expect(z.anzahl).toBe(1);

    a.inDenGraben();
    expect(a.ort()).toBe("einsatz");
    expect(z.anzahl).toBe(2);
    expect(z.letzter?.laufenderEinsatz).toEqual({
      etappe: 1,
      einsatzSold: 0,
      gehalten: 0,
      brotbeutel: [],
    });

    for (let i = 0; i < 600; i++) tick(a);
    expect(a.sim().getState().einsatz.phase).toBe("etappe");
    expect(z.anzahl).toBe(2);

    zumStopp(a);
    a.beobachte();
    a.beobachte();
    expect(z.anzahl).toBe(3);
    expect(z.letzter?.laufenderEinsatz?.einsatzSold).toBe(40);
    expect(z.letzter?.laufenderEinsatz?.gehalten).toBe(1);

    durchDenUebergang(a);
    expect(z.anzahl).toBe(3);
    zumStopp(a);
    expect(z.anzahl).toBe(4);

    const alteSim = a.sim();
    const einsatzSold = alteSim.getState().einsatz.einsatzSold;
    a.zurueckInDenUnterstand();
    expect(z.anzahl).toBe(5);
    expect(a.fortschritt().sold).toBe(einsatzSold);
    expect(a.fortschritt().rekord).toBe(2);
    expect(a.fortschritt().laufenderEinsatz).toBeNull();
    expect(z.letzter?.laufenderEinsatz).toBeNull();
    expect(a.ort()).toBe("unterstand");
    expect(a.sim()).not.toBe(alteSim);
    expect(a.sim().getState().einsatz.phase).toBe("etappe");
    expect(a.hinweise()).toEqual([
      {
        art: "heimkehr",
        einsatzSold,
        wertsachen: 0,
        einzelwerte: [],
        ausruestung: 0,
        verkauft: 0,
        verkauftSold: 0,
      },
    ]);
    a.inDenGraben();
    expect(a.hinweise()).toEqual([]);
  });

  it("HL-15: alle drei Fundstellen plündern, heimkehren → Wertsachen werden Sold", async () => {
    const { speicher } = zaehlSpeicher();
    const a = await starteSpielablauf({
      speicher,
      // Ein Seed mit Wertsachen und Munition.
      neueSim: (nr, f) => neueSim(nr + 5, f),
    });
    a.inDenGraben();
    const sim = a.sim();
    const E: InputCommand = {
      ...RUHE,
      buttons: { ...RUHE.buttons, interact: true },
    };
    const gefunden: string[] = [];
    for (const stelle of sim.getState().fundstellen) {
      sim._setSpielerPos(stelle.pos);
      for (let i = 0; i < 30; i++) sim.tick(RUHE, DT);
      for (let i = 0; i < 70; i++) {
        sim.tick(E, DT);
        for (const e of sim.getState().ereignisse) {
          if (e.art === "fund") gefunden.push(e.fundArt);
        }
      }
    }
    expect(gefunden).toHaveLength(3);
    const beutel = sim.getState().einsatz.brotbeutel;
    // HL-53: Munition geht gleich in die Reserve, der Rest in den Brotbeutel.
    expect(beutel.map((f) => f.art)).toEqual(
      gefunden.filter((art) => art !== "munition"),
    );
    expect(gefunden).toContain("wertsache");
    const wert = beutel.reduce((s, f) => s + (f.wertSold ?? 0), 0);
    zumStopp(a);
    a.beobachte();
    expect(a.fortschritt().laufenderEinsatz?.brotbeutel).toEqual(beutel);
    const einsatzSold = sim.getState().einsatz.einsatzSold;
    a.zurueckInDenUnterstand();
    expect(a.fortschritt().sold).toBe(einsatzSold + wert);
    expect(a.hinweise()[0]).toMatchObject({
      art: "heimkehr",
      wertsachen: wert,
      einzelwerte: beutel
        .filter((f) => f.art === "wertsache")
        .map((f) => ({ name: f.name, sold: f.wertSold })),
    });
  });

  it("HL-74: Sammelstück heimbringen → Sold, Sammlung gespeichert, Hinweis nur beim ersten Mal", async () => {
    const { z, speicher } = zaehlSpeicher();
    const a = await starteSpielablauf({ speicher, neueSim });
    const heimMitSoldbuch = (): void => {
      a.inDenGraben();
      zumStopp(a);
      const o = simOptionen(
        kampfwerte(a.fortschritt(), a.fortschritt().ausruestung),
      );
      a.sim().ruesteUm(o, [
        {
          art: "wertsache",
          name: "Soldbuch",
          zustand: null,
          wertSold: 3,
          sammelstueck: "soldbuch",
        },
      ]);
      a.zurueckInDenUnterstand();
    };
    heimMitSoldbuch();
    expect(z.letzter?.sammlung).toEqual(["soldbuch"]);
    expect(a.hinweise()[0]).toMatchObject({
      wertsachen: 3,
      neueStuecke: ["Soldbuch"],
    });
    heimMitSoldbuch();
    expect(z.letzter?.sammlung).toEqual(["soldbuch"]);
    expect(a.hinweise()[0]).toMatchObject({ wertsachen: 3 });
    expect(a.hinweise()[0]).not.toHaveProperty("neueStuecke");
  });

  it("HL-16: P08 am Stopp anlegen, heimbringen, ablegen, instand setzen, verkaufen", async () => {
    const { z, speicher } = zaehlSpeicher();
    const a = await starteSpielablauf({ speicher, neueSim });
    expect(a.ruesteAmStoppUm(0)).toBe(false);
    a.inDenGraben();
    zumStopp(a);
    const sim = a.sim();
    // Testeingang: eine gefundene P08 (50 %) im Brotbeutel.
    const o = simOptionen(
      kampfwerte(a.fortschritt(), a.fortschritt().ausruestung),
    );
    sim.ruesteUm(o, [P08_FUND]);
    const vorher = z.anzahl;
    expect(a.ruesteAmStoppUm(1)).toBe(false);
    expect(a.ruesteAmStoppUm(0)).toBe(true);
    expect(z.anzahl).toBe(vorher + 1);
    expect(a.fortschritt().ausruestung.nebenwaffe).toEqual(P08_GETRAGEN);
    expect(a.fortschritt().laufenderEinsatz?.brotbeutel).toEqual([]);
    expect(sim.getState().player.haende.map((h) => h.hand)).toContain(
      "nebenwaffe",
    );

    a.zurueckInDenUnterstand();
    expect(a.fortschritt().ausruestung.nebenwaffe).toEqual(P08_GETRAGEN);
    expect(a.ruesteUm("nebenwaffe", null)).toBe(true);
    expect(a.fortschritt().lager).toEqual([{ art: "pistole", zustand: 0.5 }]);
    const sold = a.fortschritt().sold;
    expect(a.setzeInstand(0)).toBe(true);
    expect(a.fortschritt().sold).toBe(sold - 6);
    expect(a.fortschritt().lager[0]?.zustand).toBeCloseTo(0.9, 10);
    expect(a.setzeInstand(0)).toBe(false);
    expect(a.legeFundAn(0)).toBe(true);
    expect(a.fortschritt().lager).toEqual([]);
    expect(a.ruesteUm("nebenwaffe", null)).toBe(true);
    expect(a.verkaufe(0)).toBe(true);
    expect(a.fortschritt().sold).toBe(sold - 6 + 9);
    expect(a.fortschritt().lager).toEqual([]);
  });

  it("HL-16: getragener Fund ist nach dem Tod weg", async () => {
    const { speicher } = zaehlSpeicher();
    const a = await starteSpielablauf({ speicher, neueSim });
    a.inDenGraben();
    zumStopp(a);
    const sim = a.sim();
    const o = simOptionen(
      kampfwerte(a.fortschritt(), a.fortschritt().ausruestung),
    );
    sim.ruesteUm(o, [P08_FUND]);
    expect(a.ruesteAmStoppUm(0)).toBe(true);
    durchDenUebergang(a);
    sim.applyDamage(10_000);
    tick(a);
    expect(sim.getState().einsatz.phase).toBe("gefallen");
    expect(a.fortschritt().ausruestung.nebenwaffe).toBeNull();
    expect(a.fortschritt().lager).toEqual([]);
  });

  it("neuladen am Stopp zählt als gefallen und schreibt halben Sold einmal gut", async () => {
    const storage = storageAttrappe();
    const a = await lokal(storage);
    a.inDenGraben();
    zumStopp(a);
    expect(a.fortschritt().laufenderEinsatz?.einsatzSold).toBe(40);

    const b = await lokal(storage);
    expect(b.fortschritt().sold).toBe(20);
    expect(b.fortschritt().rekord).toBe(1);
    expect(b.fortschritt().laufenderEinsatz).toBeNull();
    expect(b.hinweise()).toEqual([
      { art: "abbruch", etappe: 1, gutschrift: 20 },
    ]);
    expect(b.ort()).toBe("unterstand");

    const c = await lokal(storage);
    expect(c.fortschritt().sold).toBe(20);
    expect(c.fortschritt().rekord).toBe(1);
    expect(c.hinweise().filter((h) => h.art === "abbruch")).toEqual([]);
  });

  it("neuladen im Übergang zählt den Stand vom letzten Stopp", async () => {
    const storage = storageAttrappe();
    const a = await lokal(storage);
    a.inDenGraben();
    zumStopp(a);
    a.sim().vorruecken();
    tick(a);
    spatenKill(a);
    expect(a.sim().getState().einsatz.einsatzSold).toBeGreaterThan(40);

    const b = await lokal(storage);
    expect(b.fortschritt().sold).toBe(20);
    expect(b.hinweise()).toEqual([
      { art: "abbruch", etappe: 1, gutschrift: 20 },
    ]);
  });

  it("neuladen am Gefallen-Bildschirm bucht nicht doppelt", async () => {
    const storage = storageAttrappe();
    const a = await lokal(storage);
    a.inDenGraben();
    zumStopp(a);
    a.sim().vorruecken();
    tick(a);
    spatenKill(a);
    a.sim().applyDamage(1000);
    tick(a);
    expect(a.sim().getState().einsatz.phase).toBe("gefallen");
    const s = a.sim().getState().einsatz.einsatzSold;
    expect(s).toBeGreaterThan(40);
    expect(a.fortschritt().sold).toBe(Math.floor(s / 2));
    expect(a.fortschritt().rekord).toBe(1);
    expect(a.fortschritt().laufenderEinsatz).toBeNull();

    const b = await lokal(storage);
    expect(b.fortschritt().sold).toBe(Math.floor(s / 2));
    expect(b.hinweise()).toEqual([]);

    a.zurueckInDenUnterstand();
    expect(a.fortschritt().sold).toBe(Math.floor(s / 2));
    expect(a.ort()).toBe("unterstand");
  });

  it("doppelte Heimkehr bucht einmal, doppelter Start startet einmal", async () => {
    const { z, speicher } = zaehlSpeicher();
    const a = await starteSpielablauf({ speicher, neueSim });

    const erste = a.inDenGraben();
    const zweite = a.inDenGraben();
    expect(zweite).toBe(erste);
    expect(a.sim()).toBe(erste);
    expect(z.anzahl).toBe(2);

    zumStopp(a);
    const vorher = z.anzahl;
    a.zurueckInDenUnterstand();
    a.zurueckInDenUnterstand();
    expect(a.fortschritt().sold).toBe(40);
    expect(z.anzahl).toBe(vorher + 1);
  });

  it("defekter Spielstand startet als Gast mit Hinweis", async () => {
    const { speicher } = zaehlSpeicher(() =>
      Promise.reject(new SpielstandDefekt("kaputt")),
    );
    const a = await starteSpielablauf({ speicher, neueSim });
    expect(a.fortschritt()).toEqual(neuerFortschritt());
    expect(a.hinweise()).toEqual([{ art: "defekt" }]);
    a.inDenGraben();
    expect(a.hinweise()).toEqual([]);
  });

  it("gesperrter Speicher meldet fluechtig", async () => {
    const a = await starteSpielablauf({
      speicher: createLokalerSpeicher(null),
      neueSim,
    });
    expect(a.hinweise()).toEqual([{ art: "fluechtig" }]);
    a.inDenGraben();
    expect(a.hinweise()).toEqual([{ art: "fluechtig" }]);
  });

  it("einstellungen werden gespeichert, laufenderEinsatz bleibt", async () => {
    const { z, speicher } = zaehlSpeicher();
    const a = await starteSpielablauf({ speicher, neueSim });
    a.inDenGraben();
    for (let i = 0; i < 60; i++) tick(a);
    const neu: Einstellungen = {
      ...a.fortschritt().einstellungen,
      yUmkehren: !a.fortschritt().einstellungen.yUmkehren,
      lautstaerke: 0.3,
    };
    a.einstellungenAendern(neu);
    expect(z.anzahl).toBe(3);
    expect(z.letzter?.einstellungen).toEqual(neu);
    expect(z.letzter?.laufenderEinsatz).toEqual({
      etappe: 1,
      einsatzSold: 0,
      gehalten: 0,
      brotbeutel: [],
    });
    expect(a.fortschritt().einstellungen).toEqual(neu);
  });

  it("zurueck in etappe ist ein No-op", async () => {
    const { z, speicher } = zaehlSpeicher();
    const a = await starteSpielablauf({ speicher, neueSim });
    const sim = a.inDenGraben();
    tick(a);
    const stand = a.fortschritt();
    a.zurueckInDenUnterstand();
    expect(a.ort()).toBe("einsatz");
    expect(a.sim()).toBe(sim);
    expect(a.fortschritt()).toBe(stand);
    expect(z.anzahl).toBe(2);
  });
});

describe("Spielablauf: Kaufen (HL-10)", () => {
  const mitSold = (sold: number) => () =>
    Promise.resolve<Fortschritt>({ ...neuerFortschritt(), sold });

  it("kauf zieht Sold ab und speichert", async () => {
    const { z, speicher } = zaehlSpeicher(mitSold(100));
    const a = await starteSpielablauf({ speicher, neueSim });
    const vorher = z.anzahl;
    expect(a.kaufe("bruestung")).toBe(true);
    expect(a.fortschritt().sold).toBe(60);
    expect(a.fortschritt().upgrades.bruestung).toBe(1);
    expect(z.anzahl).toBe(vorher + 1);
    expect(z.letzter?.sold).toBe(60);
    expect(z.letzter?.upgrades.bruestung).toBe(1);
  });

  it("kauf wird gespeichert und übersteht Neuladen", async () => {
    const storage = storageAttrappe();
    storage.setItem(
      SPIELSTAND_SCHLUESSEL,
      JSON.stringify({ ...neuerFortschritt(), sold: 100 }),
    );

    const a = await lokal(storage);
    expect(a.fortschritt().sold).toBe(100);
    expect(a.kaufe("bruestung")).toBe(true);

    const b = await lokal(storage);
    expect(b.fortschritt().sold).toBe(60);
    expect(b.fortschritt().upgrades.bruestung).toBe(1);
    expect(b.hinweise()).toEqual([]);
  });

  it("kauf baut den vorbereiteten Einsatz mit den neuen Werten", async () => {
    const { speicher } = zaehlSpeicher(mitSold(200));
    const a = await starteSpielablauf({ speicher, neueSim });
    const alt = a.sim();
    expect(alt.getState().bruestung.every((b) => b.maxHp === 300)).toBe(true);
    expect(a.kaufe("bruestung")).toBe(true);
    expect(a.kaufe("bruestung")).toBe(true);
    expect(a.fortschritt().sold).toBe(50);
    const neu = a.sim();
    expect(neu).not.toBe(alt);
    const seg = neu.getState().bruestung;
    expect(seg.length).toBeGreaterThan(0);
    expect(seg.every((b) => b.maxHp === 480 && b.hp === 480)).toBe(true);
    expect(a.inDenGraben()).toBe(neu);
    expect(a.sim()).toBe(neu);
  });

  it("kaufe ist im Einsatz ein No-op", async () => {
    const { z, speicher } = zaehlSpeicher(mitSold(500));
    const a = await starteSpielablauf({ speicher, neueSim });
    const sim = a.sim();

    a.inDenGraben();
    const imEinsatz = z.anzahl;
    expect(a.kaufe("bruestung")).toBe(false);
    expect(a.fortschritt().sold).toBe(500);
    expect(a.sim()).toBe(sim);
    expect(z.anzahl).toBe(imEinsatz);
  });

  it("kaufe mit zu wenig Sold oder auf Maximalstufe: false, nichts gespeichert", async () => {
    const { z, speicher } = zaehlSpeicher(() =>
      Promise.resolve<Fortschritt>({
        ...neuerFortschritt(),
        sold: 30,
        upgrades: { bruestung: 3 },
      }),
    );
    const a = await starteSpielablauf({ speicher, neueSim });
    const vorher = z.anzahl;
    expect(a.kaufe("bruestung")).toBe(false);
    expect(a.kaufe("spitzgeschoss")).toBe(false);
    expect(a.fortschritt().sold).toBe(30);
    expect(z.anzahl).toBe(vorher);
  });
});

describe("Spielablauf: Umrüsten (HL-11)", () => {
  const mitSold = (sold: number) => () =>
    Promise.resolve<Fortschritt>({ ...neuerFortschritt(), sold });

  it("umrüsten speichert und baut den Einsatz neu", async () => {
    const storage = storageAttrappe();
    let anzahl = 0;
    const basis = createLokalerSpeicher(storage);
    const speicher: SpielstandSpeicher = {
      ...basis,
      speichern(f) {
        anzahl += 1;
        return basis.speichern(f);
      },
    };
    const a = await starteSpielablauf({ speicher, neueSim });
    const alt = a.sim();
    expect(alt.getState().player.weapon).not.toBeNull();
    const vorher = anzahl;
    expect(a.ruesteUm("langwaffe", null)).toBe(true);
    expect(anzahl).toBe(vorher + 1);
    expect(a.sim()).not.toBe(alt);
    expect(a.sim().getState().player.weapon).toBeNull();
    expect(a.fortschritt().ausruestung.langwaffe).toBeNull();

    const b = await lokal(storage);
    expect(b.fortschritt().ausruestung.langwaffe).toBeNull();
    expect(b.sim().getState().player.weapon).toBeNull();
  });

  it("umrüsten im Einsatz oder ungültig ist ein No-op", async () => {
    const { z, speicher } = zaehlSpeicher(mitSold(500));
    const a = await starteSpielablauf({ speicher, neueSim });
    const sim = a.sim();
    const vorher = z.anzahl;
    // Stahlhelm nicht gekauft → nicht freigeschaltet.
    expect(a.ruesteUm("kopf", "stahlhelm")).toBe(false);
    expect(a.fortschritt().ausruestung.kopf).toBeNull();
    expect(a.sim()).toBe(sim);
    expect(z.anzahl).toBe(vorher);

    // Schon so belegt: kein Neubau, kein Speichern.
    expect(a.ruesteUm("langwaffe", "langgewehr-m98")).toBe(false);
    expect(a.ruesteUm("kopf", null)).toBe(false);
    // Falscher Platz für die Id.
    expect(a.ruesteUm("kopf", "langgewehr-m98")).toBe(false);
    expect(a.sim()).toBe(sim);
    expect(z.anzahl).toBe(vorher);

    a.inDenGraben();
    const imEinsatz = z.anzahl;
    expect(a.ruesteUm("langwaffe", null)).toBe(false);
    expect(a.fortschritt().ausruestung.langwaffe).not.toBeNull();
    expect(a.sim()).toBe(sim);
    expect(z.anzahl).toBe(imEinsatz);
  });

  it("kauf des Stahlhelms setzt ihn auf und wirkt im vorbereiteten Einsatz", async () => {
    const storage = storageAttrappe();
    storage.setItem(
      SPIELSTAND_SCHLUESSEL,
      JSON.stringify({ ...neuerFortschritt(), sold: 100 }),
    );
    const a = await lokal(storage);
    expect(a.kaufe("stahlhelm")).toBe(true);
    expect(a.fortschritt().ausruestung.kopf).toEqual({
      art: "gekauft",
      id: "stahlhelm",
    });
    a.sim().applyDamage(20);
    expect(a.sim().getState().player.hp).toBe(85);

    // Gespeichert: Neuladen bringt Helm und Schutz 0,75 mit.
    const b = await lokal(storage);
    expect(b.fortschritt().upgrades.stahlhelm).toBe(1);
    expect(b.fortschritt().ausruestung.kopf).toEqual({
      art: "gekauft",
      id: "stahlhelm",
    });
    b.sim().applyDamage(20);
    expect(b.sim().getState().player.hp).toBe(85);

    // Abgesetzt: wieder voller Schaden.
    expect(b.ruesteUm("kopf", null)).toBe(true);
    b.sim().applyDamage(20);
    expect(b.sim().getState().player.hp).toBe(80);
    expect(b.ruesteUm("kopf", "stahlhelm")).toBe(true);
    expect(b.fortschritt().ausruestung.kopf).not.toBeNull();
  });
});

describe("Spielablauf: Grabenkämpfer (HL-12)", () => {
  it("kauf der P08 wirkt im vorbereiteten einsatz", async () => {
    const storage = storageAttrappe();
    storage.setItem(
      SPIELSTAND_SCHLUESSEL,
      JSON.stringify({ ...neuerFortschritt(), sold: 40 }),
    );
    const a = await lokal(storage);
    expect(a.kaufe("pistole")).toBe(true);
    expect(a.fortschritt().ausruestung.nebenwaffe).toEqual({
      art: "gekauft",
      id: "pistole-p08",
    });
    expect(a.sim().getState().player.haende).toContainEqual({
      hand: "nebenwaffe",
      defId: "pistole-p08",
    });

    // Neuer Ablauf auf demselben Storage: die P08 bleibt im Platz.
    const b = await lokal(storage);
    expect(b.fortschritt().ausruestung.nebenwaffe).toEqual({
      art: "gekauft",
      id: "pistole-p08",
    });
    expect(b.sim().getState().player.haende).toContainEqual({
      hand: "nebenwaffe",
      defId: "pistole-p08",
    });
  });

  it("laden rüstet nicht um", async () => {
    const storage = storageAttrappe();
    storage.setItem(
      SPIELSTAND_SCHLUESSEL,
      JSON.stringify({
        ...neuerFortschritt(),
        upgrades: { pistole: 1 },
        ausruestung: { ...neuerFortschritt().ausruestung, nebenwaffe: null },
      }),
    );
    const a = await lokal(storage);
    expect(a.fortschritt().ausruestung.nebenwaffe).toBeNull();
    expect(
      a
        .sim()
        .getState()
        .player.haende.map((h) => h.hand),
    ).not.toContain("nebenwaffe");
  });

  it("umrüsten auf den dolch wirkt im einsatz", async () => {
    const storage = storageAttrappe();
    storage.setItem(
      SPIELSTAND_SCHLUESSEL,
      JSON.stringify({ ...neuerFortschritt(), upgrades: { grabendolch: 1 } }),
    );
    const a = await lokal(storage);
    expect(a.ruesteUm("nahkampf", "grabendolch")).toBe(true);
    const sim = a.sim();
    let schlag: unknown = null;
    for (let i = 0; i < 60 && schlag === null; i += 1) {
      sim.tick(SCHLAG, DT);
      schlag =
        sim.getState().ereignisse.find((e) => e.art === "schlag") ?? null;
    }
    expect(schlag).toMatchObject({ art: "schlag", waffe: "grabendolch" });
  });
});

describe("Spielablauf: Cheat (HL-20)", () => {
  const sold = (n: number) => () =>
    Promise.resolve<Fortschritt>({ ...neuerFortschritt(), sold: n });

  it("im Unterstand: ersetzt den Fortschritt, speichert, baut die Sim neu", async () => {
    const { z, speicher } = zaehlSpeicher(sold(10));
    const a = await starteSpielablauf({ speicher, neueSim });
    const alt = a.sim();
    const vorher = z.anzahl;
    expect(a.cheat(mitCheatSold)).toBe(true);
    expect(a.fortschritt().sold).toBe(510);
    expect(z.anzahl).toBe(vorher + 1);
    expect(z.letzter?.sold).toBe(510);
    expect(a.sim()).not.toBe(alt);
  });

  it("im Einsatz: false, kein Speichern, Sold bleibt", async () => {
    const { z, speicher } = zaehlSpeicher(sold(10));
    const a = await starteSpielablauf({ speicher, neueSim });
    const sim = a.inDenGraben();
    const vorher = z.anzahl;
    expect(a.cheat(mitCheatSold)).toBe(false);
    expect(a.fortschritt().sold).toBe(10);
    expect(z.anzahl).toBe(vorher);
    expect(a.sim()).toBe(sim);
  });
});

describe("Perks (HL-73)", () => {
  it("Kauf wirkt im vorbereiteten Einsatz, wird gespeichert, im Einsatz gesperrt", async () => {
    const start = { ...neuerFortschritt(), sold: 100 };
    const { z, speicher } = zaehlSpeicher(() => Promise.resolve(start));
    const a = await starteSpielablauf({ speicher, neueSim });
    const vorher = z.anzahl;
    expect(a.perk("kaufen", "schnelllader")).toBe(false);
    expect(z.anzahl).toBe(vorher);
    expect(a.perk("kaufen", "bandelier")).toBe(true);
    expect(z.letzter).toMatchObject({
      sold: 10,
      perks: { gekauft: ["bandelier"], angelegt: ["bandelier"] },
    });
    expect(a.sim().getState().player.weapon?.reserve).toBe(70);
    expect(a.perk("ablegen", "bandelier")).toBe(true);
    expect(a.sim().getState().player.weapon?.reserve).toBe(45);
    expect(a.perk("anlegen", "bandelier")).toBe(true);
    a.inDenGraben();
    expect(a.perk("ablegen", "bandelier")).toBe(false);
    // Perks gehen beim Tod nicht verloren.
    a.sim().applyDamage(1e6);
    tick(a);
    expect(a.sim().getState().einsatz.phase).toBe("gefallen");
    expect(a.fortschritt().perks.angelegt).toEqual(["bandelier"]);
  });
});

it("HL-77: bestätigtes Einsatz-Verlassen bucht wie Neuladen und nur einmal", async () => {
  const storage = storageAttrappe();
  const a = await lokal(storage);
  expect(a.einsatzVerlassen()).toBe(false);
  a.inDenGraben();
  zumStopp(a);
  a.sim().vorruecken();
  tick(a);
  spatenKill(a);
  expect(a.sim().getState().einsatz.einsatzSold).toBeGreaterThan(40);
  expect(a.einsatzVerlassen()).toBe(true);
  expect(a.ort()).toBe("unterstand");
  expect(a.fortschritt().sold).toBe(20);
  expect(a.fortschritt().laufenderEinsatz).toBeNull();
  expect(a.einsatzVerlassen()).toBe(false);
  expect((await lokal(storage)).fortschritt().sold).toBe(20);
});
