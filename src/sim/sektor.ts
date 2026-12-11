// Semantische Sektor-Schicht (AP4). Typen + reine Abfrage-Helfer über die
// Bounds, die der Sektor mitliefert — kein Babylon, kein Zufall, keine Zeit.
//
// Die konkreten Sektor-Daten (der handgebaute Greybox) liegen in
// `src/data/sektor.ts`. Dieses Modul definiert nur, was die Sim-/Gameplay-
// Schichten davon brauchen: die Zonen-/Linien-Typen und `zoneAt` /
// `frontLinieAt` für AP4-02/03/04.
import type { Vec3 } from "./math";
import type { Aabb, LevelData } from "./collision";

/**
 * Die drei Zonen des Grabenabschnitts von der Feindseite nach hinten
 * (design.md §5). Hinterland und Home-Line sind seit HL-02 geparkt (§17) —
 * alles hinter dem Niemandsland zählt als `frontlinie`.
 */
export type ZonenId = "feindseite" | "niemandsland" | "frontlinie";

export interface ZonenEintrag {
  id: ZonenId;
  bounds: Aabb;
}

/**
 * Die haltbare Linie. Im Grabenabschnitt genau eine: die Frontlinie
 * (`id: "front"`), die als Ganzes hält oder fällt (`SektorMeta.frontLinie`;
 * die Home-Line ist seit HL-02 geparkt, design.md §17). Die
 * Rollen-Felder (`zielKnoten`, `hintenKanten`, …) lösen die alte
 * String-Ableitung (`front-${id}`, `HINTEN_KANTE[A|B|C]`, `reinforcement-${id}`)
 * ab — Ziel-Nav-Knoten, Rückkanten und Spawn-Rollen kommen aus den Daten
 * (AP6-02, Audit H2).
 */
export interface FrontLinie {
  id: string;
  bounds: Aabb;
  /** Stellen, an denen der Feind das Parapet aufreißen kann (AP4-03). */
  parapetBreschen: Vec3[];
  /** Klassen-Platzierungen (späteres Paket): Sandsäcke, MG, Draht. */
  bauSlots: Vec3[];
  /** Munitionskiste der Linie — bei Verlust nicht mehr verfügbar (AP5-02). */
  depot: Vec3;
  /**
   * Nav-Knoten, den anrückende Gegner ansteuern, solange die Linie hält
   * (der Zielknoten in der Feuernische).
   */
  zielKnoten: string;
  /**
   * Nav-Knoten im Laufgang, den die Gegner ansteuern, sobald die Linie
   * gefallen ist (HL-02 — ersetzt das Ziel an der Home-Line). Von dort geht es
   * über den Graphen weiter zum Spieler.
   */
  grabenZiel: string;
  /**
   * Verdeckter Verstärkungs-/Watchdog-Reloc-Knoten für die Infiltration bei
   * Linienfall (KONZEPT.md §3 „materialisieren nie im Sichtfeld"). `""` = keiner.
   */
  reinfKnoten: string;
  /**
   * Nav-Zugang der (Haupt-)Bresche: `bresche` = der Bresche-Knoten, `davor` =
   * der Knoten davor, dessen Kante zum Bresche-Knoten aufgeht, sobald die
   * Bresche offen ist (AP4-06). Weitere Breschen bleiben reines physisches Loch
   * (Audit M7 — volle Modellierung erst im AP7-Politur-Ticket). `undefined` =
   * kein Bresche-Nav-Zugang.
   */
  brescheZugang?: { bresche: string; davor: string };
  /**
   * Nav-Kanten (`[von, nach]`), die beim Fall der Linie aufgehen — die Rückwege
   * nach hinten (AP4-03).
   */
  hintenKanten: (readonly [string, string])[];
}

/** Ein Knoten des semantischen Nav-Graphen (AP4-02). */
export interface NavKnoten {
  id: string;
  pos: Vec3;
  zone: ZonenId;
  /**
   * Engstelle (Sap-Lücke, Bresche, Grabenmündung, Parados-Rampe): muss vom
   * Gegner exakt durchlaufen werden — enger Wegpunkt-Radius und erst
   * „erreicht", wenn er sie in Richtung des nächsten Wegpunkts passiert hat
   * (AP4-06). Ohne Flag darf ein Gegner die Ecke schneiden.
   */
  engstelle?: boolean;
}

/**
 * Eine Kante, ungerichtet genutzt. `offen: false` heißt „noch gesperrt" —
 * die Front→hinten-Kanten öffnet AP4-03, wenn die Frontlinie fällt.
 */
export interface NavKante {
  von: string;
  nach: string;
  offen: boolean;
}

