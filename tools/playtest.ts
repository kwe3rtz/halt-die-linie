// `npm run playtest [-- --einsaetze N --etappen N --profil id --waffe id --alle --json]`:
// spielt komplette Einsätze mit Bots durch (Balance-Bot, Issue #139).
// Saaten 1..N je Profil, gleiche Saaten ergeben exakt dieselben Zahlen.
// Mehrere Profile laufen als eigene Prozesse nebeneinander (`--seriell`: nacheinander).
import { spawn } from "node:child_process";
import {
  PROFILE,
  STANDARD_MAX_ETAPPEN,
  spieleProfil,
  tabelle,
  type ProfilAuswertung,
} from "./playtest-lauf";

const args = process.argv.slice(2);
const wert = (name: string): string | undefined => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const zahlArg = (name: string, standard: number): number => {
  const roh = wert(name);
  if (roh === undefined) {
    return standard;
  }
  const n = Number(roh);
  if (!Number.isInteger(n) || n < 1) {
    console.error(`--${name} muss eine ganze Zahl ≥ 1 sein, nicht „${roh}“.`);
    process.exit(1);
  }
  return n;
};

const einsaetze = zahlArg("einsaetze", 500);
const maxEtappen = zahlArg("etappen", STANDARD_MAX_ETAPPEN);
const langwaffe = wert("waffe");
const profilArg = wert("profil");
const profile =
  profilArg !== undefined
    ? PROFILE.filter((p) => p.id === profilArg)
    : PROFILE.filter((p) => args.includes("--alle") || !p.optional);
if (profile.length === 0) {
  console.error(
    `Unbekanntes Profil „${profilArg}“. Möglich: ${PROFILE.map((p) => p.id).join(", ")}.`,
  );
  process.exit(1);
}

/** Ein Profil in einem Kindprozess spielen; liefert dessen JSON-Auswertung. */
function imKind(id: string): Promise<ProfilAuswertung> {
  return new Promise((ok, fehler) => {
    const kind = spawn(
      process.execPath,
      [
        process.argv[1] ?? "",
        "tools/playtest.ts",
        "--",
        "--profil",
        id,
        "--einsaetze",
        String(einsaetze),
        "--etappen",
        String(maxEtappen),
        ...(langwaffe === undefined ? [] : ["--waffe", langwaffe]),
        "--json",
      ],
      { stdio: ["ignore", "pipe", "inherit"] },
    );
    let aus = "";
    kind.stdout.on("data", (d: Buffer) => {
      aus += d.toString();
    });
    kind.on("close", (code) => {
      if (code !== 0) {
        fehler(new Error(`Profil ${id} endete mit Code ${code}`));
        return;
      }
      const roh = JSON.parse(aus) as { auswertungen: ProfilAuswertung[] };
      const erste = roh.auswertungen[0];
      if (erste === undefined) {
        fehler(new Error(`Profil ${id}: keine Auswertung`));
        return;
      }
      ok(erste);
    });
  });
}

async function main(): Promise<void> {
  const start = Date.now();
  const parallel = profile.length > 1 && !args.includes("--seriell");
  const auswertungen = parallel
    ? await Promise.all(profile.map((p) => imKind(p.id)))
    : profile.map((p) => spieleProfil(p, einsaetze, { maxEtappen, langwaffe }));
  if (args.includes("--json")) {
    console.log(
      JSON.stringify({ einsaetze, maxEtappen, auswertungen }, null, 2),
    );
    return;
  }
  console.log(tabelle(auswertungen));
  console.log(
    `\n${einsaetze} Einsätze je Profil, bis Etappe ${maxEtappen}, ${((Date.now() - start) / 1000).toFixed(1)} s`,
  );
}

void main();
