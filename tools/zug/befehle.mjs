/* global window, document, console, process, setTimeout */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const hier = join(dirname(fileURLToPath(import.meta.url)), "ausgabe");
const befehlDatei = join(hier, "befehl.txt");
const aktuell = join(hier, "aktuell.json");
const cmds = process.argv.slice(2);
if (cmds.length === 0) {
  console.error("keine Befehle");
  process.exit(1);
}

function warteFrei() {
  const start = Date.now();
  while (existsSync(befehlDatei)) {
    if (Date.now() - start > 20000) throw new Error("befehl.txt blieb liegen");
  }
}

for (const cmd of cmds) {
  const vorher = existsSync(aktuell)
    ? JSON.parse(readFileSync(aktuell, "utf8")).label
    : "";
  writeFileSync(befehlDatei, `${cmd}\n`);
  if (cmd === "stopp") break;
  const start = Date.now();
  while (true) {
    if (Date.now() - start > 20000) throw new Error(`Timeout bei ${cmd}`);
    if (!existsSync(befehlDatei) && existsSync(aktuell)) {
      const jetzt = JSON.parse(readFileSync(aktuell, "utf8"));
      if (jetzt.label !== vorher && jetzt.befehl === cmd) {
        console.log(
          jetzt.label,
          cmd,
          JSON.stringify({
            fehler: jetzt.fehler,
            hp: jetzt.sicht.hp,
            tot: jetzt.sicht.tot,
            welle: jetzt.sicht.welle,
            phase: jetzt.sicht.phase,
            einsatz: jetzt.sicht.einsatzPhase,
            imLauf: jetzt.sicht.imLauf,
            geraeusche: jetzt.sicht.geraeusche,
          }),
        );
        break;
      }
    }
    await new Promise((r) => setTimeout(r, 150));
  }
}
