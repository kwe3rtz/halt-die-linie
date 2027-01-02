// @vitest-environment jsdom
import { STANDARD_EINSTELLUNGEN } from "../data/einstellungen";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDebugOverlay } from "./debug";
import {
  createHud,
  haendeZeile,
  segmentVor,
  leuchtText,
  sperreText,
  telefonText,
  artillerieZeile,
  munitionText,
  type Hud,
  type HudData,
} from "./hud";
import type { SimEreignis } from "../sim";

const base: HudData = {
  hp: 100,
  maxHp: 100,
  tot: false,
  respawnRest: 0,
  weapon: {
    imLauf: 5,
    reservePackungen: 9,
    kugelnGesamt: 50,
    einheit: "streifen",
    reloading: false,
  },
  wave: {
    etappe: 1,
    welle: 1,
    wellenAnzahl: 4,
    phase: "welle",
    verbleibend: 3,
    nachzuegler: 0,
  },
  sold: 0,
  ereignisse: [],
};

const schuss: SimEreignis = {
  art: "schuss",
  waffe: "langgewehr-m98",
  pos: { x: 0, y: 0, z: 0 },
  nach: { x: 0, y: 0, z: 1 },
  richtung: { x: 0, y: 0, z: 1 },
};
const treffer: SimEreignis = {
  art: "treffer",
  gegnerId: 1,
  kopf: false,
  pos: { x: 0, y: 0, z: 1 },
  schaden: 85,
};
const kill: SimEreignis = {
  art: "kill",
  gegnerId: 1,
  kopf: false,
  nahkampf: false,
  pos: { x: 0, y: 0, z: 1 },
};

