// Spielablauf (HL-09): Unterstand ↔ Einsatz, Speicherpunkte und die
// Abbruch-Regel beim Neuladen (design.md §4, §15). Ohne DOM und Babylon:
// Die App ruft `beobachte()` je Frame und die Knöpfe rufen `inDenGraben` bzw.
// `zurueckInDenUnterstand`.
//
// Gespeichert wird beim Betreten des Unterstands, beim Start eines Einsatzes,
// an jedem Stopp, beim Tod (sofort gebucht), bei jedem Kauf (HL-10) und bei
// geänderten Einstellungen, beim Umrüsten (HL-11); während einer Etappe und
// im Übergang nie.
// `speichern` läuft ohne `await`.
import type { Einstellungen } from "./data/einstellungen";
import type { Platz } from "./data/mann";
import type { UpgradeId } from "./data/upgrades";
import type { SpielstandSpeicher } from "./platform/spielstand";
import type { EinsatzPhase } from "./sim/einsatz";
import {
  mitEinstellungen,
  mitLaufendemEinsatz,
  neuerFortschritt,
  ruesteUm,
  verbucheAbbruch,
  verbucheHeimkehr,
  type Fortschritt,
} from "./sim/fortschritt";
import type { Sim } from "./sim/index";
import { kaufe, upgradeDef } from "./sim/upgrades";
import { wertsachenSold } from "./sim/funde";
import { todesGutschrift } from "./sim/wirtschaft";

export type StartHinweis =
  | { art: "abbruch"; etappe: number; gutschrift: number }
  | { art: "defekt" }
  /** HL-15: zurück vom Stopp – was der Einsatz und die Funde brachten. */
  | {
      art: "heimkehr";
      einsatzSold: number;
      wertsachen: number;
      wertsachenAnzahl: number;
      ausruestung: number;
    }
  | { art: "fluechtig" };

export type EinsatzSim = Pick<Sim, "getState" | "heimkehren">;

export interface Spielablauf<S extends EinsatzSim> {
  fortschritt(): Readonly<Fortschritt>;
  ort(): "unterstand" | "einsatz";
  /** Im Unterstand: der vorbereitete nächste Einsatz. */
  sim(): S;
  /** `abbruch`/`defekt` bis zum ersten „In den Graben“, `fluechtig` solange der Speicher nicht dauerhaft ist. */
  hinweise(): readonly StartHinweis[];
  /** Nur im Unterstand, sonst No-op (liefert die laufende Sim). */
  inDenGraben(): S;
  /** Je Frame: speichert am Wechsel nach `stopp`, bucht am Wechsel nach `gefallen`. */
  beobachte(): void;
  /** Nur in `stopp` oder `gefallen`, sonst No-op. */
  zurueckInDenUnterstand(): void;
  einstellungenAendern(e: Einstellungen): void;
  /**
   * Nur im Unterstand und nur für Upgrades im Spiel (nicht „kommt bald“):
   * bucht den Kauf, baut den vorbereiteten Einsatz mit den neuen Werten neu
   * (gleiche Einsatz-Nummer, also gleicher Seed) und speichert. Sonst `false`
   * ohne Speichern.
   */
  kaufe(id: UpgradeId): boolean;
  /**
   * HL-20 (Cheat, nur zum Testen), nur im Unterstand: ersetzt den Fortschritt
   * durch `fn(f)`, baut den vorbereiteten Einsatz neu und speichert. Im
   * Einsatz `false` ohne Speichern.
   */
  cheat(fn: (f: Readonly<Fortschritt>) => Fortschritt): boolean;
  /**
   * HL-11, nur im Unterstand: `id` in den Platz legen (`null` leert ihn).
   * Geändert → vorbereiteten Einsatz neu bauen (gleiche Einsatz-Nummer) und
   * speichern. Im Einsatz, ungültig oder nicht freigeschaltet → `false` ohne
   * Speichern.
   */
  ruesteUm(platz: Platz, id: string | null): boolean;
}

