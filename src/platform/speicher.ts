// HL-80: der einzige Weg des Spiels zum Browser-Speicher. Alle Stände liegen
// unter derselben Adresse und teilen sich deshalb einen `localStorage`. Eine
// feste Version (…/v1/) bekommt beim Bauen einen eigenen Bereich, damit sie
// und `main` sich nicht gegenseitig überschreiben. Ohne Bereich (`main`,
// Vorschau, lokal) bleiben die Schlüssel, wie sie sind.

/** Was das Spiel vom Browser-Speicher braucht. */
export type Speicher = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** Sicht auf `storage`, in der jeder Schlüssel mit `<bereich>/` beginnt. */
export function mitBereich(storage: Speicher, bereich: string): Speicher {
  const name = (schluessel: string): string => `${bereich}/${schluessel}`;
  return {
    getItem: (k) => storage.getItem(name(k)),
    setItem: (k, wert) => storage.setItem(name(k), wert),
    removeItem: (k) => storage.removeItem(name(k)),
  };
}

/** `null`: Der Browser sperrt den Speicher (wirft schon beim Zugriff). */
export function holeSpeicher(
  bereich: string | undefined = import.meta.env.VITE_SPEICHERBEREICH,
): Speicher | null {
  try {
    const storage = window.localStorage;
    return bereich ? mitBereich(storage, bereich) : storage;
  } catch {
    return null;
  }
}
