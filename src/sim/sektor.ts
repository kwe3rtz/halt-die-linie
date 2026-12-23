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
 * Die Frontlinie des Grabenabschnitts (genau eine, `SektorMeta.frontLinie`).
 * HL-06: Breschen, Linien-Zustände und Rückwege sind entfallen — gehalten
 * wird an der Brüstung je Nische (`SektorMeta.nischen`). Übrig bleiben die
 * Bounds, die Bau-Plätze, das Munitionsdepot und der verdeckte Reloc-Knoten.
 */
export interface FrontLinie {
  id: string;
  bounds: Aabb;
  /** Klassen-Platzierungen (späteres Paket): Sandsäcke, MG, Draht. */
  bauSlots: Vec3[];
  /** Munitionskiste der Linie (AP5-02). */
  depot: Vec3;
  /**
   * Verdeckter Watchdog-Reloc-Knoten (KONZEPT.md §3 „materialisieren nie im
   * Sichtfeld"). `""` = keiner.
   */
  reinfKnoten: string;
}

/** Ein Knoten des semantischen Nav-Graphen (AP4-02). */
export interface NavKnoten {
  id: string;
  pos: Vec3;
  zone: ZonenId;
  /**
   * Engstelle (Traversen-Durchgang, Grabenmündung, Parados-Rampe): muss vom
   * Gegner exakt durchlaufen werden — enger Wegpunkt-Radius und erst
   * „erreicht", wenn er sie in Richtung des nächsten Wegpunkts passiert hat
   * (AP4-06). Ohne Flag darf ein Gegner die Ecke schneiden.
   */
  engstelle?: boolean;
}

/** Eine Kante, ungerichtet genutzt. `offen: false` heißt „gesperrt". */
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

/** Eine Stelle, an der Tote aus dem Graben auf eine Traverse klettern (HL-50). */
export interface KletterStelle {
  /** Nav-Knoten im Graben, von dem aus er sie anläuft. */
  knoten: string;
  /** Am Fuß der Wand, auf der Sohle. */
  unten: Vec3;
  /** Oben auf der Traverse, ein Stück hinter der Kante. */
  oben: Vec3;
}

/** Eine begehbare Traverse samt der Brustwehr-Krone vor ihr (HL-50). */
export interface TraverseDef {
  flaeche: { minX: number; maxX: number; minZ: number; maxZ: number };
  /** Oberkante. */
  oben: number;
  stellen: readonly KletterStelle[];
  /** Auf dem Feld vor ihr: Dort geht es von oben ins Vorfeld. */
  feld: Vec3;
}

/** Feldseitige Außenkante der Brustwehr zwischen `minX` und `maxX` (HL-50). */
export interface Vorderkante {
  minX: number;
  maxX: number;
  z: number;
}

/** Holzschild an einer Grabenwand (HL-68). Nur Darstellung. */
export interface SchildDef {
  text: string;
  /** Wohin der Pfeil zeigt, vom Betrachter aus. */
  pfeil: "links" | "rechts";
  /** Punkt auf der Sohle dicht vor der Wand, an der es hängt. */
  pos: Vec3;
  /** Mehrere übereinander: 0 = oben. */
  reihe: number;
}

