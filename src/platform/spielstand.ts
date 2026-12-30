// Lokaler Spielstand (HL-09): localStorage mit Sicherung bei unlesbarem Stand
// und Arbeitsspeicher-Rückfall, wenn der Browser den Speicher sperrt.
import { STANDARD_EINSTELLUNGEN } from "../data/einstellungen";
import {
  migriere,
  neuerFortschritt,
  normalisiereEinstellungen,
  type Fortschritt,
} from "../sim/fortschritt";
import type { Speicher } from "./speicher";

export const SPIELSTAND_SCHLUESSEL = "hdl-spielstand";
export const SICHERUNG_SCHLUESSEL = "hdl-spielstand-sicherung";
export const ALTER_EINSTELLUNGEN_SCHLUESSEL = "hdl-einstellungen-v1";

/** Der gespeicherte Stand ist nicht lesbar (Rohtext liegt in der Sicherung). */
export class SpielstandDefekt extends Error {}

export interface SpielstandSpeicher {
  /** `null`: nichts gespeichert. Ablehnung mit `SpielstandDefekt`: unlesbar. */
  laden(): Promise<Fortschritt | null>;
  /** Lehnt nie ab; Fehler machen den Speicher flüchtig. */
  speichern(f: Fortschritt): Promise<void>;
  /** `false`: kein Storage oder ein Zugriff hat geworfen. */
  dauerhaft(): boolean;
}

function ladeAlteEinstellungen(text: string): Fortschritt {
  let roh: unknown;
  try {
    roh = JSON.parse(text);
  } catch {
    roh = STANDARD_EINSTELLUNGEN;
  }
  return {
    ...neuerFortschritt(),
    einstellungen: normalisiereEinstellungen(roh),
  };
}

export function createLokalerSpeicher(
  storage: Speicher | null,
): SpielstandSpeicher {
  let fluechtig = storage === null;
  let kopie: Fortschritt | null = null;

  return {
    dauerhaft: () => !fluechtig,

    laden(): Promise<Fortschritt | null> {
      if (fluechtig || storage === null) {
        return Promise.resolve(kopie === null ? null : structuredClone(kopie));
      }
      let text: string | null;
      try {
        text = storage.getItem(SPIELSTAND_SCHLUESSEL);
      } catch {
        fluechtig = true;
        return Promise.resolve(kopie === null ? null : structuredClone(kopie));
      }
      if (text !== null) {
        let stand: Fortschritt | null = null;
        try {
          stand = migriere(JSON.parse(text));
        } catch {
          stand = null;
        }
        if (stand === null) {
          try {
            storage.setItem(SICHERUNG_SCHLUESSEL, text);
          } catch {
            // Ohne Sicherung darf das unlesbare Original nicht überschrieben
            // werden: flüchtig weiterspielen, `speichern` schreibt nichts.
            fluechtig = true;
          }
          return Promise.reject(
            new SpielstandDefekt("Spielstand unlesbar, Sicherung angelegt"),
          );
        }
        return Promise.resolve(stand);
      }
      try {
        const alt = storage.getItem(ALTER_EINSTELLUNGEN_SCHLUESSEL);
        if (alt !== null) {
          return Promise.resolve(ladeAlteEinstellungen(alt));
        }
      } catch {
        fluechtig = true;
      }
      return Promise.resolve(null);
    },

    speichern(f: Fortschritt): Promise<void> {
      kopie = structuredClone(f);
      if (!fluechtig && storage !== null) {
        try {
          storage.setItem(SPIELSTAND_SCHLUESSEL, JSON.stringify(f));
        } catch {
          fluechtig = true;
        }
        if (!fluechtig) {
          try {
            storage.removeItem(ALTER_EINSTELLUNGEN_SCHLUESSEL);
          } catch {
            // Aufräumen ist nebensächlich, der Stand ist geschrieben.
          }
        }
      }
      return Promise.resolve();
    },
  };
}
