// HL-47: nur Dateinamen, keine Audiodaten oder ElevenLabs-Prompts im Bundle.
// Die Tabelle entspricht tools/geraeusche/liste.json (Test prüft Gleichheit).
import {
  grabendolch,
  grabenspaten,
  langgewehrM98,
  pistoleP08,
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
}
const klang = (
  gruppe: DateiGruppe,
  pegel: number,
  versatz = 0,
): DateiKlang => ({ gruppe, pegel, versatz });

/** Erster Eintrag ersetzt den Platzhalter, weitere sind optionale Zusätze. */
export function dateiKlaenge(e: SimEreignis): readonly DateiKlang[] {
  switch (e.art) {
    case "schuss":
      if (e.waffe === langgewehrM98.id)
        return [klang("m98-schuss", 0.8), klang("m98-repetieren", 0.5, 0.14)];
      if (e.waffe === pistoleP08.id) return [klang("p08-schuss", 0.65)];
      return [];
    case "nachladen":
      if (e.waffe === langgewehrM98.id)
        return [klang("m98-ladestreifen", 0.55)];
      if (e.waffe === pistoleP08.id) return [klang("p08-nachladen", 0.55)];
      return [];
    case "leer":
      return [klang("leer", 0.4)];
    case "treffer":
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
      if (e.waffe === grabendolch.id) return [klang("dolch-stich", 0.45)];
      if (e.waffe === grabenspaten.id) return [klang("spaten-schwung", 0.45)];
      return [];
    case "wucht":
      return [klang("spaten-treffer", 0.55)];
    case "leuchtrakete":
      return [klang("leuchtrakete", 0.6)];
    default:
      return [];
  }
}

type Lader = (url: string, signal: AbortSignal) => Promise<AudioBuffer>;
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
  const wartend: string[] = [];
  const abbruch = new AbortController();
  const warten: (() => void)[] = [];
  let aktiv = 0;
  let beendet = false;

  function pump() {
    while (!beendet && aktiv < MAX_LADEN && wartend.length) {
      const url = wartend.shift()!;
      aktiv++;
      void (async () => {
        try {
          const puffer = await lade(url, abbruch.signal);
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
        wartend.push(dateiName(gruppe, n, basis));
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