describe("hud", () => {
  let hud: Hud;

  beforeEach(() => {
    hud = createHud();
  });
  afterEach(() => {
    hud.dispose();
    document.querySelector(".hdl-debug")?.remove();
  });

  const root = () => document.querySelector<HTMLElement>(".hdl-hud");
  const q = (sel: string) => root()?.querySelector<HTMLElement>(sel);

  it("Leuchtraketen-Zeile nur mit Upgrade (HL-14)", () => {
    hud.update(base);
    expect(q(".hdl-hud__raketen")?.hidden).toBe(true);
    hud.update({
      ...base,
      leuchtraketen: { uebrig: 0, jeEtappe: 0, brennt: false },
    });
    expect(q(".hdl-hud__raketen")?.hidden).toBe(true);
    hud.update({
      ...base,
      leuchtraketen: { uebrig: 1, jeEtappe: 2, brennt: true },
    });
    expect(q(".hdl-hud__raketen")?.hidden).toBe(false);
    expect(q(".hdl-hud__raketen")?.textContent).toBe(
      "G · Leuchtrakete 1/2 (brennt)",
    );
  });

  it("mountet ein durchlässiges Overlay unter dem Debug-Overlay", () => {
    const el = root();
    expect(el).not.toBeNull();
    const cs = getComputedStyle(el as HTMLElement);
    expect(cs.position).toBe("fixed");
    expect(cs.pointerEvents).toBe("none");
    expect(Number(cs.zIndex)).toBeLessThan(2147483647); // Debug-Overlay liegt drüber
  });

  it("HL-76: Verletzungsstufen wechseln in beide Richtungen und lassen das Fadenkreuz stehen", () => {
    for (const [hp, stufe] of [
      [100, 0],
      [60, 1],
      [30, 2],
      [10, 3],
      [1, 3],
      [40, 2],
      [70, 1],
      [100, 0],
    ] as const) {
      hud.update({ ...base, hp });
      expect(q(".hdl-hud__verletzung")?.dataset.stufe).toBe(String(stufe));
      expect(
        q(".hdl-hud__crosshair")?.classList.contains(
          "hdl-hud__crosshair--hidden",
        ),
      ).toBe(false);
      expect(q(".hdl-hud__lp-zahl")?.hidden).toBe(true);
    }
    hud.lpZahlZeigen(true);
    expect(q(".hdl-hud__lp-zahl")?.hidden).toBe(false);
    hud.lpZahlZeigen(false);
    expect(q(".hdl-hud__lp-zahl")?.hidden).toBe(true);
  });

  it("zeigt LP, Munition, Welle und Sold", () => {
    hud.update({
      ...base,
      hp: 60,
      sold: 15,
      wave: { ...base.wave, welle: 2 },
    });
    expect(q(".hdl-hud__lp-zahl")?.hidden).toBe(true);
    expect(
      q(".hdl-hud__hp > .hdl-hud__bar:not(.hdl-hud__ausdauer)"),
    ).toBeNull();
    hud.lpZahlZeigen(true);
    expect(q(".hdl-hud__lp-zahl")?.hidden).toBe(false);
    expect(q(".hdl-hud__lp-zahl")?.textContent).toContain("60 / 100");
    expect(q(".hdl-hud__ammo-count")?.textContent).toBe("5 · 50 · 9 Streifen");
    expect(q(".hdl-hud__wave")?.textContent).toContain("Etappe 1");
    expect(q(".hdl-hud__striche")?.getAttribute("aria-label")).toBe(
      "Welle 2 von 4",
    );
    expect(q(".hdl-hud__beutel")?.textContent).toContain("Sold 15");
    expect(q(".hdl-hud__wave")?.textContent).not.toContain("Nachschub");
  });

  it("blendet 'Nachladen…' nur während des Reloads ein", () => {
    hud.update(base);
    expect(q(".hdl-hud__reload")?.hidden).toBe(true);
    hud.update({
      ...base,
      weapon: {
        imLauf: 0,
        reservePackungen: 8,
        kugelnGesamt: 40,
        einheit: "streifen",
        reloading: true,
      },
    });
    expect(q(".hdl-hud__reload")?.hidden).toBe(false);
  });

  it("Aufbau: 'gleich geht's los' ohne Wellen-Zähler (HL-05)", () => {
    hud.update({
      ...base,
      wave: { ...base.wave, welle: 0, phase: "aufbau", verbleibend: 24 },
    });
    expect(q(".hdl-hud__wave-titel")?.textContent).toBe(
      "Etappe 1 · gleich geht's los",
    );
  });

  it("Welle 2 von 4 als Striche, ohne Zahl der Toten (#312)", () => {
    hud.update({
      ...base,
      wave: { ...base.wave, welle: 2, verbleibend: 12 },
    });
    expect(q(".hdl-hud__wave-titel")?.textContent).toBe("Etappe 1");
    expect(q(".hdl-hud__striche")?.getAttribute("aria-label")).toBe(
      "Welle 2 von 4",
    );
    const arten = [
      ...document.querySelectorAll<HTMLElement>(".hdl-hud__striche > i"),
    ].map((x) => x.dataset.art);
    expect(arten).toEqual(["vorbei", "jetzt", "kommt", "kommt"]);
    expect(q(".hdl-hud__wave")?.textContent).not.toContain("12");
  });

  it("Banner 'Die Welle bricht' erscheint mit dem Ereignis und bleibt stehen", () => {
    const banner = () => q(".hdl-hud__banner");
    hud.update(base);
    expect(banner()?.hidden).toBe(true);

    hud.update({
      ...base,
      wave: { ...base.wave, welle: 4, phase: "gebrochen", verbleibend: 0 },
      ereignisse: [{ art: "welleBricht", etappe: 1 }],
    });
    expect(banner()?.hidden).toBe(false);
    expect(q(".hdl-hud__banner-titel")?.textContent).toBe("Die Welle bricht");
    expect(q(".hdl-hud__banner-sub")?.textContent).toBe("Etappe 1 gehalten");

    // Folgeframe ohne Ereignis: Banner bleibt, solange der Einsatz im Stopp ist.
    const einsatz = {
      phase: "stopp" as const,
      etappe: 1,
      einsatzSold: 40,
      etappenSold: 40,
      gehalten: 1,
      atempause: { vorher: 64, nachher: 94 },
      uebergangRest: 0,
      brotbeutel: [],
    };
    hud.update({
      ...base,
      wave: { ...base.wave, welle: 4, phase: "gebrochen", verbleibend: 0 },
      einsatz,
      ereignisse: [],
    });
    expect(banner()?.hidden).toBe(false);
    expect(q(".hdl-hud__wave-rest")?.hidden).toBe(true);

    // Nach dem Vorrücken (Übergang) ist das Banner weg.
    hud.update({
      ...base,
      einsatz: { ...einsatz, phase: "uebergang", atempause: null },
      ereignisse: [],
    });
    expect(banner()?.hidden).toBe(true);

    // Etappe 2 beginnt: kein Banner, die Wellen-Zeile nennt die neue Etappe.
    hud.update({
      ...base,
      wave: {
        ...base.wave,
        etappe: 2,
        welle: 0,
        phase: "aufbau",
        verbleibend: 30,
      },
      einsatz: {
        ...einsatz,
        phase: "etappe",
        etappe: 2,
        etappenSold: 0,
        atempause: null,
      },
      ereignisse: [],
    });
    expect(banner()?.hidden).toBe(true);
    expect(q(".hdl-hud__wave-titel")?.textContent).toBe(
      "Etappe 2 · gleich geht's los",
    );
  });

  it("Übergang: „Vorrücken · Etappe 4“ und „noch 23 s“, kein Banner", () => {
    hud.update({
      ...base,
      sold: 291,
      // Der Wellen-Stand ist noch der alte (Etappe 3, gebrochen).
      wave: {
        ...base.wave,
        etappe: 3,
        welle: 4,
        phase: "gebrochen",
        verbleibend: 0,
      },
      einsatz: {
        phase: "uebergang",
        etappe: 3,
        einsatzSold: 291,
        etappenSold: 0,
        gehalten: 3,
        atempause: null,
        uebergangRest: 22.3,
        brotbeutel: [],
      },
      ereignisse: [],
    });
    expect(q(".hdl-hud__wave-titel")?.textContent).toBe("Vorrücken · Etappe 4");
    expect(q(".hdl-hud__wave-rest")?.hidden).toBe(false);
    expect(q(".hdl-hud__wave-rest")?.textContent).toBe("noch 23 s");
    expect(q(".hdl-hud__banner")?.hidden).toBe(true);
    expect(q(".hdl-hud__beutel")?.textContent).toContain("Sold 291");
  });

  it("Nachzügler werden gemeldet, aber nicht gezählt (HL-08, #312)", () => {
    const rest = () => q(".hdl-hud__wave-rest");
    hud.update({
      ...base,
      wave: { ...base.wave, welle: 4, verbleibend: 0, nachzuegler: 2 },
    });
    expect(rest()?.hidden).toBe(false);
    expect(rest()?.textContent).toBe("Nachzügler im Graben");

    // Auch im Aufbau.
    hud.update({
      ...base,
      wave: { ...base.wave, welle: 0, phase: "aufbau", nachzuegler: 1 },
    });
    expect(rest()?.hidden).toBe(false);
    expect(rest()?.textContent).toBe("Nachzügler im Graben");

    // Im Übergang zählt die Restzeit.
    hud.update({
      ...base,
      wave: { ...base.wave, welle: 4, phase: "gebrochen", nachzuegler: 3 },
      einsatz: {
        phase: "uebergang",
        etappe: 1,
        einsatzSold: 40,
        etappenSold: 0,
        gehalten: 1,
        atempause: null,
        uebergangRest: 22.3,
        brotbeutel: [],
      },
    });
    expect(rest()?.textContent).toBe("noch 23 s");

    // Ohne Nachzügler steht dort nichts.
    hud.update({ ...base, wave: { ...base.wave, verbleibend: 12 } });
    expect(rest()?.hidden).toBe(true);
  });

  it("zeigt den Magazin-Hinweis mit Kugelzahl und geht dem Depot vor (HL-28)", () => {
    hud.update({
      ...base,
      depotInReichweite: "front",
      magazinInReichweite: { id: 1, waffe: "langgewehr-m98", kugeln: 2 },
    });
    expect(q(".hdl-hud__depot")?.textContent).toBe(
      "E · Magazin aufheben (2 Schuss)",
    );
    // HL-93: Die Flinte lädt einzeln, da liegt kein Magazin.
    hud.update({
      ...base,
      magazinInReichweite: { id: 1, waffe: "grabenflinte-m97", kugeln: 1 },
    });
    expect(q(".hdl-hud__depot")?.textContent).toBe("E · Patrone aufheben");
    hud.update({ ...base, depotInReichweite: null, magazinInReichweite: null });
    expect(q(".hdl-hud__depot")?.hidden).toBe(true);
  });

  it("zeigt den Depot-Hinweis nur, wenn ein Munitionsdepot in Reichweite ist (AP5-02)", () => {
    const line = () => q(".hdl-hud__depot");
    hud.update(base); // kein Feld übergeben
    expect(line()?.hidden).toBe(true);

    hud.update({ ...base, depotInReichweite: "front" });
    expect(line()?.hidden).toBe(false);
    expect(line()?.textContent).toContain("E");
    expect(line()?.textContent).toContain("Munition");
    expect(line()?.textContent).toContain("front");

    hud.update({ ...base, depotInReichweite: null });
    expect(line()?.hidden).toBe(true);
  });

  it("Munitionskiste (HL-53): leer bis zur nächsten Welle, Munition schon voll", () => {
    const text = () => q(".hdl-hud__depot")?.textContent;
    const an = { ...base, depotInReichweite: "front" };
    hud.update({ ...an, munitionskiste: "bereit" });
    expect(text()).toContain("E · Munition auffüllen");
    hud.update({ ...an, munitionskiste: "leer" });
    expect(text()).toBe("Leer bis zur nächsten Welle");
    hud.update({ ...an, munitionskiste: "reserveVoll" });
    expect(text()).toBe("Munition ist schon voll");
  });

  it("Tod-Overlay ohne Respawn-Countdown (HL-05), aus, solange lebendig", () => {
    hud.update({ ...base, tot: true });
    const death = q(".hdl-hud__death");
    expect(death?.classList.contains("hdl-hud__death--on")).toBe(true);
    expect(q(".hdl-hud__death-title")?.textContent).toBe("Gefallen");
    // Tod: kein „Seite neu laden“-Text, der Gefallen-Bildschirm übernimmt (HL-08).
    expect(death?.textContent).not.toContain("Seite neu laden");
    expect(death?.textContent).not.toMatch(/\d/); // kein Respawn-Countdown

    hud.update({ ...base, tot: false });
    expect(death?.classList.contains("hdl-hud__death--on")).toBe(false);
  });

  it("stört das F3-Debug-Overlay nicht", () => {
    const debug = createDebugOverlay();
    // Seit HL-06 standardmäßig aus; F3 blendet es ein.
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "F3" }));
    expect(document.querySelector<HTMLElement>(".hdl-debug")?.hidden).toBe(
      false,
    );
    expect(root()?.hidden).toBe(false); // HUD reagiert nicht auf F3
    debug.dispose();
  });

  it("übernimmt HUD-Farbe und Kreis mit Mittelpunkt", () => {
    hud.einstellen({
      ...STANDARD_EINSTELLUNGEN,
      hudFarbe: "#abcdef",
      form: "Kreis",
      punkt: true,
      farbe: "#aaff00",
    });
    expect(root()?.style.getPropertyValue("--hud")).toBe("#abcdef");
    expect(
      document.querySelectorAll(".hdl-hud__crosshair circle"),
    ).toHaveLength(2);
    expect(q(".hdl-hud__crosshair svg")?.getAttribute("stroke")).toBe(
      "#aaff00",
    );
  });
  it("Fadenkreuz sitzt zentriert über dem Canvas, verschwindet im Tod", () => {
    hud.update(base);
    const cross = q(".hdl-hud__crosshair");
    expect(cross).not.toBeNull();
    const cs = getComputedStyle(cross as HTMLElement);
    expect(cs.position).toBe("absolute");
    expect(cs.left).toBe("50%");
    expect(cs.top).toBe("50%");

    hud.update({ ...base, tot: true });
    expect(cross?.classList.contains("hdl-hud__crosshair--hidden")).toBe(true);
    hud.update({ ...base, tot: false });
    expect(cross?.classList.contains("hdl-hud__crosshair--hidden")).toBe(false);
  });

  it("Fadenkreuz öffnet sich um die Streuung (HL-44), mit HUD-Skalierung", () => {
    const pfad = () => q(".hdl-hud__crosshair path")?.getAttribute("d") ?? "";
    hud.update({ ...base, streuPx: 0 });
    const zu = pfad();
    hud.update({ ...base, streuPx: 8 });
    expect(pfad()).not.toBe(zu);
    expect(pfad()).toContain(`H-${STANDARD_EINSTELLUNGEN.abstand + 8}`);
    hud.einstellen({ ...STANDARD_EINSTELLUNGEN, skalierung: 200 });
    hud.update({ ...base, streuPx: 8 });
    expect(pfad()).toContain(`H-${STANDARD_EINSTELLUNGEN.abstand + 4}`);
    hud.update({ ...base, streuPx: 0 });
    expect(pfad()).toContain(`H-${STANDARD_EINSTELLUNGEN.abstand} `);
  });

  it("Fadenkreuz aus beim Zielen über Kimme und Korn (HL-39)", () => {
    const cross = q(".hdl-hud__crosshair");
    hud.update({ ...base, zielen: 0.3 });
    expect(cross?.classList.contains("hdl-hud__crosshair--hidden")).toBe(false);
    hud.update({ ...base, zielen: 1 });
    expect(cross?.classList.contains("hdl-hud__crosshair--hidden")).toBe(true);
    hud.update({ ...base, zielen: 0 });
    expect(cross?.classList.contains("hdl-hud__crosshair--hidden")).toBe(false);
  });

  it("Trefferbestätigung toggelt auf ein Gegner-Treffer-Signal, nicht auf Wand", () => {
    const marker = q(".hdl-hud__hit");
    expect(marker?.classList.contains("hdl-hud__hit--on")).toBe(false);

    // Wand-Treffer: kein Hitmarker.
    hud.update({ ...base, ereignisse: [schuss] });
    expect(marker?.classList.contains("hdl-hud__hit--on")).toBe(false);

    // Gegner-Treffer: Hitmarker an.
    hud.update({ ...base, ereignisse: [schuss, treffer] });
    expect(marker?.classList.contains("hdl-hud__hit--on")).toBe(true);
    expect(marker?.classList.contains("hdl-hud__hit--kill")).toBe(false);

    // Tödlicher Treffer: kräftigere Variante.
    hud.update({ ...base, ereignisse: [schuss, treffer, kill] });
    expect(marker?.classList.contains("hdl-hud__hit--kill")).toBe(true);
  });

  it("Kopftreffer zeigt die Kopf-Variante, ohne Treffer-Ereignis kein Marker", () => {
    const marker = q(".hdl-hud__hit");
    hud.update({ ...base, ereignisse: [schuss, { ...treffer, kopf: true }] });
    expect(marker?.classList.contains("hdl-hud__hit--on")).toBe(true);
    expect(marker?.classList.contains("hdl-hud__hit--kopf")).toBe(true);
    expect(marker?.classList.contains("hdl-hud__hit--kill")).toBe(false);

    // Körpertreffer direkt danach: keine Kopf-Klasse mehr.
    hud.update({ ...base, ereignisse: [treffer] });
    expect(marker?.classList.contains("hdl-hud__hit--kopf")).toBe(false);
  });

  it("zeigt den Marker auch, wenn das Treffer-Ereignis nicht im letzten Tick lag", () => {
    const marker = q(".hdl-hud__hit");
    // Frame-Liste mit mehreren Ticks: Treffer vorn, Schuss hinten.
    hud.update({ ...base, ereignisse: [treffer, schuss, schuss] });
    expect(marker?.classList.contains("hdl-hud__hit--on")).toBe(true);
  });

  const segment = (id: string, hp: number, offen = false) => ({
    id,
    hp,
    maxHp: 300,
    offen,
  });

  it("nur die getroffene Brüstung blinkt", () => {
    hud.update({
      ...base,
      bruestung: [segment("links", 300), segment("rechts", 290)],
      ereignisse: [
        { art: "segmentSchlag", segment: "rechts", pos: { x: 1, y: 0, z: 0 } },
      ],
    });
    expect(
      q(".hdl-hud__segment--schlag .hdl-hud__segment-nr")?.textContent,
    ).toBe("2");
  });
  it("hud: vier Brüstungs-Balken mit Breite hp/maxHp (300 → 100 %, 150 → 50 %)", () => {
    hud.update({
      ...base,
      bruestung: [
        segment("nische-1", 300),
        segment("nische-2", 150),
        segment("nische-3", 75),
        segment("nische-4", 0, true),
      ],
    });
    const panel = q(".hdl-hud__bruestung");
    expect(panel?.hidden).toBe(false);
    expect(panel?.textContent).toContain("Brüstung");
    const segmente = panel?.querySelectorAll<HTMLElement>(".hdl-hud__segment");
    expect(segmente?.length).toBe(4);
    const breite = (i: number) =>
      segmente?.[i]?.querySelector<HTMLElement>(".hdl-hud__bar > span")?.style
        .width;
    expect(breite(0)).toBe("100%");
    expect(breite(1)).toBe("50%");
    expect(breite(2)).toBe("25%");
    expect(breite(3)).toBe("0%");
  });

  it("hud: offenes Segment rot mit „offen“", () => {
    hud.update({
      ...base,
      bruestung: [
        segment("nische-1", 300),
        segment("nische-2", 0, true),
        segment("nische-3", 300),
        segment("nische-4", 300),
      ],
    });
    const segmente = root()?.querySelectorAll<HTMLElement>(".hdl-hud__segment");
    expect(segmente?.[1]?.classList.contains("hdl-hud__segment--offen")).toBe(
      true,
    );
    expect(segmente?.[1]?.textContent).toContain("offen");
    expect(q(".hdl-hud__bruch")?.textContent).toBe("EINGENOMMEN: 2");
    expect(q(".hdl-hud__bruch")?.hidden).toBe(false);
    expect(segmente?.[0]?.classList.contains("hdl-hud__segment--offen")).toBe(
      false,
    );
    expect(segmente?.[0]?.textContent).not.toContain("offen");

    // Wieder geflickt: rot und „offen“ verschwinden.
    hud.update({
      ...base,
      bruestung: [
        segment("nische-1", 300),
        segment("nische-2", 60),
        segment("nische-3", 300),
        segment("nische-4", 300),
      ],
    });
    expect(segmente?.[1]?.classList.contains("hdl-hud__segment--offen")).toBe(
      false,
    );
    expect(segmente?.[1]?.textContent).not.toContain("offen");
    expect(q(".hdl-hud__bruch")?.hidden).toBe(true);
  });

  it("hud: ohne Brüstung kein Brüstungs-Panel", () => {
    hud.update(base);
    expect(q(".hdl-hud__bruestung")?.hidden).toBe(true);
  });

  it("hud: Plündern (HL-15) – Hinweis, Brotbeutel voll, am Segment geht Flicken vor", () => {
    const hinweis = () => q(".hdl-hud__flicken");
    const p = {
      stelle: "f1-0",
      art: "tornister" as const,
      anteil: 0.5,
      voll: false,
    };
    hud.update({ ...base, pluendern: p, brotbeutel: 2 });
    expect(hinweis()?.textContent).toContain("E halten · Tornister plündern");
    expect(root()?.textContent).toContain("Brotbeutel 2/4");
    hud.update({ ...base, pluendern: { ...p, voll: true } });
    expect(hinweis()?.textContent).toContain("Brotbeutel voll");
    hud.update({
      ...base,
      pluendern: { ...p, voll: true },
      flicken: { segment: "nische-2", anteil: 0, unterDruck: false },
    });
    expect(hinweis()?.textContent).toContain("Brüstung flicken");
  });

  it("hud: Flicken-Hinweis mit Fortschritt; unter Druck der Druck-Text; null → versteckt", () => {
    const hinweis = () => q(".hdl-hud__flicken");
    hud.update(base); // kein Feld
    expect(hinweis()?.hidden).toBe(true);

    hud.update({
      ...base,
      flicken: { segment: "nische-2", anteil: 0.25, unterDruck: false },
    });
    expect(hinweis()?.hidden).toBe(false);
    expect(hinweis()?.textContent).toContain("E halten · Brüstung flicken");
    expect(
      hinweis()?.querySelector<HTMLElement>(".hdl-hud__bar > span")?.style
        .width,
    ).toBe("25%");

    hud.update({
      ...base,
      flicken: { segment: "nische-2", anteil: 0, unterDruck: true },
    });
    expect(hinweis()?.hidden).toBe(false);
    expect(hinweis()?.textContent).toContain(
      "Unter Druck – erst die Toten abwehren",
    );
    expect(hinweis()?.textContent).not.toContain("Brüstung flicken");

    hud.update({ ...base, flicken: null });
    expect(hinweis()?.hidden).toBe(true);
  });

  it("ausdauer-balken folgt dem anteil", () => {
    hud.update({ ...base, ausdauer: { anteil: 0.5, erschoepft: false } });
    const panel = q(".hdl-hud__ausdauer");
    expect(panel).toBeTruthy();
    expect(panel?.hidden).toBe(false);
    // Der Balken sitzt im LP-Panel, unter dem LP-Balken.
    expect(panel?.closest(".hdl-hud__hp")).toBeTruthy();
    const fuellung = panel?.querySelector<HTMLElement>("span");
    expect(fuellung?.style.width).toBe("50%");
    expect(panel?.classList).not.toContain("hdl-hud__ausdauer--leer");

    hud.update({ ...base, ausdauer: { anteil: 0, erschoepft: true } });
    expect(fuellung?.style.width).toBe("0%");
    expect(panel?.classList).toContain("hdl-hud__ausdauer--leer");

    hud.update({ ...base, ausdauer: { anteil: 0.3, erschoepft: false } });
    expect(fuellung?.style.width).toBe("30%");
    expect(panel?.classList).not.toContain("hdl-hud__ausdauer--leer");

    // Ohne Ausdauer-Daten kein Balken.
    hud.update(base);
    expect(panel?.hidden).toBe(true);
  });

  it("zeigt „schleicht“, solange der Spieler schleicht (HL-25)", () => {
    hud.update({ ...base, schleicht: true });
    const hinweis = q(".hdl-hud__schleichen");
    expect(hinweis?.hidden).toBe(false);
    expect(hinweis?.textContent).toBe("schleicht");
    hud.update({ ...base, schleicht: false });
    expect(hinweis?.hidden).toBe(true);
  });

  it("hud zeigt die hände, ohne schusswaffe keine munition", () => {
    hud.update({
      ...base,
      weapon: null,
      haende: haendeZeile({
        hand: "nahkampf",
        haende: [{ hand: "nahkampf", defId: "grabenspaten" }],
      }),
      depotInReichweite: null,
    });
    expect(q(".hdl-hud__ammo")?.hidden).toBe(true);
    const zeile = q(".hdl-hud__haende");
    expect(zeile?.hidden).toBe(false);
    const aktiv = q(".hdl-hud__hand--aktiv");
    expect(aktiv?.textContent).toBe("3 Grabenspaten");
    expect(zeile?.querySelectorAll(".hdl-hud__hand")).toHaveLength(1);

    // Mit Waffe wieder da; Hände-Zeile mit drei Einträgen, P08 aktiv.
    hud.update({
      ...base,
      haende: haendeZeile({
        hand: "nebenwaffe",
        haende: [
          { hand: "langwaffe", defId: "langgewehr-m98" },
          { hand: "nebenwaffe", defId: "pistole-p08" },
          { hand: "nahkampf", defId: "grabenspaten" },
        ],
      }),
    });
    expect(q(".hdl-hud__ammo")?.hidden).toBe(false);
    expect(q(".hdl-hud__ammo-count")?.textContent).toBe("5 · 50 · 9 Streifen");
    expect(
      [...(zeile?.querySelectorAll(".hdl-hud__hand") ?? [])].map(
        (n) => n.textContent,
      ),
    ).toEqual(["1 Langgewehr M98", "2 Pistole P08", "3 Grabenspaten"]);
    expect(q(".hdl-hud__hand--aktiv")?.textContent).toBe("2 Pistole P08");
    expect(zeile?.querySelectorAll(".hdl-hud__hand--aktiv")).toHaveLength(1);

    // Ohne Hände-Daten keine Zeile.
    hud.update(base);
    expect(q(".hdl-hud__haende")?.hidden).toBe(true);
  });

  it("depot-hinweis auch mit nahkampf in der hand", () => {
    hud.update({ ...base, weapon: null, depotInReichweite: "front" });
    expect(q(".hdl-hud__ammo")?.hidden).toBe(true);
    const depot = q(".hdl-hud__depot");
    expect(depot?.hidden).toBe(false);
    expect(depot?.textContent).toContain("front");
    // Eigenes Element, nicht mehr im Munitions-Panel.
    expect(q(".hdl-hud__ammo")?.contains(depot ?? null)).toBe(false);
  });

  it("dispose entfernt den Knoten", () => {
    hud.dispose();
    expect(root()).toBeNull();
  });
});

