import { describe, expect, it } from "vitest";
import { STANDARD_EINSTELLUNGEN } from "../data/einstellungen";
import { neuerFortschritt, type Fortschritt } from "../sim/fortschritt";
import {
  ALTER_EINSTELLUNGEN_SCHLUESSEL,
  SICHERUNG_SCHLUESSEL,
  SPIELSTAND_SCHLUESSEL,
  SpielstandDefekt,
  createLokalerSpeicher,
} from "./spielstand";

/** Storage-Attrappe auf einer Map, einzelne Zugriffe schaltbar werfend. */
function attrappe(
  werfen: { get?: boolean; set?: boolean; remove?: boolean } = {},
) {
  const daten = new Map<string, string>();
  const storage = {
    get length() {
      return daten.size;
    },
    clear: () => daten.clear(),
    key: (i: number) => [...daten.keys()][i] ?? null,
    getItem: (k: string) => {
      if (werfen.get) {
        throw new Error("gesperrt");
      }
      return daten.get(k) ?? null;
    },
    setItem: (k: string, v: string) => {
      if (werfen.set) {
        throw new Error("voll");
      }
      daten.set(k, v);
    },
    removeItem: (k: string) => {
      if (werfen.remove) {
        throw new Error("gesperrt");
      }
      daten.delete(k);
    },
  } satisfies Storage;
  return { daten, storage, werfen };
}

function beispielStand(): Fortschritt {
  return {
    ...neuerFortschritt(),
    sold: 120,
    rekord: 7,
    upgrades: { ladedrill: 2 },
    laufenderEinsatz: {
      etappe: 3,
      einsatzSold: 40,
      gehalten: 5,
      brotbeutel: [],
    },
  };
}

