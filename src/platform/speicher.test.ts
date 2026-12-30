// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { neuerFortschritt } from "../sim/fortschritt";
import { speichereAufloesung } from "./grafik-einstellungen";
import { ladeHinweise, speichereHinweise } from "./hinweise";
import { speichereLpZahl } from "./hud-einstellungen";
import { holeSpeicher, mitBereich } from "./speicher";
import {
  ALTER_EINSTELLUNGEN_SCHLUESSEL,
  SICHERUNG_SCHLUESSEL,
  SPIELSTAND_SCHLUESSEL,
  SpielstandDefekt,
  createLokalerSpeicher,
} from "./spielstand";
import { speichereUmgebung } from "./ton-einstellungen";

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

const schluessel = (): string[] => Object.keys(localStorage).sort();

/** Alles, was das Spiel im Browser ablegt, einmal schreiben. */
async function schreibeAlles(
  speicher: ReturnType<typeof holeSpeicher>,
  sold: number,
): Promise<void> {
  await createLokalerSpeicher(speicher).speichern({
    ...neuerFortschritt(),
    sold,
  });
  speichereAufloesung(speicher, 75);
  speichereHinweise(speicher, ["bewegen"]);
  speichereLpZahl(speicher, true);
  speichereUmgebung(speicher, 0.25);
}

describe("Speicherbereich je fester Version (HL-80)", () => {
  it("ohne Bereich bleibt es beim bisherigen Schlüssel: main behält seinen Spielstand", async () => {
    localStorage.setItem(
      SPIELSTAND_SCHLUESSEL,
      JSON.stringify({ ...neuerFortschritt(), sold: 321 }),
    );
    for (const bereich of [undefined, ""]) {
      const stand = await createLokalerSpeicher(holeSpeicher(bereich)).laden();
      expect(stand?.sold).toBe(321);
    }
  });

  it("v1 beginnt leer, auch wenn main Spielstand und alte Einstellungen hat", async () => {
    await schreibeAlles(holeSpeicher(undefined), 321);
    localStorage.setItem(ALTER_EINSTELLUNGEN_SCHLUESSEL, '{"lautstaerke":0}');
    const v1 = holeSpeicher("v1");
    expect(await createLokalerSpeicher(v1).laden()).toBeNull();
    expect(ladeHinweise(v1, false)).toEqual([]);
  });

  it("v1 und main überschreiben sich nicht, kein Schlüssel ist gemeinsam", async () => {
    await schreibeAlles(holeSpeicher(undefined), 321);
    const main = { ...localStorage };
    const mainSchluessel = schluessel();

    await schreibeAlles(holeSpeicher("v1"), 5);
    speichereAufloesung(holeSpeicher("v1"), 50);
    for (const k of mainSchluessel)
      expect(localStorage.getItem(k)).toBe(main[k]);
    const neu = schluessel().filter((k) => !mainSchluessel.includes(k));
    expect(neu).toHaveLength(mainSchluessel.length);
    for (const k of neu) expect(k.startsWith("v1/")).toBe(true);

    const stand = (bereich?: string) =>
      createLokalerSpeicher(holeSpeicher(bereich)).laden();
    expect((await stand("v1"))?.sold).toBe(5);
    expect((await stand())?.sold).toBe(321);
    // Der Probeordner ist wieder ein eigener Bereich.
    expect(await stand("v1-test")).toBeNull();
  });

  it("die Sicherung eines unlesbaren Stands bleibt im eigenen Bereich", async () => {
    localStorage.setItem(SICHERUNG_SCHLUESSEL, "Sicherung von main");
    localStorage.setItem("v1/" + SPIELSTAND_SCHLUESSEL, "kaputt");
    await expect(
      createLokalerSpeicher(holeSpeicher("v1")).laden(),
    ).rejects.toBeInstanceOf(SpielstandDefekt);
    expect(localStorage.getItem("v1/" + SICHERUNG_SCHLUESSEL)).toBe("kaputt");
    expect(localStorage.getItem(SICHERUNG_SCHLUESSEL)).toBe(
      "Sicherung von main",
    );
  });

  it("Löschen trifft nur den eigenen Bereich", () => {
    localStorage.setItem("a", "main");
    const v1 = mitBereich(localStorage, "v1");
    v1.setItem("a", "v1");
    v1.removeItem("a");
    expect(v1.getItem("a")).toBeNull();
    expect(localStorage.getItem("a")).toBe("main");
  });

  it("gesperrter Speicher: null statt Fehler", () => {
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new Error("gesperrt");
    });
    expect(holeSpeicher("v1")).toBeNull();
    expect(holeSpeicher(undefined)).toBeNull();
  });
});

describe("Nur ein Weg zum Browser-Speicher", () => {
  // Wer `localStorage` direkt benutzt, umgeht den Bereich, und v1 und main
  // teilen sich diesen Schlüssel wieder. Die Zentrale ist kein Spiel.
  const quellen = import.meta.glob<string>(
    ["../**/*.ts", "!../**/*.test.ts", "!../zentrale/**", "!./speicher.ts"],
    { query: "?raw", import: "default", eager: true },
  );

  it("kein anderer Spielcode greift direkt auf den Speicher zu", () => {
    expect(Object.keys(quellen).length).toBeGreaterThan(50);
    const treffer = Object.entries(quellen)
      .filter(([, text]) =>
        /(?:\.|\b)(?:localStorage|sessionStorage|indexedDB)\b/.test(
          text.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ""),
        ),
      )
      .map(([pfad]) => pfad);
    expect(treffer).toEqual([]);
  });
});
