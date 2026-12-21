// Reine Logik fürs Erzeugen der Geräusche (#166): welche Dateien fehlen und
// was sie kosten. Ohne Netz und Dateisystem, damit sie testbar ist.

/** ElevenLabs berechnet 40 Credits pro Sekunde, wenn die Dauer fest ist. */
export const CREDITS_PRO_SEKUNDE = 40;
export const STANDARD_MODELL = "eleven_text_to_sound_v3";
export const MIN_DAUER = 0.5;
export const MAX_DAUER = 30;
export const MAX_PROMPT = 450;

export interface Geraeusch {
  id: string;
  wofuer: string;
  prompt: string;
  dauer: number;
  varianten?: number;
  schleife?: boolean;
  /** Wie eng ElevenLabs der Beschreibung folgt, 0–1 (Standard 0,4). */
  einfluss?: number;
  modell?: string;
}

export interface Auftrag {
  geraeusch: Geraeusch;
  datei: string;
}

/** Dateinamen eines Eintrags: `<id>-1.mp3`, `<id>-2.mp3`, … */
export function dateienFuer(g: Geraeusch): string[] {
  const n = g.varianten ?? 1;
  return Array.from({ length: n }, (_, i) => `${g.id}-${i + 1}.mp3`);
}

/** Fehler in der Liste (doppelte IDs, Dauer außerhalb, Prompt zu lang). */
export function fehlerInListe(liste: Geraeusch[]): string[] {
  const out: string[] = [];
  const gesehen = new Set<string>();
  for (const g of liste) {
    if (!/^[a-z0-9-]+$/.test(g.id))
      out.push(`${g.id}: nur a–z, 0–9 und - erlaubt`);
    if (gesehen.has(g.id)) out.push(`${g.id}: doppelt`);
    gesehen.add(g.id);
    if (!(g.dauer >= MIN_DAUER && g.dauer <= MAX_DAUER))
      out.push(
        `${g.id}: Dauer ${g.dauer} s (erlaubt ${MIN_DAUER}–${MAX_DAUER})`,
      );
    if (g.prompt.length === 0 || g.prompt.length > MAX_PROMPT)
      out.push(`${g.id}: Prompt leer oder länger als ${MAX_PROMPT} Zeichen`);
    if (g.einfluss !== undefined && !(g.einfluss >= 0 && g.einfluss <= 1))
      out.push(`${g.id}: einfluss muss 0 bis 1 sein`);
    const v = g.varianten ?? 1;
    if (!Number.isInteger(v) || v < 1 || v > 5)
      out.push(`${g.id}: varianten muss 1 bis 5 sein`);
  }
  return out;
}

/** Was fehlt noch? Optional nur bestimmte IDs. */
export function fehlend(
  liste: Geraeusch[],
  vorhanden: ReadonlySet<string>,
  nur: readonly string[] = [],
): Auftrag[] {
  return liste
    .filter((g) => nur.length === 0 || nur.includes(g.id))
    .flatMap((g) =>
      dateienFuer(g)
        .filter((d) => !vorhanden.has(d))
        .map((datei) => ({ geraeusch: g, datei })),
    );
}

export function kosten(a: Auftrag): number {
  return Math.ceil(a.geraeusch.dauer * CREDITS_PRO_SEKUNDE);
}

/** Schneidet die Aufträge so ab, dass die Summe `budget` nicht übersteigt. */
export function imBudget(auftraege: Auftrag[], budget: number): Auftrag[] {
  const out: Auftrag[] = [];
  let summe = 0;
  for (const a of auftraege) {
    const k = kosten(a);
    if (summe + k > budget) break;
    summe += k;
    out.push(a);
  }
  return out;
}

/** JSON-Körper für POST /v1/sound-generation. */
export function anfrage(g: Geraeusch): Record<string, unknown> {
  return {
    text: g.prompt,
    duration_seconds: g.dauer,
    prompt_influence: g.einfluss ?? 0.4,
    loop: g.schleife ?? false,
    model_id: g.modell ?? STANDARD_MODELL,
  };
}
