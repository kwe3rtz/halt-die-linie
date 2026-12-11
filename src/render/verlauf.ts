// Interpolations-Verlauf der Kamera: die letzten zwei Sim-Stände (prev, curr),
// zwischen denen der Renderer mit `alpha` mischt. HL-08: Nach einem neuen
// Einsatz (neue Sim, Tick 0) oder einem Teleport (Vorrücken, selber Tick)
// würde sonst vom alten Standort aus gemischt — das Startbild zeigte den
// alten Blick. `springen` verwirft deshalb den alten Stand.

export interface Verlauf<T> {
  readonly prev: T | null;
  readonly curr: T | null;
  /** Neuer Tick: curr wird prev. Gleicher Tick: nichts. */
  aufnehmen(stand: T, tick: number): void;
  /** Verwirft den Verlauf: prev und curr stehen beide auf `stand`. */
  springen(stand: T, tick: number): void;
}

export function createVerlauf<T>(): Verlauf<T> {
  let prev: T | null = null;
  let curr: T | null = null;
  let letzterTick = -1;
  return {
    get prev() {
      return prev;
    },
    get curr() {
      return curr;
    },
    aufnehmen(stand, tick) {
      if (curr === null || tick !== letzterTick) {
        prev = curr ?? stand;
        curr = stand;
        letzterTick = tick;
      }
    },
    springen(stand, tick) {
      prev = stand;
      curr = stand;
      letzterTick = tick;
    },
  };
}
