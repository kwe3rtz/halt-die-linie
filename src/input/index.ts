// Input-Layer: übersetzt Tastatur- und Pointer-Ereignisse der Maus in ein pro Frame
// abgeholtes, JSON-serialisierbares Kommando-Objekt für die Sim.
//
// Der Kommando-Typ ist Teil der öffentlichen Sim-Schnittstelle (die goldene
// Regel: die Sim bekommt alles übergeben) und lebt daher in `src/sim`. Dieser
// Layer erzeugt nur Werte, die diesem Vertrag entsprechen.
import type { InputCommand } from "../sim";

export type { InputCommand } from "../sim";

/** Über Tasten steuerbare Aktionen (Maustasten sind separat, siehe unten). */
export type InputAction =
  | "moveForward"
  | "moveBack"
  | "moveLeft"
  | "moveRight"
  | "sprint"
  | "interact"
  | "ability"
  | "jump"
  | "reload"
  | "nahkampf";

/** Aktion → `KeyboardEvent.code`. Datengetrieben, zur Laufzeit umbelegbar. */
export type KeyBindings = Record<InputAction, string>;

export const defaultBindings: KeyBindings = {
  moveForward: "KeyW",
  moveBack: "KeyS",
  moveLeft: "KeyA",
  moveRight: "KeyD",
  sprint: "ShiftLeft",
  interact: "KeyE",
  ability: "KeyQ",
  jump: "Space",
  reload: "KeyR",
  // Spatenschlag (HL-04), zusätzlich zur rechten Maustaste.
  nahkampf: "KeyV",
};

/**
 * Maustasten sind fest verdrahtet (nicht per `code` umbelegbar):
 * linke Taste = feuern, rechte Taste = Spatenschlag (HL-04). Zielen (`aim`)
 * bleibt im Kommando, ist aber vorerst immer false (Setzung HL-04).
 */
const MOUSE_BUTTON_FIRE = 0;
const MOUSE_BUTTON_NAHKAMPF = 2;

