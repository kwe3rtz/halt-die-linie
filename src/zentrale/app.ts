// HL-30 Zentrale: lädt die öffentlichen GitHub-Daten, zeigt Radar, Brett und
// KI-Export. Mit optionalem Token (nur localStorage) auch Entscheidungen und
// Schnell-Tickets. Auswertung in `logik.ts`.
import "./zentrale.css";
import {
  LAEUFE,
  PAKET_WEG,
  berlinMinuten,
  dauerText,
  naechsterLauf,
  naechsterCodexLauf,
} from "./zeitplan";
import {
  abschnitt,
  buendelNichtOk,
  buendelPrs,
  rueckmeldung,
  type Rueckmeldung,
  bitteTesten,
  changelog,
  entscheidungsKommentar,
  kiJson,
  kiMarkdown,
  lage as werteAus,
  MAXIMILIAN,
  PAGES,
  prompt,
  REPO,
  ticketAnfrage,
  ideentextLesen,
  ideenBeschreibung,
  type IdeenFelder,
  vorschauUrl,
  vorWieLange,
  type Daten,
  type Empfaenger,
  type Entscheidung,
  type Karte,
  type Lage,
  type Punkt,
  type ChangelogEintrag,
  type TicketArt,
  type Aktion,
  AKTION_TEXT,
  aktionAnfrage,
  codexBefehl,
  istAenderungswunsch,
  ideeAusText,
  istRegelPr,
  mergeFehler,
  ticketAktionen,
} from "./logik";
import { zeigeVersion1 } from "./version1";

const API = `https://api.github.com/repos/${REPO}`;
const TOKEN_KEY = "hdl-zentrale-token";
const GITHUB = `https://github.com/${REPO}`;
const CHANGELOG_URL = `https://raw.githubusercontent.com/${REPO}/main/CHANGELOG.md`;
type Filter =
  | "dringend"
  | "ich"
  | "pruefung"
  | "alle"
  | "meine"
  | "codex"
  | "s4mw"
  | "blocker"
  | "assets";

const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;

let aktuell: Lage | null = null;
let standText = "";
let filter: Filter = "alle";
let login: string | null = null;
let autoAn = true;
let naechsterAbruf = 0;

// ---- Browser-Speicher (kann fehlen, z. B. im privaten Fenster) ----
function lies(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function schreib(key: string, wert: string) {
  try {
    localStorage.setItem(key, wert);
  } catch {
    // ohne Speicher eben nur für diese Sitzung
  }
}

// ---- Token ----
function token(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}
function setzeToken(wert: string | null) {
  try {
    if (wert) localStorage.setItem(TOKEN_KEY, wert);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Speicher gesperrt (privates Fenster): dann nur Lese-Modus.
  }
}

async function gh(pfad: string, init: RequestInit = {}): Promise<Response> {
  const t = token();
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/vnd.github+json");
  if (t) headers.set("Authorization", `Bearer ${t}`);
  const url = pfad.startsWith("http") ? pfad : `${API}${pfad}`;
  const antwort = await fetch(url, {
    ...init,
    headers,
    signal: AbortSignal.timeout(20_000),
  });
  if (!antwort.ok) {
    const rest = antwort.headers.get("x-ratelimit-remaining");
    if (antwort.status === 403 && rest === "0") {
      throw new Error(
        "GitHub-Abfragelimit erreicht (60 pro Stunde ohne Token). Später neu laden oder Token hinterlegen.",
      );
    }
    throw new Error(`GitHub antwortet ${antwort.status} auf ${pfad}`);
  }
  return antwort;
}

async function alleSeiten<T>(pfad: string): Promise<T[]> {
  const liste: T[] = [];
  let url: string | null = pfad;
  for (let seite = 0; url && seite < 10; seite++) {
    const a: Response = await gh(url);
    liste.push(...((await a.json()) as T[]));
    url =
      /<([^>]+)>;\s*rel="next"/.exec(a.headers.get("link") ?? "")?.[1] ?? null;
  }
  return liste;
}

async function laden(): Promise<void> {
  $("stand").textContent = "Lade Daten von GitHub …";
  // Changelog kommt nicht über die API (kein Limit), also immer laden.
  void ladeChangelog();
  try {
    const [issues, pulls, kommentare] = await Promise.all([
      alleSeiten<Daten["issues"][number]>("/issues?state=all&per_page=100"),
      alleSeiten<Daten["pulls"][number]>("/pulls?state=open&per_page=100"),
      gh("/issues/comments?sort=created&direction=desc&per_page=100").then(
        (a) => a.json() as Promise<Daten["kommentare"]>,
      ),
    ]);
    aktuell = werteAus({ issues, pulls, kommentare }, Date.now());
    standText = new Date().toLocaleString("de-DE", {
      dateStyle: "short",
      timeStyle: "short",
    });
    $("stand").textContent =
      `Stand ${standText} · ${issues.length} Issues, ${pulls.length} offene PRs · ${token() ? `angemeldet als @${login ?? "…"}` : "Lese-Modus"}`;
    zeichne();
  } catch (fehler) {
    $("stand").textContent = `Konnte GitHub nicht erreichen: ${
      fehler instanceof Error ? fehler.message : String(fehler)
    }`;
    if (!aktuell) $("ki-radar-summary").textContent = "Keine Daten (offline?).";
  }
}

// ---- Zeichnen ----
function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  klasse = "",
  text = "",
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (text) e.textContent = text;
  return e;
}

function link(text: string, href: string, klasse = ""): HTMLAnchorElement {
  const a = el("a", klasse, text);
  a.href = href;
  a.target = "_blank";
  a.rel = "noopener";
  return a;
}

function passt(k: Karte, f: Filter = filter): boolean {
  switch (f) {
    case "meine":
      return (
        k.verantwortlich === "Maximilian" ||
        k.verantwortlich.startsWith("Claude (Maximilian)") ||
        k.zustaendig.wer === "claude"
      );
    case "codex":
      return k.zustaendig.wer === "codex" || k.verantwortlich === "Codex";
    case "s4mw":
      return k.zustaendig.wer === "s4mw" || k.verantwortlich.includes("S4MW");
    case "blocker":
      return k.blocker !== null || k.wartetAufMax;
    case "dringend":
      return k.dringend === "rot";
    case "ich":
      return k.wartetAufMax;
    case "pruefung":
      return k.phase === "wartet-pruefung";
    case "assets":
      return k.labels.includes("codex") || k.labels.includes("chatgpt");
    default:
      return true;
  }
}

