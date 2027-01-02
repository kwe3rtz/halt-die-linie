// HL-30 Zentrale: reine Auswertung der GitHub-Daten (ohne DOM, ohne Netz),
// damit sie mit festen Beispieldaten testbar ist. Anzeige in `app.ts`.

export const REPO = "kwe3rtz/halt-die-linie";
export const PAGES = "https://kwe3rtz.github.io/halt-die-linie";
export const MAXIMILIAN = "kwe3rtz";
/** Ab so vielen geprüften PRs wird ein Bündel geschnürt (WORKFLOW.md „Bündel“, Tages-Sprint). */
export const BUENDEL_GROESSE = 3;
/** Mitbauer, die immer geprüft werden, auch ohne zugewiesenes Issue. */
export const MITBAUER_FEST = ["S4MW"];
export const STAU_TAGE = 2;
/** Ab so vielen Tagen ohne Bewegung wird ein Punkt rot statt gelb. */
export const DRINGEND_TAGE = 4;
const TAG = 86_400_000;

export interface GhUser {
  login: string;
}
export interface GhLabel {
  name: string;
}
export interface GhIssue {
  number: number;
  title: string;
  body: string | null;
  html_url: string;
  state: string;
  state_reason?: string | null;
  labels: GhLabel[];
  assignees: GhUser[];
  user: GhUser | null;
  created_at: string;
  updated_at: string;
  closed_at: string | null;
  milestone: { title: string } | null;
  pull_request?: unknown;
}
export interface GhPull {
  number: number;
  title: string;
  body: string | null;
  html_url: string;
  draft?: boolean;
  user: GhUser | null;
  labels: GhLabel[];
  head: { ref: string };
  created_at: string;
  updated_at: string;
}
export interface GhKommentar {
  issue_url: string;
  user: GhUser | null;
  body: string | null;
  created_at: string;
}
export interface Daten {
  issues: GhIssue[];
  pulls: GhPull[];
  kommentare: GhKommentar[];
}

export type Wer = "claude" | "codex" | "grok" | "s4mw" | "andere" | "frei";
export interface Zustaendig {
  wer: Wer;
  text: string;
  login: string | null;
}
export type Stufe = "rot" | "gelb";
/** Wo ein Ticket im Ablauf steht. */
export type Phase =
  | "entscheiden"
  | "geplant"
  /** Kommt absichtlich später (nächste Version, Klammer, Abnahme): hängt nicht. */
  | "ruht"
  | "bereit"
  | "wartet-vorgaenger"
  | "baut"
  | "wartet-pruefung"
  | "geprueft"
  | "im-buendel"
  | "buendel"
  | "fertig";
export interface Karte {
  nummer: number;
  titel: string;
  url: string;
  art: "issue" | "pr";
  labels: string[];
  zustaendig: Zustaendig;
  vorschau: string | null;
  /** PR steckt im offenen Bündel mit dieser Nummer. */
  imBuendel: number | null;
  blocker: Stufe | null;
  blockerText: string | null;
  wartetAufMax: boolean;
  /** Ampel: rot = jetzt kümmern, gelb = im Auge behalten. */
  dringend: Stufe | null;
  phase: Phase;
  /** Wer als Nächstes etwas tun muss, in Klartext. */
  verantwortlich: string;
  /** Was als Nächstes passieren muss, in Klartext. */
  schritt: string;
  /** Letzte Bewegung bzw. „fertig am“. */
  datum: string | null;
  /** Volltext für die Details. */
  text: string;
  draft: boolean;
}
export interface AbhBlocker {
  karte: Karte;
  von: string;
  stufe: Stufe;
  grund: string;
}
/** Ein Punkt in „Wer muss was tun?“, „Wo hängt es?“, „Luft & Anstoßen“. */
export interface Punkt {
  text: string;
  stufe: "rot" | "gelb" | "gut" | "info";
  url?: string;
  prompt?: string;
  /** Gehört zu dieser Karte (öffnet die Details in der Zentrale). */
  nummer?: number;
}
export interface Lage {
  fortschritt: { fertig: number; gesamt: number; prozent: number };
  buendel: GhPull | null;
  buendelNr: { offen: number | null; naechstes: number };
  wartetAufMax: { entscheidungen: Karte[]; abnahmen: Karte[] };
  leerlauf: string[];
  abhaengig: AbhBlocker[];
  stau: { dependabot: Karte[]; alt: Karte[] };
  spalten: {
    offen: Karte[];
    arbeit: Karte[];
    pruefung: Karte[];
    fertig: Karte[];
  };
  /** Je Person bzw. KI: was sie als Nächstes tun muss. */
  aufgaben: { wer: string; punkte: Punkt[] }[];
  haengt: Punkt[];
  luft: Punkt[];
  /** Letzte Claude-Aktivität (Kommentar mit Claude-Code-Fußzeile). */
  lebenszeichen: { zeit: string; wer: string } | null;
  buendelBereit: { bereit: number; ziel: number };
  /** PR-Nummer → Datum, an dem er geschlossen/gemergt wurde (für den Changelog). */
  prDatum: Record<number, string>;
}

const namen = (l: GhLabel[]) => l.map((x) => x.name);
const hat = (l: GhLabel[], name: string) => l.some((x) => x.name === name);
const nurIssues = (issues: GhIssue[]) => issues.filter((i) => !i.pull_request);

export const vorschauUrl = (pr: number) => `${PAGES}/pr-${pr}/`;

/** Fortschritt von Version 1: Meilenstein, sonst Issues mit `HL-`-Präfix. Abgelehnte zählen nicht. */
export function fortschritt(issues: GhIssue[]): Lage["fortschritt"] {
  const alle = nurIssues(issues).filter(
    (i) => i.state_reason !== "not_planned",
  );
  let menge = alle.filter((i) => i.milestone?.title === "Version 1");
  if (menge.length === 0) menge = alle.filter((i) => /^HL-\d+/i.test(i.title));
  const gesamt = menge.length;
  const fertig = menge.filter((i) => i.state === "closed").length;
  return {
    fertig,
    gesamt,
    prozent: gesamt === 0 ? 0 : Math.round((fertig / gesamt) * 100),
  };
}

/** Wer ist zuständig: kwe3rtz + `codex` → Codex, kwe3rtz → Claude, sonst der Mitbauer. */
export function zustaendig(labels: GhLabel[], assignees: GhUser[]): Zustaendig {
  const logins = assignees.map((a) => a.login);
  if (hat(labels, "codex")) return { wer: "codex", text: "Codex", login: null };
  if (hat(labels, "grok")) return { wer: "grok", text: "Grok", login: null };
  const fremd = logins.find((l) => l !== MAXIMILIAN);
  if (fremd === "S4MW") return { wer: "s4mw", text: "@S4MW", login: fremd };
  if (fremd) return { wer: "andere", text: `@${fremd}`, login: fremd };
  if (logins.includes(MAXIMILIAN))
    return { wer: "claude", text: "Claude", login: MAXIMILIAN };
  return { wer: "frei", text: "frei", login: null };
}

