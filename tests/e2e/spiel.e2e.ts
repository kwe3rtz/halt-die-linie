import { test, expect, type CDPSession, type Page } from "@playwright/test";
import { langgewehrM98, pistoleP08 } from "../../src/data/waffen";
import { ZIEHEN_S } from "../../src/data/mann";
import { besteFrameZeit, frameZeit, pruefeMesswerte } from "./messwerte";
import { readFileSync } from "node:fs";

const richtwert: { frameMs: number } = JSON.parse(
  readFileSync(new URL("./richtwert.json", import.meta.url), "utf8"),
);

const HUD = {
  munition: ".hdl-hud__ammo-count",
  nachladen: ".hdl-hud__reload",
  hand: ".hdl-hud__hand--aktiv",
  debug: ".hdl-debug",
};
const SEKUNDEN = 1000;

async function ladestand(page: Page) {
  const text = await page.locator(HUD.munition).innerText();
  const treffer = /^(\d+)\s*·\s*(\d+)/.exec(text);
  if (!treffer) throw new Error(`Munitionsanzeige nicht lesbar: ${text}`);
  return { imLauf: Number(treffer[1]), gesamt: Number(treffer[2]) };
}

async function debugZahl(page: Page, muster: RegExp): Promise<number> {
  const text = await page.locator(HUD.debug).innerText();
  const treffer = muster.exec(text);
  if (!treffer) throw new Error(`F3-Anzeige unvollständig: ${text}`);
  return Number(treffer[1]);
}

const tick = (page: Page) => debugZahl(page, /tick\s+(\d+)/);
const gegner = (page: Page) => debugZahl(page, /gegner\s+(\d+) lebend/);

async function mausGefangen(page: Page) {
  await expect
    .poll(() => page.evaluate(() => document.pointerLockElement?.id), {
      message: "Die Maus muss tatsächlich im Spiel gefangen sein.",
    })
    .toBe("gameCanvas");
}

async function schiessen(page: Page, anzahl: number, kadenz: number) {
  for (let i = 0; i < anzahl; i++) {
    await mausGefangen(page);
    const vorher = await ladestand(page);
    await page.mouse.down();
    await page.mouse.up();
    await expect
      .poll(() => ladestand(page), {
        message: `Schuss ${i + 1} von ${anzahl} muss genau eine Patrone verbrauchen.`,
      })
      .toEqual({ imLauf: vorher.imLauf - 1, gesamt: vorher.gesamt - 1 });
    // Nicht bloß eine feste Wartezeit: auch bei ruckelnder Software-Grafik
    // muss die Sim nach der Kadenz tatsächlich wieder schussbereit sein.
    if (i < anzahl - 1) {
      const t = await tick(page);
      await expect
        .poll(() => tick(page), {
          message: "Die Sim muss bis zum nächsten Schuss weiterlaufen.",
        })
        .toBeGreaterThanOrEqual(t + Math.ceil(3600 / kadenz) + 2);
    }
  }
}

async function nachladen(page: Page, voll: number) {
  const vorher = await ladestand(page);
  expect(vorher.imLauf).toBeLessThan(voll);
  // R wird als gehaltene Taste gelesen, nicht als Klick-Merker.
  await page.keyboard.down("r");
  try {
    await expect(
      page.locator(HUD.nachladen),
      "Nachladen muss beginnen.",
    ).toBeVisible();
  } finally {
    await page.keyboard.up("r");
  }
  await expect
    .poll(async () => (await ladestand(page)).imLauf, {
      message: "Das ausgerüstete Magazin muss nach dem Nachladen voll sein.",
    })
    .toBe(voll);
  await expect(page.locator(HUD.nachladen)).toBeHidden();
}

async function handWechseln(page: Page, taste: string, name: string) {
  await page.keyboard.press(taste);
  await expect(page.locator(HUD.hand)).toContainText(name);
  const t = await tick(page);
  const s =
    taste === "1"
      ? ZIEHEN_S.langwaffe
      : taste === "2"
        ? ZIEHEN_S.nebenwaffe
        : ZIEHEN_S.nahkampf;
  await expect
    .poll(() => tick(page))
    .toBeGreaterThanOrEqual(t + Math.ceil(s * 60) + 2);
}

/** Richtet den echten Input-Layer auf denselben Blick wie die bisherige
 * manuelle Lastprobe aus; keine Sim- oder Renderer-Interna werden ersetzt. */
