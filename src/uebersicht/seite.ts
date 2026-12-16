import { abhaengigkeiten, stand, tag, type Eintrag } from "./stand";
type Aufgabe = Eintrag & {
  number: number;
  title: string;
  body: string | null;
  created_at: string;
  labels: { name: string }[];
  assignees: { login: string }[];
  user: { login: string } | null;
};
const repo = "kwe3rtz/halt-die-linie";
const info = document.querySelector<HTMLElement>("#stand")!;
const haupt = document.querySelector("main")!;
function element<K extends keyof HTMLElementTagNameMap>(
  el: HTMLElement,
  name: K,
  text = "",
) {
  const kind = document.createElement(name);
  kind.textContent = text;
  el.append(kind);
  return kind;
}
function hat(a: Aufgabe, label: string) {
  return a.labels.some((l) => l.name === label);
}
async function laden() {
  info.textContent = "Aufgaben werden geladen …";
  const daten: Aufgabe[] = [];
  const signal = AbortSignal.timeout(15000);
  for (let seite = 1; ; seite++) {
    const antwort = await fetch(
      "https://api.github.com/repos/" +
        repo +
        "/issues?state=all&per_page=100&page=" +
        seite,
      { signal },
    );
    if (!antwort.ok) throw Error();
    daten.push(...(await antwort.json()));
    if (!antwort.headers.get("link")?.includes('rel="next"')) break;
  }
  const pakete = daten.filter((a) => !a.pull_request && hat(a, "paket"));
  if (!pakete.length) throw Error();
  const offen = pakete
    .filter((a) => a.state === "open")
    .sort((a, b) => a.number - b.number);
  const jetzt = Date.now();
  const { fertig, gesamt, tage } = stand(daten, jetzt);
  info.textContent = "";
  element(
    info,
    "strong",
    "Version 1 · " + fertig + " von " + gesamt + " Paketen fertig",
  );
  const balken = element(info, "progress");
  balken.max = gesamt;
  balken.value = fertig;
  balken.setAttribute("aria-label", "Fortschritt von Version 1");
  element(
    info,
    "p",
    tage === null
      ? "Keine Abschlüsse in den letzten 14 Tagen. Ein Termin lässt sich noch nicht schätzen."
      : tage === 0
        ? "Version 1 ist abgeschlossen."
        : "Fertig etwa am " +
          new Date(jetzt + tage * tag).toLocaleDateString("de-DE") +
          " · geschätzt aus dem Tempo der letzten 14 Tage",
  );
  const nav = element(haupt, "nav");
  function vorschau(a: Aufgabe) {
    return daten.find(
      (p) =>
        p.pull_request &&
        p.state === "open" &&
        new RegExp("Closes\\s+#" + a.number + "\\b", "i").test(p.body ?? ""),
    );
  }
  function status(a: Aufgabe) {
    const pr = vorschau(a);
    const testbereit = (eintrag: Aufgabe) =>
      hat(eintrag, "zum-testen") || hat(eintrag, "geprueft");
    if (testbereit(a) || (pr && testbereit(pr))) return "Zum Testen";
    if (hat(a, "frage")) return "Rückfrage";
    if (a.assignees.length || hat(a, "in-arbeit") || pr) return "Vergeben";
    return hat(a, "bereit") ? "Frei" : "In Planung";
  }
  const ideen = daten.filter(
    (a) => !a.pull_request && a.state === "open" && hat(a, "idee"),
  );
  for (const [i, titel] of [
    "Zum Testen",
    "Vergeben",
    "Frei",
    "Rückfrage",
    "In Planung",
    "Ideen",
  ].entries()) {
    const idee = titel === "Ideen";
    const liste = idee ? ideen : offen.filter((a) => status(a) === titel);
    const bereich = element(haupt, "section");
    bereich.id = "gruppe-" + i;
    element(nav, "a", titel + " (" + liste.length + ")").href =
      "#" + bereich.id;
    element(bereich, "h2", titel);
    if (!liste.length) element(bereich, "p", "Zurzeit keine Einträge.");
    for (const a of liste) {
      const zeile = element(bereich, "article");
      const links = element(zeile, "div");
      element(links, "strong", a.title);
      if (idee) {
        element(
          links,
          "small",
          (a.user?.login ?? "Unbekannt") +
            " · " +
            new Date(a.created_at).toLocaleDateString("de-DE"),
        );
        element(
          links,
          "p",
          (a.body ?? "").split("---")[0]?.trim().slice(0, 320),
        );
      } else {
        const namen =
          a.assignees.map((m) => m.login).join(", ") ||
          "Noch niemand zugewiesen";
        element(
          links,
          "small",
          namen +
            (hat(a, "codex") ? " · Codex" : "") +
            (hat(a, "in-arbeit") ? " · in Arbeit" : ""),
        );
        const deps = abhaengigkeiten(a.body ?? "").map((id) => {
          const ziel = pakete.find(
            (p) => id === "#" + p.number || p.title.startsWith(id + ":"),
          );
          return (
            id +
            (ziel?.state === "closed"
              ? " (abgeschlossen)"
              : ziel
                ? " (offen)"
                : "")
          );
        });
        if (deps.length) element(links, "p", "Hängt ab von " + deps.join(", "));
        const pr = vorschau(a);
        if (pr)
          element(zeile, "a", "Spiel testen").href =
            "https://kwe3rtz.github.io/halt-die-linie/pr-" + pr.number + "/";
        else if (titel === "Zum Testen")
          element(links, "small", "Noch keine eigene Vorschau verfügbar.");
      }
      element(
        zeile,
        "a",
        idee ? "Auf GitHub ansehen" : "Aufgabe #" + a.number,
      ).href = "https://github.com/" + repo + "/issues/" + a.number;
    }
  }
}
laden().catch(() => {
  haupt.replaceChildren();
  info.textContent =
    "GitHub-Daten sind gerade nicht verfügbar. Prüfe deine Verbindung oder versuche es später erneut. ";
  element(info, "button", "Erneut laden").onclick = () => location.reload();
});
