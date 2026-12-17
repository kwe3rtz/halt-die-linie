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

export type Wer = "claude" | "codex" | "s4mw" | "andere" | "frei";
export interface Zustaendig {
  wer: Wer;
  text: string;
  login: string | null;
}
export type Stufe = "rot" | "gelb";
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
}
export interface AbhBlocker {
  karte: Karte;
  von: string;
  stufe: Stufe;
  grund: string;
}
export interface Lage {
  fortschritt: { fertig: number; gesamt: number; prozent: number };
  buendel: GhPull | null;
  wartetAufMax: { entscheidungen: Karte[]; abnahmen: Karte[] };
  leerlauf: string[];
  abhaengig: AbhBlocker[];
  stau: { dependabot: Karte[]; alt: Karte[] };
  spalten: {
    entscheidung: Karte[];
    arbeit: Karte[];
    pruefung: Karte[];
    fertig: Karte[];
  };
  buendelBereit: { bereit: number; ziel: number };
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
  /^buendel/i.test(pr.head.ref) || /^Bündel\b/i.test(pr.title);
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
      /\(Maximilian im /.test(b)
    );
  });
}

function karteAusIssue(i: GhIssue): Karte {
  return {
    nummer: i.number,
    titel: i.title,
    url: i.html_url,
    art: "issue",
    labels: namen(i.labels),
    zustaendig: zustaendig(i.labels, i.assignees),
    vorschau: null,
    imBuendel: null,
    blocker: null,
    blockerText: null,
    wartetAufMax: false,
  };
}

function karteAusPr(p: GhPull, issues: GhIssue[]): Karte {
  // Zuständig wie beim geschlossenen Issue; sonst Autor des PRs.
  const issue = prIssues(p)
    .map((n) => issues.find((i) => i.number === n))
    .find((i) => i);
  const z = issue
    ? zustaendig(issue.labels, issue.assignees)
    : /^codex\//.test(p.head.ref)
      ? zustaendig([{ name: "codex" }], [])
      : zustaendig(p.labels, p.user ? [p.user] : []);
  return {
    nummer: p.number,
    titel: p.title,
    url: p.html_url,
    art: "pr",
    labels: namen(p.labels),
    zustaendig: z,
    vorschau: istDependabot(p) ? null : vorschauUrl(p.number),
    imBuendel: null,
    blocker: null,
    blockerText: null,
    wartetAufMax: false,
  };
}