/** Liest „Abhängig von: HL-13, #26“ aus dem Issue-Text (auch „Abhängig von #…“). */
export function abhaengigkeiten(text: string | null): string[] {
  if (!text) return [];
  const treffer: string[] = [];
  for (const zeile of text.split("\n")) {
    const m = /abhängig von:?\**\s*(.*)$/i.exec(zeile);
    if (!m?.[1]) continue;
    // Nur bis zum nächsten Feld („**Größe:**“) lesen.
    const teil = m[1].split(/\*\*|Größe/i)[0] ?? "";
    for (const ref of teil.match(/HL-\d+[a-z]?|#\d+/gi) ?? []) {
      treffer.push(ref.toUpperCase());
    }
  }
  return [...new Set(treffer)];
}

export function findeIssue(ref: string, issues: GhIssue[]): GhIssue | null {
  const liste = nurIssues(issues);
  if (ref.startsWith("#")) {
    const nr = Number(ref.slice(1));
    return liste.find((i) => i.number === nr) ?? null;
  }
  const muster = new RegExp(`^${ref}(?![0-9a-z])`, "i");
  return liste.find((i) => muster.test(i.title)) ?? null;
}

/** Steht statt einer Person an Tickets für eine spätere Version. */
const SPAETER = "später";

/** Klammer-Ticket: sammelt Teile und wird nie selbst gebaut. */
export const istKlammer = (i: GhIssue) =>
  /\b(nur die Klammer|Sammel-Issue)\b/i.test(i.body ?? "");

/** Die Abnahme einer Version durch Maximilian („HL-19: Abnahme Version 1“). */
const istAbnahme = (i: GhIssue) => /\bAbnahme Version\b/i.test(i.title);

/** Version, an der gerade gebaut wird: die erste mit offenen Tickets. */
export function aktuelleVersion(issues: GhIssue[]): string | null {
  const offen = nurIssues(issues)
    .filter((i) => i.state === "open")
    .flatMap((i) => (i.milestone ? [i.milestone.title] : []))
    .filter((t) => /^Version \d/.test(t));
  return (
    offen.sort((a, b) => a.localeCompare(b, "de", { numeric: true }))[0] ?? null
  );
}

/**
 * Tickets, die absichtlich warten: Klammern, die Abnahme und alles aus einer
 * späteren Version. Sie hängen nicht, also weder Ampel noch „Freigeben“ in den
 * Listen. `null`: ein normales Ticket.
 */
function ruhend(
  i: GhIssue,
  issues: GhIssue[],
  version: string | null,
): { wer: string; schritt: string } | null {
  if (i.labels.some((l) => ["bereit", "in-arbeit", "bug"].includes(l.name)))
    return null;
  const offen = nurIssues(issues).filter((x) => x.state === "open");
  const liste = (l: GhIssue[]) => l.map((x) => `#${x.number}`).join(", ");
  if (istKlammer(i)) {
    const teile = [
      ...new Set(
        [...(i.body ?? "").matchAll(/^\s*- \[[ x]\] #(\d+)/gim)].map((m) =>
          Number(m[1]),
        ),
      ),
    ];
    const rest = offen.filter((x) => teile.includes(x.number));
    return {
      wer: CLAUDE_MAX,
      schritt: rest.length
        ? `Klammer, wird nicht selbst gebaut – offen sind noch ${liste(rest)}`
        : "alle Teile sind fertig – Ticket schließen",
    };
  }
  const spaeter =
    version !== null &&
    i.milestone !== null &&
    /^Version \d/.test(i.milestone.title) &&
    i.milestone.title !== version;
  if (spaeter)
    return {
      wer: SPAETER,
      schritt: `geplant für ${i.milestone?.title ?? ""} – kommt nach ${version}`,
    };
  if (istAbnahme(i)) {
    const davor = offen.filter(
      (x) =>
        x.number !== i.number &&
        x.milestone?.title === i.milestone?.title &&
        !istKlammer(x),
    );
    // Ist nichts mehr davor, ist sie eine echte Aufgabe (siehe `lage`).
    if (davor.length)
      return {
        wer: "Maximilian",
        schritt: `kommt zum Schluss – davor noch ${liste(davor)}`,
      };
  }
  return null;
}

/** Issue-Nummern, die ein PR schließt („Closes #66“) bzw. im Zweignamen trägt. */
export function prIssues(pr: GhPull): number[] {
  const nr = new Set<number>();
  const text = pr.body ?? "";
  for (const m of text.matchAll(
    /(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s+#(\d+)/gi,
  )) {
    nr.add(Number(m[1]));
  }
  return [...nr];
}

const istBuendel = (pr: GhPull) =>
  /^buendel-\d+$/i.test(pr.head.ref) || /^Bündel\s+\d+\b/i.test(pr.title);
const istDependabot = (pr: GhPull) => pr.user?.login === "dependabot[bot]";

/** Neuester offener Bündel-PR, sonst neuester PR mit `zum-testen`. */
export function aktuellesBuendel(pulls: GhPull[]): GhPull | null {
  const neu = [...pulls].sort((a, b) => b.number - a.number);
  return (
    neu.find(istBuendel) ?? neu.find((p) => hat(p.labels, "zum-testen")) ?? null
  );
}

/** PR-Nummern, die ein Bündel-PR in seinem Text nennt („- #70 HL-28: …“). */
export function buendelInhalt(buendel: GhPull, pulls: GhPull[]): number[] {
  const offen = new Set(pulls.map((p) => p.number));
  const nr = new Set<number>();
  for (const m of (buendel.body ?? "").matchAll(/#(\d+)/g)) {
    const n = Number(m[1]);
    if (n !== buendel.number && offen.has(n)) nr.add(n);
  }
  return [...nr];
}

/** Hat Maximilian die Idee/Frage schon beantwortet? Sein Kommentar mit ja/nein bzw. Watcher-Vermerk. */
export function beantwortet(
  issue: GhIssue,
  kommentare: GhKommentar[],
): boolean {
  const pfad = `/issues/${issue.number}`;
  return kommentare.some((k) => {
    if (!k.issue_url.endsWith(pfad) || k.user?.login !== MAXIMILIAN)
      return false;
    const b = (k.body ?? "").trim();
    return (
      /^(ja|nein|passt|angenommen|abgelehnt)\b/i.test(b) ||
      /\(Maximilian (im|über) /.test(b)
    );
  });
}

const CLAUDE_MAX = "Claude (Maximilian)";
/** Wer prüft Codex-PRs (HL-62, Entscheidung von Maximilian am 22.12.2026). */
export const PRUEFER_CODEX = CLAUDE_MAX;

function basisKarte(): Omit<
  Karte,
  | "nummer"
  | "titel"
  | "url"
  | "art"
  | "labels"
  | "zustaendig"
  | "text"
  | "draft"
> {
  return {
    vorschau: null,
    imBuendel: null,
    blocker: null,
    blockerText: null,
    wartetAufMax: false,
    dringend: null,
    phase: "geplant",
    verantwortlich: "",
    schritt: "",
    datum: null,
  };
}

function karteAusIssue(i: GhIssue): Karte {
  return {
    ...basisKarte(),
    nummer: i.number,
    titel: i.title,
    url: i.html_url,
    art: "issue",
    labels: namen(i.labels),
    zustaendig: zustaendig(i.labels, i.assignees),
    text: i.body ?? "",
    draft: false,
    datum: i.updated_at,
  };
}

function issueZuPr(p: GhPull, issues: GhIssue[]): GhIssue | null {
  return (
    prIssues(p)
      .map((n) => issues.find((i) => i.number === n))
      .find((i) => i) ?? null
  );
}

function karteAusPr(p: GhPull, issues: GhIssue[]): Karte {
  // Zuständig wie beim geschlossenen Issue; sonst Autor des PRs.
  const issue = issueZuPr(p, issues);
  const z = issue
    ? zustaendig(issue.labels, issue.assignees)
    : /^grok\//.test(p.head.ref)
      ? zustaendig([{ name: "grok" }], [])
      : /^codex\//.test(p.head.ref)
        ? zustaendig([{ name: "codex" }], [])
        : zustaendig(p.labels, p.user ? [p.user] : []);
  return {
    ...basisKarte(),
    nummer: p.number,
    titel: p.title,
    url: p.html_url,
    art: "pr",
    labels: namen(p.labels),
    zustaendig: z,
    vorschau: istDependabot(p) ? null : vorschauUrl(p.number),
    text: p.body ?? "",
    draft: p.draft === true,
    datum: p.updated_at,
  };
}

const buendelNummer = (titel: string) =>
  Number(/^Bündel\s+(\d+)/i.exec(titel)?.[1] ?? 0);

/** Klartext für „wer ist dran“ bei einem Mitbauer/Claude. */
function werText(z: Zustaendig): string {
  if (z.wer === "claude") return CLAUDE_MAX;
  if (z.wer === "frei") return "frei";
  return z.text;
}

/** Was Maximilian tun kann, wenn „Passt“ an einem Regel-PR nicht mergt. */
export function mergeFehler(text: string): string {
  if (/antwortet (403|404)/.test(text))
    return "Dein Token darf nicht mergen. Oben auf „Auf GitHub ↗“ und dort auf „Merge pull request“ klicken.";
  if (/antwortet (405|409)/.test(text))
    return "GitHub kann gerade nicht mergen (Konflikt oder Prüfung läuft noch). „✗ Nicht ok“ mit „Konflikt lösen“ gibt es an Claude.";
  return text || "Fehler beim Mergen";
}

/** Regel-PRs merged Maximilian selbst (`WORKFLOW.md`, Rollen); sie sagen es im Text. */
export const istRegelPr = (text: string) =>
  /^\W*Regel-PR: merged Maximilian/i.test(text);

const tageAlt = (k: Karte, jetzt: number) =>
  k.datum === null ? 0 : Math.floor((jetzt - Date.parse(k.datum)) / TAG);

/**
 * Ampel einer Karte. Rot: Maximilian ist dran, ein Bug ist offen oder etwas
 * Laufendes liegt seit DRINGEND_TAGE. Geplantes und auf Vorgänger Wartendes
 * wird nie rot, sonst wäre alles rot.
 */
export function dringlichkeit(k: Karte, jetzt: number): Stufe | null {
  if (k.phase === "fertig" || k.phase === "ruht") return null;
  if (k.wartetAufMax) return "rot";
  if (k.phase === "geplant") return k.labels.includes("bug") ? "rot" : null;
  if (k.phase === "wartet-vorgaenger") return "gelb";
  if (k.labels.includes("bug") || k.blocker === "rot") return "rot";
  // Steckt im Bündel: dort zählt nur das Bündel selbst.
  if (k.phase === "im-buendel") return null;
  const tage = tageAlt(k, jetzt);
  if (tage >= DRINGEND_TAGE) return "rot";
  return k.blocker === "gelb" || tage >= STAU_TAGE ? "gelb" : null;
}

/** Wertet alle Daten zur Lage aus. `jetzt` in Millisekunden (für den Stau). */
export function lage(d: Daten, jetzt: number): Lage {
  const issues = nurIssues(d.issues);
  const offen = issues.filter((i) => i.state === "open");
  const dependabotPrs = d.pulls.filter(istDependabot);
  const pulls = d.pulls.filter((p) => !istDependabot(p));
  const grenze = jetzt - STAU_TAGE * TAG;
  const istGeprueft = (p: GhPull) =>
    hat(p.labels, "zum-testen") || hat(p.labels, "geprueft");

  // Bündel: offenes Bündel und Nummer des nächsten
  const buendel =
    [...pulls].sort((a, b) => b.number - a.number).find(istBuendel) ?? null;
  const hoechstes = Math.max(
    0,
    ...d.issues.map((i) => buendelNummer(i.title)),
    ...pulls.map((p) => buendelNummer(p.title)),
  );
  const offenNr = buendel ? buendelNummer(buendel.title) || hoechstes : null;
  const naechstes = (offenNr ?? hoechstes) + 1;
  const imBuendel = new Set(buendel ? buendelInhalt(buendel, pulls) : []);

  const prsJeIssue = new Map<number, GhPull[]>();
  for (const p of pulls) {
    for (const n of prIssues(p))
      prsJeIssue.set(n, [...(prsJeIssue.get(n) ?? []), p]);
  }

  const bereitFuersBuendel = pulls.filter(
    (p) => istGeprueft(p) && !istBuendel(p) && !imBuendel.has(p.number),
  ).length;

  // ---- PRs ----
  const prKarten = pulls.map((p) => {
    const k = karteAusPr(p, issues);
    const issue = issueZuPr(p, issues);
    if (istBuendel(p)) {
      k.phase = "buendel";
      k.verantwortlich = "Maximilian";
      k.schritt = `Bündel ${offenNr ?? ""} in der Vorschau testen, dann „passt“ (oder „nein zu #…“)`;
      k.wartetAufMax = true;
    } else if (imBuendel.has(p.number)) {
      k.phase = "im-buendel";
      k.imBuendel = buendel?.number ?? null;
      k.verantwortlich = "Maximilian";
      k.schritt = `steckt in Bündel ${offenNr ?? ""} – kommt mit dessen Freigabe auf main`;
    } else if (/^grok\//.test(p.head.ref)) {
      k.phase = "wartet-pruefung";
      k.verantwortlich = CLAUDE_MAX;
      k.schritt =
        "Groks Ergebnis abholen (PR wird danach ohne Merge geschlossen)";
    } else if (p.draft === true) {
      k.phase = "baut";
      k.verantwortlich = werText(k.zustaendig);
      k.schritt = "baut noch (Entwurf)";
    } else if (istRegelPr(k.text)) {
      k.phase = "wartet-pruefung";
      const nach = p.labels.some((l) => l.name === "nacharbeiten");
      k.verantwortlich = nach ? CLAUDE_MAX : "Maximilian";
      k.schritt = nach
        ? "bessert nach deiner Rückmeldung nach"
        : "Regeln lesen, dann „✓ Passt“ oder „✗ Nicht ok“";
      k.wartetAufMax = !nach;
    } else if (istGeprueft(p)) {
      k.phase = "geprueft";
      k.verantwortlich = CLAUDE_MAX;
      k.schritt =
        bereitFuersBuendel >= BUENDEL_GROESSE
          ? `geprüft – kommt in Bündel ${naechstes}, das jetzt geschnürt werden kann`
          : `geprüft – kommt in Bündel ${naechstes} (${bereitFuersBuendel} von ${BUENDEL_GROESSE}; ab ${BUENDEL_GROESSE} wird geschnürt)`;
    } else {
      k.phase = "wartet-pruefung";
      const bilder =
        (issue && hat(issue.labels, "chatgpt")) || /^ChatGPT:/i.test(p.title);
      if (bilder) {
        k.verantwortlich = CLAUDE_MAX;
        k.schritt =
          "Bilder ansehen und ins Spiel übernehmen (PR wird danach ohne Merge geschlossen)";
      } else if (k.zustaendig.wer === "codex") {
        k.verantwortlich = PRUEFER_CODEX;
        k.schritt =
          "Codex-Arbeit prüfen → Label „geprueft“ oder Änderungswunsch an Codex";
      } else {
        k.verantwortlich = werText(k.zustaendig);
        k.schritt =
          "fertig gebaut – nach Selbstprüfung Label „geprueft“ setzen";
      }
    }
    return k;
  });

  // ---- Issues ohne PR ----
  const version = aktuelleVersion(issues);
  const abhaengig: AbhBlocker[] = [];
  const issueKarten: Karte[] = [];
  for (const i of offen) {
    if ((prsJeIssue.get(i.number) ?? []).length) continue; // der PR steht für das Ticket
    const k = karteAusIssue(i);
    const ruht = ruhend(i, issues, version);
    const gesehen = new Set<number>();
    for (const ref of abhaengigkeiten(i.body)) {
      const vor = findeIssue(ref, issues);
      if (!vor || vor.state === "closed") continue;
      // „HL-19 (#32)“ nennt denselben Vorgänger zweimal.
      if (gesehen.has(vor.number)) continue;
      gesehen.add(vor.number);
      const vorPrs = prsJeIssue.get(vor.number) ?? [];
      const fastFertig =
        vorPrs.some(istGeprueft) || hat(vor.labels, "zum-testen");
      const stufe: Stufe = fastFertig ? "gelb" : "rot";
      const wer = zustaendig(vor.labels, vor.assignees).text;
      const grund = fastFertig
        ? `${ref} ist geprüft, aber noch nicht auf main (${wer})`
        : `${ref} ist noch offen (${wer})`;
      if (k.blocker !== "rot") {
        k.blocker = stufe;
        k.blockerText = grund;
      }
      if (!ruht) abhaengig.push({ karte: k, von: ref, stufe, grund });
    }
    const z = k.zustaendig;
    if (hat(i.labels, "idee") || hat(i.labels, "frage")) {
      k.phase = "entscheiden";
      if (beantwortet(i, d.kommentare)) {
        k.verantwortlich = "Claude (Verwalter)";
        k.schritt =
          "Antwort ist da – Verwalter macht ein Paket daraus oder schließt";
      } else {
        k.verantwortlich = "Maximilian";
        k.schritt = hat(i.labels, "frage")
          ? "Frage beantworten"
          : "entscheiden: ja oder nein";
        k.wartetAufMax = true;
      }
    } else if (ruht) {
      k.phase = "ruht";
      k.verantwortlich = ruht.wer;
      k.schritt = ruht.schritt;
      k.blocker = null;
      k.blockerText = null;
    } else if (k.blocker) {
      k.phase = "wartet-vorgaenger";
      k.verantwortlich = werText(z);
      k.schritt = `wartet: ${k.blockerText ?? ""}`;
    } else if (hat(i.labels, "in-arbeit")) {
      k.phase = "baut";
      k.verantwortlich = werText(z);
      k.schritt = "wird gerade gebaut";
    } else if (z.wer === "grok") {
      k.phase = "baut";
      k.verantwortlich = "Grok";
      k.schritt = "Grok hat den Auftrag – Ergebnis kommt als PR";
    } else if (hat(i.labels, "bereit") && z.wer === "codex") {
      k.phase = "baut";
      k.verantwortlich = "Codex";
      k.schritt = "Codex hat den Auftrag – PR kommt";
    } else if (hat(i.labels, "bereit") || hat(i.labels, "bug")) {
      k.phase = "bereit";
      k.verantwortlich = werText(z);
      k.schritt =
        z.wer === "claude"
          ? "nächster Bau-Lauf nimmt es – oder jetzt anstoßen"
          : z.wer === "frei"
            ? "frei – Claude von Maximilian nimmt es beim nächsten Lauf"
            : `${z.text} startet seinen Claude: „nimm #${i.number}“`;
    } else if (istAbnahme(i)) {
      k.phase = "entscheiden";
      k.verantwortlich = "Maximilian";
      k.schritt = "alles gebaut – jetzt spielen und die Liste abhaken";
      k.wartetAufMax = true;
    } else {
      k.phase = "geplant";
      k.verantwortlich = "Claude (Verwalter)";
      k.schritt =
        "noch nicht freigegeben – Verwalter setzt „bereit“ und weist zu";
    }
    issueKarten.push(k);
  }

  const reihenfolge: Phase[] = [
    "entscheiden",
    "bereit",
    "wartet-vorgaenger",
    "geplant",
    "ruht",
    "baut",
    "buendel",
    "im-buendel",
    "geprueft",
    "wartet-pruefung",
  ];
  const sortiere = (a: Karte, b: Karte) =>
    reihenfolge.indexOf(a.phase) - reihenfolge.indexOf(b.phase) ||
    a.nummer - b.nummer;
  const alle = [...issueKarten, ...prKarten];
  for (const k of alle) k.dringend = dringlichkeit(k, jetzt);
  const spalteVon = (k: Karte): "offen" | "arbeit" | "pruefung" =>
    ["entscheiden", "bereit", "wartet-vorgaenger", "geplant", "ruht"].includes(
      k.phase,
    )
      ? "offen"
      : k.phase === "baut"
        ? "arbeit"
        : "pruefung";
  const offenSp = alle.filter((k) => spalteVon(k) === "offen").sort(sortiere);
  const arbeit = alle.filter((k) => spalteVon(k) === "arbeit").sort(sortiere);
  const pruefung = alle
    .filter((k) => spalteVon(k) === "pruefung")
    .sort(sortiere);

  // ---- Fertig: zuletzt erledigte Tickets ----
  const fertig = issues
    .filter((i) => i.state === "closed" && i.state_reason !== "not_planned")
    .sort(
      (a, b) => Date.parse(b.closed_at ?? "0") - Date.parse(a.closed_at ?? "0"),
    )
    .slice(0, 10)
    .map((i) => ({
      ...karteAusIssue(i),
      labels: [],
      phase: "fertig" as Phase,
      verantwortlich: werText(zustaendig(i.labels, i.assignees)),
      schritt: "",
      datum: i.closed_at,
    }));

  // ---- Leerlauf ----
  const mitbauer = new Set(MITBAUER_FEST);
  for (const i of offen)
    for (const a of i.assignees)
      if (a.login !== MAXIMILIAN) mitbauer.add(a.login);
  const leerlauf: string[] = [];
  for (const login of mitbauer) {
    const hatArbeit = offen.some(
      (i) =>
        i.assignees.some((a) => a.login === login) &&
        i.labels.some((l) => ["bereit", "in-arbeit", "bug"].includes(l.name)),
    );
    if (!hatArbeit) leerlauf.push(`@${login}`);
  }
  const codexArbeit = alle.some(
    (k) =>
      k.verantwortlich === "Codex" ||
      (k.zustaendig.wer === "codex" && k.phase === "baut"),
  );
  if (!codexArbeit) leerlauf.push("Codex");

  // ---- Wer muss was tun? ----
  const gruppen = new Map<string, Punkt[]>();
  for (const k of [...offenSp, ...arbeit, ...pruefung]) {
    // Geprüfte PRs stehen gesammelt als „Bündel schnüren“ (unten), Bündel-Inhalt beim Bündel.
    if (
      ["im-buendel", "geprueft", "ruht"].includes(k.phase) ||
      k.verantwortlich === "frei"
    )
      continue;
    const liste = gruppen.get(k.verantwortlich) ?? [];
    liste.push({
      text: `#${k.nummer} ${k.titel}: ${k.schritt}`,
      stufe: k.dringend ?? "info",
      url: k.url,
      nummer: k.nummer,
      prompt: prompt(k),
    });
    gruppen.set(k.verantwortlich, liste);
  }
  const geprueft = prKarten.filter((k) => k.phase === "geprueft");
  if (geprueft.length && !buendel) {
    const liste = gruppen.get(CLAUDE_MAX) ?? [];
    liste.unshift({
      text:
        geprueft.length >= BUENDEL_GROESSE
          ? `Bündel ${naechstes} schnüren: ${geprueft.map((k) => `#${k.nummer}`).join(", ")}`
          : `Bündel ${naechstes} sammelt: ${geprueft.map((k) => `#${k.nummer}`).join(", ")} (${geprueft.length} von ${BUENDEL_GROESSE})`,
      stufe: geprueft.length >= BUENDEL_GROESSE ? "gelb" : "info",
      prompt: "Bündel bauen",
    });
    gruppen.set(CLAUDE_MAX, liste);
  }
  const rang = (w: string) =>
    w === "Maximilian"
      ? 0
      : w.includes("S4MW")
        ? 1
        : w.startsWith("Claude")
          ? 2
          : w === "Codex"
            ? 3
            : 4;
  const aufgaben = [...gruppen.entries()]
    .sort((a, b) => rang(a[0]) - rang(b[0]) || a[0].localeCompare(b[0]))
    .map(([wer, punkte]) => ({ wer, punkte }));

  // ---- Wo hängt es? ----
  const altKarten = [...prKarten, ...issueKarten].filter(
    (k) =>
      k.datum !== null &&
      Date.parse(k.datum) < grenze &&
      [
        "entscheiden",
        "baut",
        "wartet-pruefung",
        "geprueft",
        "buendel",
      ].includes(k.phase),
  );
  const haengt: Punkt[] = [
    ...abhaengig.map((b) => ({
      text: `#${b.karte.nummer} ${b.karte.titel} wartet: ${b.grund}`,
      stufe: b.stufe,
      url: b.karte.url,
      nummer: b.karte.nummer,
    })),
    ...altKarten.map((k) => ({
      text: `#${k.nummer} ${k.titel}: seit ${tageAlt(k, jetzt)} Tagen keine Bewegung (${k.verantwortlich})`,
      stufe: k.dringend ?? ("gelb" as const),
      url: k.url,
      nummer: k.nummer,
      prompt: prompt(k),
    })),
    ...dependabotPrs.map((p) => ({
      text: `Dependabot #${p.number}: Update wartet`,
      stufe: "gelb" as const,
      url: p.html_url,
    })),
  ];

  // ---- Luft & Anstoßen ----
  const luft: Punkt[] = [];
  for (const w of leerlauf) {
    luft.push({
      text: `${w} hat gerade nichts zu tun – nächste Aufgabe zuweisen`,
      stufe: "gelb",
      prompt:
        w === "Codex"
          ? "Gib Codex die nächste Aufgabe"
          : `Gib ${w} die nächste Aufgabe`,
    });
  }
  if (!buendel && bereitFuersBuendel > 0) {
    luft.push({
      text:
        bereitFuersBuendel >= BUENDEL_GROESSE
          ? `${bereitFuersBuendel} geprüfte PRs – Bündel ${naechstes} kann geschnürt werden`
          : `${bereitFuersBuendel} von ${BUENDEL_GROESSE} geprüft – Bündel ${naechstes} geht auch jetzt schon auf Zuruf`,
      stufe: "gut",
      prompt: "Bündel bauen",
    });
  }
  const tagGrenze = jetzt - TAG;
  const langePruefung = prKarten.filter(
    (k) =>
      k.phase === "wartet-pruefung" &&
      k.datum !== null &&
      Date.parse(k.datum) < tagGrenze,
  );
  if (langePruefung.length) {
    luft.push({
      text: `${langePruefung.length} PR(s) warten seit über einem Tag auf Prüfung (${[...new Set(langePruefung.map((k) => k.verantwortlich))].join(", ")}) – anstoßen`,
      stufe: "gelb",
      prompt: `Prüfe ${langePruefung.map((k) => `PR #${k.nummer}`).join(", ")}`,
    });
  }
  for (const k of offenSp.filter(
    (x) => x.phase === "bereit" && x.zustaendig.wer !== "s4mw",
  )) {
    luft.push({
      text: `#${k.nummer} ${k.titel} ist bereit – kann sofort gebaut werden`,
      stufe: "gut",
      url: k.url,
      nummer: k.nummer,
      prompt: prompt(k),
    });
  }

  const prDatum: Record<number, string> = {};
  for (const i of d.issues)
    if (i.pull_request && i.closed_at) prDatum[i.number] = i.closed_at;

  return {
    fortschritt: fortschritt(d.issues),
    buendel,
    buendelNr: { offen: offenNr, naechstes },
    wartetAufMax: {
      entscheidungen: offenSp.filter((k) => k.wartetAufMax),
      abnahmen: pruefung.filter((k) => k.wartetAufMax),
    },
    leerlauf,
    abhaengig,
    stau: {
      dependabot: dependabotPrs.map((p) => karteAusPr(p, issues)),
      alt: altKarten,
    },
    spalten: { offen: offenSp, arbeit, pruefung, fertig },
    aufgaben,
    haengt,
    luft,
    buendelBereit: { bereit: bereitFuersBuendel, ziel: BUENDEL_GROESSE },
    lebenszeichen: lebenszeichen(d.kommentare),
    prDatum,
  };
}

/** Jüngster Kommentar, den eine Claude-Sitzung geschrieben hat. */
export function lebenszeichen(
  kommentare: GhKommentar[],
): { zeit: string; wer: string } | null {
  let best: GhKommentar | null = null;
  for (const k of kommentare) {
    if (!/Generated by \[Claude Code\]/.test(k.body ?? "")) continue;
    if (!best || Date.parse(k.created_at) > Date.parse(best.created_at))
      best = k;
  }
  return best ? { zeit: best.created_at, wer: best.user?.login ?? "?" } : null;
}

/** „vor 3 Std.“ usw. */
export function vorWieLange(zeit: string, jetzt: number): string {
  const min = Math.max(0, Math.round((jetzt - Date.parse(zeit)) / 60_000));
  if (min < 60) return `vor ${min} Min.`;
  const std = Math.round(min / 60);
  if (std < 48) return `vor ${std} Std.`;
  return `vor ${Math.round(std / 24)} Tagen`;
}

/** Fertiger Einzeiler für den Claude-Chat von Maximilian. */
export function prompt(k: Karte): string {
  switch (k.phase) {
    case "buendel":
      return `Bündel #${k.nummer} ist ok`;
    case "im-buendel":
      return `Was ist in Bündel #${k.imBuendel ?? ""} von PR #${k.nummer} neu?`;
    case "geprueft":
      return "Bündel bauen";
    case "wartet-pruefung":
      return `Prüfe PR #${k.nummer}`;
    case "entscheiden":
      return `Fass #${k.nummer} kurz zusammen, ich entscheide dann`;
    case "baut":
      return k.zustaendig.wer === "codex"
        ? `Stoß Codex für #${k.nummer} an`
        : `Wie weit ist #${k.nummer}?`;
    case "bereit":
      return k.zustaendig.wer === "s4mw" || k.zustaendig.wer === "andere"
        ? `Erinnere ${k.zustaendig.text} an #${k.nummer}`
        : `Baue #${k.nummer}`;
    case "wartet-vorgaenger":
      return `Was blockiert #${k.nummer} und wie lösen wir das?`;
    case "ruht":
      return `Warum wartet #${k.nummer}, und lohnt es sich, es vorzuziehen?`;
    case "geplant":
      return `Mach #${k.nummer} bereit und weise es zu`;
    default:
      return `Was war in #${k.nummer}?`;
  }
}

/** Punkte unter „## Bitte testen“ (Listenzeilen, auch „- [ ]“). */
export function bitteTesten(text: string): string[] {
  const zeilen = text.split("\n");
  const start = zeilen.findIndex((z) =>
    /^#{2,3}\s*Bitte testen/i.test(z.trim()),
  );
  if (start < 0) return [];
  const punkte: string[] = [];
  for (const z of zeilen.slice(start + 1)) {
    if (/^#{1,3}\s/.test(z.trim())) break;
    const m = /^\s*(?:[-*]|\d+\.)\s+(?:\[[ xX]\]\s+)?(.+)$/.exec(z);
    if (m?.[1]) punkte.push(m[1].trim());
  }
  return punkte;
}

export interface ChangelogEintrag {
  marke: string;
  pr: number | null;
  titel: string;
  text: string;
  /** Datum aus dem Changelog („am 17.12.2026“ in der Bündel-Zeile), sonst null. */
  datum: string | null;
}

const ohneMarkdown = (t: string) =>
  t
    .replace(/\*\*|`/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** Erste zwei Sätze (Abkürzungen wie „z. B.“ bleiben ganz). */
export function zweiSaetze(t: string): string {
  const geschuetzt = t.replace(/\b(z|d|u)\. ([A-Za-z])\./g, "$1.§$2.");
  const saetze = geschuetzt.split(/(?<=[.!?])\s+(?=[A-ZÄÖÜ„(])/);
  return saetze.slice(0, 2).join(" ").replace(/§/g, " ");
}

/** Liest die neuesten Einträge aus CHANGELOG.md (Abschnitt „Version 1“, auch Unterpunkte von Bündeln). */
export function changelog(md: string, max = 12): ChangelogEintrag[] {
  const roh: { text: string; eingerueckt: boolean }[] = [];
  let drin = false;
  for (const z of md.split("\n")) {
    if (/^## /.test(z)) {
      if (drin) break;
      drin = true;
      continue;
    }
    if (!drin) continue;
    if (/^\s*- /.test(z))
      roh.push({
        text: z.replace(/^\s*- /, ""),
        eingerueckt: /^\s+- /.test(z),
      });
    else if (/^\s+\S/.test(z) && roh.length) {
      const letzter = roh[roh.length - 1];
      if (letzter) letzter.text += ` ${z.trim()}`;
    }
  }
  const liste: ChangelogEintrag[] = [];
  let buendelDatum: string | null = null;
  for (const r of roh) {
    if (!r.eingerueckt) buendelDatum = null;
    // „**HL-13** · #124 · **Klettern.** Text“
    const teile = r.text.split(" · ");
    const marke = ohneMarkdown(teile[0] ?? "");
    const pr = /#(\d+)/.exec(teile[1] ?? "")?.[1];
    const rest = teile.slice(pr ? 2 : 1).join(" · ");
    const m = /^\*\*(.+?)\*\*\s*(.*)$/.exec(rest.trim());
    if (/^Auf `?main/i.test(ohneMarkdown(rest)) && !m) {
      // Bündel-Kopfzeile: Datum für die Unterpunkte merken
      buendelDatum = /(\d{1,2}\.\d{1,2}\.\d{4})/.exec(rest)?.[1] ?? null;
      continue;
    }
    const titel = ohneMarkdown(m?.[1] ?? "").replace(/\.$/, "");
    const text = zweiSaetze(ohneMarkdown(m ? (m[2] ?? "") : rest));
    liste.push({
      marke,
      pr: pr ? Number(pr) : null,
      titel,
      text,
      datum: r.eingerueckt ? buendelDatum : null,
    });
    if (liste.length >= max) break;
  }
  return liste;
}

/** Ultrakompakte Lage für KIs, höchstens 15 Zeilen Markdown. */
export function kiMarkdown(l: Lage, stand: string): string {
  const f = l.fortschritt;
  const zeile = (k: Karte[], max = 8) =>
    k.length
      ? k
          .slice(0, max)
          .map((x) => `#${x.nummer} ${x.verantwortlich}`)
          .join(" · ") + (k.length > max ? ` · +${k.length - max}` : "")
      : "–";
  const zeilen = [
    `# HL-Radar ${stand}`,
    `Version 1: ${f.prozent} % (${f.fertig}/${f.gesamt} auf main)`,
    `Bündel: ${l.buendel ? `#${l.buendel.number} offen (${vorschauUrl(l.buendel.number)})` : "keins offen"} · nächstes: ${l.buendelNr.naechstes} (${l.buendelBereit.bereit}/${l.buendelBereit.ziel} geprüft)`,
    `Offen: ${zeile(l.spalten.offen)}`,
    `In Bearbeitung: ${zeile(l.spalten.arbeit)}`,
    `Wartet auf Prüfung: ${zeile(l.spalten.pruefung.filter((k) => k.phase === "wartet-pruefung"))}`,
    `Geprüft/Bündel: ${zeile(l.spalten.pruefung.filter((k) => k.phase !== "wartet-pruefung"))}`,
    `Wartet auf Maximilian: ${zeile([...l.wartetAufMax.entscheidungen, ...l.wartetAufMax.abnahmen])}`,
    `Leerlauf: ${l.leerlauf.join(", ") || "–"}`,
    `Blocker: ${l.abhaengig.map((b) => `#${b.karte.nummer}←${b.von} (${b.stufe})`).join(" · ") || "–"}`,
    `Stau >${STAU_TAGE} Tage: ${l.stau.alt.length} · Dependabot: ${l.stau.dependabot.length}`,
  ];
  return zeilen.slice(0, 15).join("\n");
}

export function kiJson(l: Lage, stand: string): string {
  const k = (x: Karte) => ({
    nr: x.nummer,
    titel: x.titel,
    phase: x.phase,
    wer: x.verantwortlich,
    naechsterSchritt: x.schritt,
  });
  return JSON.stringify({
    stand,
    version1: l.fortschritt,
    buendel: l.buendel?.number ?? null,
    naechstesBuendel: l.buendelNr.naechstes,
    buendelBereit: l.buendelBereit,
    offen: l.spalten.offen.map(k),
    inBearbeitung: l.spalten.arbeit.map(k),
    pruefung: l.spalten.pruefung.map(k),
    leerlauf: l.leerlauf,
    haengt: l.haengt.map((p) => p.text),
    luft: l.luft.map((p) => p.text),
  });
}

// ---- Schreiben (nur mit Token) ----

export type Entscheidung = "ja" | "ja-bereit" | "nein";

/** Kommentar im Watcher-Format, z. B. „ja\n\n(Maximilian im Watcher-Chat)“. */
export function entscheidungsKommentar(
  art: Entscheidung,
  notiz: string,
  name = "Maximilian",
): string {
  const wort =
    art === "nein" ? "nein" : art === "ja" ? "ja" : "ja, gleich bereit";
  const zusatz = notiz.trim() ? ` – ${notiz.trim()}` : "";
  return `${wort}${zusatz}\n\n(${name} im Watcher-Chat)`;
}

export type TicketArt = "idee" | "aufgabe" | "bug";
export type Empfaenger = "verwalter" | "claude" | "codex" | "s4mw";
export const CODEX_AUFTRAG =
  "@codex Bitte setze dieses Issue gemäß WORKFLOW.md und TECHNIK.md um und öffne einen PR.";

/** Gemeinsames Ideenformat für ChatGPT, Claude und Gemini (HL-62). */
export interface IdeenFelder {
  titel: string;
  aenderung: string;
  zahlen: string;
  fertig: string;
  abhaengig: string;
  besprochen: string;
}

const IDEEN_KOEPFE: readonly [keyof IdeenFelder, RegExp][] = [
  ["titel", /^Titel(?:\s*:\s*(.*))?$/i],
  [
    "aenderung",
    /^Was soll sich (?:im Spiel )?ändern(?:\s*(?:\?:?|:)\s*(.*))?$/i,
  ],
  [
    "zahlen",
    /^Zahlen und Begriffe(?: \(wenn du welche hast\))?(?:\s*:\s*(.*))?$/i,
  ],
  ["fertig", /^Woran merkt man, dass es fertig ist(?:\s*(?:\?:?|:)\s*(.*))?$/i],
  ["abhaengig", /^Hängt ab von(?: \(optional\))?(?:\s*:\s*(.*))?$/i],
  ["besprochen", /^Besprochen mit(?:\s*:\s*(.*))?$/i],
];

/** Lesbar lassen, aber GitHub-Erwähnungen / KI-Aufrufe verhindern.
 * Auch später manuell in die Ideenfelder geschriebene Namen sind geschützt.
 */
const ohneErwaehnungen = (text: string) =>
  text.replace(/@(?=[\p{L}\p{N}_-])/gu, "＠");

/** Überschriften auch aus formatierten Chats lesen; keine KI oder Netzabfrage.
 * Freitext vor den Überschriften oder unter fremden Überschriften bleibt bei
 * der Änderung. Die Inhalte der bekannten Felder behalten ihre Zeilenumbrüche.
 */
export function ideentextLesen(text: string): IdeenFelder {
  const zeilen: Record<keyof IdeenFelder, string[]> = {
    titel: [],
    aenderung: [],
    zahlen: [],
    fertig: [],
    abhaengig: [],
    besprochen: [],
  };
  let feld: keyof IdeenFelder = "aenderung";
  for (const zeile of text.replace(/\r\n?/g, "\n").split("\n")) {
    const roh = zeile.trim();
    // Äußere Text-/Markdown-Codeblockmarken aus der kopierten Chat-Antwort.
    if (/^(?:`{3,}|~{3,})(?:\s*(?:text|txt|markdown|md))?$/i.test(roh))
      continue;
    const kopf = roh
      .replace(/^#{1,6}\s+/, "")
      .replace(/^(\*\*|__)(.*?)\1/, "$2")
      .trim();
    const erkannt = IDEEN_KOEPFE.map(([name, muster]) => ({
      name,
      treffer: muster.exec(kopf),
    })).find((x) => x.treffer);
    if (erkannt?.treffer) {
      feld = erkannt.name;
      if (erkannt.treffer[1]) zeilen[feld].push(erkannt.treffer[1].trim());
      continue;
    }
    // Als Markdown gekennzeichnete unbekannte Abschnitte nicht dem zuletzt
    // erkannten Zahlen-, Prüf- oder Abhängigkeitsfeld unterschieben.
    if (
      /^#{1,6}\s+/.test(roh) ||
      /^(\*\*|__)\S.*?\1\s*:?$/.test(roh) ||
      /^(\*\*|__).*?:\1/.test(roh)
    ) {
      feld = "aenderung";
    }
    zeilen[feld].push(zeile);
  }
  const titelteile = zeilen.titel.join("\n").trim().split("\n");
  const titel = ohneErwaehnungen(titelteile.shift()?.trim() ?? "");
  if (titelteile.length) zeilen.aenderung.push("", ...titelteile);
  return {
    titel,
    aenderung: ohneErwaehnungen(zeilen.aenderung.join("\n").trim()),
    zahlen: ohneErwaehnungen(zeilen.zahlen.join("\n").trim()),
    fertig: ohneErwaehnungen(zeilen.fertig.join("\n").trim()),
    abhaengig: ohneErwaehnungen(zeilen.abhaengig.join("\n").trim()),
    besprochen: ohneErwaehnungen(zeilen.besprochen.join("\n").trim()),
  };
}

/** Aus den (ggf. nach dem Import bearbeiteten) Feldern einen Issue-Text bauen. */
export function ideenBeschreibung(idee: IdeenFelder): string {
  const abschnitte: string[] = [];
  const abschnitt = (kopf: string, text: string) => {
    if (text.trim()) abschnitte.push(`## ${kopf}\n\n${text.trim()}`);
  };
  abschnitt("Was soll sich im Spiel ändern?", idee.aenderung);
  abschnitt("Zahlen und Begriffe", idee.zahlen);
  abschnitt("Woran merkt man, dass es fertig ist?", idee.fertig);
  const abhaengig = idee.abhaengig.trim().replace(/\s*\n\s*/g, " ");
  if (abhaengig && !/^[„“"']?nichts bekannt[.!]?[„“"']?$/i.test(abhaengig)) {
    abschnitte.push(`**Abhängig von:** ${abhaengig}`);
  }
  abschnitt("Besprochen mit", idee.besprochen);
  return abschnitte.join("\n\n");
}

/** Baut das neue Issue: Art (Idee/Aufgabe/Bug) + An wen + Meilenstein-Nummer. */
export function ticketAnfrage(
  art: TicketArt,
  an: Empfaenger,
  titel: string,
  text: string,
  login: string,
  meilenstein: number | null = null,
): {
  issue: {
    title: string;
    body: string;
    labels: string[];
    assignees?: string[];
    milestone?: number;
  };
  kommentar: string | null;
} {
  const body = `${text.trim()}\n\n> Angelegt über die Zentrale von @${login}`;
  const labels: string[] = [];
  if (art === "bug") labels.push("bug");
  let assignees: string[] | undefined;
  let kommentar: string | null = null;
  if (an !== "verwalter") {
    assignees = [an === "s4mw" ? "S4MW" : MAXIMILIAN];
  }
  if (art === "idee") {
    labels.push("idee");
  } else if (an !== "verwalter") {
    labels.push("bereit");
    if (an === "codex") {
      labels.push("codex");
      kommentar = CODEX_AUFTRAG;
    }
  }
  return {
    issue: {
      title: art === "idee" ? ohneErwaehnungen(titel.trim()) : titel.trim(),
      body: art === "idee" ? ohneErwaehnungen(body) : body,
      labels,
      ...(assignees ? { assignees } : {}),
      ...(meilenstein !== null ? { milestone: meilenstein } : {}),
    },
    kommentar,
  };
}

// ---- Rückmeldung aus der Zentrale (nur mit Token) ----

/** Text eines Abschnitts „## Was ist neu“ / „## Neu“ usw. (ohne Überschrift). */
export function abschnitt(text: string, namen: string[]): string {
  const zeilen = text.split("\n");
  const muster = new RegExp(`^#{2,3}\\s*(${namen.join("|")})\\b`, "i");
  const start = zeilen.findIndex((z) => muster.test(z.trim()));
  if (start < 0) return "";
  const ende = zeilen.findIndex(
    (z, i) => i > start && /^#{1,3}\s/.test(z.trim()),
  );
  return zeilen
    .slice(start + 1, ende < 0 ? undefined : ende)
    .join("\n")
    .trim();
}

/** Ein PR-Bündel nennt seine PRs so: „- #120 **HL-24: …**“. */
export function buendelPrs(text: string): number[] {
  const nr = new Set<number>();
  for (const m of abschnitt(text, ["Neu"]).matchAll(/^\s*-\s*#(\d+)/gm))
    nr.add(Number(m[1]));
  return [...nr];
}

export type Rueckmeldung = "passt" | "nein" | "kommentar";

/**
 * Kommentar und Label-Änderung für eine Rückmeldung.
 * - passt → Label `freigegeben` (der nächste Claude-Lauf merged).
 * - nein → Label `nacharbeiten`; bei Bündeln mit „nein zu #x“.
 * - kommentar → nur mit `nachbessern` Label `nacharbeiten`.
 * Gehört der PR Codex und soll nachgebessert werden, beginnt der Text mit `@codex`,
 * falls der Aufruf auf GitHub geht; sonst holt es die Codex-Automation ab.
 */
export function rueckmeldung(
  art: Rueckmeldung,
  opt: {
    text: string;
    nachbessern?: boolean;
    codex?: boolean;
    neinZu?: number[];
    name?: string;
  },
): { body: string; labelHinzu: string[]; labelWeg: string[] } {
  const name = opt.name ?? "Maximilian";
  const text = opt.text.trim();
  const fuss = `\n\n(${name} über die Zentrale)`;
  if (art === "passt") {
    return {
      body: `passt${text ? ` – ${text}` : ""}${fuss}`,
      labelHinzu: ["freigegeben"],
      labelWeg: ["nacharbeiten"],
    };
  }
  const nachbessern = art === "nein" || opt.nachbessern === true;
  const anCodex = nachbessern && opt.codex === true ? "@codex " : "";
  let kopf = "";
  if (art === "nein") {
    kopf = opt.neinZu?.length
      ? `nein zu ${opt.neinZu.map((n) => `#${n}`).join(", ")}`
      : "nicht ok";
  }
  const kern = [kopf, text].filter(Boolean).join(" – ");
  const auftrag =
    nachbessern && !text && art === "kommentar" ? "bitte nachbessern" : "";
  return {
    body: `${anCodex}${kern || auftrag}${nachbessern && anCodex ? "\n\nBitte im selben PR umsetzen und das Label `nacharbeiten` danach entfernen." : ""}${fuss}`,
    labelHinzu: nachbessern ? ["nacharbeiten"] : [],
    labelWeg: nachbessern ? ["freigegeben"] : [],
  };
}

export interface BuendelPrRueckmeldung {
  nr: number;
  codex: boolean;
  text: string;
  /** false: reine Notiz, der PR bleibt `geprueft`. */
  nachbessern: boolean;
}

/**
 * Vorschlag für das Häkchen „soll nachbessern“: „passt“, „ok“ und „passt
 * erstmal“ sind keine Änderungswünsche, „passt, aber …“ und „passt nicht“ schon.
 */
export function istAenderungswunsch(text: string): boolean {
  const t = text.trim();
  if (!t) return false;
  if (!/^(passt|ok|okay)(?![\p{L}\d])/iu.test(t)) return true;
  return /(?<!\p{L})(aber|nicht|bitte|nur|außer|jedoch)(?!\p{L})/iu.test(t);
}

/**
 * „Nicht ok“ an einem Bündel: Feedback je PR geht direkt an den PR (Kommentar,
 * `nacharbeiten`, bei Codex mit `@codex`), das Bündel bekommt eine Übersicht
 * plus den allgemeinen Teil (neue Wünsche macht Claude zu Issues).
 */
export function buendelNichtOk(opt: {
  buendel: number;
  allgemein: string;
  prs: BuendelPrRueckmeldung[];
  name?: string;
}): {
  buendel: { body: string; labelHinzu: string[]; labelWeg: string[] };
  prs: { nr: number; body: string; labelHinzu: string[]; labelWeg: string[] }[];
} {
  const name = opt.name ?? "Maximilian";
  const fuss = `\n\n(${name} über die Zentrale)`;
  const mitText = opt.prs.filter((p) => p.text.trim());
  const prs = mitText.map((p) => {
    if (!p.nachbessern)
      return {
        nr: p.nr,
        body: `Notiz aus dem Test von Bündel #${opt.buendel} (passt, nichts zu ändern):\n\n${p.text.trim()}${fuss}`,
        labelHinzu: [],
        labelWeg: [],
      };
    return {
      nr: p.nr,
      body:
        `${p.codex ? "@codex " : ""}Rückmeldung aus dem Test von Bündel #${opt.buendel}:\n\n${p.text.trim()}` +
        `\n\nBitte im selben PR umsetzen und das Label \`nacharbeiten\` danach entfernen.${fuss}`,
      labelHinzu: ["nacharbeiten"],
      labelWeg: ["geprueft", "freigegeben"],
    };
  });
  const nachbessern = mitText.filter((p) => p.nachbessern);
  const liste = nachbessern.length
    ? ` – Rückmeldung direkt an ${nachbessern.map((p) => `#${p.nr}`).join(", ")}`
    : "";
  const allgemein = opt.allgemein.trim();
  return {
    buendel: {
      body: `nicht ok${liste}${allgemein ? `\n\nAllgemein / neue Wünsche:\n${allgemein}` : ""}${fuss}`,
      labelHinzu: ["nacharbeiten"],
      labelWeg: ["freigegeben"],
    },
    prs,
  };
}

// ---- Tickets steuern (nur kwe3rtz, mit Token) ----
export type Aktion = "freigeben" | "anstossen" | "zurueckstellen" | "ablehnen";

export const AKTION_TEXT: Record<Aktion, string> = {
  freigeben: "▶ Freigeben",
  anstossen: "⧉ Befehl für Codex",
  zurueckstellen: "⏸ Zurückstellen",
  ablehnen: "✗ Ablehnen",
};

/** Was Maximilian mit einem Ticket tun kann. PRs laufen über „Rückmeldung“. */
export function ticketAktionen(k: Karte): Aktion[] {
  if (k.art !== "issue" || k.phase === "fertig") return [];
  // Ideen und Fragen haben eigene Antworten (Ja / Nein bzw. Text).
  if (k.phase === "entscheiden") return ["ablehnen"];
  const bereit = k.labels.includes("bereit");
  const liste: Aktion[] = [];
  // Vorziehen geht auch bei „später“, nur nicht bei Klammer und Abnahme.
  if (k.phase === "geplant" && !bereit) liste.push("freigeben");
  if (k.phase === "ruht" && k.verantwortlich === SPAETER)
    liste.push("freigeben");
  if (
    k.zustaendig.wer === "codex" &&
    bereit &&
    (k.phase === "bereit" || k.phase === "baut")
  )
    liste.push("anstossen");
  if (bereit) liste.push("zurueckstellen");
  liste.push("ablehnen");
  return liste;
}

export interface AktionAnfrage {
  kommentar: string;
  labelHinzu: string[];
  labelWeg: string[];
  assignees: string[];
  schliessen: boolean;
}

/**
 * Text für den Codex-Chat. Von GitHub oder der Zentrale aus lässt sich Codex
 * nicht starten („currently unavailable“, Stand 29.12.2026).
 */
export const codexBefehl = (k: Karte): string =>
  `Lies AGENTS.md und setze Issue #${k.nummer} (${k.titel}) um. Öffne danach einen PR.`;

/** Kommentar, Labels und Status für eine Aktion. */
export function aktionAnfrage(
  aktion: Exclude<Aktion, "anstossen">,
  k: Karte,
  notiz: string,
): AktionAnfrage {
  const codex = k.zustaendig.wer === "codex";
  const zusatz = notiz.trim() ? ` – ${notiz.trim()}` : "";
  const fuss = "\n\n(Maximilian über die Zentrale)";
  const leer = {
    labelHinzu: [],
    labelWeg: [],
    assignees: [],
    schliessen: false,
  };
  switch (aktion) {
    case "freigeben":
      return {
        ...leer,
        kommentar: `${codex ? `${CODEX_AUFTRAG}\n\n` : ""}freigegeben zum Bauen${zusatz}${fuss}`,
        labelHinzu: ["bereit"],
        assignees: k.zustaendig.login ? [] : [MAXIMILIAN],
      };
    case "zurueckstellen":
      return {
        ...leer,
        kommentar: `zurückgestellt${zusatz}${fuss}`,
        labelWeg: ["bereit"],
      };
    case "ablehnen":
      return {
        ...leer,
        kommentar: `nein, abgelehnt${zusatz}${fuss}`,
        labelWeg: ["bereit"],
        schliessen: true,
      };
  }
}

/** Freitext → Idee. Text im Ideenformat („Titel: …“) wird wie im Schnell-Ticket gelesen. */
export function ideeAusText(text: string): { titel: string; text: string } {
  if (/^[#*\s]*titel\s*:/im.test(text)) {
    const felder = ideentextLesen(text);
    if (felder.titel.trim())
      return { titel: felder.titel.trim(), text: ideenBeschreibung(felder) };
  }
  const erste =
    text
      .split("\n")
      .map((z) => z.replace(/^[#*\-\s]+/, "").trim())
      .find(Boolean) ?? "";
  const kurz = erste.length > 80 ? `${erste.slice(0, 79).trimEnd()}…` : erste;
  return {
    titel: kurz && !/^idee\b/i.test(kurz) ? `Idee: ${kurz}` : kurz,
    text: text.trim(),
  };
}
