// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  STANDARD_EINSTELLUNGEN,
  type Einstellungen,
} from "../data/einstellungen";
import { createMenue, type Menue } from "./einstellungen";

describe("einstellungen — Menü", () => {
  let menue: Menue;
  let onAendern: ReturnType<typeof vi.fn<(e: Einstellungen) => void>>;
  let onWeiter: ReturnType<typeof vi.fn<() => void>>;

  const regler = (name: string): HTMLInputElement => {
    const el = document.querySelector<HTMLInputElement>(
      `.hdl-menue input[name="${name}"]`,
    );
    if (!el) {
      throw new Error(`Regler ${name} fehlt`);
    }
    return el;
  };
  const knopf = (): HTMLButtonElement => {
    const el = document.querySelector<HTMLButtonElement>(".hdl-menue__weiter");
    if (!el) {
      throw new Error("Knopf fehlt");
    }
    return el;
  };

  beforeEach(() => {
    onAendern = vi.fn<(e: Einstellungen) => void>();
    onWeiter = vi.fn<() => void>();
    menue = createMenue(document.body, STANDARD_EINSTELLUNGEN, {
      onAendern,
      onWeiter,
    });
  });
  afterEach(() => {
    menue.dispose();
  });

  it("zeigt Überschrift, Beschriftungen, Werte und Tastenhinweis", () => {
    menue.zeigen();
    const text = document.querySelector(".hdl-menue")?.textContent ?? "";
    expect(text).toContain("Pause");
    expect(text).toContain("Maus-Empfindlichkeit");
    expect(text).toContain("1,00");
    expect(text).toContain("Maus-Y-Achse umkehren");
    expect(text).toContain("Lautstärke");
    expect(text).toContain("100 %");
    expect(text).toContain("Sichtfeld");
    expect(text).toContain("66°");
    expect(text).toContain("Esc: Pause · T: Ton an/aus");
  });

  it("ist anfangs verborgen, zeigen/verbergen schalten um", () => {
    expect(menue.sichtbar()).toBe(false);
    menue.zeigen();
    expect(menue.sichtbar()).toBe(true);
    menue.verbergen();
    expect(menue.sichtbar()).toBe(false);
  });

  it("Regler ändern ruft onAendern mit dem neuen Wert und zeigt ihn an", () => {
    menue.zeigen();
    const r = regler("empfindlichkeit");
    r.value = "1.5";
    r.dispatchEvent(new Event("input", { bubbles: true }));
    expect(onAendern).toHaveBeenLastCalledWith({
      ...STANDARD_EINSTELLUNGEN,
      empfindlichkeit: 1.5,
    });
    expect(document.querySelector(".hdl-menue")?.textContent).toContain("1,50");

    const l = regler("lautstaerke");
    l.value = "0.4";
    l.dispatchEvent(new Event("input", { bubbles: true }));
    expect(onAendern).toHaveBeenLastCalledWith({
      ...STANDARD_EINSTELLUNGEN,
      empfindlichkeit: 1.5,
      lautstaerke: 0.4,
    });
    expect(document.querySelector(".hdl-menue")?.textContent).toContain("40 %");

    const s = regler("sichtfeldGrad");
    s.value = "90";
    s.dispatchEvent(new Event("input", { bubbles: true }));
    expect(onAendern.mock.lastCall?.[0].sichtfeldGrad).toBe(90);
  });

  it("Kästchen setzt yUmkehren", () => {
    const k = regler("yUmkehren");
    k.checked = true;
    k.dispatchEvent(new Event("change", { bubbles: true }));
    expect(onAendern).toHaveBeenLastCalledWith({
      ...STANDARD_EINSTELLUNGEN,
      yUmkehren: true,
    });
  });

  it("Auswahl Zielen: Halten (Standard) oder Umschalten (HL-39)", () => {
    menue.zeigen();
    const wahl = document.querySelector<HTMLSelectElement>(
      '.hdl-menue select[name="zielen"]',
    );
    if (!wahl) throw new Error("Auswahl zielen fehlt");
    expect(wahl.value).toBe("halten");
    expect(document.querySelector(".hdl-menue")?.textContent).toContain(
      "Zielen (rechte Maustaste)",
    );
    wahl.value = "umschalten";
    wahl.dispatchEvent(new Event("change", { bubbles: true }));
    expect(onAendern).toHaveBeenLastCalledWith({
      ...STANDARD_EINSTELLUNGEN,
      zielen: "umschalten",
    });
  });

  it("„Spielen“ beim ersten Zeigen, danach „Weiter“", () => {
    menue.zeigen();
    expect(knopf().textContent).toBe("Spielen");
    menue.verbergen();
    menue.zeigen();
    expect(knopf().textContent).toBe("Weiter");
  });

  it("zeigen(„Zurück“) beschriftet den Knopf, zeigen() danach wieder „Weiter“", () => {
    menue.zeigen("Zurück");
    expect(knopf().textContent).toBe("Zurück");
    knopf().click();
    expect(onWeiter).toHaveBeenCalledTimes(1);
    menue.verbergen();
    menue.zeigen();
    expect(knopf().textContent).toBe("Weiter");
  });

  it("Knopf ruft onWeiter", () => {
    menue.zeigen();
    knopf().click();
    expect(onWeiter).toHaveBeenCalledTimes(1);
  });

  it("übernimmt Startwerte in die Regler", () => {
    menue.dispose();
    menue = createMenue(
      document.body,
      { ...STANDARD_EINSTELLUNGEN, yUmkehren: true, sichtfeldGrad: 90 },
      { onAendern, onWeiter },
    );
    expect(regler("yUmkehren").checked).toBe(true);
    expect(regler("sichtfeldGrad").value).toBe("90");
  });

  it("verbergen nimmt den Fokus aus dem Menü (Leertaste trifft keinen Knopf)", () => {
    menue.zeigen();
    knopf().focus();
    expect(document.activeElement).toBe(knopf());
    menue.verbergen();
    expect(document.activeElement).not.toBe(knopf());
  });

  it("verbergen lässt einen Fokus außerhalb des Menüs in Ruhe", () => {
    const aussen = document.createElement("button");
    document.body.appendChild(aussen);
    menue.zeigen();
    aussen.focus();
    menue.verbergen();
    expect(document.activeElement).toBe(aussen);
    aussen.remove();
  });

  it("dispose entfernt das Menü", () => {
    menue.dispose();
    expect(document.querySelector(".hdl-menue")).toBeNull();
  });
});