describe("HL-83: aufgeräumtes HUD", () => {
  let hud: Hud;
  beforeEach(() => {
    hud = createHud();
  });
  afterEach(() => hud.dispose());
  const q = (sel: string) => document.querySelector<HTMLElement>(sel);

  it("jeder Treffer schlägt am Rand aus, Heilung nicht", () => {
    const an = () =>
      q(".hdl-hud__schlag")?.classList.contains("hdl-hud__schlag--an");
    hud.update(base);
    expect(an()).toBe(false);
    hud.update({ ...base, hp: 90 });
    expect(an()).toBe(true);
    q(".hdl-hud__schlag")?.dispatchEvent(new Event("animationend"));
    hud.update({ ...base, hp: 95 });
    expect(an()).toBe(false);
  });

  it("Blut ohne Schlamm, auf jeder Stufe kommt etwas dazu", () => {
    const flecken = [
      ...document.querySelectorAll<HTMLElement>(".hdl-hud__verletzung > i"),
    ];
    for (const ab of ["1", "2", "3"])
      expect(flecken.some((f) => f.dataset.ab === ab)).toBe(true);
    expect(document.head.textContent).not.toContain("schlamm");
  });

  it("Segmente zeigen ihre Lage und wo man steht", () => {
    const sg = (id: string, hp: number) => ({
      id,
      hp,
      maxHp: 300,
      offen: hp === 0,
    });
    hud.update({
      ...base,
      standort: 1,
      bruestung: [sg("a", 300), sg("b", 150), sg("c", 60), sg("d", 0)],
    });
    const z = [...document.querySelectorAll<HTMLElement>(".hdl-hud__segment")];
    expect(z.map((x) => x.dataset.lage)).toEqual([
      "heil",
      "angeschlagen",
      "kritisch",
      "kritisch",
    ]);
    expect(
      z.map((x) => x.classList.contains("hdl-hud__segment--hier")),
    ).toEqual([false, true, false, false]);
  });

  it("segmentVor: in der Nische ihr Index, dazwischen null", () => {
    const linien = [
      { a: { x: 0 }, b: { x: 6 } },
      { a: { x: 16 }, b: { x: 10 } },
    ];
    expect(segmentVor(linien, 3)).toBe(0);
    expect(segmentVor(linien, 8)).toBeNull();
    expect(segmentVor(linien, 12)).toBe(1);
  });

  it("volle Ausdauer blendet den Balken aus", () => {
    const voll = () =>
      q(".hdl-hud__ausdauer")?.classList.contains("hdl-hud__ausdauer--voll");
    hud.update({ ...base, ausdauer: { anteil: 1, erschoepft: false } });
    expect(voll()).toBe(true);
    hud.update({ ...base, ausdauer: { anteil: 0.9, erschoepft: false } });
    expect(voll()).toBe(false);
  });
});