/** Farbe der Person, die dran ist. */
function personKlasse(wer: string): string {
  if (wer === "Maximilian") return "max";
  if (wer.includes("S4MW")) return "s4mw";
  if (wer === "Codex") return "codex";
  if (wer.startsWith("Claude")) return "claude";
  if (wer === "frei") return "frei";
  return "andere";
}

const datumKurz = (iso: string) =>
  new Date(iso).toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "2-digit",
  });

function karte(k: Karte, mitEntscheidung: boolean): HTMLElement {
  const box = el("article", `karte ${k.dringend ?? k.blocker ?? ""}`);
  const kopf = el("div", "karte__kopf");
  const titel = el("button", "karte__titel");
  titel.type = "button";
  titel.title = "Details öffnen";
  titel.append(el("b", "", `#${k.nummer} `), document.createTextNode(k.titel));
  titel.addEventListener("click", () => zeigeDetails(k));
  const kopie = el("button", "karte__prompt", "⧉");
  kopie.type = "button";
  kopie.title = `Befehl für den Claude-Chat kopieren: „${prompt(k)}“`;
  kopie.setAttribute("aria-label", kopie.title);
  kopie.addEventListener("click", () => kopiere(prompt(k), kopie));
  if (k.dringend === "rot") kopf.append(el("span", "dringend", "Dringend"));
  kopf.append(titel, kopie);
  box.append(kopf);

  if (k.phase !== "fertig") {
    // Wer ist dran → was passiert als Nächstes
    const wer = el("div", "karte__wer");
    wer.append(
      el("span", "karte__label", "Dran:"),
      el(
        "span",
        `person person--${personKlasse(k.verantwortlich)}`,
        k.verantwortlich,
      ),
    );
    box.append(wer, el("div", "karte__schritt", k.schritt));
  }

  const meta = el("div", "karte__meta");
  const gebaut = k.zustaendig.text;
  if (k.phase === "fertig") {
    meta.append(
      el(
        "span",
        `person person--${personKlasse(k.verantwortlich)}`,
        k.verantwortlich,
      ),
    );
    if (k.datum)
      meta.append(el("span", "leise", `fertig am ${datumKurz(k.datum)}`));
  } else {
    const selbst =
      k.zustaendig.wer === "claude" && k.verantwortlich.startsWith("Claude");
    if (
      k.art === "pr" &&
      gebaut !== k.verantwortlich &&
      !selbst &&
      k.zustaendig.wer !== "frei"
    )
      meta.append(el("span", "leise", `gebaut von ${gebaut}`));
    if (k.datum)
      meta.append(el("span", "leise", `zuletzt ${datumKurz(k.datum)}`));
  }
  if (k.vorschau)
    meta.append(link("Vorschau ↗", k.vorschau, "karte__vorschau"));
  box.append(meta);
  if (k.art === "pr" && k.wartetAufMax && k.phase !== "fertig") {
    const rm = el(
      "button",
      "knopf knopf--klein knopf--primaer",
      "Testen & Rückmeldung →",
    );
    rm.type = "button";
    rm.addEventListener("click", () => zeigeDetails(k));
    box.append(rm);
  }
  if (k.blockerText && k.phase !== "wartet-vorgaenger")
    box.append(el("div", "karte__hinweis", `⛔ ${k.blockerText}`));
  if (k.phase !== "fertig") {
    const schnell = schnellKnopf(k);
    if (schnell) box.append(schnell);
  }
  if (mitEntscheidung && k.labels.includes("idee") && login === MAXIMILIAN) {
    box.append(entscheidKnoepfe(k));
  }
  return box;
}

function entscheidKnoepfe(k: Karte): HTMLElement {
  const box = el("div", "entscheiden");
  const notiz = el("input");
  notiz.placeholder = "Kurzer Kommentar (optional)";
  const reihe = el("div");
  const meldung = el("small", "leise");
  const arten: [Entscheidung, string][] = [
    ["ja", "Ja"],
    ["ja-bereit", "Ja + Bereit"],
    ["nein", "Nein"],
  ];
  for (const [art, text] of arten) {
    const b = el("button", "", text);
    b.type = "button";
    b.addEventListener("click", () => {
      void (async () => {
        reihe.querySelectorAll("button").forEach((x) => (x.disabled = true));
        meldung.textContent = "Sende …";
        try {
          await gh(`/issues/${k.nummer}/comments`, {
            method: "POST",
            body: JSON.stringify({
              body: entscheidungsKommentar(art, notiz.value),
            }),
          });
          if (art === "ja-bereit") {
            await gh(`/issues/${k.nummer}/labels`, {
              method: "POST",
              body: JSON.stringify({ labels: ["bereit"] }),
            });
          }
          meldung.textContent = `Gepostet: „${text}“`;
          setTimeout(() => void laden(), 1500);
        } catch (fehler) {
          meldung.textContent =
            fehler instanceof Error ? fehler.message : "Fehler";
          reihe.querySelectorAll("button").forEach((x) => (x.disabled = false));
        }
      })();
    });
    reihe.append(b);
  }
  box.append(notiz, reihe, meldung);
  return box;
}

/** Eine Spalte, optional in Gruppen (Überschrift + Karten). */
function spalte(
  id: string,
  gruppen: [string, Karte[]][],
  mitEntscheidung = false,
) {
  const kinder: HTMLElement[] = [];
  let summe = 0;
  for (const [titel, karten] of gruppen) {
    const sichtbar = karten.filter((k) => passt(k));
    summe += sichtbar.length;
    if (titel) {
      if (!sichtbar.length) continue;
      kinder.push(el("h4", "gruppe", `${titel} · ${sichtbar.length}`));
    }
    kinder.push(...sichtbar.map((k) => karte(k, mitEntscheidung)));
  }
  $(id).replaceChildren(
    ...(kinder.length ? kinder : [el("p", "leise", "– nichts –")]),
  );
  const zaehler = document.getElementById(id.replace("s-", "z-"));
  if (zaehler) zaehler.textContent = String(summe);
}

const nach = (karten: Karte[], ...phasen: Karte["phase"][]) =>
  karten.filter((k) => phasen.includes(k.phase));

/** Kasten mit Punkten; Punkte mit Befehl bekommen einen Kopier-Knopf. */
function punkte(id: string, titel: string, liste: Punkt[], leer: string) {
  const ul = el("ul");
  ul.append(
    ...(liste.length
      ? liste.map(punktLi)
      : [punktLi({ text: leer, stufe: "gut" })]),
  );
  $(id).replaceChildren(el("h3", "", titel), ul);
}

function alleKarten(): Karte[] {
  const s = aktuell?.spalten;
  return s ? [...s.offen, ...s.arbeit, ...s.pruefung] : [];
}
const findeKarte = (nr: number) => alleKarten().find((k) => k.nummer === nr);

