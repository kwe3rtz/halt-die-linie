// Sim-Ereignisse (HL-03): was in einem Tick passiert ist — für Render, HUD und
// Audio. Die Sim sammelt sie je Tick frisch und gibt nur die des letzten Ticks
// (eingefroren) im Zustand aus. Reine Daten, deterministisch (goldene Regel).
import type { FundArt } from "../data/funde";
import type { Vec3 } from "./math";
import { KOPF_ZONE_M } from "../data/treffer";
import type { Hand } from "../data/mann";

export type SimEreignis =
  | {
      art: "schuss";
      waffe: string;
      /** Augpunkt = Hitscan-Ursprung. */
      pos: Vec3;
      /** Normierte Schuss-Richtung (`dirFromYawPitch`). */
      richtung: Vec3;
      /** Trefferpunkt bzw. Reichweitenende (für den Tracer). */
      nach: Vec3;
      /** HL-93: Endpunkte aller Schrote (nur Flinte), der erste ist `nach`. */
      schrote?: readonly Vec3[];
    }
  | {
      art: "treffer";
      gegnerId: number;
      kopf: boolean;
      /** Trefferpunkt. */
      pos: Vec3;
      /** Abgezogener Nennschaden (Kopf: × `KOPFTREFFER_FAKTOR`). */
      schaden: number;
      /** Def-Id der Nahkampfwaffe (HL-84); fehlt bei Schüssen. */
      nahkampf?: string;
    }
  | {
      art: "kill";
      gegnerId: number;
      kopf: boolean;
      /** `true`, wenn der Spaten getötet hat (HL-04). */
      nahkampf: boolean;
      /** Fußpunkt des Gegners. */
      pos: Vec3;
    }
  /**
   * Waffenwechsel (HL-12): `hand` ist jetzt in der Hand, `waffe` deren Def-Id.
   * Kommt nach `uebergangStart` und vor `nachladen`/`leer`/`schuss`.
   */
  | { art: "ziehen"; hand: Hand; waffe: string }
  | {
      art: "nachladen";
      waffe: string;
      /** Dauer des Nachlade-Blocks in s, samt Drill (für das Ladegeräusch). */
      dauerS: number;
    }
  | { art: "leer"; waffe: string }
  /**
   * Ein Nahkampfschlag beginnt, auch ins Leere (HL-04). Getroffen wird
   * `ausholenS` später (HL-84): `treffer`, dann `kill` oder `wucht`.
   */
  | { art: "schlag"; waffe: string; ausholenS: number }
  | {
      /** Rückstoß ausgelöst: der Gegner hat den Spatenschlag überlebt (HL-04). */
      art: "wucht";
      gegnerId: number;
      /** Fußpunkt des Gegners beim Schlag. */
      pos: Vec3;
      /** Waagerechte, normierte Stoßrichtung (Spieler → Gegner). */
      richtung: Vec3;
    }
  /**
   * Vorrücken (HL-08): der Übergang durch den Verbindungsgraben beginnt (Pfiff);
   * `etappe` = die kommende Etappe.
   */
  | { art: "uebergangStart"; etappe: number }
  /** Eine Welle der Etappe beginnt (HL-05); `welle` 1..4. */
  | { art: "welleStart"; etappe: number; welle: number }
  /** „Die Welle bricht“: die 4. Welle ist komplett tot (HL-05). */
  | { art: "welleBricht"; etappe: number }
  /**
   * Ein Stoß beginnt (HL-79a): die ersten Toten erscheinen an `pos`;
   * `seite` = Index der Seite (Spawnplätze West, Mitte, Ost, ab Etappe 3
   * danach die Flanken). Für den Warnton mit Richtung (HL-79b).
   */
  | {
      art: "stossBeginn";
      etappe: number;
      welle: number;
      seite: number;
      pos: Vec3;
    }
  /**
   * Die Toten schlagen auf ein Brüstungs-Segment ein (HL-79a); `pos` = Mitte
   * der Linie. Für dumpfe Schläge mit Richtung (HL-79b).
   */
  | { art: "segmentSchlag"; segment: string; pos: Vec3 }
  /**
   * Zustand des Nebels (HL-79a, für HL-79c): `stille` = Welle 3 ist tot, der
   * Wind setzt aus; `krise` = Welle 4 läuft; `ende` = die Welle bricht.
   */
  | { art: "nebel"; zustand: "stille" | "krise" | "ende" }
  /** Ein Brüstungs-Segment ist durchbrochen (HL-06); `pos` = Mitte der Linie. */
  | { art: "segmentOffen"; segment: string; pos: Vec3 }
  /** Der Spieler hat eine Lage geflickt (HL-06). */
  | { art: "segmentGeflickt"; segment: string; hp: number; pos: Vec3 }
  /** Eine Leuchtrakete steigt auf (HL-14); `pos` = über diesem Punkt (y = 0). */
  | { art: "leuchtrakete"; pos: Vec3 }
  /** #137: Am Feldtelefon ist Artillerie angefordert (der Sold ist weg). */
  | { art: "artillerieAngefordert" }
  /** #137: Eine Granate schlägt im Vorfeld ein. */
  | { art: "einschlag"; pos: Vec3 }
  /**
   * Ein Fund ist im Brotbeutel (HL-15) bzw. Munition in der Reserve (HL-53,
   * `name` nennt dann Schuss und Waffe); `pos` = die Fundstelle.
   */
  | { art: "fund"; fundArt: FundArt; name: string; pos: Vec3 };

/** true, wenn der Trefferpunkt y in der Kopfzone liegt (fussY + hoehe − KOPF_ZONE_M ≤ y). */
export function istKopftreffer(
  trefferY: number,
  fussY: number,
  hoehe: number,
): boolean {
  return fussY + hoehe - KOPF_ZONE_M <= trefferY;
}
