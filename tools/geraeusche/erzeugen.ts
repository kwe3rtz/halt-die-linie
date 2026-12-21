// `npm run geraeusche [-- --plan] [--nur id,id] [--max-credits N]`:
// erzeugt fehlende Geräusche aus `tools/geraeusche/liste.json` über ElevenLabs
// (#166) nach `public/assets/geraeusche/`. Läuft über den GitHub-Knopf
// „Geräusche erzeugen“ (.github/workflows/geraeusche.yml); der Schlüssel kommt
// aus den Geheimnissen ELEVENLABS_API_KEY_FIRMA bzw. ELEVENLABS_API_KEY_PRIVAT und landet nie im Spiel.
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

/** Fehler sichtbar machen: im Log, auf GitHub als Annotation und in der Zusammenfassung. */
function abbruch(text: string): never {
  console.log(process.env.GITHUB_ACTIONS ? `::error::${text}` : text);
  if (process.env.GITHUB_STEP_SUMMARY)
    writeFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      `## Geräusche\n\n❌ ${text}\n`,
      {
        flag: "a",
      },
    );
  process.exit(1);
}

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
  abbruch(`Liste fehlerhaft: ${fehler.join(" · ")}`);
}
const unbekannt = nur.filter((id) => !liste.some((g) => g.id === id));
if (unbekannt.length > 0) {
  abbruch(`Unbekannte IDs: ${unbekannt.join(", ")}`);
}
if (!Number.isFinite(maxCredits) || maxCredits <= 0) {
  abbruch(`--max-credits muss eine Zahl > 0 sein`);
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
if (schluessel.length === 0)
  abbruch(
    "Kein Schlüssel: Die Geheimnisse ELEVENLABS_API_KEY_FIRMA und ELEVENLABS_API_KEY_PRIVAT fehlen oder sind leer (GitHub → Settings → Secrets and variables → Actions → Repository secrets).",
  );
let k = 0;

const bericht: string[] = [];
let ok = 0;
/** Anfrage an ElevenLabs; Netzfehler werden zu Status 0 statt eines Absturzes. */
const erzeuge = async (
  key: string,
  g: Geraeusch,
): Promise<{
  status: number;
  ok: boolean;
  text: () => Promise<string>;
  bytes: () => Promise<ArrayBuffer>;
}> => {
  try {
    const res = await fetch(`${API}/sound-generation?output_format=${FORMAT}`, {
      method: "POST",
      headers: { "xi-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify(anfrage(g)),
    });
    return {
      status: res.status,
      ok: res.ok,
      text: () => res.text(),
      bytes: () => res.arrayBuffer(),
    };
  } catch (e) {
    const grund =
      e instanceof Error
        ? `${e.message} ${String((e as { cause?: unknown }).cause ?? "")}`
        : String(e);
    return {
      status: 0,
      ok: false,
      text: () => Promise.resolve(`Netzfehler: ${grund}`),
      bytes: () => Promise.resolve(new ArrayBuffer(0)),
    };
  }
};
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
    console.log(bericht[bericht.length - 1]);
    // Kein Guthaben, falscher Schlüssel, zu viele Anfragen oder kein Netz: der Rest scheitert genauso.
    if ([0, 401, 402, 403, 429].includes(res.status)) {
      leer = true;
      break;
    }
    continue;
  }
  const pfad = `${ZIEL}/${a.datei}`;
  if (existsSync(pfad)) continue;
  writeFileSync(pfad, new Uint8Array(await res.bytes()));
  ok += 1;
  bericht.push(`✅ ${a.datei} – ${a.geraeusch.wofuer}`);
  console.log(bericht[bericht.length - 1]);
}

console.log(`Erzeugt: ${ok} von ${auftraege.length}`);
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
if (ok === 0)
  abbruch(
    `Nichts erzeugt. Erster Fehler: ${bericht.find((b) => b.startsWith("❌")) ?? "unbekannt"}`,
  );
