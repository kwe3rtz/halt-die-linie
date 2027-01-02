// Zentrale: wann welcher automatische Lauf stattfindet und wer was macht.
// Quelle: `WORKFLOW.md` „Zentrale und fester Takt“ und `docs/KI-PROMPTS.md`.
// Ändert sich dort eine Uhrzeit, hier mitziehen.

export interface Lauf {
  /** Uhrzeit in deutscher Zeit, „HH:MM“. */
  zeit: string;
  wer: string;
  was: string;
  /** Uhrzeit nur ungefähr (stellt jemand anderes ein). */
  ungefaehr?: boolean;
}

export const LAEUFE: readonly Lauf[] = [
  {
    zeit: "08:47",
    wer: "Claude · Verwalter",
    was: "Ideen mit ja/nein zu Paketen machen, Aufgaben verteilen, Liegengebliebenes anstoßen.",
  },
  {
    zeit: "09:15",
    wer: "Codex",
    was: "Erst Nachbesserungen an eigenen PRs, dann neue Codex-Aufgaben (Grafik, Animation, Darstellung, Menüs).",
  },
  {
    zeit: "13:15",
    wer: "Codex",
    was: "Wie um 09:15.",
  },
  {
    zeit: "13:43",
    wer: "Claude · Bau-Lauf",
    was: "Freigaben mergen, Rückmeldungen einarbeiten, dann Pakete bauen, bis nichts mehr frei ist (Spielregeln, Waffen).",
  },
  {
    zeit: "17:13",
    wer: "Claude von S4MW",
    was: "Eigene Pakete bauen (Die Toten, Stellung, Plündern) und selbst testen.",
    ungefaehr: true,
  },
  {
    zeit: "18:15",
    wer: "Codex",
    was: "Wie um 09:15.",
  },
  {
    zeit: "19:43",
    wer: "Claude · Prüf-Lauf",
    was: "Codex-PRs prüfen, Freigaben mergen, ab 3 geprüften PRs ein Test-Bündel für dich schnüren.",
  },
  {
    zeit: "21:10",
    wer: "Grok",
    was: "Ein neues Bündel testen, sonst einen Auftrag mit Label „grok“ (Test oder Bilder). Nur bis 16.1.",
  },
];

export const PAKET_WEG: readonly string[] = [
  "bereit – du hast es freigegeben",
  "in Arbeit – eine KI baut",
  "geprüft – fertig, wartet auf die nächsten (ab 3 wird ein Bündel geschnürt)",
  "Bündel zum Testen – du spielst die Vorschau und sagst „passt“",
  "auf main – im Live-Spiel",
];

export function minutenVon(zeit: string): number {
  const [h, m] = zeit.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

/** Index des nächsten Laufs und Minuten bis dahin (über Mitternacht hinweg). */
export function naechsterLauf(
  laeufe: readonly Lauf[],
  jetztMinuten: number,
): { index: number; inMinuten: number } {
  let best = { index: 0, inMinuten: Infinity };
  laeufe.forEach((l, index) => {
    const d = (minutenVon(l.zeit) - jetztMinuten + 1440) % 1440;
    if (d < best.inMinuten) best = { index, inMinuten: d };
  });
  return best;
}

/** Wann Codex das nächste Mal von selbst nachschaut, z. B. „13:15 Uhr“. */
export function naechsterCodexLauf(jetzt: Date): string {
  const codex = LAEUFE.filter((l) => l.wer === "Codex");
  const { index } = naechsterLauf(codex, berlinMinuten(jetzt));
  return `${codex[index]!.zeit} Uhr`;
}

export function dauerText(min: number): string {
  if (min === 0) return "jetzt";
  if (min < 60) return `in ${min} Min.`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m === 0 ? `in ${h} Std.` : `in ${h} Std. ${m} Min.`;
}

/** Minuten seit Mitternacht in deutscher Zeit. */
export function berlinMinuten(jetzt: Date): number {
  const teile = new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(jetzt);
  const wert = (t: string) =>
    Number(teile.find((p) => p.type === t)?.value ?? 0);
  return wert("hour") * 60 + wert("minute");
}
