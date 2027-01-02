// Feldbericht am Stopp (HL-88, design.md §14): zwei bis drei Sätze darüber,
// was in der Etappe wirklich passiert ist. Die Sammlung zählt nur Ereignisse
// der Sim mit; was die Sim nicht meldet, steht auch nicht im Bericht.
import type { SimEreignis } from "../sim";

export interface Durchbruch {
  segment: string;
  welle: number;
  /** Danach geflickt: die Stelle ist wieder zu. */
  geflickt: boolean;
}

/** Was in der laufenden Etappe bisher passiert ist. */
export interface BerichtStand {
  welle: number;
  kills: number;
  nahkampf: number;
  kopf: number;
  /** Artillerie-Einsätze, die der Spieler gerufen hat. */
  artillerie: number;
  /** Geflickte Lagen an der Brüstung. */
  geflickt: number;
  durchbrueche: Durchbruch[];
}

export interface Berichtsammler {
  aufnehmen(ereignisse: readonly SimEreignis[]): void;
  stand(): Readonly<BerichtStand>;
}

function leer(): BerichtStand {
  return {
    welle: 1,
    kills: 0,
    nahkampf: 0,
    kopf: 0,
    artillerie: 0,
    geflickt: 0,
    durchbrueche: [],
  };
}

export function createBerichtsammler(): Berichtsammler {
  let s = leer();
  return {
    aufnehmen: (ereignisse) => {
      for (const e of ereignisse) {
        switch (e.art) {
          case "welleStart":
            // Welle 1 = neue Etappe (auch nach einem neuen Einsatz).
            if (e.welle === 1) s = leer();
            s.welle = e.welle;
            break;
          case "kill":
            s.kills += 1;
            if (e.nahkampf) s.nahkampf += 1;
            else if (e.kopf) s.kopf += 1;
            break;
          case "segmentOffen":
            s.durchbrueche.push({
              segment: e.segment,
              welle: s.welle,
              geflickt: false,
            });
            break;
          case "segmentGeflickt":
            s.geflickt += 1;
            for (const d of s.durchbrueche)
              if (d.segment === e.segment) d.geflickt = true;
            break;
          case "artillerieAngefordert":
            s.artillerie += 1;
            break;
        }
      }
    },
    stand: () => s,
  };
}

const ZAHL = ["null", "eins", "zwei", "drei", "vier", "fünf", "sechs"];
const WELLE = ["ersten", "zweiten", "dritten", "vierten"];
/** Segmente West → Ost; der Spieler schaut nach Norden, Westen ist links. */
const ORT = [
  "ganz links",
  "links der Mitte",
  "rechts der Mitte",
  "ganz rechts",
];

const gross = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);

/** „nische-3“ → „rechts der Mitte“; Unbekanntes → „an einer Stelle“. */
function ort(segment: string): string {
  return ORT[Number(/(\d+)$/.exec(segment)?.[1] ?? 0) - 1] ?? "an einer Stelle";
}

function linie(s: BerichtStand): string[] {
  const d = s.durchbrueche;
  const stellen = new Set(d.map((x) => x.segment)).size;
  const erster = d[0];
  if (!erster) {
    return s.geflickt > 0
      ? [
          "Sie haben an der Brüstung gerissen, du hast sie zusammengehalten. Durchgekommen ist keiner.",
          "Ein paar Säcke mussten ersetzt werden, aber die Linie hat gehalten.",
          "Du hast geflickt, was sie eingerissen haben. Es hat gereicht.",
        ]
      : [
          "Keiner ist über die Brüstung gekommen.",
          "Die Linie stand von der ersten bis zur letzten Welle.",
          "Sie sind angerannt, und die Säcke haben gehalten.",
        ];
  }
  const w = WELLE[erster.welle - 1] ?? "letzten";
  const o = ort(erster.segment);
  if (stellen === 1) {
    // Mehrfach gebrochen: Es zählt, wie die Stelle am Ende dasteht.
    return d.at(-1)?.geflickt === true
      ? [
          `In der ${w} Welle sind sie ${o} durchgebrochen. Du hast die Lücke wieder geschlossen.`,
          `${gross(o)} gab die Brüstung in der ${w} Welle nach. Jetzt liegen dort neue Säcke.`,
        ]
      : [
          `In der ${w} Welle sind sie ${o} durchgebrochen. Die Lücke klafft noch.`,
          `${gross(o)} gab die Brüstung in der ${w} Welle nach. Die Stelle ist noch offen.`,
        ];
  }
  const z = ZAHL[stellen] ?? String(stellen);
  return [
    `An ${z} Stellen sind sie durchgebrochen, zuerst ${o} in der ${w} Welle.`,
    `Erst brach es ${o}, dann ging es weiter: ${z} Lücken in der Linie.`,
  ];
}

function kampf(s: BerichtStand): string[] {
  if (s.kills === 0) return [];
  if (s.nahkampf * 2 >= s.kills) {
    return [
      `${s.nahkampf} von ${s.kills} Toten hast du aus nächster Nähe erledigt.`,
      `Es war Arbeit auf Armlänge: ${s.nahkampf} Tote im Nahkampf.`,
    ];
  }
  if (s.artillerie > 0) {
    return [
      "Die eigene Artillerie hat das Vorfeld umgepflügt.",
      "Am Feldtelefon hat jemand abgehoben. Die Granaten kamen.",
    ];
  }
  if (s.kopf * 3 >= s.kills) {
    return [
      `Du hast ruhig gezielt: ${s.kopf} Kopftreffer.`,
      `${s.kopf} Mal hast du den Kopf getroffen. Das spart Patronen.`,
    ];
  }
  return [
    `${s.kills} Tote liegen jetzt still.`,
    `${s.kills} von ihnen stehen nicht mehr auf.`,
  ];
}

function zustand(lp: number | null): string[] {
  if (lp === null || lp > 35) return [];
  return [
    "Du hast dich selbst kaum noch auf den Beinen gehalten.",
    "Noch ein Schlag, und du lägst jetzt daneben.",
  ];
}

/**
 * Der Bericht in zwei bis drei Sätzen. `lp` = Lebenspunkte beim Bruch der
 * Welle. Die Fassung hängt nur an den Zahlen der Etappe: gleiche Etappe,
 * gleicher Text, auch wenn die Tafel (Umrüsten) neu gezeichnet wird.
 */
export function feldbericht(
  s: Readonly<BerichtStand>,
  etappe: number,
  lp: number | null,
): string {
  const saat = etappe + s.kills + s.nahkampf + s.geflickt;
  return [linie(s), kampf(s), zustand(lp)]
    .flatMap((f, i) => f[(saat + i) % Math.max(1, f.length)] ?? [])
    .join(" ");
}
