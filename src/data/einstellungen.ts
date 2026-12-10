// Spieler-Einstellungen (#38): Maus, Ton, Sichtfeld. Reine Daten, kein DOM.
// Laden/Speichern und das Menü leben in `src/ui/einstellungen.ts`.

export interface Einstellungen {
  /** Faktor auf die Maus-Bewegung. */
  empfindlichkeit: number;
  yUmkehren: boolean;
  /** 0..1 */
  lautstaerke: number;
  /** Vertikales Sichtfeld in Grad. */
  sichtfeldGrad: number;
}

/** 66° vertikal entsprechen dem bisherigen `camera.fov = 1.15`. */
export const STANDARD_EINSTELLUNGEN: Einstellungen = {
  empfindlichkeit: 1.0,
  yUmkehren: false,
  lautstaerke: 1.0,
  sichtfeldGrad: 66,
};

export const GRENZEN = {
  empfindlichkeit: { min: 0.2, max: 3, schritt: 0.05 },
  lautstaerke: { min: 0, max: 1, schritt: 0.05 },
  sichtfeldGrad: { min: 55, max: 100, schritt: 1 },
} as const;

export const SPEICHER_SCHLUESSEL = "hdl-einstellungen-v1";
