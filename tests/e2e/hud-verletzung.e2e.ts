import { test, expect, type Page } from "@playwright/test";
import { verletzungsStufe } from "../../src/data/verletzung";
import { frameZeit } from "./messwerte";

async function bildzeit(page: Page) {
  const ms = await page.evaluate(async () => {
    // Gleiche Kameraposition, echtes Rendering; keine Sim-Uhr.
    const naechstes = () =>
      new Promise<number>((resolve) => requestAnimationFrame(resolve));
    const start = await naechstes();
    let ende = start;
    for (let i = 0; i < 12; i++) ende = await naechstes();
    return ende - start;
  });
  return frameZeit(ms, 12);
}

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 640, height: 720 },
]) {
  test(`HL-76: HUD bei 100/60/30/10 LP (${viewport.width} × ${viewport.height})`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize(viewport);
    await page.goto("/?seed=1");
    await page
      .getByRole("button", { name: "Spielen", exact: true })
      .first()
      .click();
    await expect(
      page.getByRole("button", { name: "In den Graben" }),
    ).toBeVisible();
    await page.keyboard.press("BracketLeft");
    await page
      .getByRole("button", { name: "Unverwundbar: aus", exact: true })
      .click();
    await page.keyboard.press("BracketLeft");
    await page
      .getByRole("button", { name: "In den Graben", exact: true })
      .click();
    await expect
      .poll(() => page.evaluate(() => document.pointerLockElement?.id))
      .toBe("gameCanvas");
    // Das echte HUD zeichnet weiter. Für reproduzierbare Bilder der Stufen
    // duplizieren wir nur seine Rand-Ebene (kein Eingriff in Spielwerte).
    await page.evaluate(() => {
      const original = document.querySelector<HTMLElement>(
        ".hdl-hud__verletzung",
      )!;
      const kopie = original.cloneNode(true) as HTMLElement;
      kopie.id = "test-verletzung";
      kopie.style.transition = "none";
      original.style.display = "none";
      original.after(kopie);
    });
    const rand = page.locator("#test-verletzung");
    const messung: Record<string, number> = {};
    for (const lp of [100, 60, 30, 10]) {
      const stufe = verletzungsStufe(lp);
      await rand.evaluate((el, stufe) => {
        el.dataset.stufe = String(stufe);
      }, stufe);
      await expect(rand).toHaveCSS(
        "opacity",
        ["0", "0.55", "0.85", "1"][stufe]!,
      );
      await expect(page.locator(".hdl-hud__wave")).toBeVisible();
      await expect(page.locator(".hdl-hud__bruestung")).toBeVisible();
      await expect(page.locator(".hdl-hud__ausdauer")).toBeVisible();
      await expect(page.locator(".hdl-hud__ammo-count")).toBeVisible();
      await expect(page.locator(".hdl-hud__crosshair")).toBeVisible();
      await expect(page.locator(".hdl-hud__lp-zahl")).toBeHidden();
      await testInfo.attach(
        `HUD-${viewport.width}x${viewport.height}-${lp}LP`,
        {
          body: await page.screenshot(),
          contentType: "image/png",
        },
      );
      if (lp === 100 || lp === 10)
        messung[`${lp}LP_ms_pro_Bild`] = await bildzeit(page);
    }
    await testInfo.attach("Bildzeit ohne/mit Verletzungsrand", {
      body: JSON.stringify(messung, null, 2),
      contentType: "application/json",
    });
  });
}