it("öffnet dieselbe Seite vom Hauptmenü und in Pause und setzt nur das Fadenkreuz zurück", () => {
  const spielen = vi.fn();
  const speichern = vi.fn();
  const m = createMenue(
    document.body,
    { ...STANDARD_EINSTELLUNGEN, hudFarbe: "#123456" },
    { onWeiter: vi.fn(), onAendern: speichern },
  );
  const klick = (name: string) =>
    Array.from(document.querySelectorAll("button"))
      .find((b) => !b.closest("[hidden]") && b.textContent === name)!
      .click();
  m.hauptmenue(spielen);
  klick("Was ist neu");
  klick("Zurück");
  klick("Einstellungen");
  const feld = document.querySelector<HTMLInputElement>('[name="punkt"]')!;
  feld.click();
  expect(document.querySelector(".hdl-vorschau circle")).toBeTruthy();
  klick("Zurück");
  klick("Spielen");
  expect(spielen).toHaveBeenCalledOnce();
  m.zeigen();
  expect(feld.checked).toBe(true);
  document
    .querySelector<HTMLButtonElement>('[aria-label="Fadenkreuz zurücksetzen"]')!
    .click();
  expect(feld.checked).toBe(false);
  expect(speichern).toHaveBeenLastCalledWith({
    ...STANDARD_EINSTELLUNGEN,
    hudFarbe: "#123456",
  });
  m.dispose();
});
