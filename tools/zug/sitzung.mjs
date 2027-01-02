/* global window, document, console, process, setTimeout */
// Hält eine Zug-Modus-Sitzung offen. Befehle kommen aus tools/zug/ausgabe/befehl.txt.
import { chromium } from "@playwright/test";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const hier = join(dirname(fileURLToPath(import.meta.url)), "ausgabe");
const lauf = process.argv[2] ?? "lauf";
const aus = join(hier, "screenshots", lauf);
const befehlDatei = join(hier, "befehl.txt");
mkdirSync(aus, { recursive: true });
if (existsSync(befehlDatei)) unlinkSync(befehlDatei);

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.E2E_CHROMIUM_PFAD || undefined,
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--disable-dev-shm-usage",
  ],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.setDefaultTimeout(20000);
await page.goto("http://127.0.0.1:5173/?seed=1&zug=1", {
  waitUntil: "networkidle",
});
await page.getByRole("button", { name: "Spielen", exact: true }).click();
await page.getByRole("button", { name: "In den Graben", exact: true }).click();
await page.waitForFunction(() => window.hdlZug && window.hdlZug.sicht);

let nr = 0;
async function speichern(label) {
  const sicht = await page.evaluate(() => window.hdlZug.sicht());
  const hud = await page.locator("body").innerText();
  await page.screenshot({ path: join(aus, `${label}.png`) });
  writeFileSync(join(aus, `${label}.json`), JSON.stringify(sicht, null, 2));
  writeFileSync(join(aus, `${label}.txt`), hud);
  writeFileSync(
    join(hier, "aktuell.json"),
    JSON.stringify({ lauf, label, sicht, hud }, null, 2),
  );
  console.log("BEREIT", label);
}

await speichern("zug-00");

while (true) {
  if (!existsSync(befehlDatei)) {
    await new Promise((r) => setTimeout(r, 200));
    continue;
  }
  const roh = readFileSync(befehlDatei, "utf8").trim();
  unlinkSync(befehlDatei);
  if (roh === "stopp") break;
  nr += 1;
  // Ein Tippfehler beendet die Sitzung nicht, sondern steht in `fehler`.
  const { sicht, fehler } = await page.evaluate((b) => {
    try {
      return { sicht: window.hdlZug.zug(b), fehler: null };
    } catch (e) {
      return { sicht: window.hdlZug.sicht(), fehler: String(e) };
    }
  }, roh);
  const label = `zug-${String(nr).padStart(2, "0")}`;
  const hud = await page.locator("body").innerText();
  await page.screenshot({ path: join(aus, `${label}.png`) });
  writeFileSync(join(aus, `${label}.json`), JSON.stringify(sicht, null, 2));
  writeFileSync(join(aus, `${label}.txt`), hud);
  writeFileSync(
    join(hier, "aktuell.json"),
    JSON.stringify({ lauf, label, befehl: roh, fehler, sicht, hud }, null, 2),
  );
  console.log("ZUG", nr, roh);
}
await browser.close();
