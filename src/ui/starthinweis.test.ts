// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import {
  istTouchGeraet,
  startfehlerText,
  zeigeStartfehler,
  zeigeTouchHinweis,
} from "./starthinweis";

const medien = (treffer: string[]) => ({
  matchMedia: (q: string) =>
    ({ matches: treffer.includes(q) }) as MediaQueryList,
});

afterEach(() => {
  document.body.innerHTML = "";
});

describe("startfehlerText", () => {
  it("WebGL fehlt → Hinweis auf Hardwarebeschleunigung", () => {
    const t = startfehlerText(new Error("WebGL not supported"));
    expect(t.titel).toBe("Dein Browser kann hier kein 3D anzeigen");
    expect(t.text).toContain("Hardwarebeschleunigung");
  });

  it("anderer Fehler → allgemeiner Text mit Meldung", () => {
    const t = startfehlerText(new Error("kaputt"));
    expect(t.titel).toBe("Halt die Linie konnte nicht starten");
    expect(t.text).toContain("kaputt");
  });
});

describe("istTouchGeraet", () => {
  it("Handy: grober Zeiger, keine Maus", () => {
    expect(istTouchGeraet(medien(["(pointer: coarse)"]))).toBe(true);
  });
  it("Laptop mit Touchscreen und Maus zählt nicht", () => {
    expect(
      istTouchGeraet(medien(["(pointer: coarse)", "(any-pointer: fine)"])),
    ).toBe(false);
  });
  it("PC: kein Touch", () => {
    expect(istTouchGeraet(medien(["(any-pointer: fine)"]))).toBe(false);
  });
});

describe("Kästen", () => {
  it("Startfehler steht sichtbar im Dokument", () => {
    zeigeStartfehler(document, new Error("WebGL not supported"));
    const box = document.querySelector(".hdl-starthinweis--fehler");
    expect(box?.textContent).toContain("kein 3D");
    expect(box?.getAttribute("role")).toBe("alert");
  });
  it("Touch-Hinweis verschwindet beim Antippen", () => {
    const box = zeigeTouchHinweis(document);
    box.click();
    expect(document.querySelector(".hdl-starthinweis--touch")).toBeNull();
  });
});
