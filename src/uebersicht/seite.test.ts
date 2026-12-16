// @vitest-environment jsdom
import { vi } from "vitest";
beforeEach(() => {
  vi.resetModules();
  document.body.innerHTML = '<div id="stand"></div><main></main>';
});
afterEach(() => vi.unstubAllGlobals());
test("zeigt bei Netzfehler einen erneuten Versuch", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error()));
  await import("./seite");
  await vi.waitFor(() =>
    expect(document.querySelector("button")?.textContent).toBe("Erneut laden"),
  );
});
test("verbindet Aufgaben mit der Vorschau auf der nächsten Seite", async () => {
  const daten = {
    number: 51,
    title: "HL-23: Test",
    labels: [{ name: "paket" }, { name: "zum-testen" }],
    state: "open",
    assignees: [{ login: "Max" }],
  };
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(
        Response.json([daten], { headers: { link: '<url>; rel="next"' } }),
      )
      .mockResolvedValueOnce(
        Response.json([
          { number: 89, state: "open", body: "Closes #51", pull_request: {} },
        ]),
      ),
  );
  await import("./seite");
  await vi.waitFor(() =>
    expect(document.querySelector('a[href$="/pr-89/"]')).toBeTruthy(),
  );
  expect(document.body.textContent).toContain("Max");
});
