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

  it("C hält Schleichen (HL-25)", () => {
    expect(defaultBindings.schleichen).toBe("KeyC");
    expect(input.poll().buttons.schleichen).toBe(false);
    press("KeyC");
    expect(input.poll().buttons.schleichen).toBe(true);
    release("KeyC");
    expect(input.poll().buttons.schleichen).toBe(false);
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

  it("verwerfeMerker: Klicks während der Pause → nach dem Fortsetzen kein Schlag (HL-08)", () => {
    sperre();
    pointer(canvas, "pointerdown", 2, 2);
    pointer(canvas, "pointerup", 2, 0);
    pointer(canvas, "pointerdown", 0, 1);
    pointer(canvas, "pointerup", 0, 0);
    mouseMove(canvas, 30, 0);
    input.verwerfeMerker();
    const cmd = input.poll();
    expect(cmd.buttons.nahkampf).toBe(false);
    expect(cmd.buttons.fire).toBe(false);
    expect(cmd.look.dx).toBe(0);
  });

  it("Umschalt = Sprint und ruhig zielen, umbelegbar; F ist frei (HL-65)", () => {
    let b = input.poll().buttons;
    expect(b.luftAnhalten).toBe(false);
    const ohne = input.poll();
    press("KeyF");
    expect(input.poll()).toEqual(ohne);
    release("KeyF");
    press("ShiftLeft");
    b = input.poll().buttons;
    expect(b.luftAnhalten).toBe(true);
    expect(b.sprint).toBe(true);
    release("ShiftLeft");
    input.setBinding("luftAnhalten", "KeyX");
    press("KeyX");
    expect(input.poll().buttons.luftAnhalten).toBe(true);
    release("KeyX");
    input.setBinding("luftAnhalten", "ShiftLeft");
  });

  it("G setzt leuchtrakete, auch kurz zwischen zwei polls (HL-14)", () => {
    expect(input.poll().buttons.leuchtrakete).toBe(false);
    press("KeyG");
    release("KeyG");
    expect(input.poll().buttons.leuchtrakete).toBe(true);
    expect(input.poll().buttons.leuchtrakete).toBe(false);
    press("KeyG");
    expect(input.poll().buttons.leuchtrakete).toBe(true);
    release("KeyG");
  });

  it("B gehalten setzt sperre (#138)", () => {
    expect(input.poll().buttons.sperre).toBe(false);
    press("KeyB");
    expect(input.poll().buttons.sperre).toBe(true);
    expect(input.poll().buttons.sperre).toBe(true);
    release("KeyB");
    expect(input.poll().buttons.sperre).toBe(false);
  });

  it("verwerfeMerker lässt gehaltene Tasten gedrückt", () => {
    press("KeyW");
    input.verwerfeMerker();
    expect(input.poll().move.y).toBe(1);
    release("KeyW");
  });

  it("kurzer rechtsklick zwischen zwei polls ergibt einmal zielen (HL-39)", () => {
    sperre();
    pointer(canvas, "pointerdown", 2, 2);
    pointer(canvas, "pointerup", 2, 0);
    expect(input.poll().buttons.aim).toBe(true);
    expect(input.poll().buttons.aim).toBe(false);
  });

  it("rechte maustaste setzt aim, nicht nahkampf (HL-39); die Sim entscheidet über den Schlag", () => {
    sperre();
    pointer(canvas, "pointerdown", 2, 2);
    const cmd = input.poll();
    expect(cmd.buttons.aim).toBe(true);
    expect(cmd.buttons.nahkampf).toBe(false);
    expect(cmd.buttons.fire).toBe(false);
    expect(input.poll().buttons.aim).toBe(true);
    pointer(canvas, "pointerup", 2, 0);
    expect(input.poll().buttons.aim).toBe(false);
  });

  it("linksklick setzt kein nahkampf", () => {
    sperre();
    pointer(canvas, "pointerdown", 0, 1);
    const cmd = input.poll();
    expect(cmd.buttons.fire).toBe(true);
    expect(cmd.buttons.nahkampf).toBe(false);
  });

  it("taste V schlägt nicht mehr (HL-43)", () => {
    expect(Object.values(defaultBindings)).not.toContain("KeyV");
    press("KeyV");
    expect(input.poll().buttons.nahkampf).toBe(false);
    release("KeyV");
  });

  it("linksklick bei gehaltener rechter taste kommt über pointermove an", () => {
    sperre();
    pointer(canvas, "pointerdown", 2, 2);
    // Zweite Taste bei schon gedrückter erster: kein pointerdown, nur pointermove.
    pointer(canvas, "pointermove", -1, 3);
    let cmd = input.poll();
    expect(cmd.buttons.fire).toBe(true);
    expect(cmd.buttons.aim).toBe(true);
    pointer(canvas, "pointermove", -1, 2);
    cmd = input.poll();
    expect(cmd.buttons.fire).toBe(false);
    expect(cmd.buttons.aim).toBe(true);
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
  // Mausrad: `WheelEvent` mit deltaY, abbrechbar (für preventDefault).
  const rad = (deltaY: number): WheelEvent => {
    const event = new WheelEvent("wheel", { deltaY, cancelable: true });
    canvas.dispatchEvent(event);
    return event;
  };

  it("tasten 1/2/3 wählen die hände (HL-12)", () => {
    expect(defaultBindings.waffe1).toBe("Digit1");
    expect(defaultBindings.waffe2).toBe("Digit2");
    expect(defaultBindings.waffe3).toBe("Digit3");
    press("Digit2");
    expect(input.poll().wechsel).toBe("nebenwaffe");
    release("Digit2");
    expect(input.poll().wechsel ?? null).toBeNull();
    // Mehrere Ziffern im selben Poll: die kleinste gewinnt.
    press("Digit3");
    press("Digit1");
    release("Digit3");
    release("Digit1");
    expect(input.poll().wechsel).toBe("langwaffe");
    // Gehalten wechselt nicht in jedem Poll neu.
    press("Digit3");
    expect(input.poll().wechsel).toBe("nahkampf");
    expect(input.poll().wechsel ?? null).toBeNull();
    release("Digit3");
  });

  it("mausrad: ein schritt je poll in richtung der summe (HL-12)", () => {
    let jetzt = 1000;
    const uhr = vi.spyOn(performance, "now").mockImplementation(() => jetzt);
    sperre();
    const e = rad(100);
    rad(100);
    expect(e.defaultPrevented).toBe(true);
    expect(input.poll().wechsel).toBe("weiter");
    expect(input.poll().wechsel ?? null).toBeNull();
    jetzt += 200; // Sperre abgelaufen
    rad(-50);
    expect(input.poll().wechsel).toBe("zurueck");
    // Summe 0: kein Schritt.
    jetzt += 200;
    rad(40);
    rad(-40);
    expect(input.poll().wechsel ?? null).toBeNull();
    // Zifferntasten gehen vor dem Rad.
    jetzt += 200;
    rad(100);
    press("Digit3");
    release("Digit3");
    expect(input.poll().wechsel).toBe("nahkampf");
    uhr.mockRestore();
  });

  it("mausrad: nach einem Schritt 180 ms Sperre, verworfen statt gesammelt", () => {
    let jetzt = 1000;
    const uhr = vi.spyOn(performance, "now").mockImplementation(() => jetzt);
    sperre();
    rad(100);
    expect(input.poll().wechsel).toBe("weiter");
    // Trackpad-Schwung: weitere Ereignisse über mehrere Polls in der Sperre.
    for (let i = 0; i < 5; i += 1) {
      jetzt += 30;
      rad(100);
      expect(input.poll().wechsel ?? null).toBeNull();
    }
    // 150 ms seit dem Schritt: noch gesperrt, und nichts wurde angesammelt.
    jetzt = 1000 + 179;
    rad(100);
    expect(input.poll().wechsel ?? null).toBeNull();
    jetzt = 1000 + 181;
    expect(input.poll().wechsel ?? null).toBeNull();
    // Nach der Sperre zählt ein neues Ereignis wieder.
    rad(-100);
    expect(input.poll().wechsel).toBe("zurueck");
    uhr.mockRestore();
  });

  it("mausrad ohne pointer-lock zählt nicht (HL-12)", () => {
    const e = rad(100);
    // Die Seite scrollt über dem Canvas trotzdem nicht.
    expect(e.defaultPrevented).toBe(true);
    expect(input.poll().wechsel ?? null).toBeNull();
    // Lock-Verlust verwirft aufgelaufenes Rad.
    sperre();
    rad(100);
    locked = null;
    document.dispatchEvent(new Event("pointerlockchange"));
    expect(input.poll().wechsel ?? null).toBeNull();
  });

  it("verwerfeMerker verwirft auch das mausrad und die ziffern (HL-12)", () => {
    sperre();
    rad(100);
    input.verwerfeMerker();
    expect(input.poll().wechsel ?? null).toBeNull();
    press("Digit2");
    input.verwerfeMerker();
    expect(input.poll().wechsel ?? null).toBeNull();
    release("Digit2");
    // Blur und dispose verwerfen das Rad ebenso.
    rad(100);
    window.dispatchEvent(new Event("blur"));
    expect(input.poll().wechsel ?? null).toBeNull();
    rad(100);
    input.dispose();
    expect(input.poll().wechsel ?? null).toBeNull();
  });
});
