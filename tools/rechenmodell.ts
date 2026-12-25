// `npm run modell [-- können]`: druckt die Tabellen aus design.md §16.3 mit
// denselben Funktionen, die Spiel und Korridor-Test nutzen (§16.4, Weg A).
import { REFERENZ_KOENNEN } from "../src/data/rechenmodell";
import { UPGRADES } from "../src/data/upgrades";
import { langgewehrM98, nahkampfwaffen } from "../src/data/waffen";
import {
  etappenTabelle,
  leistung,
  simuliereReferenzspieler,
  tiefsteHaltbareEtappe,
} from "../src/sim/rechenmodell";
import { startAusruestung } from "../src/sim/fortschritt";
import { kampfwerte, traegtGekauftes, vollausbau } from "../src/sim/upgrades";

const arg = process.argv[2];
const koennen =
  arg === undefined ? REFERENZ_KOENNEN : Number(arg.replace(",", "."));
if (!Number.isFinite(koennen) || koennen <= 0) {
  console.error(`Können muss eine Zahl > 0 sein, nicht „${arg}“.`);
  process.exit(1);
}

const zahl = (x: number, stellen = 2): string =>
  x.toFixed(stellen).replace(".", ",");
const minSek = (s: number | null): string => {
  if (s === null) {
    return "–";
  }
  const r = Math.round(s); // erst runden, sonst „2:60“
  return `${Math.floor(r / 60)}:${String(r % 60).padStart(2, "0")}`;
};
const spielweiseText = (s: string): string =>
  s === "schuetze" ? "Schütze" : "Grabenkämpfer";

console.log(`Rechenmodell, Können ${zahl(koennen, 1)}\n`);
console.log(
  "| Etappe | Gegner | HP-Faktor | Sold | Start: L/D | Dauer Start | Vollausbau: L/D | Dauer voll |",
);
console.log(
  "| ------ | ------ | --------- | ---- | ---------- | ----------- | --------------- | ---------- |",
);
for (const z of etappenTabelle(koennen, 12)) {
  console.log(
    `| ${z.etappe} | ${z.gegner} | ${zahl(z.hpFaktor, 1)} | ${z.sold} | ${zahl(z.start.ld)} | ${minSek(z.start.dauerS)} | ${zahl(z.voll.ld)} (${spielweiseText(z.voll.spielweise)}) | ${minSek(z.voll.dauerS)} |`,
  );
}

console.log(
  "\n| Können | Etappen bis alles gekauft | Spielzeit | Einsätze | Rekord |",
);
console.log(
  "| ------ | ------------------------- | --------- | -------- | ------ |",
);
for (const kk of [0.8, 1, 1.2]) {
  const r = simuliereReferenzspieler(kk);
  console.log(
    `| ${zahl(kk, 1)} | ${zahl(r.etappenBisAllesGekauft, 1)} | ~${Math.round(r.minuten)} min | ${r.einsaetze} | ${r.rekord} |`,
  );
}
if (![0.8, 1, 1.2].includes(koennen)) {
  const r = simuliereReferenzspieler(koennen);
  console.log(
    `| ${zahl(koennen, 1)} | ${zahl(r.etappenBisAllesGekauft, 1)} | ~${Math.round(r.minuten)} min | ${r.einsaetze} | ${r.rekord} |`,
  );
}

const voll = vollausbau();
const m98 = {
  ...startAusruestung(),
  langwaffe: { art: "gekauft" as const, id: langgewehrM98.id },
};
// Wie der Referenzspieler: Er trägt, was er kauft.
const uSchuetze = {
  ...voll,
  grabendolch: 0,
  grabenkeule: 0,
  scharfspaten: 0,
  nahkampfdrill: 0,
};
const uGraben = { ...voll, spitzgeschoss: 0, ladedrill: 0 };
const spielweisen = [
  [
    "Schütze",
    kampfwerte({ upgrades: uSchuetze }, traegtGekauftes(uSchuetze, m98)),
  ],
  [
    "Grabenkämpfer",
    kampfwerte(
      { upgrades: uGraben },
      traegtGekauftes(uGraben, { ...startAusruestung(), langwaffe: null }),
    ),
  ],
] as const;
console.log("\nTiefste haltbare Etappe bei Vollausbau je Spielweise:");
for (const [name, k] of spielweisen) {
  const n = tiefsteHaltbareEtappe(k, koennen);
  const sw = spielweiseText(leistung(k, Math.max(1, n), koennen).spielweise);
  console.log(`  ${name}: Etappe ${n} (gerechnet als ${sw})`);
}

console.log("\nTiefste haltbare Etappe je Nahkampfwaffe (Vollausbau, HL-72):");
for (const w of nahkampfwaffen) {
  const tiefe = (langwaffe: typeof m98.langwaffe | null): number =>
    tiefsteHaltbareEtappe(
      kampfwerte(
        { upgrades: voll },
        {
          ...traegtGekauftes(voll, m98),
          langwaffe,
          nahkampf: { art: "gekauft", id: w.id },
        },
      ),
      koennen,
    );
  console.log(
    `  ${w.name}: ${tiefe(m98.langwaffe)} mit M98, ${tiefe(null)} ohne`,
  );
}

// Ohne die Wahlwaffen (HL-71), die zählen nicht zum Ausbau.
const summe = UPGRADES.filter((u) => !u.wahl).reduce(
  (s, u) => s + u.preise.reduce((a, b) => a + b, 0),
  0,
);
console.log(`\nSumme aller Preise: ${summe} Sold`);