/** Semantische Metadaten neben der reinen Geometrie eines `LevelData`. */
export interface SektorMeta {
  zonen: ZonenEintrag[];
  /**
   * Die **eine** durchgehende Frontlinie (KONZEPT.md §3). Genau ein Objekt —
   * `createSim` weist ≠1 (fehlend/unvollständig) ab (Audit N2).
   */
  frontLinie: FrontLinie;
  /** Die Feuernischen mit ihrem Brüstungs-Segment (= `abschnitt.nischen`). */
  nischen: readonly NischeDef[];
  /** Begehbare Traversen (HL-50). Fehlt: Niemand klettert hinauf. */
  traversen?: readonly TraverseDef[];
  /** Ab hier beginnt das Vorfeld, West → Ost (HL-50). */
  vorderkante?: readonly Vorderkante[];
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
  /** Südlich davon liegt der hintere Graben (HL-68). Nur Darstellung. */
  hinterGrabenBisZ?: number;
  /** Wegweiser im Graben (HL-68). Fehlt: keine. */
  schilder?: readonly SchildDef[];
  /** Leit-„Spines" (AP4-05) — seit AP5-05 nicht mehr gezeichnet, hier `[]`. */
  spineRouten: SpineRoute[];
  /** Spieler-Startpunkte an der Frontlinie. */
  spielerSpawn: Vec3[];
  /**
   * Semantischer Nav-Graph (AP4-02): von den Feind-Spawns durchs Niemandsland
   * vor die Nischen (`vorKnoten`) und, getrennt davon, im Graben. Zwischen
   * Feld und Graben gibt es keine Kante (HL-06: hinein nur durchs Klettern).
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

/** Waagerechtes Rechteck vor einer Nische, in dem der Stacheldraht liegt (HL-14). */
export interface DrahtZone {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface NischeDef {
  id: string;
  /** Innenkante der Brustwehr, y = Krone. */
  bruestungsLinie: Linie;
  /** Feldseitig, Fußhöhe: hier stehen die Toten. */
  angriffsLinie: Linie;
  /**
   * Außenkante der Brustwehr in Kronenhöhe: über sie führt die Kletterbahn,
   * damit sie nicht durch die Erde schneidet.
   */
  kroneAussen: Linie;
  /** 1 m vor der Außenkante, mittig (= Lage des `vorKnoten`). */
  kletterPunkt: Vec3;
  /** Auf dem Feuertritt der Nische, mittig. */
  landePunkt: Vec3;
  /** Nav-Knoten im Feld vor der Nische. */
  vorKnoten: string;
  /** Nav-Knoten in der Nische. */
  grabenKnoten: string;
  /** Hier liegt der Stacheldraht, wenn er gekauft ist (HL-14). Fehlt = kein Draht. */
  drahtZone?: DrahtZone;
}

/**
 * Der kompakte Grabenabschnitt (HL-02): die spielrelevanten Plätze, die über
 * Boxen und Nav-Graph hinaus gebraucht werden. Reine Daten.
 */
export interface AbschnittDef {
  /** Die 4 Feuernischen von West nach Ost. */
  nischen: readonly NischeDef[];
  /** Feind-Spawnpunkte, außer Sicht am Rand des Niemandslands. */
  spawnPunkte: readonly Vec3[];
  /** Feste Kandidaten-Plätze für die Fundstellen einer Etappe (≥ 8). */
  fundKandidaten: readonly Vec3[];
  /** Plätze für neu gewürfelte Requisiten (Kisten, Fässer, Tote). */
  requisitenKandidaten: readonly Vec3[];
  /** Die Munitionskiste im Laufgang (= `meta.frontLinie.depot`). */
  munitionskiste: Vec3;
  /** Das Feldtelefon an der Parados-Wand (#137): E fordert Artillerie an. */
  feldtelefon: Vec3;
  /** Verbindungsgraben-Stück für den Übergang (HL-08), als Polyline. */
  uebergangStrecke: readonly Vec3[];
  /**
   * Hier erscheinen die Nachzügler im Übergang (HL-08): Laufgang- und
   * Nischen-Enden, ≥ 8 m vom Stummel-Südende.
   */
  nachzueglerPunkte: readonly Vec3[];
  /** Nav-Knoten an der Stummel-Mündung — erstes Ziel der Nachzügler ("rl-b"). */
  uebergangKnoten: string;
}

/**
 * Ein `LevelData` (Boxen + Spawns) **plus** die semantische Sektor-Schicht.
 * Erfüllt `LevelData` — `createSim` nimmt es unverändert entgegen.
 */
export interface SektorData extends LevelData {
  meta: SektorMeta;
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
 * Prüft beim Laden, dass der Sektor **genau eine** wohlgeformte Frontlinie und
 * mindestens eine Nische mitbringt, deren Nav-Knoten im Graphen stehen (Audit
 * N2 — kein stiller Fallback). Wirft mit einer sprechenden Meldung, sonst
 * No-op. `createSim` ruft das auf, wenn ein `LevelData` eine `meta` trägt.
 */
export function pruefeSektorMeta(meta: SektorMeta): void {
  const linie: FrontLinie | undefined = meta.frontLinie;
  if (!linie || typeof linie.id !== "string" || linie.id === "") {
    throw new Error("Sektor-Meta: Frontlinie fehlt (genau eine erwartet).");
  }
  if (!linie.bounds || !linie.depot) {
    throw new Error(`Sektor-Meta: Frontlinie „${linie.id}" ist unvollständig.`);
  }
  if (!Array.isArray(meta.nischen) || meta.nischen.length < 1) {
    throw new Error("Sektor-Meta: keine Nische (mindestens eine erwartet).");
  }
  const ids = new Set(meta.navGraph.knoten.map((k) => k.id));
  for (const n of meta.nischen) {
    for (const k of [n.vorKnoten, n.grabenKnoten]) {
      if (!ids.has(k)) {
        throw new Error(
          `Sektor-Meta: Nische „${n.id}": Nav-Knoten „${k}" fehlt im Graphen.`,
        );
      }
    }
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
 * `verfuegbar(id)` gilt (Standard: immer).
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