export interface NavGraph {
  knoten: NavKnoten[];
  kanten: NavKante[];
}

/** Geometrisches Leitsymbol einer Spine-Route (redundant zur Farbe, AP4-05). */
export type SpineSymbol = "dreieck" | "doppelstrich" | "kreis";

/**
 * Eine Leit-„Spine" (Kommunikationskabel an der Grabenwand, ~Brusthöhe) von
 * der Frontlinie nach hinten (KONZEPT.md §3). Seit AP5-05 **nicht mehr
 * gezeichnet** (im Spieltest wirkten die Linien wie Stricke) — das Datenmodell
 * bleibt für eine spätere Lesbarkeits-Lösung (KONZEPT.md §10). Der Nacht-Sektor
 * liefert `spineRouten: []`.
 */
export interface SpineRoute {
  /** Deckungsgleich mit der Callout-Grammatik (`verbindungsgraben` …). */
  id: string;
  /** RGB 0..1. */
  farbe: [number, number, number];
  symbol: SpineSymbol;
  /** Polylinie in Weltkoordinaten (Front → hinten). */
  punkte: Vec3[];
}

/** Semantische Metadaten neben der reinen Geometrie eines `LevelData`. */
export interface SektorMeta {
  zonen: ZonenEintrag[];
  /**
   * Die **eine** durchgehende Frontlinie (KONZEPT.md §3). Hält oder fällt als
   * Ganzes. Genau ein Objekt — `createSim` weist ≠1 (fehlend/unvollständig) ab
   * (Audit N2).
   */
  frontLinie: FrontLinie;
  /** Feind-Spawn-/Anmarsch-Punkte auf der Feindseite (verdeckt, KONZEPT.md §3). */
  feindAnmarsch: Vec3[];
  /** Großes Orientierungs-Landmark im Niemandsland (Beobachtungsturm-Ruine). */
  landmark: Vec3;
  /**
   * Statische Orientierungs-Lichter für die Nacht (AP6-01): Leuchtfeuer /
   * Feuertonnen an markanten Stellen. Der Renderer setzt je Punkt einen
   * statischen Strahler + ein emissives Mesh — keine dynamischen Lichter.
   */
  lichter: Vec3[];
  /** Leit-„Spines" (AP4-05) — seit AP5-05 nicht mehr gezeichnet, hier `[]`. */
  spineRouten: SpineRoute[];
  /** Spieler-Startpunkte an der Frontlinie. */
  spielerSpawn: Vec3[];
  /**
   * Semantischer Nav-Graph (AP4-02): von den Feind-Spawns durchs Niemandsland
   * an die Frontlinie, nach einem Durchbruch in den Laufgang (`grabenZiel`).
   * Handgepflegt (der spätere Generator erzeugt ihn mit).
   */
  navGraph: NavGraph;
}

/**
 * Eine Feuernische des Grabenabschnitts (HL-02, design.md §5). Vor jeder Nische
 * liegt ein Segment der Brüstung (die Barrikade aus HL-06).
 */
export interface Linie {
  a: Vec3;
  b: Vec3;
}

export interface NischeDef {
  id: string;
  /** Innenkante der Brustwehr, y = Krone. */
  bruestungsLinie: Linie;
  /** Feldseitig, Fußhöhe: hier stehen die Toten. */
  angriffsLinie: Linie;
  /** 1 m vor der Außenkante, mittig (= Lage des `vorKnoten`). */
  kletterPunkt: Vec3;
  /** Auf dem Feuertritt der Nische, mittig. */
  landePunkt: Vec3;
  /** Nav-Knoten im Feld vor der Nische. */
  vorKnoten: string;
  /** Nav-Knoten in der Nische. */
  grabenKnoten: string;
}

/**
 * Der kompakte Grabenabschnitt (HL-02): die spielrelevanten Plätze, die über
 * Boxen und Nav-Graph hinaus gebraucht werden. Reine Daten.
 */
export interface AbschnittDef {
  /** Die 4 Feuernischen von West nach Ost (x = −21, −7, 7, 21). */
  nischen: readonly NischeDef[];
  /** Feind-Spawnpunkte, außer Sicht am Rand des Niemandslands. */
  spawnPunkte: readonly Vec3[];
  /** Feste Kandidaten-Plätze für die Fundstellen einer Etappe (≥ 8). */
  fundKandidaten: readonly Vec3[];
  /** Plätze für neu gewürfelte Requisiten (Kisten, Fässer, Tote). */
  requisitenKandidaten: readonly Vec3[];
  /** Die Munitionskiste im Laufgang (= `meta.frontLinie.depot`). */
  munitionskiste: Vec3;
  /** Verbindungsgraben-Stück für den Übergang (HL-08), als Polyline. */
  uebergangStrecke: readonly Vec3[];
}

