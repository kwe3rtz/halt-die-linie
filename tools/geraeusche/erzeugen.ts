// `npm run geraeusche [-- --plan] [--nur id,id] [--max-credits N]`:
// erzeugt fehlende Geräusche aus `tools/geraeusche/liste.json` über ElevenLabs
// (#166) nach `public/assets/geraeusche/`. Läuft über den GitHub-Knopf
// „Geräusche erzeugen“ (.github/workflows/geraeusche.yml); der Schlüssel kommt
// aus dem Geheimnis ELEVENLABS_API_KEY und landet nie im Spiel.
// `--plan` zeigt nur, was fehlt und was es kostet (ohne Schlüssel).
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import {
  anfrage,
  fehlend,
  fehlerInListe,
  imBudget,
  kosten,
  type Geraeusch,
} from "./plan";

const API = "https://api.elevenlabs.io/v1";
const FORMAT = "mp3_44100_96";
const ZIEL = "public/assets/geraeusche";

const args = process.argv.slice(2);
const wert = (name: string): string | undefined => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const nur = (wert("nur") ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const maxCredits = Number(wert("max-credits") ?? "8000");
const nurPlan = args.includes("--plan");

const liste = (
  JSON.parse(readFileSync("tools/geraeusche/liste.json", "utf8")) as {
    geraeusche: Geraeusch[];
  }
).geraeusche;

const fehler = fehlerInListe(liste);
if (fehler.length > 0) {
  console.error(`Liste fehlerhaft:\n- ${fehler.join("\n- ")}`);
  process.exit(1);
}
const unbekannt = nur.filter((id) => !liste.some((g) => g.id === id));
if (unbekannt.length > 0) {
  console.error(`Unbekannte IDs: ${unbekannt.join(", ")}`);
  process.exit(1);
}
if (!Number.isFinite(maxCredits) || maxCredits <= 0) {
  console.error(`--max-credits muss eine Zahl > 0 sein`);
  process.exit(1);
}

mkdirSync(ZIEL, { recursive: true });
const vorhanden = new Set(readdirSync(ZIEL));
const alle = fehlend(liste, vorhanden, nur);
const auftraege = imBudget(alle, maxCredits);
const summe = auftraege.reduce((s, a) => s + kosten(a), 0);

const zeilen = [
  `Fehlend: ${alle.length} Dateien · jetzt dran: ${auftraege.length} · etwa ${summe} Credits (Budget ${maxCredits})`,
  ...auftraege.map(
    (a) => `- ${a.datei} (${kosten(a)} Credits) – ${a.geraeusch.wofuer}`,
  ),
];
if (auftraege.length < alle.length)
  zeilen.push(
    `${alle.length - auftraege.length} weitere passen nicht ins Budget, später erneut starten.`,
  );
console.log(zeilen.join("\n"));
if (nurPlan || auftraege.length === 0) process.exit(0);

// Erst der Firmenzugang, ist der leer, der private (Wunsch Maximilian, 21.12.).
const schluessel = [
  process.env.ELEVENLABS_API_KEY,
  process.env.ELEVENLABS_API_KEY_PRIVAT,
].filter((k): k is string => !!k);
if (schluessel.length === 0) {
  console.error(
    "ELEVENLABS_API_KEY fehlt. Auf GitHub unter Settings → Secrets and variables → Actions anlegen.",
  );
  process.exit(1);
}
let k = 0;

const bericht: string[] = [];
let ok = 0;
const erzeuge = (key: string, g: Geraeusch): Promise<Response> =>
  fetch(`${API}/sound-generation?output_format=${FORMAT}`, {
    method: "POST",
    headers: { "xi-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify(anfrage(g)),
  });
let leer = false;
for (const a of auftraege) {
  let res = await erzeuge(schluessel[k] ?? "", a.geraeusch);
  // Guthaben leer oder Schlüssel ungültig: nächsten Schlüssel nehmen.
  while (
    (res.status === 401 || res.status === 402) &&
    k + 1 < schluessel.length
  ) {
    k += 1;
    bericht.push(`↪ wechsle auf Schlüssel ${k + 1} (${res.status})`);
    res = await erzeuge(schluessel[k] ?? "", a.geraeusch);
  }
  if (!res.ok) {
    const text = (await res.text()).slice(0, 300);
    bericht.push(`❌ ${a.datei}: HTTP ${res.status} ${text}`);
    // Kein Guthaben mehr oder zu viele Anfragen: der Rest scheitert genauso.
    if (res.status === 401 || res.status === 402 || res.status === 429) {
      leer = true;
      break;
    }
    continue;
  }
  const pfad = `${ZIEL}/${a.datei}`;
  if (existsSync(pfad)) continue;
  writeFileSync(pfad, new Uint8Array(await res.arrayBuffer()));
  ok += 1;
  bericht.push(`✅ ${a.datei} – ${a.geraeusch.wofuer}`);
}

const zusammenfassung = `Erzeugt: ${ok} von ${auftraege.length}\n${bericht.join("\n")}`;
console.log(zusammenfassung);
if (process.env.GITHUB_STEP_SUMMARY)
  writeFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    `## Geräusche\n\n${zeilen[0]}\n\n${bericht.join("\n\n")}\n`,
    { flag: "a" },
  );
if (leer)
  console.log(
    "Abgebrochen: kein Guthaben mehr oder Schlüssel ungültig. Bereits erzeugte Dateien kommen trotzdem in den PR.",
  );
if (ok === 0) process.exit(1);
