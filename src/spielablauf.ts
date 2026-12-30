// Spielablauf (HL-09): Unterstand ↔ Einsatz, Speicherpunkte und die
// Abbruch-Regel beim Neuladen (design.md §4, §15). Ohne DOM und Babylon:
// Die App ruft `beobachte()` je Frame und die Knöpfe rufen `inDenGraben` bzw.
// `zurueckInDenUnterstand`.
//
// Gespeichert wird beim Betreten des Unterstands, beim Start eines Einsatzes,
// an jedem Stopp, beim Tod (sofort gebucht), bei jedem Kauf (HL-10) und bei
// geänderten Einstellungen, beim Umrüsten (HL-11, am Stopp HL-16), beim
// Instandsetzen und Verkaufen (HL-16); während einer Etappe und im Übergang
// nie.
// `speichern` läuft ohne `await`.
import type { Einstellungen } from "./data/einstellungen";
import type { Platz } from "./data/mann";
import type { PerkId } from "./data/perks";
import { SAMMELSTUECKE } from "./data/sammlung";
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
  verbucheTod,
  type Fortschritt,
} from "./sim/fortschritt";
import type { Sim } from "./sim/index";
import { kaufePerk, legePerkAb, legePerkAn } from "./sim/perks";
import { kampfwerte, kaufe, simOptionen, upgradeDef } from "./sim/upgrades";
import { einlagern, wertsachenSold } from "./sim/funde";
import {
  legeAusBeutelAn,
  legeAusLagerAn,
  setzeInstand,
  verkaufe,
} from "./sim/lager";
import { todesGutschrift } from "./sim/wirtschaft";

export type StartHinweis =
  | { art: "abbruch"; etappe: number; gutschrift: number }
  | { art: "defekt" }
  /** HL-15: zurück vom Stopp – was der Einsatz und die Funde brachten. */
  | {
      art: "heimkehr";
      einsatzSold: number;
      wertsachen: number;
      einzelwerte: { name: string; sold: number }[];
      ausruestung: number;
      /** HL-16: Lager voll – so viele Funde wurden sofort verkauft … */
      verkauft: number;
      /** … für so viel Sold. */
      verkauftSold: number;
      /** HL-74: Namen der Stücke, die neu in der Sammlung sind; fehlt: keine. */
      neueStuecke?: string[];
    }
  | { art: "fluechtig" };

/** HL-73: Was der Knopf an einem Perk tut. */
export type PerkAktion = "kaufen" | "anlegen" | "ablegen";

const PERK_BUCHUNG = {
  kaufen: kaufePerk,
  anlegen: legePerkAn,
  ablegen: legePerkAb,
} as const;

export type EinsatzSim = Pick<Sim, "getState" | "heimkehren" | "ruesteUm">;

/** Was die Sim beim Umrüsten am Stopp übernimmt (HL-16). */
export type UmruestOptionen = Parameters<Sim["ruesteUm"]>[0];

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
  /** Wie Neuladen: letzter Speicherpunkt, kein Vorteil durch Abbruch. */
  einsatzVerlassen(): boolean;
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
  /**
   * HL-16, nur am Stopp: Ausrüstungs-Fund `index` aus dem Brotbeutel anlegen
   * (`legeAusBeutelAn`), die Sim rüstet sofort um, gespeichert wird gleich.
   * Sonst oder ungültig → `false` ohne Speichern.
   */
  ruesteAmStoppUm(index: number): boolean;
  /** HL-16, nur im Unterstand: Fund `index` aus dem Lager anlegen. */
  legeFundAn(index: number): boolean;
  /** HL-16, nur im Unterstand: Lager-Eintrag `index` instand setzen. */
  setzeInstand(index: number): boolean;
  /** HL-16, nur im Unterstand: Lager-Eintrag `index` verkaufen. */
  verkaufe(index: number): boolean;
  /** HL-73, nur im Unterstand: Perk kaufen, anlegen oder ablegen. */
  perk(aktion: PerkAktion, id: PerkId): boolean;
}