/** Wertet alle Daten zur Lage aus. `jetzt` in Millisekunden (für den Stau). */
export function lage(d: Daten, jetzt: number): Lage {
  const issues = nurIssues(d.issues);
  const offen = issues.filter((i) => i.state === "open");
  const pulls = d.pulls;

  // Spalte 1: Entscheidung offen
  const entscheidung = offen
    .filter((i) => hat(i.labels, "idee") || hat(i.labels, "frage"))
    .map((i) => {
      const k = karteAusIssue(i);
      k.wartetAufMax = !beantwortet(i, d.kommentare);
      return k;
    });

  // Spalte 2: bereit & in Arbeit, mit Abhängigkeits-Blockern
  const abhaengig: AbhBlocker[] = [];
  const arbeitIssues = offen.filter(
    (i) => hat(i.labels, "bereit") || hat(i.labels, "in-arbeit"),
  );
  const prsJeIssue = new Map<number, GhPull[]>();
  for (const p of pulls) {
    for (const n of prIssues(p))
      prsJeIssue.set(n, [...(prsJeIssue.get(n) ?? []), p]);
  }
  // Issues, deren PR schon geprüft ist, stehen als PR in Spalte 3.
  const schonInPruefung = (i: GhIssue) =>
    (prsJeIssue.get(i.number) ?? []).some(
      (p) => hat(p.labels, "geprueft") || hat(p.labels, "zum-testen"),
    );
  const arbeit = arbeitIssues
    .filter((i) => !schonInPruefung(i))
    .map((i) => {
      const k = karteAusIssue(i);
      for (const ref of abhaengigkeiten(i.body)) {
        const vor = findeIssue(ref, issues);
        if (!vor || vor.state === "closed") continue;
        const vorPrs = prsJeIssue.get(vor.number) ?? [];
        const fastFertig =
          vorPrs.some(
            (p) => hat(p.labels, "geprueft") || hat(p.labels, "zum-testen"),
          ) || hat(vor.labels, "zum-testen");
        const stufe: Stufe = fastFertig ? "gelb" : "rot";
        const wer = zustaendig(vor.labels, vor.assignees).text;
        const grund = fastFertig
          ? `${ref} ist geprüft, aber noch nicht auf main (${wer})`
          : `${ref} ist noch offen (${wer})`;
        if (k.blocker !== "rot") {
          k.blocker = stufe;
          k.blockerText = grund;
        }
        abhaengig.push({ karte: k, von: ref, stufe, grund });
      }
      return k;
    });

  // Spalte 3: Prüfung & Bündel (PRs mit zum-testen/geprueft, ohne Dependabot)
  const pruefPulls = pulls.filter(
    (p) =>
      !istDependabot(p) &&
      (hat(p.labels, "zum-testen") || hat(p.labels, "geprueft")),
  );
  const buendel = aktuellesBuendel(pulls);
  const imBuendel = new Set(
    buendel && istBuendel(buendel) ? buendelInhalt(buendel, pulls) : [],
  );
  const pruefung = pruefPulls
    .sort(
      (a, b) =>
        Number(istBuendel(b)) - Number(istBuendel(a)) || a.number - b.number,
    )
    .map((p) => {
      const k = karteAusPr(p, issues);
      if (imBuendel.has(p.number) && buendel) k.imBuendel = buendel.number;
      k.wartetAufMax = hat(p.labels, "zum-testen") && k.imBuendel === null;
      return k;
    });
  const bereit = pruefPulls.filter(
    (p) =>
      hat(p.labels, "geprueft") &&
      !hat(p.labels, "zum-testen") &&
      !istBuendel(p) &&
      !imBuendel.has(p.number),
  ).length;

  // Spalte 4: zuletzt fertig (geschlossene Pakete)
  const fertig = issues
    .filter(
      (i) =>
        i.state === "closed" &&
        i.state_reason !== "not_planned" &&
        (hat(i.labels, "paket") || /^HL-\d+/i.test(i.title)),
    )
    .sort(
      (a, b) => Date.parse(b.closed_at ?? "0") - Date.parse(a.closed_at ?? "0"),
    )
    .slice(0, 10)
    .map((i) => ({ ...karteAusIssue(i), labels: [] }));

  // Leerlauf: Mitbauer und Codex ohne bereit/in-arbeit-Issue
  const mitbauer = new Set(MITBAUER_FEST);
  for (const i of offen)
    for (const a of i.assignees)
      if (a.login !== MAXIMILIAN) mitbauer.add(a.login);
  const leerlauf: string[] = [];
  for (const login of mitbauer) {
    const hatArbeit = arbeitIssues.some((i) =>
      i.assignees.some((a) => a.login === login),
    );
    if (!hatArbeit) leerlauf.push(`@${login}`);
  }
  if (!arbeitIssues.some((i) => hat(i.labels, "codex"))) leerlauf.push("Codex");

  // Stau: Dependabot und alles ohne Aktivität seit 2 Tagen
  const grenze = jetzt - STAU_TAGE * TAG;
  const dependabot = pulls
    .filter(istDependabot)
    .map((p) => karteAusPr(p, issues));
  const staulabels = [
    "in-arbeit",
    "frage",
    "idee",
    "zum-testen",
    "geprueft",
    "bug",
  ];
  const alt = [
    ...pulls
      .filter((p) => !istDependabot(p) && Date.parse(p.updated_at) < grenze)
      .map((p) => karteAusPr(p, issues)),
    ...offen
      .filter(
        (i) =>
          Date.parse(i.updated_at) < grenze &&
          i.labels.some((l) => staulabels.includes(l.name)),
      )
      .map(karteAusIssue),
  ];

  return {
    fortschritt: fortschritt(d.issues),
    buendel,
    wartetAufMax: {
      entscheidungen: entscheidung.filter((k) => k.wartetAufMax),
      abnahmen: pruefung.filter((k) => k.wartetAufMax),
    },
    leerlauf,
    abhaengig,
    stau: { dependabot, alt },
    spalten: { entscheidung, arbeit, pruefung, fertig },
    buendelBereit: { bereit, ziel: BUENDEL_GROESSE },
  };
}