describe("haendeZeile", () => {
  it("taste fest je hand, name über waffenName, aktiv die hand", () => {
    expect(
      haendeZeile({
        hand: "nebenwaffe",
        haende: [
          { hand: "langwaffe", defId: "langgewehr-m98" },
          { hand: "nebenwaffe", defId: "pistole-p08" },
          { hand: "nahkampf", defId: "grabenspaten" },
        ],
      }),
    ).toEqual([
      {
        taste: "1",
        id: "langgewehr-m98",
        name: "Langgewehr M98",
        aktiv: false,
      },
      { taste: "2", id: "pistole-p08", name: "Pistole P08", aktiv: true },
      { taste: "3", id: "grabenspaten", name: "Grabenspaten", aktiv: false },
    ]);
    // Ohne Langwaffe: Taste bleibt fest.
    expect(
      haendeZeile({
        hand: "nebenwaffe",
        haende: [
          { hand: "nebenwaffe", defId: "pistole-p08" },
          { hand: "nahkampf", defId: "grabendolch" },
        ],
      }),
    ).toEqual([
      { taste: "2", id: "pistole-p08", name: "Pistole P08", aktiv: true },
      { taste: "3", id: "grabendolch", name: "Grabendolch", aktiv: false },
    ]);
  });
});

describe("leuchtText (HL-14)", () => {
  it("zeigt übrig/je Etappe und ob eine brennt", () => {
    expect(leuchtText(2, 2, false)).toBe("G · Leuchtrakete 2/2");
    expect(leuchtText(0, 2, true)).toBe("G · Leuchtrakete 0/2 (brennt)");
  });
});