async function blickZurBruestwehr(page: Page) {
  for (let versuch = 0; versuch < 3; versuch++) {
    const text = await page.locator(HUD.debug).innerText();
    const m = /yaw\/pit\s+([-\d.]+) \/ ([-\d.]+)/.exec(text);
    if (!m) throw new Error("Blickrichtung lässt sich nicht aus F3 lesen.");
    const yaw = Number(m[1]);
    const pitch = Number(m[2]);
    // Standardempfindlichkeit und Blick-Sensitivität aus src/sim/index.ts.
    const deltaYaw = Math.atan2(Math.sin(-yaw), Math.cos(-yaw));
    if (Math.abs(deltaYaw) < 0.04 && Math.abs(pitch + 0.15) < 0.04) return;
    await page.locator("#gameCanvas").dispatchEvent("pointermove", {
      movementX: Math.round(deltaYaw / 0.0022),
      movementY: Math.round((pitch + 0.15) / 0.0022),
      buttons: 0,
    });
    const t = await tick(page);
    await expect.poll(() => tick(page)).toBeGreaterThan(t + 2);
  }
  const text = await page.locator(HUD.debug).innerText();
  throw new Error(`Blick für Lastprobe nicht stabil: ${text}`);
}

async function heap(cdp: CDPSession): Promise<number> {
  // Lebender JS-Heap vergleichbar messen, unabhängig vom Zeitpunkt der letzten
  // automatischen GC. Das ist nicht der GPU-/Gesamt-RAM des Rechners.
  await cdp.send("HeapProfiler.collectGarbage");
  const { metrics } = await cdp.send("Performance.getMetrics");
  const wert = metrics.find((m) => m.name === "JSHeapUsedSize")?.value;
  if (wert === undefined || !Number.isFinite(wert) || wert <= 0) {
    throw new Error("Chromium meldet keinen gültigen JSHeapUsedSize.");
  }
  return wert;
}

async function laufendeFrameZeit(page: Page, dauerMs: number) {
  // Ungeglättete rAF-Zeitstempel erfassen. Der Spiel-Loop selbst klemmt dt
  // bei 250 ms; die Regression soll auch längere Hänger mitzählen.
  const ergebnis = await page.evaluate(
    (dauer) =>
      new Promise<{ dauerMs: number; intervalle: number }>(
        (resolve, reject) => {
          let start = 0;
          let intervalle = 0;
          requestAnimationFrame((t) => {
            start = t;
            const messen = (jetzt: number) => {
              if (document.pointerLockElement?.id !== "gameCanvas") {
                reject(new Error("Spiel während der Frame-Messung pausiert."));
                return;
              }
              intervalle++;
              if (jetzt - start >= dauer) {
                resolve({ dauerMs: jetzt - start, intervalle });
              } else {
                requestAnimationFrame(messen);
              }
            };
            requestAnimationFrame(messen);
          });
        },
      ),
    dauerMs,
  );
  return {
    ...ergebnis,
    frameMs: frameZeit(ergebnis.dauerMs, ergebnis.intervalle),
  };
}