/** Freigeben bzw. Anstoßen direkt an der Zeile, ohne Umweg über die Details. */
function schnellKnopf(k: Karte): HTMLElement | null {
  if (!token() || login !== MAXIMILIAN || k.phase === "ruht") return null;
  const aktion = ticketAktionen(k).find(
    (a) => a === "freigeben" || a === "anstossen",
  );
  if (!aktion) return null;
  const b = el("button", "knopf knopf--klein", AKTION_TEXT[aktion]);
  b.type = "button";
  if (aktion === "anstossen") {
    b.title = CODEX_TIPP;
    b.addEventListener("click", () => codexKopieren(k, b));
    return b;
  }
  b.addEventListener("click", () => {
    b.disabled = true;
    b.textContent = "Sende …";
    fuehreAus(aktion, k, "").then(
      () => {
        b.textContent = "Erledigt ✓";
        setTimeout(() => void laden(), 1500);
      },
      (fehler: unknown) => {
        b.disabled = false;
        b.textContent = "Ging nicht – nochmal";
        b.title = fehler instanceof Error ? fehler.message : "Fehler";
      },
    );
  });
  return b;
}

/** Codex startet nur in seinem eigenen Chat: Befehl kopieren und Chat öffnen. */
function codexKopieren(k: Karte, b: HTMLElement) {
  kopiere(codexBefehl(k), b);
  window.open("https://chatgpt.com/codex", "_blank", "noopener");
}
const CODEX_TIPP =
  "Kopiert den Befehl und öffnet Codex. Dort einfügen und abschicken.";
const codexWann = () =>
  `Codex schaut um ${naechsterCodexLauf(new Date())} von selbst nach. Schneller: im Codex-Chat „leg los“ schreiben.`;

/** Labels zuerst: Codex soll beim Aufruf schon `bereit` sehen. */
async function fuehreAus(
  aktion: Exclude<Aktion, "anstossen">,
  k: Karte,
  notiz: string,
) {
  const a = aktionAnfrage(aktion, k, notiz);
  if (a.assignees.length)
    await gh(`/issues/${k.nummer}/assignees`, {
      method: "POST",
      body: JSON.stringify({ assignees: a.assignees }),
    });
  await labelAendern(k.nummer, a.labelHinzu, a.labelWeg);
  await gh(`/issues/${k.nummer}/comments`, {
    method: "POST",
    body: JSON.stringify({ body: a.kommentar }),
  });
  if (a.schliessen)
    await gh(`/issues/${k.nummer}`, {
      method: "PATCH",
      body: JSON.stringify({ state: "closed", state_reason: "not_planned" }),
    });
}

/** Übersicht oben; jede Kachel filtert das Brett. */
function zeichneKacheln() {
  const arten: [Filter, string, string][] = [
    ["dringend", "Dringend", "rot"],
    ["ich", "Wartet auf dich", "gelb"],
    ["pruefung", "Wartet auf Prüfung", "lila"],
    ["codex", "Bei Codex", "blau"],
  ];
  $("kacheln").replaceChildren(
    ...arten.map(([f, text, farbe]) => {
      const zahl = alleKarten().filter((k) => passt(k, f)).length;
      const b = el(
        "button",
        `kachel kachel--${farbe} ${zahl ? "" : "kachel--leer"}`,
      );
      b.type = "button";
      b.setAttribute("aria-pressed", String(filter === f));
      b.append(el("strong", "", String(zahl)), el("span", "", text));
      b.addEventListener("click", () => {
        setzeFilter(filter === f ? "alle" : f);
        $("brett-titel").scrollIntoView({ behavior: "smooth" });
      });
      return b;
    }),
  );
}

function setzeFilter(f: Filter) {
  filter = f;
  for (const x of document.querySelectorAll<HTMLElement>("[data-filter]"))
    x.setAttribute("aria-pressed", String(x.dataset.filter === f));
  zeichne();
}

function punktLi(p: Punkt): HTMLLIElement {
  const li = el("li", p.stufe);
  const k = p.nummer === undefined ? undefined : findeKarte(p.nummer);
  if (k) {
    const auf = el("button", "punkt__text", p.text);
    auf.type = "button";
    auf.title = "Details öffnen";
    auf.addEventListener("click", () => zeigeDetails(k));
    li.append(auf);
  } else {
    li.append(p.url ? link(p.text, p.url) : document.createTextNode(p.text));
  }
  if (p.prompt) {
    const b = el("button", "karte__prompt", "⧉");
    b.type = "button";
    b.title = `Befehl kopieren: „${p.prompt}“`;
    b.setAttribute("aria-label", b.title);
    const befehl = p.prompt;
    b.addEventListener("click", () => kopiere(befehl, b));
    li.append(b);
  }
  const schnell = k && schnellKnopf(k);
  if (schnell) li.append(schnell);
  return li;
}