/**
 * Ein `LevelData` (Boxen + Spawns) **plus** die semantische Sektor-Schicht.
 * Erfüllt `LevelData` — `createSim` nimmt es unverändert entgegen.
 */
export interface SektorData extends LevelData {
  meta: SektorMeta;
}

/**
 * Etikett des Parapet-Segments an der `index`-ten Bresche einer Linie (AP4-06).
 * Dieselbe Konvention nutzen Daten (`LevelBox.tag`), Sim (`setKolliderAktiv`)
 * und Renderer (Segment ausblenden).
 */
export function brescheTag(linieId: string, index: number): string {
  return `bresche:${linieId}:${index}`;
}

/** Punkt-in-AABB, nur X/Z — Zonen und Linien sind Säulen über die Höhe. */
export function inBoundsXZ(b: Aabb, p: Vec3): boolean {
  return p.x >= b.minX && p.x <= b.maxX && p.z >= b.minZ && p.z <= b.maxZ;
}

/**
 * Welche Zone deckt `pos` ab (X/Z)? Die Reihenfolge in `meta.zonen` entscheidet
 * bei Überlappung (der Nacht-Sektor legt sie als lückenlose Z-Bänder an).
 * `null`, wenn keine Zone passt.
 */
export function zoneAt(meta: SektorMeta, pos: Vec3): ZonenId | null {
  for (const z of meta.zonen) {
    if (inBoundsXZ(z.bounds, pos)) {
      return z.id;
    }
  }
  return null;
}

/** Deckt die Frontlinie `pos` ab (X/Z)? Ihre Id, sonst `null`. */
export function frontLinieAt(meta: SektorMeta, pos: Vec3): string | null {
  return inBoundsXZ(meta.frontLinie.bounds, pos) ? meta.frontLinie.id : null;
}

/**
 * Prüft beim Laden, dass der Sektor **genau eine** wohlgeformte Frontlinie
 * mitbringt (Audit N2 — kein stiller Fallback mehr bei fehlendem /
 * unvollständigem Eintrag). Wirft mit einer sprechenden Meldung, sonst No-op.
 * `createSim` ruft das auf, wenn ein `LevelData` eine `meta` trägt.
 */
export function pruefeSektorMeta(meta: SektorMeta): void {
  const linie: FrontLinie | undefined = meta.frontLinie;
  if (!linie || typeof linie.id !== "string" || linie.id === "") {
    throw new Error("Sektor-Meta: Frontlinie fehlt (genau eine erwartet).");
  }
  if (!linie.bounds || !Array.isArray(linie.parapetBreschen)) {
    throw new Error(`Sektor-Meta: Frontlinie „${linie.id}" ist unvollständig.`);
  }
  if (typeof linie.zielKnoten !== "string" || linie.zielKnoten === "") {
    throw new Error(`Sektor-Meta: Frontlinie „${linie.id}" ohne zielKnoten.`);
  }
  if (typeof linie.grabenZiel !== "string" || linie.grabenZiel === "") {
    throw new Error(`Sektor-Meta: Frontlinie „${linie.id}" ohne grabenZiel.`);
  }
}

/**
 * Reichweite eines Munitionsdepots in Metern (AP5-02) — 3D-Abstand vom
 * Fußpunkt des Spielers zur Depot-Markierung. Platzhalter wie die anderen
 * Greybox-Zahlen: groß genug, um vor der Kiste zu stehen, klein genug, dass
 * die Parados-Oberkante darüber (Δy ≈ 2,2 m) nicht mehr zählt.
 */
export const DEPOT_REICHWEITE = 2.0;

/**
 * Nächstes verfügbares Munitionsdepot in Reichweite (AP5-02): die Id der
 * Linie, deren `depot` höchstens `reichweite` (3D) entfernt liegt und für die
 * `verfuegbar(id)` gilt (Standard: immer — seit HL-02 bleibt die Kiste auch
 * nach dem Fall der Front).
 * `null`, wenn keins passt. Rein.
 */
export function naechstesDepot(
  linien: readonly Pick<FrontLinie, "id" | "depot">[],
  pos: Vec3,
  reichweite: number,
  verfuegbar: (id: string) => boolean = () => true,
): string | null {
  let best: string | null = null;
  let bestAbstand = reichweite;
  for (const a of linien) {
    const d = Math.hypot(
      a.depot.x - pos.x,
      a.depot.y - pos.y,
      a.depot.z - pos.z,
    );
    if (d <= bestAbstand && verfuegbar(a.id)) {
      best = a.id;
      bestAbstand = d;
    }
  }
  return best;
}
