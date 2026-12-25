// Darstellung des Unterstands (HL-69): was die Tafel über die Texte hinaus
// zeigt – Stufen-Marken, Zustand der Funde, Herkunft der Ausrüstung und die Art
// der Post. Rein (ohne DOM); die Regeln stehen in `src/sim`, der Stil in
// `unterstand-stil.ts`.
import { LAGER_PLAETZE } from "../data/funde";
import type { Platz } from "../data/mann";
import { UPGRADES, type UpgradeId } from "../data/upgrades";
import { naechsterPreis, type Fortschritt } from "../sim";
import type { StartHinweis } from "../spielablauf";

export type UpgradeStatus = "kaufbar" | "zu-teuer" | "voll" | "gesperrt";
export type ZustandsNote = "gut" | "brauchbar" | "schlecht";
export type PostArt = "Feldpost" | "Meldung";

export interface UpgradeOptik {
  stufe: number;
  stufen: number;
  status: UpgradeStatus;
}

export interface UnterstandOptik {
  upgrades: Record<UpgradeId, UpgradeOptik>;
  /** „eigen“ = gekauft oder Startausrüstung. */
  plaetze: Record<Platz, "leer" | "eigen" | "fund">;
  /** Reihenfolge des Lagers. */
  lager: { prozent: number; note: ZustandsNote }[];
  lagerPlaetze: number;
  /** Reihenfolge der Hinweise. */
  hinweise: PostArt[];
}

function note(prozent: number): ZustandsNote {
  return prozent >= 70 ? "gut" : prozent >= 40 ? "brauchbar" : "schlecht";
}

export function unterstandOptik(
  f: Readonly<Fortschritt>,
  hinweise: readonly StartHinweis[],
): UnterstandOptik {
  const upgrade = (def: (typeof UPGRADES)[number]): UpgradeOptik => {
    const preis = naechsterPreis(f, def.id);
    return {
      stufe: f.upgrades[def.id] ?? 0,
      stufen: def.preise.length,
      status: !def.imSpiel
        ? "gesperrt"
        : preis === null
          ? "voll"
          : f.sold >= preis
            ? "kaufbar"
            : "zu-teuer",
    };
  };
  const platz = (p: Platz): "leer" | "eigen" | "fund" => {
    const ref = f.ausruestung[p];
    return ref === null ? "leer" : ref.art === "fund" ? "fund" : "eigen";
  };
  return {
    upgrades: Object.fromEntries(
      UPGRADES.map((def) => [def.id, upgrade(def)]),
    ) as Record<UpgradeId, UpgradeOptik>,
    plaetze: {
      langwaffe: platz("langwaffe"),
      nebenwaffe: platz("nebenwaffe"),
      nahkampf: platz("nahkampf"),
      kopf: platz("kopf"),
    },
    lager: f.lager.map((e) => {
      const prozent = Math.round(e.zustand * 100);
      return { prozent, note: note(prozent) };
    }),
    lagerPlaetze: LAGER_PLAETZE,
    hinweise: hinweise.map((h) =>
      h.art === "heimkehr" ? "Feldpost" : "Meldung",
    ),
  };
}