function zeichne() {
  const l = aktuell;
  if (!l) return;
  const f = l.fortschritt;
  $("fortschritt-text").textContent =
    `Version 1: ${f.prozent} % (${f.fertig} von ${f.gesamt} Paketen auf main)`;
  $("fortschritt-balken").style.width = `${f.prozent}%`;

  const bl = $<HTMLAnchorElement>("buendel");
  if (l.buendel) {
    bl.href = vorschauUrl(l.buendel.number);
    bl.textContent = `Test-Bündel ${l.buendelNr.offen ?? ""} öffnen (#${l.buendel.number})`;
    bl.removeAttribute("aria-disabled");
  } else {
    bl.removeAttribute("href");
    bl.textContent = "Kein Test-Bündel offen";
    bl.setAttribute("aria-disabled", "true");
  }

  // Was ist zu tun?
  const wer = $("todo-wer");
  const bloecke: HTMLElement[] = [el("h3", "", "Wer muss was tun?")];
  if (!l.aufgaben.length)
    bloecke.push(el("p", "leise", "Niemand – alles erledigt."));
  for (const a of l.aufgaben) {
    const det = el("details", "todo");
    det.open =
      a.wer === "Maximilian" ||
      l.aufgaben.length <= 4 ||
      a.punkte.some((p) => p.stufe === "rot");
    const sum = el("summary");
    sum.append(
      el("span", `person person--${personKlasse(a.wer)}`, a.wer),
      el(
        "span",
        "leise",
        ` ${a.punkte.length} ${a.punkte.length === 1 ? "Sache" : "Sachen"}`,
      ),
    );
    const ul = el("ul");
    ul.append(...a.punkte.map(punktLi));
    det.append(sum, ul);
    bloecke.push(det);
  }
  wer.replaceChildren(...bloecke);
  punkte(
    "todo-haengt",
    "Wo hängt es?",
    l.haengt,
    "Nirgends – nichts blockiert.",
  );
  punkte(
    "todo-luft",
    "Luft & Anstoßen",
    l.luft,
    "Alles ist verteilt, nichts anzustoßen.",
  );

  // Brett
  const sp = l.spalten;
  spalte(
    "s-offen",
    [
      ["Entscheidung nötig", nach(sp.offen, "entscheiden")],
      ["Bereit zum Bauen", nach(sp.offen, "bereit")],
      ["Wartet auf Vorgänger", nach(sp.offen, "wartet-vorgaenger")],
      ["Geplant, noch nicht freigegeben", nach(sp.offen, "geplant")],
      ["Später – hängt nicht, kommt planmäßig dran", nach(sp.offen, "ruht")],
    ],
    true,
  );
  spalte("s-arbeit", [["", sp.arbeit]]);
  const b = l.buendelBereit;
  spalte("s-pruefung", [
    [
      "Fertig gebaut – wartet auf Prüfung",
      nach(sp.pruefung, "wartet-pruefung"),
    ],
    [
      `Geprüft – kommt in Bündel ${l.buendelNr.naechstes} (${b.bereit} von ${b.ziel})`,
      nach(sp.pruefung, "geprueft"),
    ],
    [
      `Bündel ${l.buendelNr.offen ?? ""} – wartet auf Abnahme durch Maximilian`,
      nach(sp.pruefung, "buendel", "im-buendel"),
    ],
  ]);
  spalte("s-fertig", [["", sp.fertig]]);

  const lz = l.lebenszeichen;
  const puls = $("lebenszeichen");
  if (lz) {
    const stunden = (Date.now() - Date.parse(lz.zeit)) / 3_600_000;
    puls.textContent = `Letzte Claude-Aktivität ${vorWieLange(lz.zeit, Date.now())} (@${lz.wer})`;
    puls.className = `puls ${stunden > 24 ? "puls--alt" : ""}`;
  } else {
    puls.textContent = "Keine Claude-Aktivität in den letzten 100 Kommentaren";
    puls.className = "puls puls--alt";
  }

  zeichneChangelog();
  $("ki-radar-summary").textContent = kiMarkdown(l, standText);
  $("ticket").hidden = !token();
  $("verbinden").hidden = token() !== null && login !== null;
  zeichneKacheln();
}

// ---- Live-Changelog ----
let changelogEintraege: ChangelogEintrag[] | null = null;
let changelogFehler = false;

async function ladeChangelog(): Promise<void> {
  try {
    const a = await fetch(CHANGELOG_URL, {
      cache: "no-cache",
      signal: AbortSignal.timeout(15_000),
    });
    if (!a.ok) throw new Error(String(a.status));
    changelogEintraege = changelog(await a.text(), 12);
    changelogFehler = false;
  } catch {
    changelogFehler = changelogEintraege === null;
  }
  zeichneChangelog();
}

/** Datum je Eintrag: Merge-Datum des PRs, sonst Datum aus dem Changelog. */
function zeichneChangelog() {
  const ziel = $("changelog");
  if (changelogFehler) {
    ziel.replaceChildren(
      el("li", "leise", "Changelog gerade nicht erreichbar."),
    );
    return;
  }
  if (!changelogEintraege) return;
  ziel.replaceChildren(
    ...changelogEintraege.map((e) => {
      const li = el("li");
      const kopf = el("div", "neu__kopf");
      const iso = e.pr ? aktuell?.prDatum[e.pr] : undefined;
      const datum = iso
        ? new Date(iso).toLocaleDateString("de-DE")
        : (e.datum ?? "");
      if (datum) kopf.append(el("span", "neu__datum", datum));
      kopf.append(el("span", "marke", e.marke));
      if (e.titel) kopf.append(el("strong", "", e.titel));
      if (e.pr)
        kopf.append(link(`#${e.pr}`, `${GITHUB}/pull/${e.pr}`, "leise"));
      li.append(kopf, el("p", "", e.text));
      return li;
    }),
  );
}

// ---- Details (Modal) mit Test-Checkliste ----
function zeigeDetails(k: Karte) {
  const dialog = $<HTMLDialogElement>("details");
  $("d-titel").textContent = `#${k.nummer} ${k.titel}`;
  const links = $("d-links");
  links.replaceChildren(link("Auf GitHub ↗", k.url, "knopf"));
  if (k.vorschau)
    links.append(link("Vorschau ↗", k.vorschau, "knopf knopf--primaer"));
  const kopie = el("button", "knopf", "Prompt kopieren");
  kopie.type = "button";
  kopie.addEventListener("click", () => kopiere(prompt(k), kopie));
  links.append(kopie);

  const punkte = bitteTesten(k.text);
  const key = `hdl-zentrale-test-${k.nummer}`;
  let erledigt: string[] = [];
  try {
    erledigt = JSON.parse(lies(key) ?? "[]") as string[];
  } catch {
    erledigt = [];
  }
  const liste = $("d-test");
  $("d-test-kopf").hidden = punkte.length === 0;
  liste.replaceChildren(
    ...punkte.map((p) => {
      const li = el("li");
      const label = el("label");
      const box = el("input");
      box.type = "checkbox";
      box.checked = erledigt.includes(p);
      box.addEventListener("change", () => {
        erledigt = box.checked
          ? [...new Set([...erledigt, p])]
          : erledigt.filter((x) => x !== p);
        schreib(key, JSON.stringify(erledigt));
      });
      label.append(box, document.createTextNode(` ${p}`));
      li.append(label);
      return li;
    }),
  );
  const neu = abschnitt(k.text, ["Was ist neu", "Neu", "Sprung"]);
  $("d-neu-kopf").hidden = !neu;
  $("d-neu").hidden = !neu;
  $("d-neu").textContent = neu;
  $("d-aktion").replaceChildren(...aktionsFeld(k), ...steuerFeld(k));
  $("d-text").textContent = k.text.trim() || "(keine Beschreibung)";
  dialog.showModal();
}

