import { test, expect } from "@playwright/test";

test("HL-77: Einstellungen, Auflösung und Pause", async ({
  page,
}, testInfo) => {
  await page.goto("/?seed=1");
  const knopf = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const canvas = page.locator("#gameCanvas");
  await knopf("Einstellungen").click();
  const aufloesung = page.locator('select[name="aufloesung"]');
  await expect(aufloesung).toHaveValue("100");
  const breite = await canvas.evaluate((e) => (e as HTMLCanvasElement).width);
  await aufloesung.selectOption("50");
  await expect
    .poll(() => canvas.evaluate((e) => (e as HTMLCanvasElement).width))
    .toBeCloseTo(breite / 2, 0);
  await testInfo.attach("Grafik", {
    body: await page.screenshot(),
    contentType: "image/png",
  });
  await page.reload();
  await knopf("Einstellungen").click();
  await expect(aufloesung).toHaveValue("50");
  await knopf("Grafik zurücksetzen").click();
  await expect(aufloesung).toHaveValue("100");
  await knopf("Fadenkreuz").click();
  await testInfo.attach("Fadenkreuz", {
    body: await page.screenshot(),
    contentType: "image/png",
  });
  await page.keyboard.press("Escape");
  await knopf("Spielen").first().click();
  await knopf("In den Graben").click();
  await expect
    .poll(() => page.evaluate(() => document.pointerLockElement?.id))
    .toBe("gameCanvas");
  // Echte Pause über Browser-Mausfang.
  await page.evaluate(() => document.exitPointerLock());
  await expect(knopf("Weiterspielen")).toBeVisible();
  await testInfo.attach("Pause", {
    body: await page.screenshot(),
    contentType: "image/png",
  });
  await knopf("Einsatz verlassen").click();
  await testInfo.attach("Abbruch-Rückfrage", {
    body: await page.screenshot(),
    contentType: "image/png",
  });
  await page.keyboard.press("Escape");
  await expect(knopf("Weiterspielen")).toBeVisible();
  await knopf("Einsatz verlassen").click();
  await knopf("Einsatz endgültig verlassen").click();
  await expect(knopf("In den Graben")).toBeVisible();
});
