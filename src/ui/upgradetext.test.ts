// HL-64: Die Wirkungszeile je Upgrade. Die Soll-Zahlen kommen hier unabhängig
// aus `simOptionen`, also genau dem, was der Sim beim Start bekommt.
import { describe, expect, it } from "vitest";
import {
  STAHLHELM_SCHUTZ,
  LEUCHTRAKETE_DAUER_S,
  UPGRADES,
  type UpgradeId,
} from "../data/upgrades";
import { stahlhelm } from "../data/mann";
import { ZONEN } from "../data/treffer";
import { grabendolch, grabenspaten, pistoleP08 } from "../data/waffen";
import { defaultBindings } from "../input";
import {
  kampfwerte,
  kaufe,
  neuerFortschritt,
  simOptionen,
  type Fortschritt,
} from "../sim";
import { createBruestung } from "../sim/bruestung";
import { nachladeVollS } from "../sim/weapon";
import { upgradeWirkung } from "./upgradetext";

/** Ein Stand, in dem `id` die Stufe `n` hat, über echte Käufe. */
function mitStufe(id: UpgradeId, n: number, basis = neuerFortschritt()) {
  let f: Fortschritt = { ...basis, sold: 9999 };
  for (let i = 0; i < n; i++) {
    const k = kaufe(f, id);
    if (!k.ok) throw new Error(k.grund);
    f = k.f;
  }
  return f;
}

const mitP08 = () => mitStufe("pistole", 1);
const optionen = (f: Fortschritt) => simOptionen(kampfwerte(f, f.ausruestung));

/** Alle Zahlen eines Textes, ohne die Namen „M98“ und „P08“. */
const zahlen = (text: string): number[] =>
  (text.replace(/M98|P08/g, "").match(/\d+(,\d+)?/g) ?? []).map((z) =>
    Number(z.replace(",", ".")),
  );

/** Die Werte einer Stufe in Textreihenfolge, ungerundet. */
const WERTE: Record<UpgradeId, (f: Fortschritt) => number[]> = {
  spitzgeschoss: (f) => {
    const s = optionen(f).weapon?.basisSchaden ?? NaN;
    return [s, s * ZONEN.kopf.faktor];
  },
  ladedrill: (f) => {
    const o = optionen(f);
    if (o.weapon === null) throw new Error("ohne M98");
    return [o.weapon.kadenz, nachladeVollS(o.weapon) * o.nachladeFaktor];
  },
  pistole: () => [],
  enfeld: () => [],
  karabiner: () => [],
  webbley: () => [],
  flinte: () => [],
  grabendolch: () => [],
  grabenkeule: () => [],
  scharfspaten: () => [],
  nahkampfdrill: (f) => {
    const o = optionen(f);
    return [
      o.nahkampf.schaden,
      o.nahkampf.intervall,
      nachladeVollS(pistoleP08) * o.nebenNachladeFaktor,
    ];
  },
  bruestung: (f) => [
    createBruestung([{ id: "a" } as never], optionen(f).bruestungHpFaktor)[0]
      ?.maxHp ?? NaN,
  ],
  stacheldraht: (f) => [
    optionen(f).draht.tempoFaktor * 100,
    optionen(f).draht.schadenProS,
  ],
  leuchtraketen: () => [],
  stahlhelm: () => [],
  ausdauer: (f) => {
    const a = optionen(f).ausdauer;
    return [a.sprintS / a.verbrauchFaktor, a.erholungS];
  },
};

const MEHRSTUFIG = UPGRADES.filter((u) => u.preise.length > 1);