// ---- Ticket steuern: freigeben, anstoßen, bearbeiten, ablehnen ----
function steuerFeld(k: Karte): HTMLElement[] {
  if (!token() || login !== MAXIMILIAN) return [];
  const aktionen = ticketAktionen(k);
  if (!aktionen.length) return [];
  const box = el("div", "aktion__box aktion__box--steuern");
  box.append(el("h3", "", "Ticket steuern"));
  if (k.labels.includes("idee")) box.append(entscheidKnoepfe(k));
  const notiz = el("input");
  notiz.placeholder = "Grund oder Hinweis (optional)";
  notiz.addEventListener("keydown", (e) => {
    if (e.key === "Enter") e.preventDefault();
  });
  const reihe = el("div", "ticket__zeile");
  const meldung = el("p", "leise");
  meldung.setAttribute("role", "status");
  const sperre = (an: boolean) =>
    reihe.querySelectorAll("button").forEach((b) => (b.disabled = an));
  for (const aktion of aktionen) {
    const b = el(
      "button",
      `knopf ${aktion === "ablehnen" ? "knopf--warn" : aktion === "zurueckstellen" ? "" : "knopf--primaer"}`,
      AKTION_TEXT[aktion],
    );
    b.type = "button";
    if (aktion === "anstossen") {
      b.title = CODEX_TIPP;
      b.addEventListener("click", () => {
        codexKopieren(k, b);
        meldung.textContent = `Befehl kopiert: in Codex einfügen und abschicken. Sonst: ${codexWann()}`;
      });
      reihe.append(b);
      continue;
    }
    let sicher = aktion !== "ablehnen";
    b.addEventListener("click", () => {
      if (!sicher) {
        sicher = true;
        b.textContent = "Wirklich ablehnen und schließen?";
        return;
      }
      sperre(true);
      meldung.textContent = "Sende …";
      fuehreAus(aktion, k, notiz.value).then(
        () => {
          meldung.textContent = "Erledigt.";
          setTimeout(() => void laden(), 1500);
        },
        (fehler: unknown) => {
          meldung.textContent =
            fehler instanceof Error ? fehler.message : "Fehler";
          sperre(false);
        },
      );
    });
    reihe.append(b);
  }
  const bearbeiten = el("button", "knopf", "✎ Bearbeiten");
  bearbeiten.type = "button";
  bearbeiten.addEventListener("click", () => {
    sperre(true);
    meldung.textContent = "Lade aktuellen Text …";
    bearbeitenFeld(k).then(
      (feld) => {
        meldung.textContent = "";
        box.append(feld);
      },
      (fehler: unknown) => {
        meldung.textContent =
          fehler instanceof Error ? fehler.message : "Fehler";
        sperre(false);
      },
    );
  });
  reihe.append(bearbeiten);
  box.append(notiz, reihe, meldung);
  return [box];
}

/** Titel und Text ändern. Hat sich der Text inzwischen geändert, wird nichts überschrieben. */
async function bearbeitenFeld(k: Karte): Promise<HTMLElement> {
  type Stand = { title: string; body: string | null };
  const hole = async () =>
    (await (
      await gh(`/issues/${k.nummer}`, { cache: "no-store" })
    ).json()) as Stand;
  const vorher = await hole();
  const box = el("div", "bearbeiten");
  const titel = el("input");
  titel.value = vorher.title;
  titel.setAttribute("aria-label", "Titel");
  titel.addEventListener("keydown", (e) => {
    if (e.key === "Enter") e.preventDefault();
  });
  const text = el("textarea");
  text.rows = 12;
  text.value = vorher.body ?? "";
  text.setAttribute("aria-label", "Beschreibung");
  const meldung = el("p", "leise");
  meldung.setAttribute("role", "status");
  const b = el("button", "knopf knopf--primaer", "Änderungen speichern");
  b.type = "button";
  b.addEventListener("click", () => {
    if (!titel.value.trim()) {
      meldung.textContent = "Der Titel darf nicht leer sein.";
      return;
    }
    void (async () => {
      b.disabled = true;
      meldung.textContent = "Speichere …";
      try {
        const jetzt = await hole();
        if (jetzt.title !== vorher.title || jetzt.body !== vorher.body) {
          meldung.textContent =
            "Das Ticket wurde inzwischen geändert. Nichts gespeichert – Text kopieren, Zentrale neu laden und nochmal bearbeiten.";
          return;
        }
        await gh(`/issues/${k.nummer}`, {
          method: "PATCH",
          body: JSON.stringify({
            title: titel.value.trim(),
            body: text.value,
          }),
        });
        meldung.textContent = "Gespeichert.";
        setTimeout(() => void laden(), 1500);
      } catch (fehler) {
        meldung.textContent =
          fehler instanceof Error ? fehler.message : "Fehler";
        b.disabled = false;
      }
    })();
  });
  box.append(titel, text, b, meldung);
  return box;
}

// ---- Idee reinkippen ----
const IDEE_KEY = "hdl-zentrale-idee";
function verbindeIdee() {
  const dialog = $<HTMLDialogElement>("idee");
  const feld = $<HTMLTextAreaElement>("i-text");
  const meldung = $("i-meldung");
  const senden = $<HTMLButtonElement>("i-senden");
  feld.value = lies(IDEE_KEY) ?? "";
  feld.addEventListener("input", () => schreib(IDEE_KEY, feld.value));
  $("idee-neu").addEventListener("click", () => {
    meldung.textContent = login
      ? ""
      : "Zum Abschicken fehlt noch die Verbindung. Dein Text bleibt hier gespeichert.";
    dialog.showModal();
    feld.focus();
  });
  senden.addEventListener("click", () => {
    if (!login) {
      dialog.close();
      zeigeEinstellungen();
      return;
    }
    const idee = ideeAusText(feld.value);
    if (!idee.titel) {
      meldung.textContent = "Bitte erst etwas reinschreiben.";
      return;
    }
    const wer = login;
    void (async () => {
      senden.disabled = true;
      meldung.textContent = "Lege an …";
      try {
        const { issue } = ticketAnfrage(
          "idee",
          "verwalter",
          idee.titel,
          idee.text,
          wer,
        );
        const a = await gh("/issues", {
          method: "POST",
          body: JSON.stringify(issue),
        });
        const neu = (await a.json()) as { number: number };
        feld.value = "";
        schreib(IDEE_KEY, "");
        meldung.textContent = `Idee #${neu.number} ist drin. Du findest sie gleich unter „Entscheidung nötig“.`;
        setTimeout(() => void laden(), 1500);
      } catch (fehler) {
        meldung.textContent =
          fehler instanceof Error ? fehler.message : "Fehler";
      } finally {
        senden.disabled = false;
      }
    })();
  });
}

function zeigeEinstellungen() {
  $<HTMLInputElement>("token").value = token() ?? "";
  $<HTMLDialogElement>("einstellungen").showModal();
}

