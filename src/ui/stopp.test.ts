// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SimState } from "../sim";
import {
  createStoppBildschirm,
  stoppTexte,
  type Bildschirm,
  type StoppTexte,
} from "./stopp";

const einsatz = (
  teil: Partial<SimState["einsatz"]> = {},
): SimState["einsatz"] => ({
  phase: "stopp",
  etappe: 3,
  einsatzSold: 291,
  etappenSold: 118,
  gehalten: 3,
  atempause: { vorher: 64, nachher: 94 },
  uebergangRest: 0,
  ...teil,
});

describe("stoppTexte", () => {
  it("Etappe 3 gehalten, +118, 291, LP 64 → 94, Nächste Etappe 4 · neu: Brocken · ~143 Sold, Rekord Etappe 3", () => {
    expect(stoppTexte(einsatz(), 0)).toEqual({
      titel: "Etappe 3 gehalten",
      sold: "Sold dieser Etappe +118",
      gesamt: "Einsatz gesamt 291",
      lp: "LP 64 → 94 (Atempause)",
      naechste: "Nächste: Etappe 4 · neu: Brocken · ~143 Sold",
      rekord: "Rekord: Etappe 3",
    });
  });

  it("ohne neue Klasse keine „neu:“-Angabe", () => {
    const t = stoppTexte(einsatz({ etappe: 2, gehalten: 2 }), 0);
    expect(t.naechste).toBe("Nächste: Etappe 3 · ~118 Sold");
    // Etappe 1 → 2 bringt den Läufer.
    expect(stoppTexte(einsatz({ etappe: 1, gehalten: 1 }), 0).naechste).toBe(
      "Nächste: Etappe 2 · neu: Läufer · ~96 Sold",
    );
  });

  it("rekord = tiefste gehaltene Etappe: bisher 5, gehalten 3 → „Rekord: Etappe 5“", () => {
    expect(stoppTexte(einsatz(), 5).rekord).toBe("Rekord: Etappe 5");
    expect(stoppTexte(einsatz({ gehalten: 0 }), 0).rekord).toBe("Rekord: –");
  });

  it("LP werden aufgerundet wie im HUD", () => {
    const t = stoppTexte(
      einsatz({ atempause: { vorher: 63.2, nachher: 93.2 } }),
      0,
    );
    expect(t.lp).toBe("LP 64 → 94 (Atempause)");
  });
});

describe("createStoppBildschirm", () => {
  let b: Bildschirm<StoppTexte> | null = null;
  afterEach(() => {
    b?.dispose();
    b = null;
  });

  it("Knöpfe rufen onVorruecken/onHeimkehren genau einmal je Klick; nach verbergen() ist offen() false", () => {
    const onVorruecken = vi.fn();
    const onHeimkehren = vi.fn();
    b = createStoppBildschirm(document.body, { onVorruecken, onHeimkehren });
    expect(b.offen()).toBe(false);
    b.zeigen(stoppTexte(einsatz(), 0));
    expect(b.offen()).toBe(true);
    const text = document.body.textContent ?? "";
    expect(text).toContain("Etappe 3 gehalten");
    expect(text).toContain("Sold dieser Etappe +118");
    expect(text).toContain("Rekord: Etappe 3");

    const knoepfe = [...document.querySelectorAll("button")];
    const vor = knoepfe.find((k) => k.textContent === "Vorrücken");
    const heim = knoepfe.find(
      (k) => k.textContent === "Zurück in den Unterstand",
    );
    expect(vor).toBeDefined();
    expect(heim).toBeDefined();
    vor?.click();
    expect(onVorruecken).toHaveBeenCalledTimes(1);
    expect(onHeimkehren).not.toHaveBeenCalled();
    heim?.click();
    expect(onHeimkehren).toHaveBeenCalledTimes(1);
    expect(onVorruecken).toHaveBeenCalledTimes(1);

    b.verbergen();
    expect(b.offen()).toBe(false);
  });

  it("zeigen fokussiert den Hauptknopf „Vorrücken“ (Enter), verbergen nimmt den Fokus (HL-08)", () => {
    b = createStoppBildschirm(document.body, {
      onVorruecken: vi.fn(),
      onHeimkehren: vi.fn(),
    });
    b.zeigen(stoppTexte(einsatz(), 0));
    const aktiv = document.activeElement;
    expect(aktiv?.textContent).toBe("Vorrücken");
    expect(aktiv?.classList.contains("hdl-bildschirm__knopf--haupt")).toBe(
      true,
    );
    b.verbergen();
    expect(document.activeElement).toBe(document.body);
  });

  it("dispose nimmt den Bildschirm aus dem DOM", () => {
    b = createStoppBildschirm(document.body, {
      onVorruecken: vi.fn(),
      onHeimkehren: vi.fn(),
    });
    b.dispose();
    b = null;
    expect(document.querySelector(".hdl-bildschirm")).toBeNull();
  });
});
