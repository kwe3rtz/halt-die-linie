// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createInput, defaultBindings, type Input } from "./index";

function press(code: string): void {
  window.dispatchEvent(new KeyboardEvent("keydown", { code }));
}
function release(code: string): void {
  window.dispatchEvent(new KeyboardEvent("keyup", { code }));
}

// jsdom setzt movementX/movementY nicht aus dem Event-Init — manuell ergänzen.
function mouseMove(target: EventTarget, dx: number, dy: number): void {
  const event = new MouseEvent("pointermove");
  Object.defineProperty(event, "movementX", { value: dx });
  Object.defineProperty(event, "movementY", { value: dy });
  target.dispatchEvent(event);
}

// Pointer-Ereignis mit Taste und Tastenmaske (`buttons`: Bit 1 = links,
// Bit 2 = rechts). jsdom kennt kein `PointerEvent`; entscheidend ist nur der
// Ereignistyp, darum genügt ein `MouseEvent` mit Pointer-Typnamen.
function pointer(
  target: EventTarget,
  type: string,
  button: number,
  buttons: number,
): void {
  target.dispatchEvent(
    new MouseEvent(type, { button, buttons, bubbles: true }),
  );
}

describe("input layer", () => {
  let canvas: HTMLCanvasElement;
  let input: Input;
  let locked: Element | null;

  beforeEach(() => {
    canvas = document.createElement("canvas");
    document.body.appendChild(canvas);

    // jsdom kennt Pointer-Lock nicht — minimal nachbilden.
    locked = null;
    Object.defineProperty(document, "pointerLockElement", {
      configurable: true,
      get: () => locked,
    });
    canvas.requestPointerLock = vi.fn(() => {
      locked = canvas;
      document.dispatchEvent(new Event("pointerlockchange"));
    }) as unknown as typeof canvas.requestPointerLock;

    input = createInput(canvas);
  });

  // Maustasten zählen nur mit Pointer-Lock (siehe Test unten).
  const sperre = (): void => {
    locked = canvas;
    document.dispatchEvent(new Event("pointerlockchange"));
  };

  afterEach(() => {
    input.dispose();
    canvas.remove();
  });

  it("reports pressed movement keys as local axes, -1..1", () => {
    press(defaultBindings.moveForward);
    expect(input.poll().move).toEqual({ x: 0, y: 1 });

    press(defaultBindings.moveLeft);
    expect(input.poll().move).toEqual({ x: -1, y: 1 });

    release(defaultBindings.moveForward);
    release(defaultBindings.moveLeft);
    expect(input.poll().move).toEqual({ x: 0, y: 0 });
  });

  it("maps buttons and honours rebinding", () => {
    press(defaultBindings.jump);
    expect(input.poll().buttons.jump).toBe(true);
    release(defaultBindings.jump);

    input.setBinding("jump", "KeyJ");
    press("Space");
    expect(input.poll().buttons.jump).toBe(false);
    press("KeyJ");
    expect(input.poll().buttons.jump).toBe(true);
  });

  it("ignores look movement until pointer lock is active", () => {
    mouseMove(canvas, 10, -4);
    expect(input.poll().look).toEqual({ dx: 0, dy: 0 });

    canvas.dispatchEvent(new MouseEvent("click"));
    expect(canvas.requestPointerLock).toHaveBeenCalled();

    mouseMove(canvas, 10, -4);
    mouseMove(canvas, 5, 2);
    expect(input.poll().look).toEqual({ dx: 15, dy: -2 });

    // Delta ist nach jedem poll() wieder 0.
    expect(input.poll().look).toEqual({ dx: 0, dy: 0 });
  });

  it("produces a plain, JSON-serialisable command", () => {
    const command = input.poll();
    expect(command).toEqual(JSON.parse(JSON.stringify(command)));
  });

  it("removes every listener on dispose", () => {
    input.dispose();
    press(defaultBindings.moveForward);
    expect(input.poll().move).toEqual({ x: 0, y: 0 });
  });

  it("kurzer klick zwischen zwei polls ergibt genau eine schuss-flanke", () => {
    sperre();
    pointer(canvas, "pointerdown", 0, 1);
    pointer(canvas, "pointerup", 0, 0);
    expect(input.poll().buttons.fire).toBe(true);
    expect(input.poll().buttons.fire).toBe(false);
  });

  it("gedrückt halten bleibt über mehrere polls gedrückt", () => {
    sperre();
    pointer(canvas, "pointerdown", 0, 1);
    expect(input.poll().buttons.fire).toBe(true);
    expect(input.poll().buttons.fire).toBe(true);
    expect(input.poll().buttons.fire).toBe(true);
    pointer(canvas, "pointerup", 0, 0);
    expect(input.poll().buttons.fire).toBe(false);
  });

  it("verpasstes pointerup klemmt die taste nicht", () => {
    sperre();
    pointer(canvas, "pointerdown", 0, 1);
    expect(input.poll().buttons.fire).toBe(true);
    pointer(canvas, "pointermove", 0, 0);
    expect(input.poll().buttons.fire).toBe(false);
  });

  it("blur setzt den klick-merker zurück", () => {
    sperre();
    pointer(canvas, "pointerdown", 0, 1);
    pointer(canvas, "pointerup", 0, 0);
    window.dispatchEvent(new Event("blur"));
    expect(input.poll().buttons.fire).toBe(false);
  });

  it("verwerfeMerker: V während der Pause gedrückt → nach dem Fortsetzen kein Nahkampf (HL-08)", () => {
    sperre();
    press("KeyV");
    release("KeyV");
    pointer(canvas, "pointerdown", 0, 1);
    pointer(canvas, "pointerup", 0, 0);
    mouseMove(canvas, 30, 0);
    input.verwerfeMerker();
    const cmd = input.poll();
    expect(cmd.buttons.nahkampf).toBe(false);
    expect(cmd.buttons.fire).toBe(false);
    expect(cmd.look.dx).toBe(0);
  });

  it("verwerfeMerker lässt gehaltene Tasten gedrückt", () => {
    press("KeyW");
    input.verwerfeMerker();
    expect(input.poll().move.y).toBe(1);
    release("KeyW");
  });

  it("kurzer rechtsklick zwischen zwei polls ergibt einmal nahkampf", () => {
    sperre();
    pointer(canvas, "pointerdown", 2, 2);
    pointer(canvas, "pointerup", 2, 0);
    expect(input.poll().buttons.nahkampf).toBe(true);
    expect(input.poll().buttons.nahkampf).toBe(false);
  });

  it("rechte maustaste setzt nahkampf, aim bleibt false (HL-04)", () => {
    sperre();
    pointer(canvas, "pointerdown", 2, 2);
    const cmd = input.poll();
    expect(cmd.buttons.nahkampf).toBe(true);
    expect(cmd.buttons.aim).toBe(false);
    expect(cmd.buttons.fire).toBe(false);
    pointer(canvas, "pointerup", 2, 0);
    expect(input.poll().buttons.nahkampf).toBe(false);
  });

  it("linksklick setzt kein nahkampf", () => {
    sperre();
    pointer(canvas, "pointerdown", 0, 1);
    const cmd = input.poll();
    expect(cmd.buttons.fire).toBe(true);
    expect(cmd.buttons.nahkampf).toBe(false);
  });

  it("taste V setzt nahkampf, solange sie gehalten wird", () => {
    expect(defaultBindings.nahkampf).toBe("KeyV");
    press("KeyV");
    expect(input.poll().buttons.nahkampf).toBe(true);
    release("KeyV");
    expect(input.poll().buttons.nahkampf).toBe(false);
  });

  it("kurzer druck auf V zwischen zwei polls geht nicht verloren", () => {
    press("KeyV");
    release("KeyV");
    expect(input.poll().buttons.nahkampf).toBe(true);
    expect(input.poll().buttons.nahkampf).toBe(false);
  });

  it("linksklick bei gehaltener rechter taste kommt über pointermove an", () => {
    sperre();
    pointer(canvas, "pointerdown", 2, 2);
    // Zweite Taste bei schon gedrückter erster: kein pointerdown, nur pointermove.
    pointer(canvas, "pointermove", -1, 3);
    let cmd = input.poll();
    expect(cmd.buttons.fire).toBe(true);
    expect(cmd.buttons.nahkampf).toBe(true);
    pointer(canvas, "pointermove", -1, 2);
    cmd = input.poll();
    expect(cmd.buttons.fire).toBe(false);
    expect(cmd.buttons.nahkampf).toBe(true);
  });

  it("pointermove mit gehaltener taste lässt sie gedrückt", () => {
    sperre();
    pointer(canvas, "pointerdown", 0, 1);
    expect(input.poll().buttons.fire).toBe(true);
    pointer(canvas, "pointermove", -1, 1);
    expect(input.poll().buttons.fire).toBe(true);
    expect(input.poll().buttons.fire).toBe(true);
  });

  it("klick, der den pointer-lock erst anfordert, löst kein feuer aus", () => {
    // Echte Reihenfolge im Browser: pointerdown → pointerup → click → Lock.
    pointer(canvas, "pointerdown", 0, 1);
    pointer(canvas, "pointerup", 0, 0);
    canvas.dispatchEvent(new MouseEvent("click"));
    expect(canvas.requestPointerLock).toHaveBeenCalled();
    expect(input.poll().buttons.fire).toBe(false);
    // Auch gehalten, ohne Lock: kein Feuer.
    locked = null;
    pointer(canvas, "pointerdown", 0, 1);
    expect(input.poll().buttons.fire).toBe(false);
    pointer(canvas, "pointerup", 0, 0);
  });

  it("setBlick skaliert die Maus-Deltas und kehrt Y um", () => {
    sperre();
    input.setBlick(2, true);
    mouseMove(canvas, 10, -4);
    expect(input.poll().look).toEqual({ dx: 20, dy: 8 });
    input.setBlick(0.5, false);
    mouseMove(canvas, 10, -4);
    expect(input.poll().look).toEqual({ dx: 5, dy: -2 });
    // Ohne Bewegung bleibt es bei 0 (kein -0 durch die Umkehrung).
    input.setBlick(2, true);
    expect(input.poll().look).toEqual({ dx: 0, dy: 0 });
  });
});