// ---- Rückmeldung geben (Passt / Nicht ok / Kommentar) ----
async function labelAendern(nr: number, hinzu: string[], weg: string[]) {
  if (hinzu.length)
    await gh(`/issues/${nr}/labels`, {
      method: "POST",
      body: JSON.stringify({ labels: hinzu }),
    });
  for (const l of weg) {
    try {
      await gh(`/issues/${nr}/labels/${encodeURIComponent(l)}`, {
        method: "DELETE",
      });
    } catch {
      // Label war nicht gesetzt
    }
  }
}

function aktionsFeld(k: Karte): HTMLElement[] {
  if (!token()) {
    return [
      el(
        "p",
        "leise",
        "Rückmeldung geben: Token über das Zahnrad hinterlegen (Rechte Issues und Pull requests: Read and write).",
      ),
    ];
  }
  if (k.phase === "fertig") return [];
  const box = el("div", "aktion__box");
  box.append(el("h3", "", k.art === "pr" ? "Rückmeldung" : "Antworten"));
  if (k.art === "pr" && login === MAXIMILIAN) {
    const hilfe = el("ul", "aktion__hilfe");
    const buendel = k.phase === "buendel";
    hilfe.append(
      el("li", "", "Alles gut: Felder leer lassen und „✓ Passt“."),
      el(
        "li",
        "",
        buendel
          ? "Etwas stört: beim Paket reinschreiben, dann „✗ Nicht ok“. Nur Pakete mit Häkchen gehen zurück, die anderen gelten als passt."
          : "Etwas stört: reinschreiben, dann „✗ Nicht ok“. Der PR bleibt offen und wird nachgebessert.",
      ),
      el(
        "li",
        "",
        "Passt, aber später gern mehr: „✓ Passt“ und den Wunsch oben über „💡 Idee reinkippen“.",
      ),
    );
    box.append(hilfe);
  }
  const text = el("textarea");
  text.rows = 3;
  text.placeholder =
    k.art === "pr"
      ? "Kommentar (optional) – z. B. was nicht passt oder was anders sein soll"
      : "Deine Antwort";
  box.append(text);

  // Bündel: einzelne PRs rausnehmen
  // Bündel: Feedback je enthaltenem PR – geht bei „Nicht ok“ direkt an den PR.
  const jePr: {
    nr: number;
    codex: boolean;
    feld: HTMLTextAreaElement;
    haken: HTMLInputElement;
  }[] = [];
  const zuAendern = () =>
    jePr.filter((p) => p.haken.checked && p.feld.value.trim());
  if (k.phase === "buendel") {
    const inhalt =
      aktuell?.spalten.pruefung.filter((x) => x.imBuendel === k.nummer) ?? [];
    const nummern = new Set([
      ...buendelPrs(k.text),
      ...inhalt.map((x) => x.nummer),
    ]);
    if (nummern.size) {
      const liste = el("div", "aktion__jepr");
      liste.append(el("span", "leise", "Feedback je Paket (leer = passt):"));
      for (const nr of [...nummern].sort((a, b) => a - b)) {
        const karteNr = inhalt.find((x) => x.nummer === nr);
        const codexPr = karteNr?.zustaendig.wer === "codex";
        const zeile = el("div", "aktion__pr");
        zeile.append(
          el(
            "span",
            "",
            `#${nr} ${karteNr?.titel ?? ""} – ${codexPr ? "Codex" : (karteNr?.zustaendig.text ?? "Claude")}`,
          ),
        );
        const feld = el("textarea");
        feld.rows = 2;
        feld.placeholder = "Leer lassen, wenn es passt";
        feld.setAttribute("aria-label", `Feedback zu #${nr}`);
        const wahl = el("label", "aktion__nach");
        const haken = el("input");
        haken.type = "checkbox";
        wahl.append(haken, document.createTextNode(" soll nachbessern"));
        wahl.hidden = true;
        // Vorschlag aus dem Text, bis jemand das Häkchen selbst setzt.
        let selbst = false;
        haken.addEventListener("change", () => (selbst = true));
        feld.addEventListener("input", () => {
          wahl.hidden = !feld.value.trim();
          if (!selbst) haken.checked = istAenderungswunsch(feld.value);
        });
        zeile.append(feld, wahl);
        liste.append(zeile);
        jePr.push({ nr, codex: codexPr, feld, haken });
      }
      box.append(liste);
    }
    text.placeholder =
      "Allgemein / neue Wünsche, die zu keinem Paket gehören (Claude macht Tickets daraus)";
  }

  // Bündel bearbeitet immer Claude, auch wenn Codex-PRs drinstecken.
  const codex = k.zustaendig.wer === "codex" && k.phase !== "buendel";
  const nachLabel = el("label", "aktion__nach");
  const nach = el("input");
  nach.type = "checkbox";
  if (k.art === "pr" && k.phase !== "buendel") {
    nachLabel.append(
      nach,
      document.createTextNode(
        ` ${k.zustaendig.text} soll nachbessern${codex ? "" : " (nächster Claude-Lauf)"}`,
      ),
    );
    box.append(nachLabel);
  }
  if (codex || jePr.some((p) => p.codex))
    box.append(el("p", "leise", codexWann()));

  const reihe = el("div", "ticket__zeile");
  const meldung = el("p", "leise");
  const sende = (art: Rueckmeldung) => {
    // Schutz: Freigeben darf keinen Änderungswunsch verschlucken.
    if (art === "passt" && zuAendern().length) {
      meldung.textContent = `Bei ${zuAendern()
        .map((p) => `#${p.nr}`)
        .join(
          ", ",
        )} ist „soll nachbessern“ angehakt. Dann bitte „✗ Nicht ok“, oder das Häkchen wegnehmen.`;
      return;
    }
    if (
      art === "nein" &&
      jePr.some((p) => p.feld.value.trim()) &&
      !zuAendern().length &&
      !text.value.trim()
    ) {
      meldung.textContent =
        "Bei keinem Paket ist „soll nachbessern“ angehakt. Wenn alles passt: „✓ Passt“.";
      return;
    }
    void (async () => {
      reihe.querySelectorAll("button").forEach((b) => (b.disabled = true));
      meldung.textContent = "Sende …";
      try {
        if (k.phase === "buendel" && art === "nein") {
          const b = buendelNichtOk({
            buendel: k.nummer,
            allgemein: text.value,
            prs: jePr.map((p) => ({
              nr: p.nr,
              codex: p.codex,
              text: p.feld.value,
              nachbessern: p.haken.checked,
            })),
            name: login === MAXIMILIAN ? "Maximilian" : `@${login ?? "?"}`,
          });
          if (!b.prs.length && !text.value.trim()) {
            meldung.textContent = "Bitte schreib dazu, was nicht passt.";
            reihe
              .querySelectorAll("button")
              .forEach((x) => (x.disabled = false));
            return;
          }
          for (const p of b.prs) {
            await gh(`/issues/${p.nr}/comments`, {
              method: "POST",
              body: JSON.stringify({ body: p.body }),
            });
            await labelAendern(p.nr, p.labelHinzu, p.labelWeg);
          }
          await gh(`/issues/${k.nummer}/comments`, {
            method: "POST",
            body: JSON.stringify({ body: b.buendel.body }),
          });
          await labelAendern(
            k.nummer,
            b.buendel.labelHinzu,
            b.buendel.labelWeg,
          );
          const anCodex = b.prs.some((p) => p.body.startsWith("@codex"));
          const an = zuAendern().map((p) => `#${p.nr}`);
          meldung.textContent =
            `Gesendet${an.length ? `, nachgebessert wird ${an.join(", ")}` : ""}. ` +
            `${anCodex ? `${codexWann()} ` : ""}Claude kümmert sich im nächsten Lauf um den Rest und schließt das Bündel.`;
          setTimeout(() => void laden(), 1500);
          reihe.remove();
          return;
        }
        const notizen = jePr
          .filter((p) => p.feld.value.trim())
          .map((p) => `#${p.nr}: ${p.feld.value.trim()}`)
          .join("\n");
        const r = rueckmeldung(art, {
          text: [text.value.trim(), notizen].filter(Boolean).join("\n"),
          nachbessern: nach.checked,
          codex,
          name: login === MAXIMILIAN ? "Maximilian" : `@${login ?? "?"}`,
        });
        if (art === "kommentar" && !text.value.trim() && !nach.checked) {
          meldung.textContent = "Bitte erst einen Kommentar schreiben.";
          reihe.querySelectorAll("button").forEach((b) => (b.disabled = false));
          return;
        }
        await gh(`/issues/${k.nummer}/comments`, {
          method: "POST",
          body: JSON.stringify({ body: r.body }),
        });
        await labelAendern(k.nummer, r.labelHinzu, r.labelWeg);
        meldung.textContent =
          art === "passt"
            ? "Freigegeben – der nächste Claude-Lauf übernimmt es auf main."
            : r.labelHinzu.includes("nacharbeiten")
              ? k.phase === "buendel"
                ? "Gesendet – Claude schnürt das Bündel im nächsten Lauf neu."
                : codex
                  ? `Gesendet. ${codexWann()}`
                  : "Gesendet – wird im nächsten Lauf nachgebessert."
              : "Kommentar gesendet.";
        setTimeout(() => void laden(), 1500);
      } catch (fehler) {
        meldung.textContent =
          fehler instanceof Error ? fehler.message : "Fehler beim Senden";
        reihe.querySelectorAll("button").forEach((b) => (b.disabled = false));
      }
    })();
  };
  const knopf = (txt: string, klasse: string, art: Rueckmeldung) => {
    const b = el("button", `knopf ${klasse}`, txt);
    b.type = "button";
    b.addEventListener("click", () => sende(art));
    reihe.append(b);
  };
  if (k.art === "pr" && login === MAXIMILIAN) {
    // Regeln bringt nur Maximilian selbst auf main: „Passt“ mergt mit seinem
    // Token, kein Lauf tut es für ihn.
    if (istRegelPr(k.text)) {
      const b = el("button", "knopf knopf--primaer", "✓ Passt – jetzt mergen");
      b.type = "button";
      b.addEventListener("click", () => {
        b.disabled = true;
        meldung.textContent = "Wird gemergt …";
        void gh(`/pulls/${k.nummer}/merge`, { method: "PUT", body: "{}" }).then(
          () => {
            meldung.textContent = "Gemergt – die Regeln gelten ab jetzt.";
            reihe.remove();
            setTimeout(() => void laden(), 1500);
          },
          (fehler: unknown) => {
            b.disabled = false;
            meldung.textContent = mergeFehler(
              fehler instanceof Error ? fehler.message : "",
            );
          },
        );
      });
      reihe.append(b);
    } else {
      knopf("✓ Passt", "knopf--primaer", "passt");
    }
    knopf("✗ Nicht ok", "knopf--warn", "nein");
  }
  knopf(
    k.art === "pr" ? "Nur kommentieren" : "Antwort senden",
    "",
    "kommentar",
  );
  box.append(reihe, meldung);
  return [box];
}