const kurz = (k: Karte) => `#${k.nummer} ${k.titel.slice(0, 48)}`;

/** Ultrakompakte Lage für KIs, höchstens 15 Zeilen Markdown. */
export function kiMarkdown(l: Lage, stand: string): string {
  const f = l.fortschritt;
  const liste = (k: Karte[], max = 6) =>
    k.length
      ? k.slice(0, max).map(kurz).join(" · ") +
        (k.length > max ? ` · +${k.length - max}` : "")
      : "–";
  const arbeit = l.spalten.arbeit;
  const zeilen = [
    `# HL-Radar ${stand}`,
    `Version 1: ${f.prozent} % (${f.fertig}/${f.gesamt} auf main)`,
    `Bündel: ${l.buendel ? `#${l.buendel.number} ${vorschauUrl(l.buendel.number)}` : "keins offen"} · geprüft für nächstes: ${l.buendelBereit.bereit}/${l.buendelBereit.ziel}`,
    `Wartet auf Maximilian (Entscheidung): ${liste(l.wartetAufMax.entscheidungen)}`,
    `Wartet auf Maximilian (Abnahme): ${liste(l.wartetAufMax.abnahmen)}`,
    `Leerlauf: ${l.leerlauf.length ? l.leerlauf.join(", ") : "–"}`,
    `Blocker: ${l.abhaengig.length ? l.abhaengig.map((b) => `#${b.karte.nummer}←${b.von} (${b.stufe})`).join(" · ") : "–"}`,
    `In Arbeit/bereit (${arbeit.length}): ${
      arbeit.length
        ? arbeit
            .slice(0, 12)
            .map((k) => `#${k.nummer} ${k.zustaendig.text}`)
            .join(" · ") + (arbeit.length > 12 ? " · …" : "")
        : "–"
    }`,
    `Geprüft/zum Testen: ${liste(l.spalten.pruefung.filter((k) => k.imBuendel === null))}`,
    `Im Bündel: ${
      l.spalten.pruefung
        .filter((k) => k.imBuendel !== null)
        .map((k) => `#${k.nummer}`)
        .join(" ") || "–"
    }`,
    `Stau >${STAU_TAGE} Tage: ${l.stau.alt.length} · Dependabot: ${l.stau.dependabot.length}`,
  ];
  return zeilen.slice(0, 15).join("\n");
}

export function kiJson(l: Lage, stand: string): string {
  const k = (x: Karte) => ({
    nr: x.nummer,
    titel: x.titel,
    wer: x.zustaendig.text,
  });
  return JSON.stringify({
    stand,
    version1: l.fortschritt,
    buendel: l.buendel?.number ?? null,
    buendelBereit: l.buendelBereit,
    wartetAufMaximilian: {
      entscheidung: l.wartetAufMax.entscheidungen.map(k),
      abnahme: l.wartetAufMax.abnahmen.map(k),
    },
    leerlauf: l.leerlauf,
    blocker: l.abhaengig.map((b) => ({
      nr: b.karte.nummer,
      von: b.von,
      stufe: b.stufe,
    })),
    inArbeit: l.spalten.arbeit.map(k),
    pruefung: l.spalten.pruefung.map(k),
    stau: { alt: l.stau.alt.length, dependabot: l.stau.dependabot.length },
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

export type TicketArt = "idee" | "codex" | "bug";
export const CODEX_AUFTRAG =
  "@codex Bitte setze dieses Issue gemäß WORKFLOW.md und TECHNIK.md um und öffne einen PR.";

export function ticketAnfrage(
  art: TicketArt,
  titel: string,
  text: string,
  login: string,
): {
  issue: {
    title: string;
    body: string;
    labels: string[];
    assignees?: string[];
  };
  kommentar: string | null;
} {
  const body = `${text.trim()}\n\n> Angelegt über die Zentrale von @${login}`;
  if (art === "codex") {
    return {
      issue: {
        title: titel.trim(),
        body,
        labels: ["bereit", "codex"],
        assignees: [MAXIMILIAN],
      },
      kommentar: CODEX_AUFTRAG,
    };
  }
  if (art === "bug") {
    return {
      issue: { title: titel.trim(), body, labels: ["bug", "bereit"] },
      kommentar: null,
    };
  }
  return {
    issue: { title: titel.trim(), body, labels: ["idee"] },
    kommentar: null,
  };
}
