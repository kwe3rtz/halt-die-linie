// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  GRENZEN,
  SPEICHER_SCHLUESSEL,
  STANDARD_EINSTELLUNGEN,
  type Einstellungen,
} from "../data/einstellungen";
import {
  createMenue,
  ladeEinstellungen,
  normalisiere,
  speichereEinstellungen,
  type Menue,
} from "./einstellungen";

describe("einstellungen — normalisiere", () => {
  it("fehlende Werte ergeben den Standard", () => {
    expect(normalisiere(undefined)).toEqual(STANDARD_EINSTELLUNGEN);
    expect(normalisiere(null)).toEqual(STANDARD_EINSTELLUNGEN);
    expect(normalisiere({})).toEqual(STANDARD_EINSTELLUNGEN);
    expect(normalisiere("quatsch")).toEqual(STANDARD_EINSTELLUNGEN);
  });

  it("Zahlen außerhalb der Grenzen werden geklemmt", () => {
    expect(normalisiere({ empfindlichkeit: 99 }).empfindlichkeit).toBe(3);
    expect(normalisiere({ empfindlichkeit: 0 }).empfindlichkeit).toBe(
      GRENZEN.empfindlichkeit.min,
    );
    expect(normalisiere({ lautstaerke: -1 }).lautstaerke).toBe(0);
    expect(normalisiere({ sichtfeldGrad: 200 }).sichtfeldGrad).toBe(100);
  });

  it("falscher Typ ergibt den Standardwert", () => {
    expect(normalisiere({ lautstaerke: "laut" }).lautstaerke).toBe(1.0);
    expect(normalisiere({ empfindlichkeit: Number.NaN }).empfindlichkeit).toBe(
      1.0,
    );
    expect(normalisiere({ yUmkehren: "ja" }).yUmkehren).toBe(false);
  });

  it("gültige Werte bleiben erhalten", () => {
    const e: Einstellungen = {
      empfindlichkeit: 1.5,
      yUmkehren: true,
      lautstaerke: 0.3,
      sichtfeldGrad: 80,
    };
    expect(normalisiere(e)).toEqual(e);
  });
});

describe("einstellungen — laden und speichern", () => {
  it("lädt gespeicherte Werte", () => {
    const speicher = {
      getItem: vi.fn(() => JSON.stringify({ empfindlichkeit: 2 })),
    };
    expect(ladeEinstellungen(speicher).empfindlichkeit).toBe(2);
    expect(speicher.getItem).toHaveBeenCalledWith(SPEICHER_SCHLUESSEL);
  });

  it("kaputtes JSON, werfender oder fehlender Speicher ergeben den Standard", () => {
    expect(ladeEinstellungen({ getItem: () => "{kaputt" })).toEqual(
      STANDARD_EINSTELLUNGEN,
    );
    expect(
      ladeEinstellungen({
        getItem: () => {
          throw new Error("SecurityError");
        },
      }),
    ).toEqual(STANDARD_EINSTELLUNGEN);
    expect(ladeEinstellungen({ getItem: () => null })).toEqual(
      STANDARD_EINSTELLUNGEN,
    );
    expect(ladeEinstellungen(null)).toEqual(STANDARD_EINSTELLUNGEN);
  });

  it("speichern schreibt JSON unter dem Schlüssel und wirft nie", () => {
    const setItem = vi.fn();
    speichereEinstellungen({ setItem }, STANDARD_EINSTELLUNGEN);
    expect(setItem).toHaveBeenCalledWith(
      SPEICHER_SCHLUESSEL,
      JSON.stringify(STANDARD_EINSTELLUNGEN),
    );
    expect(() =>
      speichereEinstellungen(
        {
          setItem: () => {
            throw new Error("QuotaExceededError");
          },
        },
        STANDARD_EINSTELLUNGEN,
      ),
    ).not.toThrow();
    expect(() =>
      speichereEinstellungen(null, STANDARD_EINSTELLUNGEN),
    ).not.toThrow();
  });
});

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
    const el = document.querySelector<HTMLButtonElement>(".hdl-menue button");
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

  it("„Spielen“ beim ersten Zeigen, danach „Weiter“", () => {
    menue.zeigen();
    expect(knopf().textContent).toBe("Spielen");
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
