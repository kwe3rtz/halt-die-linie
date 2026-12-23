// Input-Layer: übersetzt Tastatur- und Pointer-Ereignisse der Maus in ein pro Frame
// abgeholtes, JSON-serialisierbares Kommando-Objekt für die Sim.
//
// Der Kommando-Typ ist Teil der öffentlichen Sim-Schnittstelle (die goldene
// Regel: die Sim bekommt alles übergeben) und lebt daher in `src/sim`. Dieser
// Layer erzeugt nur Werte, die diesem Vertrag entsprechen.
import type { Hand, InputCommand, Wechsel } from "../sim";

export type { InputCommand } from "../sim";

/** Über Tasten steuerbare Aktionen (Maustasten sind separat, siehe unten). */
export type InputAction =
  | "moveForward"
  | "moveBack"
  | "moveLeft"
  | "moveRight"
  | "sprint"
  | "schleichen"
  | "luftAnhalten"
  | "genauHinschauen"
  | "interact"
  | "ability"
  | "jump"
  | "reload"
  | "leuchtrakete"
  | "sperre"
  | "waffe1"
  | "waffe2"
  | "waffe3";

/** Aktion → `KeyboardEvent.code`. Datengetrieben, zur Laufzeit umbelegbar. */
export type KeyBindings = Record<InputAction, string>;

export const defaultBindings: KeyBindings = {
  moveForward: "KeyW",
  moveBack: "KeyS",
  moveLeft: "KeyA",
  moveRight: "KeyD",
  sprint: "ShiftLeft",
  // Schleichen (HL-25): langsam und fast lautlos.
  schleichen: "KeyC",
  // Zielen als Handwerk (HL-46): Luft anhalten (teilt sich Umschalt mit dem
  // Sprint; beim Zielen ohne Bewegung gilt nur Luft anhalten) und genauer
  // hinschauen (Zusatz-Zoom beim Zielen).
  luftAnhalten: "ShiftLeft",
  genauHinschauen: "KeyF",
  interact: "KeyE",
  ability: "KeyQ",
  jump: "Space",
  reload: "KeyR",
  // Leuchtrakete (HL-14, design.md §20).
  leuchtrakete: "KeyG",
  // Sperre im Graben (#138): gehalten bauen.
  sperre: "KeyB",
  // Waffenwechsel (HL-12): Langwaffe, Nebenwaffe, Nahkampf.
  waffe1: "Digit1",
  waffe2: "Digit2",
  waffe3: "Digit3",
};

/** Ton an/aus (`KeyboardEvent.code`); liest `src/audio`, nicht die Sim. */
export const TON_TASTE = "KeyT";

/** Zifferntasten in Vorrang-Reihenfolge: bei mehreren gewinnt die kleinste. */
const WAFFEN_TASTEN: ReadonlyArray<[InputAction, Hand]> = [
  ["waffe1", "langwaffe"],
  ["waffe2", "nebenwaffe"],
  ["waffe3", "nahkampf"],
];

/**
 * Sperre nach einem Radschritt, ms (HL-12). Ein Trackpad-Schwung oder ein frei
 * drehendes Rad schickt 0,3 bis 1,5 s lang Ereignisse; ohne Sperre würde die
 * Hand dabei mehrfach wechseln. Deltas in der Sperre werden verworfen.
 */
const RAD_SPERRE_MS = 180;

/**
 * Maustasten sind fest verdrahtet (nicht per `code` umbelegbar):
 * linke Taste = feuern, rechte Taste = `aim` (HL-39). Ob der Rechtsklick
 * zielt (Schusswaffe in der Hand) oder schlägt (Nahkampf in der Hand, HL-43),
 * entscheidet die Sim; Halten oder Umschalten ebenso.
 */
