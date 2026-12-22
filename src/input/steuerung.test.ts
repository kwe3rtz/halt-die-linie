// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import {
  createInput,
  defaultBindings,
  type InputAction,
  type InputCommand,
} from "./index";
import { OHNE_WIRKUNG, STEUERUNG, tastenName } from "./steuerung";

const zeilen = STEUERUNG.flatMap((g) => g.zeilen);
const AKTIONEN = Object.keys(defaultBindings) as InputAction[];

describe("steuerung — Übersicht und echte Belegung (HL-63)", () => {
  let dispose: (() => void) | undefined;
  afterEach(() => {
    dispose?.();
    document.body.replaceChildren();
    Object.defineProperty(document, "pointerLockElement", {
      configurable: true,
      value: null,
    });
  });
  function eingabe() {
    const el = document.createElement("canvas");
    document.body.append(el);
    Object.defineProperty(document, "pointerLockElement", {
      configurable: true,
      value: el,
    });
    const input = createInput(el);
    dispose = () => input.dispose();
    return { el, input };
  }

  it("erklärt jede belegte Aktion, außer denen ohne Wirkung", () => {
    const erklaert = new Set(zeilen.flatMap((z) => z.aktionen));
    expect(AKTIONEN.filter((a) => !erklaert.has(a))).toEqual(OHNE_WIRKUNG);
    expect(OHNE_WIRKUNG.filter((a) => erklaert.has(a))).toEqual([]);
  });

  it("nennt je Zeile genau die Tasten ihrer Aktionen", () => {
    for (const z of zeilen.filter((x) => x.aktionen.length > 0)) {
      const namen = z.aktionen.map((a) => tastenName(defaultBindings[a]));
      expect(z.taste.replace(/ halten$/, "")).toBe(namen.join(" "));
    }
  });

  it("jede gezeigte Taste kommt als ihre Aktion in der Eingabe an", () => {
    const { input } = eingabe();
    const wirkt: Record<string, (c: InputCommand) => boolean> = {
      moveForward: (c) => c.move.y === 1,
      moveBack: (c) => c.move.y === -1,
      moveLeft: (c) => c.move.x === -1,
      moveRight: (c) => c.move.x === 1,
      waffe1: (c) => c.wechsel === "langwaffe",
      waffe2: (c) => c.wechsel === "nebenwaffe",
      waffe3: (c) => c.wechsel === "nahkampf",
    };
    for (const a of new Set(zeilen.flatMap((z) => z.aktionen))) {
      const code = defaultBindings[a];
      window.dispatchEvent(new KeyboardEvent("keydown", { code }));
      const c = input.poll();
      window.dispatchEvent(new KeyboardEvent("keyup", { code }));
      const ok = wirkt[a]?.(c) ?? c.buttons[a as keyof typeof c.buttons];
      expect(ok, a).toBe(true);
    }
  });

  it("Maustasten und Mausrad stimmen mit der Eingabe überein", () => {
    const { el, input } = eingabe();
    const namen = zeilen.map((z) => z.taste);
    expect(namen).toEqual(
      expect.arrayContaining(["Linksklick", "Rechtsklick", "Mausrad", "Maus"]),
    );
    el.dispatchEvent(new MouseEvent("pointerdown", { buttons: 1 }));
    expect(input.poll().buttons.fire).toBe(true);
    el.dispatchEvent(new MouseEvent("pointerdown", { buttons: 2 }));
    expect(input.poll().buttons.aim).toBe(true);
    el.dispatchEvent(new WheelEvent("wheel", { deltaY: 100 }));
    expect(input.poll().wechsel).toBe("weiter");
  });

  it("benennt Tasten wie auf einer deutschen Tastatur", () => {
    expect(
      ["KeyW", "Digit3", "ShiftLeft", "Space", "KeyZ"].map(tastenName),
    ).toEqual(["W", "3", "Umschalt links", "Leertaste", "Y"]);
  });

  it("zeigt keine Cheat- und Debug-Tasten", () => {
    expect(zeilen.map((z) => z.taste).join(" ")).not.toMatch(/Ü|F3|Bracket/);
  });
});
