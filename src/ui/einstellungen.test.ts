// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  STANDARD_EINSTELLUNGEN,
  type Einstellungen,
} from "../data/einstellungen";
import { STEUERUNG } from "../input/steuerung";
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

  it("HL-76: LP-Zahl ist optional und wird mit Oberfläche zurückgesetzt", () => {
    menue.dispose();
    const onLp = vi.fn();
    menue = createMenue(document.body, STANDARD_EINSTELLUNGEN, {
      onAendern,
      onWeiter,
      lpZahl: { start: false, onAendern: onLp },
    });
    const k = regler("lpZahl");
    expect(k.checked).toBe(false);
    k.checked = true;
    k.dispatchEvent(new Event("change", { bubbles: true }));
    expect(onLp).toHaveBeenLastCalledWith(true);
    document
      .querySelector<HTMLButtonElement>(
        'button[aria-label="Oberfläche zurücksetzen"]',
      )!
      .click();
    expect(k.checked).toBe(false);
    expect(onLp).toHaveBeenLastCalledWith(false);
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

  it("Pause zeigt immer Weiterspielen", () => {
    menue.zeigen();
    expect(knopf().textContent).toBe("Weiterspielen");
    menue.verbergen();
    menue.zeigen();
    expect(knopf().textContent).toBe("Weiterspielen");
  });

  it("zeigen(„Zurück“) öffnet die Einstellungen des Unterstands", () => {
    menue.zeigen("Zurück");
    expect(knopf().closest("[hidden]")).not.toBeNull();
    Array.from(document.querySelectorAll("button"))
      .find((b) => !b.closest("[hidden]") && b.textContent === "Zurück")!
      .click();
    expect(onWeiter).toHaveBeenCalledTimes(1);
    menue.verbergen();
    menue.zeigen();
    expect(knopf().closest("[hidden]")).toBeNull();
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

it("HL-80: Versionsnummer steht nur in einer festen Version im Hauptmenü", () => {
  const aufrufe = { onWeiter: vi.fn(), onAendern: vi.fn() };
  const version = () =>
    document.querySelector<HTMLElement>(".hdl-menue__version");
  const ohne = createMenue(document.body, STANDARD_EINSTELLUNGEN, aufrufe);
  ohne.hauptmenue(vi.fn());
  expect(version()).toBeNull();
  ohne.dispose();
  const fest = createMenue(document.body, STANDARD_EINSTELLUNGEN, {
    ...aufrufe,
    version: "v1.0",
  });
  fest.hauptmenue(vi.fn());
  expect(version()?.textContent).toBe("v1.0");
  expect(version()?.closest("[hidden]")).toBeNull();
  // Im Pause-Menü stört sie nicht.
  fest.zeigen();
  expect(version()?.closest("[hidden]")).not.toBeNull();
  fest.dispose();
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
  klick("Fadenkreuz");
  const feld = document.querySelector<HTMLInputElement>('[name="punkt"]')!;
  feld.click();
  expect(document.querySelector(".hdl-vorschau circle")).toBeTruthy();
  klick("Zurück");
  klick("Spielen");
  expect(spielen).toHaveBeenCalledOnce();
  m.zeigen();
  klick("Einstellungen");
  klick("Fadenkreuz");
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

it("nutzt drei eigene Farbwähler und aktualisiert die Vorschau ohne ungültige Werte zu speichern", () => {
  const speichern = vi.fn();
  const m = createMenue(
    document.body,
    { ...STANDARD_EINSTELLUNGEN, hudFarbe: "#Ab1234" },
    { onWeiter: vi.fn(), onAendern: speichern },
  );
  m.zeigen();
  const feld = (name: string) =>
    document.querySelector<HTMLInputElement>('[name="' + name + '"]')!;
  const setze = (input: HTMLInputElement, wert: string) => {
    input.value = wert;
    input.dispatchEvent(new Event("input"));
  };
  const farbe = feld("farbe");
  const vorschau = () =>
    document.querySelector(".hdl-vorschau svg")?.getAttribute("stroke");
  expect(document.querySelector("input[type=color]")).toBeNull();
  expect(document.querySelectorAll(".hdl-farbwaehler")).toHaveLength(3);
  expect(feld("hudFarbe").value.toLowerCase()).toBe("#ab1234");
  setze(farbe, "#zz");
  expect(speichern).not.toHaveBeenCalled();
  farbe.dispatchEvent(new Event("blur"));
  expect(farbe.value).toBe(STANDARD_EINSTELLUNGEN.farbe);
  setze(farbe, "ff0000");
  expect(vorschau()).toBe("#ff0000");
  setze(feld("farbe-ton"), "120");
  expect(vorschau()).toBe("#00ff00");
  setze(feld("akzent"), "#0000ff");
  expect(speichern.mock.lastCall?.[0]).toMatchObject({
    farbe: "#00ff00",
    akzent: "#0000ff",
    hudFarbe: "#Ab1234",
  });
  document
    .querySelector<HTMLButtonElement>('[aria-label="Fadenkreuz zurücksetzen"]')!
    .click();
  expect(farbe.value).toBe(STANDARD_EINSTELLUNGEN.farbe);
  expect(vorschau()).toBe(farbe.value);
  m.dispose();
});

it("klemmt Ziehen am Rand und behält den Farbton bei Schwarz für die Tastatur", () => {
  const m = createMenue(
    document.body,
    { ...STANDARD_EINSTELLUNGEN, farbe: "#0000ff" },
    { onWeiter: vi.fn(), onAendern: vi.fn() },
  );
  m.zeigen();
  const hex = document.querySelector<HTMLInputElement>('[name="farbe"]')!;
  const feld = hex
    .closest(".hdl-farbwaehler")!
    .querySelector<HTMLElement>(".hdl-farbwaehler__feld")!;
  feld.getBoundingClientRect = () => new DOMRect(10, 20, 100, 100);
  feld.setPointerCapture = vi.fn();
  feld.hasPointerCapture = () => true;
  function zeiger(art: string, x: number, y: number) {
    feld.dispatchEvent(
      Object.assign(new MouseEvent(art, { clientX: x, clientY: y }), {
        isPrimary: true,
        pointerId: 1,
      }),
    );
  }
  zeiger("pointerdown", 60, 20);
  expect(hex.value).toBe("#8080ff");
  zeiger("pointermove", 180, 150);
  expect(hex.value).toBe("#000000");
  feld.dispatchEvent(
    new KeyboardEvent("keydown", { key: "ArrowUp", shiftKey: true }),
  );
  expect(hex.value).toBe("#00001a");
  m.dispose();
});

it("HL-47: unabhängige Effekt- und Umgebungslautstärke sowie ElevenLabs-Nennung", () => {
  const effekt = vi.fn<(e: Einstellungen) => void>();
  const umgebung = vi.fn<(wert: number) => void>();
  const m = createMenue(
    document.body,
    STANDARD_EINSTELLUNGEN,
    { onAendern: effekt, onWeiter: () => {} },
    { start: 0.6, onAendern: umgebung },
  );
  m.hauptmenue(() => {});
  expect(document.querySelector(".hdl-menue")?.textContent).toContain(
    "ElevenLabs",
  );
  m.zeigen();
  const a = document.querySelector<HTMLInputElement>(
    'input[name="lautstaerke"]',
  )!;
  const b = document.querySelector<HTMLInputElement>(
    'input[name="umgebungsLautstaerke"]',
  )!;
  expect(b.value).toBe("0.6");
  b.value = "0.3";
  b.dispatchEvent(new Event("input", { bubbles: true }));
  expect(umgebung).toHaveBeenLastCalledWith(0.3);
  expect(effekt).not.toHaveBeenCalled();
  expect(a.value).toBe("1");
  a.value = "0.5";
  a.dispatchEvent(new Event("input", { bubbles: true }));
  expect(effekt).toHaveBeenLastCalledWith({
    ...STANDARD_EINSTELLUNGEN,
    lautstaerke: 0.5,
  });
  expect(b.value).toBe("0.3");
  document
    .querySelector<HTMLButtonElement>('[aria-label="Ton zurücksetzen"]')!
    .click();
  expect(umgebung).toHaveBeenLastCalledWith(1);
  expect(effekt).toHaveBeenLastCalledWith(STANDARD_EINSTELLUNGEN);
  m.dispose();
});

describe("Übersicht „Steuerung“ (HL-63)", () => {
  const onWeiter = vi.fn();
  const onHinweiseErneut = vi.fn();
  let m: Menue;
  beforeEach(() => {
    onWeiter.mockClear();
    onHinweiseErneut.mockClear();
    m = createMenue(document.body, STANDARD_EINSTELLUNGEN, {
      onWeiter,
      onAendern: vi.fn(),
      onHinweiseErneut,
    });
  });
  afterEach(() => m.dispose());
  const knopf = (name: string) => {
    const treffer = Array.from(
      document.querySelectorAll<HTMLButtonElement>(".hdl-menue button"),
    ).filter((b) => !b.closest("[hidden]") && b.textContent === name);
    expect(treffer, name).toHaveLength(1);
    return treffer[0]!;
  };
  const titel = () => document.querySelector(".hdl-menue__titel")!.textContent;
  const esc = () =>
    (document.activeElement ?? document.body).dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );

  it("Hauptmenü: zeigt alle Zeilen; „Zurück“ und Esc führen zurück auf den Knopf", () => {
    m.hauptmenue(vi.fn());
    for (const zurueck of [() => knopf("Zurück").click(), esc]) {
      knopf("Steuerung").click();
      expect(titel()).toBe("Steuerung");
      const zeilen = document.querySelectorAll(".hdl-steuerung dt");
      expect(zeilen).toHaveLength(STEUERUNG.flatMap((g) => g.zeilen).length);
      zurueck();
      expect(titel()).toBe("Halt die Linie");
      expect(document.activeElement).toBe(knopf("Steuerung"));
    }
    expect(onWeiter).not.toHaveBeenCalled();
  });

  it("Pause: zurück in die Pause mit „Weiterspielen“; Esc fordert den Mausfang an", () => {
    m.zeigen();
    m.verbergen();
    m.zeigen();
    knopf("Steuerung").click();
    esc();
    expect(titel()).toBe("Pause");
    knopf("Weiterspielen");
    esc();
    expect(m.sichtbar()).toBe(true);
    expect(onWeiter).toHaveBeenCalledOnce();
  });

  it("Esc wirkt wie „Zurück“ in Einstellungen und „Was ist neu“", () => {
    m.hauptmenue(vi.fn());
    for (const seite of ["Einstellungen", "Was ist neu"]) {
      knopf(seite).click();
      esc();
      expect(titel()).toBe("Halt die Linie");
    }
    m.zeigen("Zurück"); // aus dem Unterstand
    expect(titel()).toBe("Einstellungen");
    esc();
    expect(onWeiter).toHaveBeenCalledOnce();
  });

  it("„Hinweise erneut zeigen“ meldet sich und bestätigt", () => {
    m.zeigen();
    knopf("Steuerung").click();
    knopf("Hinweise erneut zeigen").click();
    expect(onHinweiseErneut).toHaveBeenCalledOnce();
    const status = document.querySelector('.hdl-menue [role="status"]')!;
    expect(status.textContent).toContain("wieder im Einsatz");
    esc();
    knopf("Steuerung").click();
    expect(status.textContent).toBe("");
  });

  it("nach dispose reagiert Esc nicht mehr", () => {
    m.zeigen("Zurück");
    m.dispose();
    esc();
    expect(onWeiter).not.toHaveBeenCalled();
  });
});

it("HL-77: Pause-Start, fünf Einstellungsreiter, Esc und bestätigter Abbruch", () => {
  const verlassen = vi.fn();
  const aufloesung = vi.fn();
  const weiter = vi.fn();
  const m = createMenue(document.body, STANDARD_EINSTELLUNGEN, {
    onAendern: vi.fn(),
    onWeiter: weiter,
    onVerlassen: verlassen,
    grafik: { start: 75, onAendern: aufloesung },
  });
  const button = (name: string) =>
    Array.from(
      document.querySelectorAll<HTMLButtonElement>(".hdl-menue button"),
    ).find((b) => !b.closest("[hidden]") && b.textContent === name)!;
  const esc = () =>
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  m.zeigen();
  expect(button("Weiterspielen")).toBeTruthy();
  expect(button("Einsatz verlassen")).toBeTruthy();
  button("Einstellungen").click();
  expect(document.querySelectorAll(".hdl-menue__reiter button")).toHaveLength(
    5,
  );
  button("Grafik").click();
  const aufl = document.querySelector<HTMLSelectElement>(
    '[name="aufloesung"]',
  )!;
  expect(aufl.value).toBe("75");
  aufl.value = "50";
  aufl.dispatchEvent(new Event("change"));
  expect(aufloesung).toHaveBeenLastCalledWith(50);
  button("Fadenkreuz").click();
  expect(aufl.closest("[hidden]")).not.toBeNull();
  esc();
  expect(button("Weiterspielen")).toBeTruthy();
  button("Einsatz verlassen").click();
  expect(verlassen).not.toHaveBeenCalled();
  esc();
  expect(button("Weiterspielen")).toBeTruthy();
  button("Einsatz verlassen").click();
  button("Einsatz endgültig verlassen").click();
  expect(verlassen).toHaveBeenCalledOnce();
  m.dispose();
});
