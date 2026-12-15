// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SimState } from "../sim";
import {
  createGefallenBildschirm,
  gefallenTexte,
  type GefallenTexte,
} from "./gefallen";
import type { Bildschirm } from "./stopp";

const einsatz = (
  teil: Partial<SimState["einsatz"]> = {},
): SimState["einsatz"] => ({
  phase: "gefallen",
  etappe: 4,
  einsatzSold: 291,
  etappenSold: 20,
  gehalten: 3,
  atempause: null,
  uebergangRest: 0,
  brotbeutel: [],
  ...teil,
});

describe("gefallenTexte", () => {
  it("gefallenTexte: 291 → Verloren 146, bleibt 145, Erreicht Etappe 4, Rekord Etappe 3", () => {
    expect(gefallenTexte(einsatz(), 0)).toEqual({
      titel: "Gefallen",
      verloren: "Verloren: alle Funde · 146 Sold (die Hälfte)",
      bleibt: "Es bleibt: 145 Sold · alle Upgrades",
      erreicht: "Erreicht: Etappe 4 · Rekord: Etappe 3",
    });
  });

  it("0 Sold → „Verloren: alle Funde · 0 Sold“, „Es bleibt: 0 Sold“", () => {
    const t = gefallenTexte(
      einsatz({ etappe: 1, einsatzSold: 0, etappenSold: 0, gehalten: 0 }),
      0,
    );
    expect(t.verloren).toBe("Verloren: alle Funde · 0 Sold");
    const mitFund = gefallenTexte(
      einsatz({
        einsatzSold: 0,
        brotbeutel: [
          { art: "wertsache", name: "Taschenuhr", zustand: null, wertSold: 3 },
          {
            art: "stahlhelm",
            name: "Stahlhelm (verbeult)",
            zustand: 0.4,
            wertSold: null,
          },
        ],
      }),
      0,
    );
    expect(mitFund.verloren).toBe(
      "Verloren: alle Funde (Taschenuhr, Stahlhelm (verbeult) (40 %)) · 0 Sold",
    );
    expect(t.bleibt).toBe("Es bleibt: 0 Sold · alle Upgrades");
    expect(t.erreicht).toBe("Erreicht: Etappe 1 · Rekord: –");
  });

  it("Rekord aus früheren Einsätzen bleibt stehen", () => {
    expect(gefallenTexte(einsatz(), 7).erreicht).toBe(
      "Erreicht: Etappe 4 · Rekord: Etappe 7",
    );
  });
});

describe("createGefallenBildschirm", () => {
  let b: Bildschirm<GefallenTexte> | null = null;
  afterEach(() => {
    b?.dispose();
    b = null;
  });

  it("Knopf ruft onWeiter", () => {
    const onWeiter = vi.fn();
    b = createGefallenBildschirm(document.body, { onWeiter });
    b.zeigen(gefallenTexte(einsatz(), 0));
    expect(b.offen()).toBe(true);
    const text = document.body.textContent ?? "";
    expect(text).toContain("Gefallen");
    expect(text).toContain("Es bleibt: 145 Sold");
    const knopf = [...document.querySelectorAll("button")].find(
      (k) => k.textContent === "Zurück in den Unterstand",
    );
    knopf?.click();
    expect(onWeiter).toHaveBeenCalledTimes(1);
    b.verbergen();
    expect(b.offen()).toBe(false);
  });
  it("kein Autofokus beim Zeigen (HL-08)", () => {
    const onWeiter = vi.fn();
    b = createGefallenBildschirm(document.body, { onWeiter });
    b.zeigen(gefallenTexte(einsatz(), 0));
    expect(document.activeElement).toBe(document.body);
    for (const key of [" ", "Enter"]) {
      document.body.dispatchEvent(
        new KeyboardEvent("keydown", { key, bubbles: true }),
      );
    }
    expect(onWeiter).not.toHaveBeenCalled();
  });
});
