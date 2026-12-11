// Pause über den Pointer-Lock (#38): Ohne gefangene Maus steht das Spiel und
// das Einstellungs-Menü ist offen; mit Lock läuft es. Esc gibt der Browser
// selbst den Lock zurück – das ist unser Pause-Signal. Reine Verdrahtung, kein
// DOM: Lock, Loop und Menü werden übergeben (testbar ohne Browser).
import type { Menue } from "./einstellungen";

export interface PauseSteuerung {
  /** „Spielen“/„Weiter“: Pointer-Lock anfordern. Wirft nie. */
  weiter(): void;
  /**
   * Loop und Menü nach dem Lock-Zustand ausrichten. Nach dem Öffnen oder
   * Schließen eines Bildschirms (Stopp/Gefallen, HL-08) aufrufen.
   */
  abgleichen(): void;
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
  /**
   * Ein Bildschirm (Stopp/Gefallen, HL-08) ist offen (optional): Ohne Lock
   * steht der Loop, das Pause-Menü bleibt aber verborgen – Esc öffnet kein
   * zweites Menü darüber.
   */
  bildschirmOffen?(): boolean;
  menue: Pick<Menue, "zeigen" | "verbergen"> & Partial<Pick<Menue, "hinweis">>;
}): PauseSteuerung {
  const bildschirm = (): boolean => t.bildschirmOffen?.() ?? false;

  const abgleichen = (): void => {
    if (t.istGesperrt()) {
      t.menue.verbergen();
      t.loop.resume();
    } else if (bildschirm()) {
      t.loop.pause();
      t.menue.verbergen();
    } else {
      t.loop.pause();
      t.menue.zeigen();
    }
  };

  const abgelehnt = (): void => {
    // Über einem Bildschirm kein Menü: der Spieler klickt dort erneut.
    if (bildschirm() || t.istGesperrt()) {
      return;
    }
    // Kein Lock → kein pointerlockchange: Menü offen (auch wenn eben ein
    // Bildschirm zuging), Loop pausiert, dazu der Hinweis.
    t.menue.zeigen();
    t.menue.hinweis?.(HINWEIS_ABGELEHNT);
  };

  const abmelden = t.aufSperrwechsel(abgleichen);
  const fehlerAbmelden = t.aufSperrfehler?.(abgelehnt);
  abgleichen();

  return {
    abgleichen,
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