describe("upgradeWirkung", () => {
  it("HL-71: neue Waffen in Zahlen, Upgrades zeigen die getragene Waffe", () => {
    const f = neuerFortschritt();
    expect(upgradeWirkung(f, "enfeld")).toBe(
      "Taste 1: 74 Schaden, 10 Schuss, 58/min, lädt 3,2 s, 4,0 kg",
    );
    expect(upgradeWirkung(f, "webbley")).toBe(
      "Taste 2: 58 Schaden, 6 Schuss, 130/min, lädt 3,0 s, 1,1 kg",
    );
    expect(upgradeWirkung(f, "flinte")).toBe(
      "Taste 1: 9 × 16 Schaden, 5 Schuss, 60/min, lädt 3,0 s, 3,3 kg",
    );
    f.upgrades = { enfeld: 1, webbley: 1 };
    f.ausruestung.langwaffe = { art: "gekauft", id: "enfeld-mk3" };
    f.ausruestung.nebenwaffe = { art: "gekauft", id: "webbley-mk6" };
    expect(upgradeWirkung(f, "spitzgeschoss")).toMatch(/^Enfeld: 74 → 85 /);
    expect(upgradeWirkung(f, "nahkampfdrill")).toMatch(
      /Webbley lädt 3,0 → 2,4 s$/,
    );
    expect(upgradeWirkung(f, "pistole")).toMatch(/^Taste 2: 34 Schaden, 8 /);
  });

  const alle = UPGRADES.flatMap((u) =>
    Array.from({ length: u.preise.length + 1 }, (_, n) => [u.id, n] as const),
  );

  it.each(alle)("%s Stufe %i: kurzer Text, deutsche Zahlen", (id, n) => {
    for (const basis of [neuerFortschritt(), mitP08()]) {
      if (id === "pistole" && basis.upgrades.pistole === 1) continue;
      const text = upgradeWirkung(mitStufe(id, n, basis), id);
      expect(text.length).toBeGreaterThan(10);
      expect(text.length).toBeLessThanOrEqual(65);
      expect(text).not.toMatch(/\d\.\d|NaN|undefined|Infinity/);
    }
  });

  it.each(MEHRSTUFIG.map((u) => u.id))(
    "%s: vorher → nachher wie in den Sim-Optionen",
    (id) => {
      const max = UPGRADES.find((u) => u.id === id)?.preise.length ?? 0;
      for (let n = 0; n <= max; n++) {
        const f = mitStufe(id, n, mitP08());
        const jetzt = WERTE[id](f);
        const soll =
          n === max
            ? jetzt
            : WERTE[id](mitStufe(id, 1, f)).flatMap((w, i) => [
                jetzt[i] ?? NaN,
                w,
              ]);
        const text = upgradeWirkung(f, id);
        const ist = zahlen(text);
        expect(ist, text).toHaveLength(soll.length);
        soll.forEach((s, i) => {
          expect(Math.abs((ist[i] ?? NaN) - s), text).toBeLessThanOrEqual(
            0.0501,
          );
        });
        expect(text.includes("→"), text).toBe(n < max);
        // Jede Stufe muss man auch sehen: gerundet nie zweimal dieselbe Zahl.
        if (n < max) {
          for (let i = 0; i < ist.length; i += 2) {
            expect(ist[i], text).not.toBe(ist[i + 1]);
          }
        }
      }
    },
  );

  it("wörtlich: die Texte zum Start", () => {
    const f = neuerFortschritt();
    expect(upgradeWirkung(f, "ladedrill")).toBe(
      "M98: 50 → 56 Schuss je Minute, nachladen 1,6 → 1,3 s",
    );
    expect(upgradeWirkung(f, "stacheldraht")).toBe(
      "Tote im Draht: Tempo 100 → 60 %, Schaden 0 → 8 je Sekunde",
    );
  });

  it("P08: Werte aus dem Sim, Taste 2, auch abgelegt gleich", () => {
    const f = mitP08();
    const text = upgradeWirkung(neuerFortschritt(), "pistole");
    const p = optionen(f).nebenwaffe;
    expect(p).not.toBeNull();
    expect(zahlen(text)).toEqual([
      2,
      p?.basisSchaden,
      p?.magazin,
      nachladeVollS(pistoleP08),
      pistoleP08.gewichtKg,
    ]);
    expect(defaultBindings.waffe2).toBe("Digit2");
    expect(upgradeWirkung(f, "pistole")).toBe(text);
    const abgelegt = {
      ...f,
      ausruestung: { ...f.ausruestung, nebenwaffe: null },
    };
    expect(upgradeWirkung(abgelegt, "pistole")).toBe(text);
  });

  it("Dolch: vor dem Kauf gegen den Spaten, danach was er kann", () => {
    const vorher = upgradeWirkung(neuerFortschritt(), "grabendolch");
    expect(vorher).toContain("Spaten");
    expect(zahlen(vorher)).toEqual([
      grabenspaten.schaden,
      grabendolch.schaden,
      grabenspaten.intervall,
      grabendolch.intervall,
      grabenspaten.reichweite,
      grabendolch.reichweite,
    ]);
    const f = mitStufe("grabendolch", 1);
    expect(optionen(f).nahkampf.id).toBe(grabendolch.id);
    expect(zahlen(upgradeWirkung(f, "grabendolch"))).toEqual([
      3,
      grabendolch.schaden,
      grabendolch.intervall,
      grabendolch.reichweite,
      grabendolch.gewichtKg,
    ]);
    expect(defaultBindings.waffe3).toBe("Digit3");
  });

  it("P08 und Dolch rechnen den Nahkampfdrill mit", () => {
    const f = mitStufe("nahkampfdrill", 2, mitStufe("grabendolch", 1));
    expect(zahlen(upgradeWirkung(f, "grabendolch"))[1]).toBe(
      optionen(f).nahkampf.schaden,
    );
    expect(upgradeWirkung(f, "pistole")).toContain("nachladen 1,0 s");
  });

  it("Nahkampfdrill nennt die Waffe im Nahkampf-Platz", () => {
    expect(upgradeWirkung(neuerFortschritt(), "nahkampfdrill")).toMatch(
      /^Spaten:/,
    );
    const dolch = mitStufe("grabendolch", 1);
    expect(upgradeWirkung(dolch, "nahkampfdrill")).toMatch(/^Dolch:/);
    const leer = {
      ...dolch,
      ausruestung: { ...dolch.ausruestung, nahkampf: null },
    };
    expect(upgradeWirkung(leer, "nahkampfdrill")).toMatch(/^Fäuste:/);
  });

  it("M98-Upgrades zeigen das M98, auch wenn es abgelegt ist", () => {
    const f = neuerFortschritt();
    const ohne = {
      ...f,
      ausruestung: { ...f.ausruestung, langwaffe: null },
    };
    for (const id of ["spitzgeschoss", "ladedrill"] as const) {
      expect(upgradeWirkung(ohne, id)).toBe(upgradeWirkung(f, id));
    }
  });

  it("Leuchtraketen und Stahlhelm", () => {
    const f = mitStufe("leuchtraketen", 1);
    const licht = upgradeWirkung(neuerFortschritt(), "leuchtraketen");
    expect(zahlen(licht)).toEqual([
      optionen(f).leuchtraketen,
      LEUCHTRAKETE_DAUER_S,
    ]);
    expect(licht).toContain(
      `Taste ${defaultBindings.leuchtrakete.replace("Key", "")}`,
    );
    const helm = mitStufe("stahlhelm", 1);
    expect(optionen(helm).erlittenFaktor).toBe(1 - STAHLHELM_SCHUTZ);
    for (const g of [neuerFortschritt(), helm]) {
      const text = upgradeWirkung(g, "stahlhelm");
      expect(zahlen(text)).toEqual([
        STAHLHELM_SCHUTZ * 100,
        stahlhelm.gewichtKg,
      ]);
      expect(text).toMatch(/^Aufgesetzt:/);
    }
  });
});
