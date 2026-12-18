// Spieler-Einstellungen (#38): Maus, Ton, Sichtfeld. Reine Daten, kein DOM.
// Das Menü lebt in `src/ui/einstellungen.ts`, gespeichert werden sie mit dem
// Spielstand (`src/platform/spielstand.ts`, HL-09).

export const FORMEN = ["Kreuz", "Kreis", "T"] as const;

/** Zielen (HL-39): Taste halten oder einmal drücken zum Umschalten. */
export const ZIEL_MODI = ["halten", "umschalten"] as const;
export type ZielModus = (typeof ZIEL_MODI)[number];

export interface Einstellungen {
  form: (typeof FORMEN)[number];
  groesse: number;
  dicke: number;
  abstand: number;
  punkt: boolean;
  farbe: string;
  akzent: string;
  hudFarbe: string;
  skalierung: number;
  /** Faktor auf die Maus-Bewegung. */
  empfindlichkeit: number;
  yUmkehren: boolean;
  /** 0..1 */
  lautstaerke: number;
  /** Vertikales Sichtfeld in Grad. */
  sichtfeldGrad: number;
  /** Zielen mit der rechten Maustaste (HL-39). */
  zielen: ZielModus;
}

/** 66° vertikal entsprechen dem bisherigen `camera.fov = 1.15`. */
export const STANDARD_EINSTELLUNGEN: Einstellungen = {
  form: "Kreuz",
  groesse: 10,
  dicke: 2,
  abstand: 0,
  punkt: false,
  farbe: "#e6ece0",
  akzent: "#b8dc8c",
  hudFarbe: "#e6ece0",
  skalierung: 100,
  empfindlichkeit: 1.0,
  yUmkehren: false,
  lautstaerke: 1.0,
  sichtfeldGrad: 66,
  zielen: "halten",
};

export const GRENZEN = {
  groesse: { min: 3, max: 24, schritt: 1 },
  dicke: { min: 1, max: 6, schritt: 1 },
  abstand: { min: 0, max: 12, schritt: 1 },
  skalierung: { min: 80, max: 125, schritt: 5 },
  empfindlichkeit: { min: 0.2, max: 3, schritt: 0.05 },
  lautstaerke: { min: 0, max: 1, schritt: 0.05 },
  sichtfeldGrad: { min: 55, max: 100, schritt: 1 },
} as const;
