// HL-30 Zentrale: lädt die öffentlichen GitHub-Daten, zeigt Radar, Brett und
// KI-Export. Mit optionalem Token (nur localStorage) auch Entscheidungen und
// Schnell-Tickets. Auswertung in `logik.ts`.
import "./zentrale.css";
import {
  entscheidungsKommentar,
  kiJson,
  kiMarkdown,
  lage as werteAus,
  MAXIMILIAN,
  PAGES,
  REPO,
  ticketAnfrage,
  vorschauUrl,
  type Daten,
  type Entscheidung,
  type Karte,
  type Lage,
  type TicketArt,
} from "./logik";

const API = `https://api.github.com/repos/${REPO}`;
const TOKEN_KEY = "hdl-zentrale-token";
type Filter = "alle" | "meine" | "codex" | "s4mw" | "blocker";

const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;

let aktuell: Lage | null = null;
let standText = "";
let filter: Filter = "alle";
let login: string | null = null;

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

function passt(k: Karte): boolean {
  switch (filter) {
    case "meine":
      return k.zustaendig.wer === "claude" || k.wartetAufMax;
    case "codex":
      return k.zustaendig.wer === "codex";
    case "s4mw":
      return k.zustaendig.wer === "s4mw";
    case "blocker":
      return k.blocker !== null || k.wartetAufMax;
    default:
      return true;
  }
}