const MOUSE_BUTTON_FIRE = 0;
const MOUSE_BUTTON_RECHTS = 2;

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
   * die aufgelaufenen Maus-Deltas und Radschritte (HL-08, HL-12). Beim
   * Fortsetzen nach Pause oder Bildschirm: Was dort gedrückt wurde, soll im
   * Spiel nicht nachwirken.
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
  // Dasselbe für Tasten (`KeyboardEvent.code`): ein kurzer Druck auf G
  // zwischen zwei Ticks löst die Leuchtrakete trotzdem aus.
  const seitPollTasten = new Set<string>();
  let lookDx = 0;
  let lookDy = 0;
  // Summe der Raddeltas seit dem letzten poll() (HL-12), nur mit Pointer-Lock.
  let radSumme = 0;
  // Bis zu diesem `performance.now()` verwirft das Rad Deltas (RAD_SPERRE_MS).
  let radSperreBis = -Infinity;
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
    radSumme = 0;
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
      [2, MOUSE_BUTTON_RECHTS],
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
    // Rechtsklick = Zielen oder Schlag, kein Browser-Kontextmenü über dem Canvas.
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
  const onWheel = (event: WheelEvent) => {
    // Über dem Canvas scrollt die Seite nie (Listener mit `passive: false`).
    event.preventDefault();
    // Ohne Pointer-Lock (Unterstand, Pause) wechselt das Rad nichts (HL-12).
    if (isLocked() && performance.now() >= radSperreBis) {
      radSumme += event.deltaY;
    }
  };
  const onPointerLockChange = () => {
    if (!isLocked()) {
      // Lock verloren: aufgelaufene Deltas verwerfen, Buttons zurücksetzen.
      lookDx = 0;
      lookDy = 0;
      radSumme = 0;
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
  target.addEventListener("wheel", onWheel, { passive: false });
  target.ownerDocument.addEventListener(
    "pointerlockchange",
    onPointerLockChange,
  );

  const axis = (negative: InputAction, positive: InputAction): number => {
    const neg = pressedKeys.has(bindings[negative]) ? 1 : 0;
    const pos = pressedKeys.has(bindings[positive]) ? 1 : 0;
    return pos - neg;
  };

  // Wechselwunsch (HL-12): Zifferntasten gehen vor dem Rad. Die Ziffern zählen
  // nur als Druck seit dem letzten poll() — gehalten wechselt nichts nach.
  // Das Rad macht höchstens einen Schritt in Richtung der Summe.
  const wechselWunsch = (): Wechsel | null => {
    for (const [aktion, hand] of WAFFEN_TASTEN) {
      if (seitPollTasten.has(bindings[aktion])) {
        return hand;
      }
    }
    if (radSumme !== 0) {
      radSperreBis = performance.now() + RAD_SPERRE_MS;
      return radSumme > 0 ? "weiter" : "zurueck";
    }
    return null;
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
          // Rechte Maustaste (HL-39): gehalten oder seit dem letzten poll()
          // gedrückt, damit ein kurzer Klick (Umschalten, Stich) ankommt.
          aim:
            pressedMouseButtons.has(MOUSE_BUTTON_RECHTS) ||
            seitPollGedrueckt.has(MOUSE_BUTTON_RECHTS),
          sprint: pressedKeys.has(bindings.sprint),
          schleichen: pressedKeys.has(bindings.schleichen),
          luftAnhalten: pressedKeys.has(bindings.luftAnhalten),
          genauHinschauen: pressedKeys.has(bindings.genauHinschauen),
          interact: pressedKeys.has(bindings.interact),
          ability: pressedKeys.has(bindings.ability),
          jump: pressedKeys.has(bindings.jump),
          reload: pressedKeys.has(bindings.reload),
          // HL-43: Taste V entfällt; der Rechtsklick kommt als `aim` und die
          // Sim macht daraus den Schlag (HL-39).
          nahkampf: false,
          leuchtrakete:
            pressedKeys.has(bindings.leuchtrakete) ||
            seitPollTasten.has(bindings.leuchtrakete),
          sperre: pressedKeys.has(bindings.sperre),
        },
        wechsel: wechselWunsch(),
      };
      lookDx = 0;
      lookDy = 0;
      radSumme = 0;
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
      radSumme = 0;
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
      target.removeEventListener("wheel", onWheel);
      target.ownerDocument.removeEventListener(
        "pointerlockchange",
        onPointerLockChange,
      );
      pressedKeys.clear();
      pressedMouseButtons.clear();
      seitPollGedrueckt.clear();
      seitPollTasten.clear();
      radSumme = 0;
    },
  };
}