export async function starteSpielablauf<S extends EinsatzSim>(t: {
  speicher: SpielstandSpeicher;
  neueSim(einsatzNr: number, f: Readonly<Fortschritt>): S;
}): Promise<Spielablauf<S>> {
  let startHinweise: StartHinweis[] = [];
  let f: Fortschritt;
  try {
    f = (await t.speicher.laden()) ?? neuerFortschritt();
  } catch {
    // Jede Ablehnung (SpielstandDefekt oder Unerwartetes) → frischer Gast.
    f = neuerFortschritt();
    startHinweise.push({ art: "defekt" });
  }

  // Tab im Einsatz geschlossen oder neu geladen → gefallen (§4), genau einmal:
  // Gespeichert wird gleich danach ohne laufenden Einsatz.
  const lauf = f.laufenderEinsatz;
  if (lauf !== null) {
    startHinweise.push({
      art: "abbruch",
      etappe: lauf.etappe,
      gutschrift: todesGutschrift(lauf.einsatzSold),
    });
    f = verbucheAbbruch(f);
  }

  let einsatzNr = 0;
  let sim = t.neueSim(einsatzNr, f);
  let letztePhase: EinsatzPhase = sim.getState().einsatz.phase;
  let ort: "unterstand" | "einsatz" = "unterstand";

  const speichern = (): void => {
    void t.speicher.speichern(f);
  };

  speichern();

  /** Vorbereiteten Einsatz mit dem neuen Stand bauen und speichern. */
  const bereiteNeuVor = (): void => {
    sim = t.neueSim(einsatzNr, f);
    letztePhase = sim.getState().einsatz.phase;
    speichern();
  };

  return {
    fortschritt: () => f,
    ort: () => ort,
    sim: () => sim,

    hinweise(): readonly StartHinweis[] {
      return t.speicher.dauerhaft()
        ? startHinweise
        : [...startHinweise, { art: "fluechtig" }];
    },

    inDenGraben(): S {
      if (ort !== "unterstand") {
        return sim;
      }
      ort = "einsatz";
      startHinweise = [];
      f = mitLaufendemEinsatz(f, {
        etappe: sim.getState().einsatz.etappe,
        einsatzSold: 0,
        gehalten: 0,
        brotbeutel: [],
      });
      speichern();
      return sim;
    },

    beobachte(): void {
      if (ort !== "einsatz") {
        return;
      }
      const phase = sim.getState().einsatz.phase;
      if (phase === letztePhase) {
        return;
      }
      letztePhase = phase;
      if (phase === "stopp") {
        f = mitLaufendemEinsatz(f, sim.heimkehren());
        speichern();
      } else if (phase === "gefallen") {
        // Tod sofort buchen: halber Sold des ganzen Einsatzes (inkl. Kills
        // seit dem letzten Stopp), kein laufender Einsatz mehr.
        f = verbucheHeimkehr(f, sim.heimkehren());
        speichern();
      }
    },

    zurueckInDenUnterstand(): void {
      if (ort !== "einsatz") {
        return;
      }
      const phase = sim.getState().einsatz.phase;
      if (phase === "stopp") {
        const stand = sim.heimkehren();
        f = verbucheHeimkehr(f, stand);
        const beutel = stand.brotbeutel;
        startHinweise = [
          {
            art: "heimkehr",
            einsatzSold: stand.einsatzSold,
            wertsachen: wertsachenSold(beutel),
            wertsachenAnzahl: beutel.filter((x) => x.art === "wertsache")
              .length,
            ausruestung: beutel.filter((x) => x.art !== "wertsache").length,
          },
        ];
      } else if (phase === "gefallen") {
        // Gebucht hat schon `beobachte`; fehlte der Frame dazwischen, jetzt.
        if (letztePhase !== "gefallen") {
          f = verbucheHeimkehr(f, sim.heimkehren());
        }
      } else {
        return;
      }
      einsatzNr += 1;
      sim = t.neueSim(einsatzNr, f);
      letztePhase = sim.getState().einsatz.phase;
      ort = "unterstand";
      speichern();
    },

    einstellungenAendern(e: Einstellungen): void {
      f = mitEinstellungen(f, e);
      speichern();
    },

    kaufe(id: UpgradeId): boolean {
      if (ort !== "unterstand" || !upgradeDef(id).imSpiel) {
        return false;
      }
      const r = kaufe(f, id);
      if (!r.ok) {
        return false;
      }
      f = r.f;
      // Die Sim wurde beim Betreten des Unterstands schon gebaut (HL-09):
      // neu bauen, sonst wirkte der Kauf erst im übernächsten Einsatz.
      bereiteNeuVor();
      return true;
    },

    cheat(fn: (f: Readonly<Fortschritt>) => Fortschritt): boolean {
      if (ort !== "unterstand") {
        return false;
      }
      f = fn(f);
      bereiteNeuVor();
      return true;
    },

    ruesteUm(platz: Platz, id: string | null): boolean {
      if (ort !== "unterstand") {
        return false;
      }
      // Schon so belegt → nichts zu tun (kein Neubau, kein Speichern).
      const jetzt = f.ausruestung[platz];
      const gleich =
        id === null
          ? jetzt === null
          : jetzt?.art === "gekauft" && jetzt.id === id;
      const neu = gleich ? f : ruesteUm(f, platz, id);
      if (neu === f) {
        return false;
      }
      f = neu;
      bereiteNeuVor();
      return true;
    },
  };
}