test("startet, schießt, lädt nach und bleibt unter Last spielbar", async ({
  page,
}, testInfo) => {
  const fehler: string[] = [];
  page.on("pageerror", (e) => fehler.push(`Seitenfehler: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") fehler.push(`Konsole: ${m.text()}`);
  });
  page.on("requestfailed", (r) =>
    fehler.push(`Netzfehler: ${r.url()} – ${r.failure()?.errorText}`),
  );
  page.on("response", (r) => {
    if (r.status() >= 400) fehler.push(`HTTP ${r.status()}: ${r.url()}`);
  });

  try {
    await test.step("Hauptmenü, Unterstand, Pistole kaufen, Graben", async () => {
      // Feste Saat: sonst wechseln Startplatz und Welle bei jedem Lauf.
      await page.goto("/?seed=1");
      await page
        .getByRole("button", { name: "Spielen", exact: true })
        .first()
        .click();
      await expect(
        page.getByRole("button", { name: "In den Graben" }),
      ).toBeVisible();
      // Startausrüstung hat keine Nebenwaffe. Nur diese über die normale
      // Kauf-Oberfläche holen (keine Änderung des Spielstands von außen).
      await page.keyboard.press("BracketLeft");
      await page
        .getByRole("button", { name: "+500 Sold", exact: true })
        .click();
      await page
        .getByRole("button", { name: "Unverwundbar: aus", exact: true })
        .click();
      await page.keyboard.press("BracketLeft");
      // Die Kaufaktion auch per Tastatur auslösen: das Cheat-Panel kann
      // auf kleinen Viewports den Kaufknopf überdecken.
      await page.locator('button[data-upgrade="pistole"]').press("Enter");
      await expect(
        page.locator('.hdl-unterstand__platz[data-platz="nebenwaffe"]'),
      ).toContainText("Pistole P08");
      await page
        .getByRole("button", { name: "In den Graben", exact: true })
        .click();
      await mausGefangen(page);
      await page.keyboard.press("F3");
      await expect(page.locator(HUD.debug)).toBeVisible();
      await expect(page.locator(HUD.debug)).toContainText(/tick\s+\d+/);
      await expect.poll(() => tick(page)).toBeGreaterThan(0);
    });

    await test.step("zehn bestätigte Schüsse, zwei Nachladungen und drei Waffenplätze", async () => {
      await handWechseln(page, "1", "M98");
      await schiessen(page, 5, langgewehrM98.kadenz);
      await nachladen(page, langgewehrM98.magazin);
      await handWechseln(page, "2", "P08");
      await schiessen(page, 5, pistoleP08.kadenz);
      await nachladen(page, pistoleP08.magazin);
      await handWechseln(page, "3", "Grabenspaten");
      await expect(page.locator(".hdl-hud__ammo")).toBeHidden();
      await handWechseln(page, "1", "M98");
      await expect(page.locator(HUD.munition)).toBeVisible();
    });

    await test.step("30 Tote, 20 s Frame-Zeit und Heap bei 10/60 s", async () => {
      await page.keyboard.press("BracketLeft");
      await page
        .getByRole("button", { name: "Lastprobe: 30 Tote", exact: true })
        .click();
      await page.keyboard.press("BracketLeft");
      // Chromium hat nach dem Lösen der Maus eine kurze Wiederfang-Sperre.
      await page.waitForTimeout(1200);
      await page
        .getByRole("button", { name: "Weiterspielen", exact: true })
        .click();
      await mausGefangen(page);
      await blickZurBruestwehr(page);
      await expect.poll(() => gegner(page)).toBeGreaterThanOrEqual(30);
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Performance.enable");
      try {
        const beginn = Date.now();
        const wartenBis = (s: number) =>
          page.waitForTimeout(Math.max(0, beginn + s * SEKUNDEN - Date.now()));
        const tick0 = await tick(page);
        await wartenBis(10);
        await mausGefangen(page);
        const heap10 = await heap(cdp);
        const tick10 = await tick(page);
        const frames = await laufendeFrameZeit(page, 20 * SEKUNDEN);
        const tick30 = await tick(page);
        // Zwei weitere Fenster: gewertet wird das beste (Runner-Rauschen, #261).
        const weitere = [
          await laufendeFrameZeit(page, 10 * SEKUNDEN),
          await laufendeFrameZeit(page, 10 * SEKUNDEN),
        ];
        expect(
          tick30,
          "Die Sim muss während der Frame-Messung laufen.",
        ).toBeGreaterThan(tick10 + 60);
        await wartenBis(60);
        await mausGefangen(page);
        const heap60 = await heap(cdp);
        const tick60 = await tick(page);
        expect(
          tick60,
          "Die Sim muss bis zur zweiten Speichermessung laufen.",
        ).toBeGreaterThan(tick0 + 60);
        expect(
          await gegner(page),
          "Die Welle muss noch aktiv sein.",
        ).toBeGreaterThan(0);
        const messung = {
          ...frames,
          frameMs: besteFrameZeit([frames, ...weitere]),
          fenster: [frames, ...weitere].map((f) => Math.round(f.frameMs)),
          richtwertMs: richtwert.frameMs,
          heap10,
          heap60,
          tick0,
          tick10,
          tick30,
          tick60,
        };
        console.log("Messwerte:", JSON.stringify(messung));
        await testInfo.attach("messwerte", {
          body: JSON.stringify(messung, null, 2),
          contentType: "application/json",
        });
        expect(
          pruefeMesswerte(messung),
          "Leistungs- und Speichergrenzen",
        ).toEqual([]);
      } finally {
        await cdp.detach();
      }
    });
  } finally {
    await testInfo.attach("browserfehler", {
      body: fehler.join("\n") || "Keine Browserfehler.",
      contentType: "text/plain",
    });
    expect.soft(fehler, "Keine Konsolen-, Seiten- oder Ladefehler").toEqual([]);
  }
});