export interface Input {
  /** Schnappschuss des aktuellen Zustands; setzt die `look`-Deltas zurück. */
  poll(): InputCommand;
  /** Belegt eine Aktion auf einen anderen `KeyboardEvent.code`. */
  setBinding(action: InputAction, code: string): void;
  /**
   * Maus-Empfindlichkeit und Y-Umkehr (#38): `poll` liefert `dx · faktor` und
   * `dy · faktor`, bei `yUmkehren` mit umgedrehtem Vorzeichen.
   */
  setBlick(faktor: number, yUmkehren: boolean): void;
  /**
   * Verwirft die „seit dem letzten poll() gedrückt“-Merker (Tasten, Maus) und
   * die aufgelaufenen Maus-Deltas (HL-08). Beim Fortsetzen nach Pause oder
   * Bildschirm: Was dort gedrückt wurde, soll im Spiel nicht nachwirken.
   * Gehaltene Tasten bleiben gedrückt.
   */
  verwerfeMerker(): void;
  /** Entfernt alle Event-Listener. */
  dispose(): void;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/** Delta mal Faktor; 0 bleibt +0 (kein -0 durch die Y-Umkehr). */
function skaliert(delta: number, faktor: number): number {
  return delta === 0 ? 0 : delta * faktor;
}

/**
 * @param target Element, das den Pointer-Lock hält und Maus-Ereignisse liefert
 *   (in der Regel das Spiel-`<canvas>`). `move.y > 0` ist vorwärts,
 *   `move.x > 0` ist rechts (lokale Achsen, jeweils -1..1).
 */
export function createInput(target: HTMLElement): Input {
  const bindings: KeyBindings = { ...defaultBindings };

  const pressedKeys = new Set<string>();
  const pressedMouseButtons = new Set<number>();
  // Tasten, die seit dem letzten poll() gedrückt wurden – auch wenn sie schon
  // wieder losgelassen sind. So geht ein kurzer Klick zwischen zwei Ticks nicht
  // verloren; die Sim wertet nur die Flanke aus.
  const seitPollGedrueckt = new Set<number>();
  // Dasselbe für Tasten (`KeyboardEvent.code`): ein kurzer Druck auf V
  // zwischen zwei Ticks löst den Schlag trotzdem aus.
  const seitPollTasten = new Set<string>();
  let lookDx = 0;
  let lookDy = 0;
  let blickFaktor = 1;
  let blickYUmkehren = false;

  const isLocked = () => target.ownerDocument.pointerLockElement === target;

  const onKeyDown = (event: KeyboardEvent) => {
    pressedKeys.add(event.code);
    seitPollTasten.add(event.code);
  };
  const onKeyUp = (event: KeyboardEvent) => {
    pressedKeys.delete(event.code);
  };
  const onBlur = () => {
    // Fokusverlust: sonst „klemmt“ eine Taste, deren keyup wir nie sehen.
    pressedKeys.clear();
    pressedMouseButtons.clear();
    seitPollGedrueckt.clear();
    seitPollTasten.clear();
  };

  // #34: Maustasten kommen über Pointer-Ereignisse und werden allein aus der
  // Tastenmaske `buttons` abgeleitet (Bit 1 = links, Bit 2 = rechts). Ein Bit
  // 0→1 ist ein Druck, 1→0 ein Loslassen – egal in welchem Ereignis. So kommt
  // auch eine zweite Taste an, die der Browser nur als pointermove meldet
  // (gedrückt, während die andere schon gehalten wird), und ein verpasstes
  // pointerup (außerhalb des Fensters losgelassen) klemmt die Taste nicht.
  const gleicheTastenAb = (event: MouseEvent) => {
    const tasten: ReadonlyArray<[number, number]> = [
      [1, MOUSE_BUTTON_FIRE],
      [2, MOUSE_BUTTON_NAHKAMPF],
    ];
    for (const [bit, taste] of tasten) {
      if ((event.buttons & bit) !== 0) {
        // #38: Ohne Pointer-Lock zählt kein Druck – der Klick, der die Maus
        // erst fängt, darf keinen Schuss auslösen. Loslassen gilt immer.
        if (!pressedMouseButtons.has(taste) && isLocked()) {
          pressedMouseButtons.add(taste);
          seitPollGedrueckt.add(taste);
        }
      } else {
        pressedMouseButtons.delete(taste);
      }
    }
  };

  const onPointerButtons = (event: MouseEvent) => {
    gleicheTastenAb(event);
  };
  const onContextMenu = (event: Event) => {
    // Rechtsklick = Spatenschlag, kein Browser-Kontextmenü über dem Canvas.
    event.preventDefault();
  };
  const onPointerMove = (event: MouseEvent) => {
    gleicheTastenAb(event);
    if (!isLocked()) {
      return;
    }
    lookDx += event.movementX;
    lookDy += event.movementY;
  };
  const onClick = () => {
    if (!isLocked()) {
      // In modernen Browsern liefert requestPointerLock ein Promise, das
      // abgelehnt werden kann (keine User-Geste, iframe, headless). Abfangen,
      // sonst gibt es eine unhandled rejection.
      void Promise.resolve(target.requestPointerLock()).catch(() => undefined);
    }
  };
  const onPointerLockChange = () => {
    if (!isLocked()) {
      // Lock verloren: aufgelaufene Deltas verwerfen, Buttons zurücksetzen.
      lookDx = 0;
      lookDy = 0;
      pressedMouseButtons.clear();
      seitPollGedrueckt.clear();
    }
  };

  const win = target.ownerDocument.defaultView ?? window;
  win.addEventListener("keydown", onKeyDown);
  win.addEventListener("keyup", onKeyUp);
  win.addEventListener("blur", onBlur);
  target.addEventListener("pointerdown", onPointerButtons);
  target.addEventListener("pointerup", onPointerButtons);
  target.addEventListener("contextmenu", onContextMenu);
  target.addEventListener("pointermove", onPointerMove);
  target.addEventListener("click", onClick);
  target.ownerDocument.addEventListener(
    "pointerlockchange",
    onPointerLockChange,
  );

  const axis = (negative: InputAction, positive: InputAction): number => {
    const neg = pressedKeys.has(bindings[negative]) ? 1 : 0;
    const pos = pressedKeys.has(bindings[positive]) ? 1 : 0;
    return pos - neg;
  };

  return {
    poll: (): InputCommand => {
      const command: InputCommand = {
        move: {
          x: clamp(axis("moveLeft", "moveRight"), -1, 1),
          y: clamp(axis("moveBack", "moveForward"), -1, 1),
        },
        look: {
          dx: skaliert(lookDx, blickFaktor),
          dy: skaliert(lookDy, blickYUmkehren ? -blickFaktor : blickFaktor),
        },
        buttons: {
          fire:
            pressedMouseButtons.has(MOUSE_BUTTON_FIRE) ||
            seitPollGedrueckt.has(MOUSE_BUTTON_FIRE),
          // Zielen gibt es vorerst nicht (Setzung HL-04).
          aim: false,
          sprint: pressedKeys.has(bindings.sprint),
          interact: pressedKeys.has(bindings.interact),
          ability: pressedKeys.has(bindings.ability),
          jump: pressedKeys.has(bindings.jump),
          reload: pressedKeys.has(bindings.reload),
          nahkampf:
            pressedMouseButtons.has(MOUSE_BUTTON_NAHKAMPF) ||
            seitPollGedrueckt.has(MOUSE_BUTTON_NAHKAMPF) ||
            pressedKeys.has(bindings.nahkampf) ||
            seitPollTasten.has(bindings.nahkampf),
        },
      };
      lookDx = 0;
      lookDy = 0;
      seitPollGedrueckt.clear();
      seitPollTasten.clear();
      return command;
    },
    setBinding: (action, code) => {
      bindings[action] = code;
    },
    verwerfeMerker: () => {
      lookDx = 0;
      lookDy = 0;
      seitPollGedrueckt.clear();
      seitPollTasten.clear();
    },
    setBlick: (faktor, yUmkehren) => {
      blickFaktor = faktor;
      blickYUmkehren = yUmkehren;
    },
    dispose: () => {
      win.removeEventListener("keydown", onKeyDown);
      win.removeEventListener("keyup", onKeyUp);
      win.removeEventListener("blur", onBlur);
      target.removeEventListener("pointerdown", onPointerButtons);
      target.removeEventListener("pointerup", onPointerButtons);
      target.removeEventListener("contextmenu", onContextMenu);
      target.removeEventListener("pointermove", onPointerMove);
      target.removeEventListener("click", onClick);
      target.ownerDocument.removeEventListener(
        "pointerlockchange",
        onPointerLockChange,
      );
      pressedKeys.clear();
      pressedMouseButtons.clear();
      seitPollGedrueckt.clear();
      seitPollTasten.clear();
    },
  };
}