describe("munitionText (HL-28)", () => {
  it("zeigt Magazin · gesamt · Magazine, Einzahl bei 1", () => {
    expect(munitionText(3, 43, 8, "magazin")).toBe("3 · 43 · 8 Magazine");
    expect(munitionText(5, 50, 9, "streifen")).toBe("5 · 50 · 9 Streifen");
    expect(munitionText(8, 16, 1, "magazin")).toBe("8 · 16 · 1 Magazin");
    expect(munitionText(1, 21, 20, "schuss")).toBe("1 · 21");
  });
});

describe("sperreText (#138)", () => {
  it("bereit, bauen, kein Platz, steht, verbraucht", () => {
    expect(sperreText({ verfuegbar: true, steht: null, bau: null })).toBe(
      "B · Sperre (halten)",
    );
    expect(
      sperreText({
        verfuegbar: true,
        steht: null,
        bau: { anteil: 0.456, ok: true },
      }),
    ).toBe("B · Sperre bauen … 46 %");
    expect(
      sperreText({
        verfuegbar: true,
        steht: null,
        bau: { anteil: 0, ok: false },
      }),
    ).toBe("B · Hier passt keine Sperre");
    expect(
      sperreText({
        verfuegbar: false,
        steht: { hp: 120.4, maxHp: 200 },
        bau: null,
      }),
    ).toBe("Sperre 121/200");
    expect(
      sperreText({ verfuegbar: false, steht: null, bau: null }),
    ).toBeNull();
  });
});