function karte(k: Karte, mitEntscheidung: boolean): HTMLElement {
  const box = el(
    "article",
    `karte ${k.blocker ?? ""} ${k.wartetAufMax ? "wartet" : ""}`,
  );
  const titel = link("", k.url, "karte__titel");
  titel.append(el("b", "", `#${k.nummer} `), document.createTextNode(k.titel));
  box.append(titel);
  const meta = el("div", "karte__meta");
  if (k.zustaendig.wer !== "frei" || k.art === "issue") {
    meta.append(
      el("span", `marke marke--${k.zustaendig.wer}`, k.zustaendig.text),
    );
  }
  for (const l of k.labels) {
    if (["paket", "codex", "chatgpt"].includes(l) || l.startsWith("größe"))
      continue;
    meta.append(el("span", "marke", l));
  }
  if (k.imBuendel !== null)
    meta.append(el("span", "marke", `im Bündel #${k.imBuendel}`));
  if (k.wartetAufMax) meta.append(el("span", "marke", "wartet auf Maximilian"));
  if (k.vorschau)
    meta.append(link("Vorschau ↗", k.vorschau, "karte__vorschau"));
  box.append(meta);
  if (k.blockerText)
    box.append(el("div", "karte__hinweis", `⛔ ${k.blockerText}`));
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

function spalte(id: string, karten: Karte[], mitEntscheidung = false) {
  const ziel = $(id);
  const sichtbar = karten.filter(passt);
  ziel.replaceChildren(
    ...(sichtbar.length
      ? sichtbar.map((k) => karte(k, mitEntscheidung))
      : [el("p", "leise", "–")]),
  );
  const zaehler = document.getElementById(id.replace("s-", "z-"));
  if (zaehler) zaehler.textContent = String(sichtbar.length);
}

function feld(id: string, titel: string, punkte: HTMLElement[]) {
  const ul = el("ul");
  ul.append(
    ...(punkte.length ? punkte : [el("li", "gut leise", "alles frei")]),
  );
  $(id).replaceChildren(el("h3", "", titel), ul);
}

function punkt(stufe: string, text: string, url?: string): HTMLLIElement {
  const li = el("li", stufe);
  if (url) li.append(link(text, url));
  else li.textContent = text;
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
    bl.textContent = `Aktuelles Test-Bündel öffnen (#${l.buendel.number})`;
    bl.removeAttribute("aria-disabled");
  } else {
    bl.removeAttribute("href");
    bl.textContent = "Kein Test-Bündel offen";
    bl.setAttribute("aria-disabled", "true");
  }

  // Radar
  feld("radar-max", "Wartet auf Maximilian", [
    ...l.wartetAufMax.entscheidungen.map((k) =>
      punkt("gelb", `Entscheidung: #${k.nummer} ${k.titel}`, k.url),
    ),
    ...l.wartetAufMax.abnahmen.map((k) =>
      punkt("gelb", `Abnahme: #${k.nummer} ${k.titel}`, k.vorschau ?? k.url),
    ),
  ]);
  feld("radar-mitbauer", "Mitbauer & KIs", [
    ...l.leerlauf.map((w) =>
      punkt(
        "rot",
        `Leerlauf: ${w} hat kein Issue mit „bereit“ oder „in-arbeit“`,
      ),
    ),
    ...l.abhaengig.map((b) =>
      punkt(
        b.stufe,
        `#${b.karte.nummer} (${b.karte.zustaendig.text}) wartet: ${b.grund}`,
        b.karte.url,
      ),
    ),
  ]);
  feld("radar-stau", "Repo-Hygiene / Stau", [
    ...l.stau.dependabot.map((k) =>
      punkt("gelb", `Dependabot: #${k.nummer}`, k.url),
    ),
    ...l.stau.alt
      .slice(0, 8)
      .map((k) =>
        punkt("leise", `> 2 Tage still: #${k.nummer} ${k.titel}`, k.url),
      ),
    ...(l.stau.alt.length > 8
      ? [punkt("leise", `… und ${l.stau.alt.length - 8} weitere`)]
      : []),
  ]);

  // Brett
  spalte("s-entscheidung", l.spalten.entscheidung, true);
  spalte("s-arbeit", l.spalten.arbeit);
  spalte("s-pruefung", l.spalten.pruefung);
  spalte("s-fertig", l.spalten.fertig);
  $("buendel-zaehler").textContent =
    `${l.buendelBereit.bereit} von ${l.buendelBereit.ziel} PRs für nächstes Bündel bereit`;

  $("ki-radar-summary").textContent = kiMarkdown(l, standText);
  $("ticket").hidden = !token();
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

function verbinde() {
  $<HTMLAnchorElement>("live").href = `${PAGES}/`;
  $("neu-laden").addEventListener("click", () => void laden());

  for (const b of document.querySelectorAll<HTMLButtonElement>(
    "[data-filter]",
  )) {
    b.addEventListener("click", () => {
      filter = b.dataset.filter as Filter;
      for (const x of document.querySelectorAll("[data-filter]")) {
        x.setAttribute("aria-pressed", String(x === b));
      }
      zeichne();
    });
  }

  $("kopiere-md").addEventListener("click", (e) => {
    if (aktuell)
      kopiere(kiMarkdown(aktuell, standText), e.currentTarget as HTMLElement);
  });
  $("kopiere-json").addEventListener("click", (e) => {
    if (aktuell)
      kopiere(kiJson(aktuell, standText), e.currentTarget as HTMLElement);
  });

  const dialog = $<HTMLDialogElement>("einstellungen");
  $("zahnrad").addEventListener("click", () => {
    $<HTMLInputElement>("token").value = token() ?? "";
    dialog.showModal();
  });
  $("token-speichern").addEventListener("click", () => {
    setzeToken($<HTMLInputElement>("token").value.trim() || null);
    void pruefeToken().then(laden);
  });
  $("token-loeschen").addEventListener("click", () => {
    setzeToken(null);
    $<HTMLInputElement>("token").value = "";
    void pruefeToken().then(laden);
  });

  $("ticket-form").addEventListener("submit", (e) => {
    e.preventDefault();
    void (async () => {
      const meldung = $("t-meldung");
      const titel = $<HTMLInputElement>("t-titel").value;
      if (!titel.trim()) return;
      const anfrage = ticketAnfrage(
        $<HTMLSelectElement>("t-art").value as TicketArt,
        titel,
        $<HTMLTextAreaElement>("t-text").value,
        login ?? "unbekannt",
      );
      meldung.textContent = "Lege an …";
      try {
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
