import { test, expect } from "@playwright/test";
import { build } from "esbuild";
import { fileURLToPath } from "node:url";

test("HL-78: Tab halten, Spiel läuft weiter, leeres und volles Inventar", async ({
  page,
}, testInfo) => {
  await page.goto("/?seed=1");
  const knopf = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.keyboard.press("Tab");
  await expect(page.locator(".hdl-inventar")).toBeHidden();
  await knopf("Spielen").first().click();
  await page.keyboard.press("BracketLeft");
  await knopf("Unverwundbar: aus").click();
  await page.keyboard.press("BracketLeft");
  await knopf("In den Graben").click();
  await expect
    .poll(() => page.evaluate(() => document.pointerLockElement?.id))
    .toBe("gameCanvas");
  await page.keyboard.press("F3");
  const debug = page.locator(".hdl-debug");
  await expect(debug).toContainText(/tick\s+\d+/);
  const tick = async () =>
    Number((await debug.innerText()).match(/tick\s+(\d+)/)?.[1]);
  await page.keyboard.down("Tab");
  const inventar = page.locator(".hdl-inventar");
  try {
    await expect(inventar).toBeVisible();
    await expect(inventar).toContainText("Brotbeutel 0/4");
    await expect(inventar).toContainText("Ladestreifen");
    const vorher = await tick();
    await expect.poll(tick).toBeGreaterThan(vorher);
    await page.keyboard.press("F3");
    await testInfo.attach("Inventar-leer", {
      body: await page.screenshot(),
      contentType: "image/png",
    });
  } finally {
    await page.keyboard.up("Tab");
  }
  await expect(inventar).toBeHidden();
  // Für das volle Bild dieselbe UI mit festen Beispieldaten, während der
  // Hintergrund weiter rendert. Kein Eingriff in Spielstand oder Sim.
  const bundle = await build({
    entryPoints: [
      fileURLToPath(new URL("./inventar-fixture.ts", import.meta.url)),
    ],
    bundle: true,
    write: false,
    format: "iife",
    define: { "import.meta.env.BASE_URL": JSON.stringify("/") },
  });
  await page.addScriptTag({ content: bundle.outputFiles[0]!.text });
  const voll = page.locator(".hdl-inventar:visible");
  await expect(voll).toContainText("Brotbeutel 4/4");
  await expect(voll).toContainText("Bandelier");
  await expect
    .poll(() =>
      voll
        .locator("img")
        .evaluateAll((els) =>
          els.every(
            (el) =>
              (el as HTMLImageElement).complete &&
              (el as HTMLImageElement).naturalWidth > 0,
          ),
        ),
    )
    .toBe(true);
  await testInfo.attach("Inventar-voll", {
    body: await page.screenshot(),
    contentType: "image/png",
  });
  await page.setViewportSize({ width: 640, height: 720 });
  await testInfo.attach("Inventar-voll-schmal", {
    body: await page.screenshot(),
    contentType: "image/png",
  });
});