export async function starteSpielablauf<S extends EinsatzSim>(t: {
  speicher: SpielstandSpeicher;
  neueSim(einsatzNr: number, f: Readonly<Fortschritt>): S;
  /** HL-16: Werte fürs Umrüsten am Stopp. Standard: `simOptionen(kampfwerte(…))`. */
  umruestOptionen?(f: Readonly<Fortschritt>): UmruestOptionen;
}): Promise<Spielablauf<S>> {
  const umruestOptionen =
    t.umruestOptionen ??
    ((x: Readonly<Fortschritt>) => simOptionen(kampfwerte(x, x.ausruestung)));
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

  /** Nur im Unterstand: geänderten Stand übernehmen, neu vorbereiten, speichern. */
  const imUnterstand = (neu: Fortschritt): boolean => {
    if (ort !== "unterstand" || neu === f) {
      return false;
    }
    f = neu;
    bereiteNeuVor();
    return true;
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
        // seit dem letzten Stopp), kein laufender Einsatz mehr, getragene
        // Funde weg (HL-16).
        f = verbucheTod(f, sim.heimkehren());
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
        const { verkauft } = einlagern(f.lager, stand.brotbeutel);
        const vorher = f.sammlung;
        f = verbucheHeimkehr(f, stand);
        const neueStuecke = SAMMELSTUECKE.filter(
          (s) => f.sammlung.includes(s.id) && !vorher.includes(s.id),
        ).map((s) => s.name);
        const beutel = stand.brotbeutel;
        startHinweise = [
          {
            art: "heimkehr",
            einsatzSold: stand.einsatzSold,
            wertsachen: wertsachenSold(beutel),
            einzelwerte: beutel
              .filter((x) => x.art === "wertsache")
              .map((x) => ({ name: x.name, sold: x.wertSold ?? 0 })),
            ausruestung: beutel.filter((x) => x.art !== "wertsache").length,
            verkauft: verkauft.length,
            verkauftSold: verkauft.reduce((s, v) => s + v.erloes, 0),
            ...(neueStuecke.length > 0 ? { neueStuecke } : {}),
          },
        ];
      } else if (phase === "gefallen") {
        // Gebucht hat schon `beobachte`; fehlte der Frame dazwischen, jetzt.
        if (letztePhase !== "gefallen") {
          f = verbucheTod(f, sim.heimkehren());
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

    einsatzVerlassen(): boolean {
      const lauf = f.laufenderEinsatz;
      if (ort !== "einsatz" || lauf === null) return false;
      startHinweise = [
        {
          art: "abbruch",
          etappe: lauf.etappe,
          gutschrift: todesGutschrift(lauf.einsatzSold),
        },
      ];
      f = verbucheAbbruch(f);
      einsatzNr += 1;
      ort = "unterstand";
      bereiteNeuVor();
      return true;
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

    ruesteAmStoppUm(index: number): boolean {
      if (ort !== "einsatz" || sim.getState().einsatz.phase !== "stopp") {
        return false;
      }
      const r = legeAusBeutelAn(
        f.ausruestung,
        sim.getState().einsatz.brotbeutel,
        index,
      );
      if (r === null) {
        return false;
      }
      const neu = { ...f, ausruestung: r.ausruestung };
      if (!sim.ruesteUm(umruestOptionen(neu), r.brotbeutel)) {
        return false;
      }
      f = mitLaufendemEinsatz(neu, sim.heimkehren());
      speichern();
      return true;
    },

    legeFundAn(index: number): boolean {
      return imUnterstand(legeAusLagerAn(f, index));
    },

    setzeInstand(index: number): boolean {
      const r = setzeInstand(f, index);
      return r.ok && imUnterstand(r.f);
    },

    verkaufe(index: number): boolean {
      return imUnterstand(verkaufe(f, index));
    },

    perk(aktion: PerkAktion, id: PerkId): boolean {
      return imUnterstand(PERK_BUCHUNG[aktion](f, id));
    },
  };
}