describe("lokaler Spielstand", () => {
  it("speichern und laden: Rundreise, neuer Speicher auf demselben Storage liest denselben Stand", async () => {
    const { storage } = attrappe();
    const stand = beispielStand();
    const a = createLokalerSpeicher(storage);
    await a.speichern(stand);
    expect(a.dauerhaft()).toBe(true);
    const b = createLokalerSpeicher(storage);
    expect(await b.laden()).toEqual(stand);
  });

  it("ein vollständiger alter Spielstand (Format 1) lädt mit Sold, Rekord, Upgrades und Langwaffe", async () => {
    const { daten, storage } = attrappe();
    daten.set(
      SPIELSTAND_SCHLUESSEL,
      JSON.stringify({
        formatVersion: 1,
        sold: 340,
        rekord: 6,
        upgrades: { spitzgeschoss: 2 },
        ausruestung: { langwaffe: { art: "gekauft", id: "langgewehr-m98" } },
        lager: [],
        einstellungen: STANDARD_EINSTELLUNGEN,
        laufenderEinsatz: null,
      }),
    );
    const f = await createLokalerSpeicher(storage).laden();
    expect(f).not.toBeNull();
    expect(f?.sold).toBe(340);
    expect(f?.rekord).toBe(6);
    expect(f?.upgrades).toEqual({ spitzgeschoss: 2 });
    expect(f?.ausruestung.langwaffe).toEqual({
      art: "gekauft",
      id: "langgewehr-m98",
    });
    expect(f?.ausruestung.kopf).toBeNull();
  });

  it("leerer Storage → null", async () => {
    const { storage } = attrappe();
    const s = createLokalerSpeicher(storage);
    expect(await s.laden()).toBeNull();
    expect(s.dauerhaft()).toBe(true);
  });

  it.each([
    ["kaputtes JSON", "{kaputt"],
    [
      "fremde formatVersion",
      JSON.stringify({ ...neuerFortschritt(), formatVersion: 99 }),
    ],
    [
      "Stand ohne sold",
      JSON.stringify({ formatVersion: 1, einstellungen: {}, rekord: 3 }),
    ],
  ])("defekter Spielstand startet als Gast: %s", async (_name, text) => {
    const { storage, daten } = attrappe();
    daten.set(SPIELSTAND_SCHLUESSEL, text);
    const s = createLokalerSpeicher(storage);
    await expect(s.laden()).rejects.toBeInstanceOf(SpielstandDefekt);
  });

  it("unlesbarer Spielstand wird gesichert", async () => {
    const { storage, daten } = attrappe();
    daten.set(SPIELSTAND_SCHLUESSEL, "{kaputt");
    const s = createLokalerSpeicher(storage);
    await expect(s.laden()).rejects.toBeInstanceOf(SpielstandDefekt);
    expect(daten.get(SICHERUNG_SCHLUESSEL)).toBe("{kaputt");
    expect(daten.get(SPIELSTAND_SCHLUESSEL)).toBe("{kaputt");
    await s.speichern(neuerFortschritt());
    expect(daten.get(SPIELSTAND_SCHLUESSEL)).not.toBe("{kaputt");
    expect(daten.get(SICHERUNG_SCHLUESSEL)).toBe("{kaputt");
  });

  it("gesperrter Speicher läuft im Arbeitsspeicher weiter: setItem wirft", async () => {
    const { storage } = attrappe({ set: true });
    const s = createLokalerSpeicher(storage);
    const stand = beispielStand();
    await expect(s.speichern(stand)).resolves.toBeUndefined();
    expect(s.dauerhaft()).toBe(false);
    expect(await s.laden()).toEqual(stand);
  });

  it("gesperrter Speicher läuft im Arbeitsspeicher weiter: storage null", async () => {
    const s = createLokalerSpeicher(null);
    expect(s.dauerhaft()).toBe(false);
    expect(await s.laden()).toBeNull();
    const stand = beispielStand();
    await s.speichern(stand);
    expect(await s.laden()).toEqual(stand);
  });

  it("gesperrter Speicher läuft im Arbeitsspeicher weiter: getItem wirft", async () => {
    const { storage } = attrappe({ get: true });
    const s = createLokalerSpeicher(storage);
    expect(await s.laden()).toBeNull();
    expect(s.dauerhaft()).toBe(false);
    const stand = beispielStand();
    await expect(s.speichern(stand)).resolves.toBeUndefined();
    expect(await s.laden()).toEqual(stand);
  });

  it("Arbeitsspeicher-Kopie ist unabhängig vom übergebenen Objekt", async () => {
    const s = createLokalerSpeicher(null);
    const stand = beispielStand();
    await s.speichern(stand);
    stand.sold = 999;
    expect((await s.laden())?.sold).toBe(120);
  });

  it("alte Einstellungen werden übernommen", async () => {
    const { storage, daten } = attrappe();
    const alt = {
      empfindlichkeit: 1.5,
      yUmkehren: true,
      lautstaerke: 0.4,
      sichtfeldGrad: 80,
    };
    daten.set(ALTER_EINSTELLUNGEN_SCHLUESSEL, JSON.stringify(alt));
    const s = createLokalerSpeicher(storage);
    expect(await s.laden()).toEqual({
      ...neuerFortschritt(),
      einstellungen: { ...STANDARD_EINSTELLUNGEN, ...alt },
    });
    await s.speichern(neuerFortschritt());
    expect(daten.has(ALTER_EINSTELLUNGEN_SCHLUESSEL)).toBe(false);
  });

  it("kaputte alte Einstellungen ergeben Standard-Einstellungen", async () => {
    const { storage, daten } = attrappe();
    daten.set(ALTER_EINSTELLUNGEN_SCHLUESSEL, "{kaputt");
    const s = createLokalerSpeicher(storage);
    const f = await s.laden();
    expect(f?.einstellungen).toEqual(STANDARD_EINSTELLUNGEN);
    expect(f).toEqual(neuerFortschritt());
  });

  it("werfendes removeItem macht den Speicher nicht flüchtig", async () => {
    const { storage, daten } = attrappe({ remove: true });
    const s = createLokalerSpeicher(storage);
    const stand = beispielStand();
    await s.speichern(stand);
    expect(s.dauerhaft()).toBe(true);
    expect(JSON.parse(daten.get(SPIELSTAND_SCHLUESSEL) ?? "null")).toEqual(
      stand,
    );
  });

  it("getItem wirft nach dem Speichern: vorhandene Kopie statt null", async () => {
    const { storage, werfen } = attrappe();
    const s = createLokalerSpeicher(storage);
    const stand = beispielStand();
    await s.speichern(stand);
    werfen.get = true;
    expect(await s.laden()).toEqual(stand);
    expect(s.dauerhaft()).toBe(false);
  });

  it("Sicherung schlägt fehl: SpielstandDefekt, Speicher flüchtig", async () => {
    const { storage, daten, werfen } = attrappe();
    daten.set(SPIELSTAND_SCHLUESSEL, "{kaputt");
    werfen.set = true;
    const s = createLokalerSpeicher(storage);
    await expect(s.laden()).rejects.toBeInstanceOf(SpielstandDefekt);
    expect(s.dauerhaft()).toBe(false);
    await s.speichern(neuerFortschritt());
    expect(daten.get(SPIELSTAND_SCHLUESSEL)).toBe("{kaputt");
  });
});

it("lädt die Oberfläche nach einem Neustart und ersetzt ungültige Einzelwerte", async () => {
  const { storage } = attrappe();
  const stand = neuerFortschritt();
  const e = {
    ...stand.einstellungen,
    form: "Kreis" as const,
    groesse: 15,
    dicke: 3,
    abstand: 4,
    punkt: true,
    farbe: "#ccffaa",
    akzent: "#123456",
    hudFarbe: "#abcdef",
    skalierung: 115,
  };
  await createLokalerSpeicher(storage).speichern({
    ...stand,
    einstellungen: e,
  });
  expect((await createLokalerSpeicher(storage).laden())?.einstellungen).toEqual(
    e,
  );
  await createLokalerSpeicher(storage).speichern({
    ...stand,
    einstellungen: { ...e, farbe: "rot", dicke: 99, skalierung: -2 },
  });
  expect((await createLokalerSpeicher(storage).laden())?.einstellungen).toEqual(
    {
      ...e,
      farbe: STANDARD_EINSTELLUNGEN.farbe,
      dicke: STANDARD_EINSTELLUNGEN.dicke,
      skalierung: STANDARD_EINSTELLUNGEN.skalierung,
    },
  );
});
