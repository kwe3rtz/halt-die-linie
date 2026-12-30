// HL-79a: misst, ob Laufen sich lohnt. Spielt eine Etappe mit dem Linien-Bot
// (läuft zum Geräusch oder bleibt stehen) und zählt:
//   überstanden = der Mann lebt am Ende,
//   ganze Linie = überstanden und kein Segment war je offen.
// `npx vite-node tools/duell.ts -- --bot laeuft|steht --etappe 1 --n 200 [--von 1]`
// Gleiche Saaten ergeben exakt dieselben Zahlen.
import { abschnitt, sektorGreybox } from "../src/data/sektor";
import { neuerFortschritt } from "../src/sim/fortschritt";
import { createSim } from "../src/sim/index";
import { kampfwerte, simOptionen } from "../src/sim/upgrades";
import { neuerLinienBot } from "./playtest-lauf";

const DT = 1 / 30;
const args = process.argv.slice(2);
const wert = (n: string, vorgabe: string): string => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 ? (args[i + 1] ?? vorgabe) : vorgabe;
};
const laeuft = wert("bot", "laeuft") === "laeuft";
const etappe = Number(wert("etappe", "1"));
const n = Number(wert("n", "50"));
const von = Number(wert("von", "1"));

let ueberstanden = 0;
let ganze = 0;
let dauer = 0;
for (let saat = von; saat < von + n; saat += 1) {
  const f = neuerFortschritt();
  const o = simOptionen(kampfwerte(f, { ...f.ausruestung }));
  const sim = createSim(saat, sektorGreybox, {
    waves: true,
    ...o,
    abschnitt,
    etappe,
  });
  const bot = neuerLinienBot(laeuft);
  let offen = false;
  let t = 0;
  for (let i = 0; i < 1200 / DT; i += 1) {
    const s = sim.getState();
    if (s.einsatz.phase === "gefallen" || s.einsatz.phase === "stopp") {
      break;
    }
    if (s.ereignisse.some((e) => e.art === "segmentOffen")) {
      offen = true;
    }
    sim.tick(bot.entscheide(s), DT);
    t += DT;
  }
  const s = sim.getState();
  if (s.einsatz.phase === "stopp") {
    ueberstanden += 1;
    dauer += t;
    if (!offen) {
      ganze += 1;
    }
  }
}
console.log(
  JSON.stringify({
    bot: laeuft ? "laeuft" : "steht",
    etappe,
    von,
    n,
    ueberstanden,
    ganzeLinie: ganze,
    dauerS: ueberstanden > 0 ? Math.round(dauer / ueberstanden) : 0,
  }),
);
