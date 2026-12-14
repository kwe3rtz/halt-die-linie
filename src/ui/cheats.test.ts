// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createCheatPanel, type CheatAktionen, type CheatOrt } from "./cheats";

function f9(): KeyboardEvent {
  const e = new KeyboardEvent("keydown", { code: "F9", cancelable: true });
  window.dispatchEvent(e);
  return e;
}

describe("Cheat-Panel", () => {
  let root: HTMLElement;
  let ort: CheatOrt;
  let a: { [K in keyof CheatAktionen]: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    root = document.createElement("div");
    document.body.appendChild(root);
    ort = { ort: "unterstand", phase: "etappe", unverwundbar: false };
    a = {
      sold: vi.fn(),
      freischalten: vi.fn(),
      munition: vi.fn(),
      unverwundbar: vi.fn(),
      etappeBeenden: vi.fn(),
    };
  });
  afterEach(() => {
    document.body.innerHTML = "";
  });

  const knopf = (text: string): HTMLButtonElement => {
    const b = [...root.querySelectorAll("button")].find((x) =>
      x.textContent?.includes(text),
    );
    if (!b) {
      throw new Error(`Knopf fehlt: ${text}`);
    }
    return b;
  };

  it("F9 schaltet um und ruft preventDefault", () => {
    const p = createCheatPanel(root, a, () => ort);
    expect(p.offen()).toBe(false);
    expect(f9().defaultPrevented).toBe(true);
    expect(p.offen()).toBe(true);
    f9();
    expect(p.offen()).toBe(false);
    p.dispose();
  });

  it("trägt die Überschrift", () => {
    const p = createCheatPanel(root, a, () => ort);
    p.zeigen();
    expect(root.textContent).toContain("Cheats – nur zum Testen");
    p.dispose();
  });

  it("Knöpfe sind je nach Ort aktiv", () => {
    const p = createCheatPanel(root, a, () => ort);
    p.zeigen();
    expect(knopf("+500 Sold").disabled).toBe(false);
    expect(knopf("Alles freischalten").disabled).toBe(false);
    expect(knopf("Munition").disabled).toBe(true);
    expect(knopf("Etappe beenden").disabled).toBe(true);
    expect(knopf("Unverwundbar").disabled).toBe(false);
    ort = { ort: "einsatz", phase: "etappe", unverwundbar: false };
    p.zeigen();
    expect(knopf("+500 Sold").disabled).toBe(true);
    expect(knopf("Alles freischalten").disabled).toBe(true);
    expect(knopf("Munition").disabled).toBe(false);
    expect(knopf("Etappe beenden").disabled).toBe(false);
    expect(knopf("Unverwundbar").disabled).toBe(false);
    ort = { ort: "einsatz", phase: "stopp", unverwundbar: false };
    p.zeigen();
    expect(knopf("Etappe beenden").disabled).toBe(true);
    p.dispose();
  });

  it("Klicks rufen die Aktionen, Unverwundbar zeigt an/aus", () => {
    ort = { ort: "einsatz", phase: "etappe", unverwundbar: false };
    const p = createCheatPanel(root, a, () => ort);
    p.zeigen();
    expect(knopf("Unverwundbar").textContent).toContain("aus");
    knopf("Munition").click();
    expect(a.munition).toHaveBeenCalledTimes(1);
    knopf("Etappe beenden").click();
    expect(a.etappeBeenden).toHaveBeenCalledTimes(1);
    knopf("Unverwundbar").click();
    expect(a.unverwundbar).toHaveBeenCalledWith(true);
    ort = { ...ort, unverwundbar: true };
    p.zeigen();
    expect(knopf("Unverwundbar").textContent).toContain("an");
    knopf("Unverwundbar").click();
    expect(a.unverwundbar).toHaveBeenLastCalledWith(false);
    ort = { ort: "unterstand", phase: "etappe", unverwundbar: true };
    p.zeigen();
    knopf("+500 Sold").click();
    expect(a.sold).toHaveBeenCalledTimes(1);
    knopf("Alles freischalten").click();
    expect(a.freischalten).toHaveBeenCalledTimes(1);
    p.dispose();
  });

  it("nach dispose reagiert F9 nicht mehr", () => {
    const p = createCheatPanel(root, a, () => ort);
    p.dispose();
    f9();
    expect(p.offen()).toBe(false);
    expect(root.textContent).toBe("");
  });
});
