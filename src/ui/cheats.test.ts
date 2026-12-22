// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createCheatPanel,
  istCheatTaste,
  type CheatAktionen,
  type CheatOrt,
} from "./cheats";

function cheatTaste(): KeyboardEvent {
  // Cheat-Taste Ü (deutsche Belegung).
  const e = new KeyboardEvent("keydown", {
    key: "ü",
    code: "BracketLeft",
    cancelable: true,
  });
  window.dispatchEvent(e);
  return e;
}

describe("Cheat-Taste", () => {
  it("Ü auf deutscher Belegung, BracketLeft anderswo, F9 nicht mehr", () => {
    const k = (init: KeyboardEventInit): boolean =>
      istCheatTaste(new KeyboardEvent("keydown", init));
    expect(k({ key: "ü", code: "BracketLeft" })).toBe(true);
    expect(k({ key: "Ü", code: "BracketLeft" })).toBe(true);
    expect(k({ key: "[", code: "BracketLeft" })).toBe(true);
    expect(k({ key: "F9", code: "F9" })).toBe(false);
    expect(k({ key: "u", code: "KeyU" })).toBe(false);
  });
});

describe("Cheat-Panel", () => {
  let root: HTMLElement;
  let ort: CheatOrt;
  let a: { [K in keyof CheatAktionen]: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    root = document.createElement("div");
    document.body.appendChild(root);
    ort = {
      ort: "unterstand",
      phase: "etappe",
      unverwundbar: false,
      trefferKoerper: false,
      kiAnzeige: false,
    };
    a = {
      sold: vi.fn(),
      freischalten: vi.fn(),
      munition: vi.fn(),
      unverwundbar: vi.fn(),
      etappeBeenden: vi.fn(),
      lastprobe: vi.fn(),
      veteran: vi.fn(),
      einsatzSold: vi.fn(),
      trefferKoerper: vi.fn(),
      kiAnzeige: vi.fn(),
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

  it("ist geschlossen wirklich unsichtbar und fängt keine Klicks ab", () => {
    const p = createCheatPanel(root, a, () => ort);
    const p = root.querySelector<HTMLElement>(".hdl-cheats")!;
    expect(getComputedStyle(p).display).toBe("none");
    cheatTaste();
    expect(getComputedStyle(p).display).toBe("flex");
    cheatTaste();
    expect(getComputedStyle(p).display).toBe("none");
  });

  it("Ü schaltet um und ruft preventDefault", () => {
    const p = createCheatPanel(root, a, () => ort);
    expect(p.offen()).toBe(false);
    expect(cheatTaste().defaultPrevented).toBe(true);
    expect(p.offen()).toBe(true);
    cheatTaste();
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
    ort = {
      ort: "einsatz",
      phase: "etappe",
      unverwundbar: false,
      trefferKoerper: false,
      kiAnzeige: false,
    };
    p.zeigen();
    expect(knopf("+500 Sold").disabled).toBe(true);
    expect(knopf("Alles freischalten").disabled).toBe(true);
    expect(knopf("Munition").disabled).toBe(false);
    expect(knopf("Etappe beenden").disabled).toBe(false);
    expect(knopf("Unverwundbar").disabled).toBe(false);
    ort = {
      ort: "einsatz",
      phase: "stopp",
      unverwundbar: false,
      trefferKoerper: false,
      kiAnzeige: false,
    };
    p.zeigen();
    expect(knopf("Etappe beenden").disabled).toBe(true);
    p.dispose();
  });

  it("Lastprobe (HL-13): nur in der Etappe, ruft die Aktion", () => {
    const p = createCheatPanel(root, a, () => ort);
    p.zeigen();
    expect(knopf("Lastprobe").disabled).toBe(true);
    ort = {
      ort: "einsatz",
      phase: "etappe",
      unverwundbar: false,
      trefferKoerper: false,
      kiAnzeige: false,
    };
    p.zeigen();
    expect(knopf("Lastprobe: 30 Tote").disabled).toBe(false);
    knopf("Lastprobe").click();
    expect(a.lastprobe).toHaveBeenCalledTimes(1);
    p.dispose();
  });

  it("Veteran schicken (HL-48): nur in der Etappe, ruft die Aktion", () => {
    const p = createCheatPanel(root, a, () => ort);
    p.zeigen();
    expect(knopf("Veteran").disabled).toBe(true);
    ort = {
      ort: "einsatz",
      phase: "etappe",
      unverwundbar: false,
      trefferKoerper: false,
      kiAnzeige: false,
    };
    p.zeigen();
    expect(knopf("Veteran schicken").disabled).toBe(false);
    knopf("Veteran").click();
    expect(a.veteran).toHaveBeenCalledTimes(1);
    p.dispose();
  });

  it("+150 Einsatz-Sold (#137): nur in der Etappe, ruft die Aktion", () => {
    const p = createCheatPanel(root, a, () => ort);
    p.zeigen();
    expect(knopf("+150 Einsatz-Sold").disabled).toBe(true);
    ort = {
      ort: "einsatz",
      phase: "etappe",
      unverwundbar: false,
      trefferKoerper: false,
      kiAnzeige: false,
    };
    p.zeigen();
    knopf("+150 Einsatz-Sold").click();
    expect(a.einsatzSold).toHaveBeenCalledTimes(1);
    p.dispose();
  });

  it("Klicks rufen die Aktionen, Unverwundbar zeigt an/aus", () => {
    ort = {
      ort: "einsatz",
      phase: "etappe",
      unverwundbar: false,
      trefferKoerper: false,
      kiAnzeige: false,
    };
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
    ort = {
      ort: "unterstand",
      phase: "etappe",
      unverwundbar: true,
      trefferKoerper: false,
      kiAnzeige: false,
    };
    p.zeigen();
    knopf("+500 Sold").click();
    expect(a.sold).toHaveBeenCalledTimes(1);
    knopf("Alles freischalten").click();
    expect(a.freischalten).toHaveBeenCalledTimes(1);
    p.dispose();
  });

  it("Trefferkörper (HL-33): an/aus, überall schaltbar", () => {
    const p = createCheatPanel(root, a, () => ort);
    p.zeigen();
    expect(knopf("Trefferkörper").textContent).toContain("aus");
    expect((knopf("Trefferkörper") as HTMLButtonElement).disabled).toBe(false);
    knopf("Trefferkörper").click();
    expect(a.trefferKoerper).toHaveBeenCalledWith(true);
    ort = { ...ort, trefferKoerper: true };
    p.zeigen();
    expect(knopf("Trefferkörper").textContent).toContain("an");
    knopf("Trefferkörper").click();
    expect(a.trefferKoerper).toHaveBeenLastCalledWith(false);
    p.dispose();
  });

  it("Was die Toten denken (HL-40): an/aus mit Farblegende", () => {
    const p = createCheatPanel(root, a, () => ort);
    p.zeigen();
    expect(knopf("Was die Toten denken").textContent).toContain("aus");
    expect(root.textContent).not.toContain("gelb aufmerksam");
    knopf("Was die Toten denken").click();
    expect(a.kiAnzeige).toHaveBeenCalledWith(true);
    ort = { ...ort, kiAnzeige: true };
    p.zeigen();
    expect(knopf("Was die Toten denken").textContent).toContain("an");
    expect(document.body.textContent).toContain("gelb aufmerksam");
    p.dispose();
  });

  it("nach dispose reagiert Ü nicht mehr", () => {
    const p = createCheatPanel(root, a, () => ort);
    p.dispose();
    cheatTaste();
    expect(p.offen()).toBe(false);
    expect(root.textContent).toBe("");
  });
});