// ---- Zeitplan der automatischen Läufe ----
function zeigeZeitplan() {
  const n = naechsterLauf(LAEUFE, berlinMinuten(new Date()));
  const liste = $("plan-laeufe");
  liste.replaceChildren(
    ...LAEUFE.map((l, i) => {
      const li = el(
        "li",
        i === n.index ? "plan__lauf plan__lauf--naechster" : "plan__lauf",
      );
      li.append(
        el("span", "plan__zeit", `${l.ungefaehr ? "ca. " : ""}${l.zeit}`),
        el("strong", "plan__wer", l.wer),
        el("span", "plan__was", l.was),
      );
      return li;
    }),
  );
  const l = LAEUFE[n.index];
  $("plan-naechster").textContent = l
    ? `Als Nächstes: ${l.wer} um ${l.zeit} (${dauerText(n.inMinuten)})`
    : "";
  $("plan-weg").replaceChildren(...PAKET_WEG.map((t) => el("li", "", t)));
}

// ---- Selbst aktualisieren ----
/** Mit Token jede Minute; ohne Token alle 5 Minuten (GitHub erlaubt dann 60 Abrufe pro Stunde). */
function takt(): number {
  return token() ? 60_000 : 300_000;
}
function zeigeAuto() {
  const b = $("auto");
  const sek = Math.max(0, Math.round((naechsterAbruf - Date.now()) / 1000));
  b.textContent = autoAn ? `⏸ Auto ${sek} s` : "▶ Auto aus";
  b.setAttribute("aria-pressed", String(autoAn));
}
function starteTakt() {
  naechsterAbruf = Date.now() + takt();
  zeigeZeitplan();
  let letzteMinute = -1;
  setInterval(() => {
    if (autoAn && !document.hidden && Date.now() >= naechsterAbruf) {
      naechsterAbruf = Date.now() + takt();
      void laden();
    }
    const minute = Math.floor(Date.now() / 60_000);
    if (minute !== letzteMinute) {
      letzteMinute = minute;
      zeigeZeitplan();
    }
    zeigeAuto();
  }, 1000);
}

