import { expect, test } from "@playwright/test";

// HL-58: der echte Unterstand, mit Vorher-/Nachher-Bildern im Browser-Bericht.
// Nur die beiden geänderten Hintergründe werden für das Vorher-Bild auf
// die CSS-Werte von main zurückgesetzt. Daten und Menü bleiben identisch.
const ALTER_STIL = `
.hdl-bildschirm.hdl-bildschirm--unterstand {
  background:
    radial-gradient(ellipse at 50% 0%, rgba(214, 150, 66, 0.2), transparent 62%),
    rgba(12, 9, 6, 0.93);
}
.hdl-bildschirm--unterstand .hdl-bildschirm__panel {
  background:
    repeating-linear-gradient(180deg, transparent 0 118px, rgba(0, 0, 0, 0.45) 118px 120px),
    repeating-linear-gradient(181deg, rgba(255, 220, 160, 0.025) 0 2px, transparent 2px 7px),
    #2a2119;
}
`;

test("HL-58: Unterstand breit und schmal, Erdnische und lesbare Tafel", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/?seed=1");
  await page
    .getByRole("button", { name: "Spielen", exact: true })
    .first()
    .click();
  const bildschirm = page.locator(".hdl-bildschirm--unterstand");
  const panel = bildschirm.locator(".hdl-bildschirm__panel");
  const start = bildschirm.getByRole("button", { name: "In den Graben" });
  await expect(start).toBeVisible();

  for (const [breite, hoehe] of [
    [1440, 900],
    [600, 800],
  ] as const) {
    await page.setViewportSize({ width: breite, height: hoehe });
    const alterStil = await page.addStyleTag({ content: ALTER_STIL });
    await testInfo.attach(`vorher-${breite}`, {
      body: await page.screenshot(),
      contentType: "image/png",
    });
    await alterStil.evaluate((element) =>
      element.parentNode?.removeChild(element),
    );

    await expect(bildschirm).toHaveCSS(
      "background-image",
      /247-raum-erdnische\.webp/,
    );
    await expect(bildschirm).toHaveCSS(
      "background-size",
      /^cover(?:, cover)*$/,
    );
    const geladen = await bildschirm.evaluate(async (element) => {
      const url =
        getComputedStyle(element).backgroundImage.match(
          /url\("([^"]+)"\)/,
        )?.[1];
      if (!url) return false;
      const bild = new Image();
      bild.src = url;
      await bild.decode();
      return bild.naturalWidth === 1920 && bild.naturalHeight === 1080;
    });
    expect(geladen).toBe(true);
    await expect(start).toBeInViewport({ ratio: 1 });
    expect(
      await panel.evaluate(
        (element) => element.scrollWidth - element.clientWidth,
      ),
    ).toBeLessThanOrEqual(1);
    await testInfo.attach(`nachher-${breite}`, {
      body: await page.screenshot(),
      contentType: "image/png",
    });
  }
});
