// HL-47: nur Dateinamen, keine Audiodaten oder ElevenLabs-Prompts im Bundle.
// Die Tabelle entspricht tools/geraeusche/liste.json (Test prüft Gleichheit).
import {
  grabendolch,
  grabenspaten,
  langgewehrM98,
  NACHLADE_BLOCK_S,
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
  tempo?: number;
}
const klang = (
  gruppe: DateiGruppe,
  pegel: number,
  versatz = 0,
  tempo = 1,
): DateiKlang => ({ gruppe, pegel, versatz, tempo });

/** Erster Eintrag ersetzt den Platzhalter, weitere sind optionale Zusätze. */
export function dateiKlaenge(
  e: SimEreignis,
  nahkampf?: string,
): readonly DateiKlang[] {
  switch (e.art) {
    case "schuss":
      if (e.waffe === langgewehrM98.id)
        return [
          klang("m98-schuss", 0.94),
          klang("m98-repetieren", 0.36, 0.29, 1.4),
        ];
      if (e.waffe === pistoleP08.id) return [klang("p08-schuss", 0.79)];
      return [];
    case "nachladen": {
      // Mit Drill lädt der Mann schneller: das Geräusch hält Schritt, sonst
      // klickte der Streifen erst nach dem fertigen Nachladen.
      const def =
        e.waffe === langgewehrM98.id
          ? langgewehrM98
          : e.waffe === pistoleP08.id
            ? pistoleP08
            : null;
      if (!def) return [];
      const normal = def.nachladeS ?? NACHLADE_BLOCK_S[def.nachladeArt];
      return [
        klang(
          def === langgewehrM98 ? "m98-ladestreifen" : "p08-nachladen",
          0.55,
          0,
          normal / e.dauerS,
        ),
      ];
    }
    case "leer":
      return [klang("leer", 0.4)];
    case "treffer":
      if (nahkampf === grabendolch.id) return [klang("dolch-stich", 0.52)];
      if (nahkampf === grabenspaten.id) return [klang("spaten-treffer", 0.55)];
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
      if (e.waffe === grabenspaten.id) return [klang("spaten-schwung", 0.43)];
      return [];
    case "wucht":
      return [klang("spaten-treffer", 0.55)];
    case "leuchtrakete":
      return [klang("leuchtrakete", 0.6)];
    default:
      return [];
  }
}

/** Die Sim liefert den Treffer unmittelbar nach dem Nahkampfschwung.
 * Mehrere Ticks pro Frame sind möglich; kein Treffer wird auf spätere
 * Schüsse oder einen ins Leere gegangenen Schlag übertragen.
 */
export function klangKontext(
  liste: readonly SimEreignis[],
  i: number,
): {
  nahkampf: string | undefined;
  wuchtBereitsVertont: boolean;
} {
  const e = liste[i],
    davor = liste[i - 1],
    schwung = liste[i - 2];
  return {
    nahkampf:
      e?.art === "treffer" && davor?.art === "schlag" ? davor.waffe : undefined,
    wuchtBereitsVertont:
      e?.art === "wucht" &&
      davor?.art === "treffer" &&
      davor.gegnerId === e.gegnerId &&
      schwung?.art === "schlag" &&
      schwung.waffe === grabenspaten.id,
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