// ---- Bedienung ----
function kopiere(text: string, knopf: HTMLElement) {
  const alt = knopf.textContent;
  void navigator.clipboard
    .writeText(text)
    .then(() => (knopf.textContent = "Kopiert ✓"))
    .catch(() => (knopf.textContent = "Kopieren ging nicht"))
    .finally(() => setTimeout(() => (knopf.textContent = alt), 1500));
}

async function pruefeToken(): Promise<void> {
  login = null;
  if (!token()) {
    $("token-status").textContent = "Lese-Modus (kein Token).";
    return;
  }
  try {
    const a = await gh("https://api.github.com/user");
    login = ((await a.json()) as { login: string }).login;
    $("token-status").textContent = `Token gültig: @${login}${
      login === MAXIMILIAN ? " – Ideen-Knöpfe aktiv" : ""
    }`;
  } catch {
    $("token-status").textContent = "Token ungültig oder abgelaufen.";
  }
}

// HL-62: Nur bei Ideen die zusätzlichen Felder anzeigen. Beim Wechsel der
// Art bleiben Eingaben erhalten; beim Anlegen werden nur passende Felder benutzt.
function ticketArtAnzeigen() {
  const idee = $<HTMLSelectElement>("t-art").value === "idee";
  $("t-idee-import").hidden = !idee;
  $("t-idee-felder").hidden = !idee;
  $("t-text-label").textContent = idee
    ? "Was soll sich im Spiel ändern?"
    : "Kurzbeschreibung";
}

function ideenFelderLesen(): IdeenFelder {
  return {
    titel: $<HTMLInputElement>("t-titel").value,
    aenderung: $<HTMLTextAreaElement>("t-text").value,
    zahlen: $<HTMLTextAreaElement>("t-zahlen").value,
    fertig: $<HTMLTextAreaElement>("t-fertig").value,
    abhaengig: $<HTMLTextAreaElement>("t-abhaengig").value,
    besprochen: $<HTMLTextAreaElement>("t-besprochen").value,
  };
}

function ideenFelderFuellen(idee: IdeenFelder) {
  $<HTMLInputElement>("t-titel").value = idee.titel;
  $<HTMLTextAreaElement>("t-text").value = idee.aenderung;
  $<HTMLTextAreaElement>("t-zahlen").value = idee.zahlen;
  $<HTMLTextAreaElement>("t-fertig").value = idee.fertig;
  $<HTMLTextAreaElement>("t-abhaengig").value = idee.abhaengig;
  $<HTMLTextAreaElement>("t-besprochen").value = idee.besprochen;
}

function verbinde() {
  $<HTMLAnchorElement>("live").href = `${PAGES}/`;
  void zeigeVersion1($<HTMLAnchorElement>("version1"));
  $("neu-laden").addEventListener("click", () => {
    naechsterAbruf = Date.now() + takt();
    void laden();
  });
  $("auto").addEventListener("click", () => {
    autoAn = !autoAn;
    naechsterAbruf = Date.now() + takt();
    zeigeAuto();
  });
  $<HTMLAnchorElement>("link-design").href =
    `${GITHUB}/blob/main/docs/design.md`;
  $<HTMLAnchorElement>("link-changelog").href =
    `${GITHUB}/blob/main/CHANGELOG.md`;

  for (const b of document.querySelectorAll<HTMLButtonElement>(
    "[data-filter]",
  )) {
    b.addEventListener("click", () => setzeFilter(b.dataset.filter as Filter));
  }

  $("kopiere-md").addEventListener("click", (e) => {
    if (aktuell)
      kopiere(kiMarkdown(aktuell, standText), e.currentTarget as HTMLElement);
  });
  $("kopiere-json").addEventListener("click", (e) => {
    if (aktuell)
      kopiere(kiJson(aktuell, standText), e.currentTarget as HTMLElement);
  });

  verbindeIdee();
  $("zahnrad").addEventListener("click", zeigeEinstellungen);
  $("verbinden-knopf").addEventListener("click", zeigeEinstellungen);
  $("token-speichern").addEventListener("click", () => {
    setzeToken($<HTMLInputElement>("token").value.trim() || null);
    void pruefeToken().then(laden);
  });
  $("token-loeschen").addEventListener("click", () => {
    setzeToken(null);
    $<HTMLInputElement>("token").value = "";
    void pruefeToken().then(laden);
  });

  $("t-art").addEventListener("change", ticketArtAnzeigen);
  ticketArtAnzeigen();
  $("t-uebernehmen").addEventListener("click", () => {
    const text = $<HTMLTextAreaElement>("t-ideentext").value;
    if (!text.trim()) {
      $("t-meldung").textContent = "Bitte zuerst einen Ideentext einfügen.";
      return;
    }
    ideenFelderFuellen(ideentextLesen(text));
    $("t-meldung").textContent =
      "Text übernommen. Bitte Felder prüfen und ggf. ändern.";
  });

  $("ticket-form").addEventListener("submit", (e) => {
    e.preventDefault();
    void (async () => {
      const meldung = $("t-meldung");
      const art = $<HTMLSelectElement>("t-art").value as TicketArt;
      const felder = ideenFelderLesen();
      const an = $<HTMLSelectElement>("t-an").value as Empfaenger;
      if (!felder.titel.trim()) return;
      meldung.textContent = "Lege an …";
      try {
        const msTitel = $<HTMLSelectElement>("t-meilenstein").value;
        let meilenstein: number | null = null;
        if (msTitel) {
          const ms = (await (
            await gh("/milestones?state=open&per_page=30")
          ).json()) as { number: number; title: string }[];
          meilenstein = ms.find((m) => m.title === msTitel)?.number ?? null;
        }
        const anfrage = ticketAnfrage(
          art,
          an,
          felder.titel,
          art === "idee" ? ideenBeschreibung(felder) : felder.aenderung,
          login ?? "unbekannt",
          meilenstein,
        );
        const a = await gh("/issues", {
          method: "POST",
          body: JSON.stringify(anfrage.issue),
        });
        const neu = (await a.json()) as { number: number; html_url: string };
        if (anfrage.kommentar) {
          await gh(`/issues/${neu.number}/comments`, {
            method: "POST",
            body: JSON.stringify({ body: anfrage.kommentar }),
          });
        }
        meldung.replaceChildren(
          document.createTextNode("Angelegt: "),
          link(`#${neu.number}`, neu.html_url),
        );
        $<HTMLFormElement>("ticket-form").reset();
        ticketArtAnzeigen();
        void laden();
      } catch (fehler) {
        meldung.textContent =
          fehler instanceof Error ? fehler.message : "Fehler";
      }
    })();
  });
}

verbinde();
void pruefeToken().then(laden);
starteTakt();
