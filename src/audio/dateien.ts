// HL-47: nur Dateinamen, keine Audiodaten oder ElevenLabs-Prompts im Bundle.
// Die Tabelle entspricht tools/geraeusche/liste.json (Test prüft Gleichheit).
import {
  grabenflinteM97,
  enfeldMk3,
  karabinerM98,
  webbleyMk6,
} from "../data/neue-waffen";
import {
  alleSchusswaffen,
  bauart,
  grabendolch,
  grabenkeule,
  grabenspaten,
  NACHLADE_BLOCK_S,
  scharfspaten,
} from "../data/waffen";
import type { SimEreignis } from "../sim";

export const DATEI_VARIANTEN = {
  "m98-schuss": 3,
  "m98-repetieren": 2,
  "m98-ladestreifen": 1,
  "p08-schuss": 3,
  "p08-nachladen": 1,
  leer: 1,
  huelse: 3,
  "magazin-faellt": 2,
  "spaten-schwung": 2,
  "spaten-treffer": 2,
  "dolch-stich": 2,
  "tote-stoehnen": 4,
  "tote-schrei": 2,
  "tote-angriff": 2,
  "tote-schritte": 3,
  "tote-treffer": 3,
  "tote-kopftreffer": 2,
  "tote-sterben": 2,
  "tote-klettern": 1,
  "spieler-atmen": 1,
  "luft-anhalten": 1,
  "spieler-schritte": 3,
  "spieler-getroffen": 2,
  "stahlhelm-treffer": 1,
  pfiff: 1,
  signalhorn: 1,
  leuchtrakete: 1,
  stacheldraht: 1,
  sandsack: 1,
  "umgebung-wind": 1,
  "umgebung-artillerie": 1,
  "umgebung-regen": 1,
} as const;
export type DateiGruppe = keyof typeof DATEI_VARIANTEN;

export function dateiName(
  gruppe: DateiGruppe,
  variante: number,
  basis: string,
): string {
  return `${basis}assets/geraeusche/${gruppe}-${variante}.mp3`;
}
export interface DateiKlang {
  gruppe: DateiGruppe;
  pegel: number;
  /** Verzögerung auf der Audio-Uhr, z. B. Repetieren nach einem Schuss. */
  versatz?: number;
  tempo?: number;
}
const klang = (
  gruppe: DateiGruppe,
  pegel: number,
  versatz = 0,
  tempo = 1,
): DateiKlang => ({ gruppe, pegel, versatz, tempo });

/**
 * Nahkampfwaffen, die geschwungen werden: Spielrate des Schwungs. Keule und
 * Geschärfter Spaten (HL-72) nutzen die Spaten-Dateien, tiefer bzw. heller.
 */
const SCHWUNG_TEMPO: Readonly<Record<string, number>> = {
  [grabenspaten.id]: 1,
  [grabenkeule.id]: 0.8,
  [scharfspaten.id]: 1.2,
};

/** Klingt der Treffer dieser Waffe dumpf wie der Spaten? */
export function istSchlagwaffe(waffe: string | undefined): boolean {
  return waffe !== undefined && Object.hasOwn(SCHWUNG_TEMPO, waffe);
}

/** Tonhöhe der Schuss-Aufnahme je Waffe; ohne Eintrag unverändert. */
const SCHUSS_TEMPO: Readonly<Record<string, number>> = {
  [enfeldMk3.id]: 1.05,
  [karabinerM98.id]: 1.1,
  [webbleyMk6.id]: 0.8,
};

/** Erster Eintrag ersetzt den Platzhalter, weitere sind optionale Zusätze. */
export function dateiKlaenge(
  e: SimEreignis,
  nahkampf?: string,
): readonly DateiKlang[] {
  switch (e.art) {
    case "schuss":
      // HL-71: dieselben Aufnahmen je Bauart, in eigener Tonhöhe.
      if (e.waffe === grabenflinteM97.id)
        return [
          klang("m98-schuss", 0.93, 0, 0.74),
          klang("m98-repetieren", 0.47, 0.16, 1.65),
        ];
      switch (bauart(e.waffe)) {
        case "gewehr":
          return [
            klang("m98-schuss", 0.94, 0, SCHUSS_TEMPO[e.waffe]),
            klang("m98-repetieren", 0.36, 0.29, 1.4),
          ];
        case "pistole":
        case "revolver":
          return [klang("p08-schuss", 0.79, 0, SCHUSS_TEMPO[e.waffe])];
        default:
          return [];
      }
    case "nachladen": {
      // Mit Drill lädt der Mann schneller: das Geräusch hält Schritt, sonst
      // klickte der Streifen erst nach dem fertigen Nachladen.
      if (e.waffe === grabenflinteM97.id)
        return [klang("leer", 0.37, 0.13, 0.8)];
      const art = bauart(e.waffe);
      const def = alleSchusswaffen.find((w) => w.id === e.waffe);
      if (!def || art === null) return [];
      // Revolver: je Patrone ein kurzes Klicken (die Sim meldet jede).
      if (art === "revolver") return [klang("leer", 0.3, 0, 0.85)];
      const normal = def.nachladeS ?? NACHLADE_BLOCK_S[def.nachladeArt];
      return [
        klang(
          art === "gewehr" ? "m98-ladestreifen" : "p08-nachladen",
          0.55,
          0,
          normal / e.dauerS,
        ),
      ];
    }
    case "leer":
      if (e.waffe === grabenflinteM97.id) return [klang("leer", 0.43, 0, 0.63)];
      return [klang("leer", 0.4)];
    case "treffer":
      if (nahkampf === grabendolch.id) return [klang("dolch-stich", 0.52)];
      if (istSchlagwaffe(nahkampf)) return [klang("spaten-treffer", 0.55)];
      return [klang(e.kopf ? "tote-kopftreffer" : "tote-treffer", 0.52)];
    case "kill":
      return [klang("tote-sterben", 0.45)];
    case "welleStart":
      return e.welle === 1 ? [klang("pfiff", 0.55)] : [];
    case "welleBricht":
      return [klang("signalhorn", 0.48)];
    case "uebergangStart":
      return [klang("pfiff", 0.55)];
    case "segmentGeflickt":
      return [klang("sandsack", 0.5)];
    case "schlag":
      if (e.waffe === grabendolch.id)
        return [klang("spaten-schwung", 0.28, 0, 1.55)];
      if (istSchlagwaffe(e.waffe))
        return [klang("spaten-schwung", 0.43, 0, SCHWUNG_TEMPO[e.waffe])];
      return [];
    case "wucht":
      return [klang("spaten-treffer", 0.55)];
    case "leuchtrakete":
      return [klang("leuchtrakete", 0.6)];
    default:
      return [];
  }
}