describe("Artilleriefeuer in der HUD (#137)", () => {
  const a = {
    inReichweite: true,
    verfuegbar: true,
    preis: 150,
    laeuft: false,
    bisEinschlag: 0,
  };
  it("Telefon-Hinweis: anrufen, zu wenig Sold, schon angefordert", () => {
    expect(telefonText(a, 200)).toBe("E · Artillerie anfordern (150 Sold)");
    expect(telefonText(a, 90)).toBe(
      "Feldtelefon · Artillerie 150 Sold (du hast 90)",
    );
    expect(telefonText({ ...a, verfuegbar: false }, 500)).toBe(
      "Feldtelefon · Artillerie schon angefordert",
    );
    expect(telefonText({ ...a, inReichweite: false }, 500)).toBeNull();
  });
  it("Zeile nur, solange die Granaten unterwegs sind", () => {
    expect(artillerieZeile(a)).toBeNull();
    expect(artillerieZeile({ ...a, laeuft: true, bisEinschlag: 3.2 })).toBe(
      "Artillerie im Anflug … 4 s",
    );
    expect(artillerieZeile({ ...a, laeuft: true, bisEinschlag: 0.3 })).toBe(
      "Artillerie schlägt ein",
    );
  });
});

describe("hud — Hinweis beim ersten Einsatz (HL-63)", () => {
  it("zeigt Taste und Text, wechselt und verschwindet", () => {
    const hud = createHud();
    const panel = document.querySelector<HTMLElement>(".hdl-hud__hinweis")!;
    hud.update(base);
    expect(panel.hidden).toBe(true);
    hud.update({
      ...base,
      hinweis: [
        { taste: "Rechtsklick", text: "Zielen" },
        { taste: "Linksklick", text: "Schießen" },
      ],
    });
    expect(panel.hidden).toBe(false);
    expect(Array.from(panel.children, (c) => c.textContent)).toEqual([
      "RechtsklickZielen",
      "LinksklickSchießen",
    ]);
    hud.update({ ...base, hinweis: [{ taste: "R", text: "Nachladen" }] });
    expect(panel.textContent).toBe("RNachladen");
    hud.update({ ...base, hinweis: null });
    expect(panel.hidden).toBe(true);
    hud.dispose();
  });
});
