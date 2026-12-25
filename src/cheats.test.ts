// HL-20: reine Cheat-Funktionen auf dem Fortschritt.
import { describe, expect, it } from "vitest";
import { UPGRADES } from "./data/upgrades";
import { allesFreigeschaltet, CHEAT_SOLD, mitCheatSold } from "./cheats";
import { grabendolch, pistoleP08 } from "./data/waffen";
import { neuerFortschritt } from "./sim/fortschritt";

describe("mitCheatSold", () => {
  it("gibt +500 Sold und lässt das Original unverändert", () => {
    const f = { ...neuerFortschritt(), sold: 40 };
    const neu = mitCheatSold(f);
    expect(CHEAT_SOLD).toBe(500);
    expect(neu.sold).toBe(540);
    expect(f.sold).toBe(40);
  });
});

describe("allesFreigeschaltet", () => {
  const f = { ...neuerFortschritt(), sold: 77 };
  const neu = allesFreigeschaltet(f);

  it("setzt jedes Upgrade im Spiel auf die Maximalstufe, den Rest nicht", () => {
    for (const u of UPGRADES) {
      expect(neu.upgrades[u.id] ?? 0).toBe(u.imSpiel ? u.preise.length : 0);
    }
    expect(neu.upgrades.stacheldraht).toBe(2);
    expect(neu.upgrades.leuchtraketen).toBe(1);
    expect(neu.perks).toEqual({
      gekauft: ["bandelier", "ruhigerAtem", "schnelllader"],
      angelegt: [],
    });
  });

  it("rüstet Gekauftes aus und lässt den Sold gleich", () => {
    expect(neu.ausruestung.nebenwaffe).toEqual({
      art: "gekauft",
      id: pistoleP08.id,
    });
    expect(neu.ausruestung.nahkampf).toEqual({
      art: "gekauft",
      id: grabendolch.id,
    });
    expect(neu.ausruestung.nahkampf).not.toEqual(f.ausruestung.nahkampf);
    expect(neu.ausruestung.kopf).not.toBeNull();
    expect(neu.sold).toBe(77);
    expect(f.upgrades).toEqual({});
  });
});