/** Womit wurde getroffen, und klang der Stoß schon mit dem Treffer? */
export function klangKontext(
  liste: readonly SimEreignis[],
  i: number,
): {
  nahkampf: string | undefined;
  wuchtBereitsVertont: boolean;
} {
  const e = liste[i],
    davor = liste[i - 1];
  return {
    nahkampf: e?.art === "treffer" ? e.nahkampf : undefined,
    wuchtBereitsVertont:
      e?.art === "wucht" &&
      davor?.art === "treffer" &&
      davor.gegnerId === e.gegnerId &&
      istSchlagwaffe(davor.nahkampf),
  };
}

export function fastLeer(
  liste: readonly SimEreignis[],
  waffe: { defId: string; imLauf: number } | null | undefined,
): boolean {
  return (
    waffe?.imLauf === 1 &&
    liste.some((e) => e.art === "schuss" && e.waffe === waffe.defId)
  );
}

type Lader = (
  url: string,
  signal: AbortSignal,
  gruppe: DateiGruppe,
) => Promise<AudioBuffer>;
const MAX_LADEN = 4;

/**
 * Clientseitiger Puffer: kein Netzverkehr beim Erzeugen. Das Laden beginnt
 * erst bei Vorladen/Hören, maximal vier parallel. Fehlende/kaputte Dateien
 * werden für diese Sitzung negativ gespeichert; kein wiederholter Abruf.
 */
export function erzeugeDateiPuffer(
  lade: Lader,
  basis: string,
  zufall = Math.random,
) {
  const geladen = new Map<string, AudioBuffer | null>();
  const angefragt = new Set<DateiGruppe>();
  const wartend: { url: string; gruppe: DateiGruppe }[] = [];
  const abbruch = new AbortController();
  const warten: (() => void)[] = [];
  let aktiv = 0;
  let beendet = false;

  function pump() {
    while (!beendet && aktiv < MAX_LADEN && wartend.length) {
      const { url, gruppe } = wartend.shift()!;
      aktiv++;
      void (async () => {
        try {
          const puffer = await lade(url, abbruch.signal, gruppe);
          if (!beendet) geladen.set(url, puffer);
        } catch {
          if (!beendet) geladen.set(url, null);
        } finally {
          aktiv--;
          pump();
          if (!aktiv && !wartend.length) warten.splice(0).forEach((fn) => fn());
        }
      })();
    }
  }

  function vorladen(gruppen: readonly DateiGruppe[]) {
    if (beendet) return;
    for (const gruppe of gruppen) {
      if (angefragt.has(gruppe)) continue;
      angefragt.add(gruppe);
      for (let n = 1; n <= DATEI_VARIANTEN[gruppe]; n++)
        wartend.push({ url: dateiName(gruppe, n, basis), gruppe });
    }
    pump();
  }
  return {
    vorladen,
    hole(gruppe: DateiGruppe): AudioBuffer | null {
      if (beendet) return null;
      vorladen([gruppe]);
      const da: AudioBuffer[] = [];
      for (let n = 1; n <= DATEI_VARIANTEN[gruppe]; n++) {
        const p = geladen.get(dateiName(gruppe, n, basis));
        if (p) da.push(p);
      }
      return (
        da[
          Math.min(da.length - 1, Math.max(0, Math.floor(zufall() * da.length)))
        ] ?? null
      );
    },
    fertig(): Promise<void> {
      return !aktiv && !wartend.length
        ? Promise.resolve()
        : new Promise((resolve) => warten.push(resolve));
    },
    dispose() {
      beendet = true;
      abbruch.abort();
      wartend.length = 0;
      geladen.clear();
      if (!aktiv) warten.splice(0).forEach((fn) => fn());
    },
  };
}
