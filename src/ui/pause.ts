// Pause über den Pointer-Lock (#38): Ohne gefangene Maus steht das Spiel und
// das Einstellungs-Menü ist offen; mit Lock läuft es. Esc gibt der Browser
// selbst den Lock zurück – das ist unser Pause-Signal. Reine Verdrahtung, kein
// DOM: Lock, Loop und Menü werden übergeben (testbar ohne Browser).
import type { Menue } from "./einstellungen";

export interface PauseSteuerung {
  /** „Spielen“/„Weiter“: Pointer-Lock anfordern. Wirft nie. */
  weiter(): void;
  dispose(): void;
}

/** Chrome lehnt `requestPointerLock` ~1 s nach Esc ab. */
export const HINWEIS_ABGELEHNT = "Kurz warten, dann nochmal klicken";

export function verbindePause(t: {
  istGesperrt(): boolean;
  /** `requestPointerLock`: neuere Browser liefern ein Promise, ältere nichts. */
  sperren(): Promise<void> | void;
  /** `pointerlockchange` abonnieren; liefert die Abmeldung. */
  aufSperrwechsel(cb: () => void): () => void;
  /**
   * `pointerlockerror` abonnieren (optional); liefert die Abmeldung. Fängt
   * auch den abgelehnten Mausfang per Canvas-Klick ab.
   */
  aufSperrfehler?(cb: () => void): () => void;
  loop: { pause(): void; resume(): void };
  menue: Pick<Menue, "zeigen" | "verbergen"> & Partial<Pick<Menue, "hinweis">>;
}): PauseSteuerung {
  const abgleichen = (): void => {
    if (t.istGesperrt()) {
      t.menue.verbergen();
      t.loop.resume();
    } else {
      t.loop.pause();
      t.menue.zeigen();
    }
  };

  const abgelehnt = (): void => {
    // Kein Lock → kein pointerlockchange: Menü bleibt offen, Loop pausiert.
    t.menue.hinweis?.(HINWEIS_ABGELEHNT);
  };

  const abmelden = t.aufSperrwechsel(abgleichen);
  const fehlerAbmelden = t.aufSperrfehler?.(abgelehnt);
  abgleichen();

  return {
    weiter: () => {
      let ergebnis: Promise<void> | void;
      try {
        ergebnis = t.sperren();
      } catch {
        abgelehnt();
        return;
      }
      // Promise (abgelehnt → Hinweis) oder undefined (ältere Browser).
      void Promise.resolve(ergebnis).catch(abgelehnt);
    },
    dispose: () => {
      abmelden();
      fehlerAbmelden?.();
    },
  };
}
