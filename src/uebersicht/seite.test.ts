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
test.each([
  ["zum-testen", ""],
  ["geprueft", ""],
  ["", "zum-testen"],
  ["", "geprueft"],
])(
  "Zum Testen mit Issue-Label %s und PR-Label %s auf der nächsten Seite",
  async (issueLabel, prLabel) => {
    const daten = {
      number: 51,
      title: "HL-23: Test",
      labels: [{ name: "paket" }, { name: issueLabel }],
      state: "open",
      assignees: [{ login: "Max" }],
    };
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          Response.json(
            [
              daten,
              {
                number: 38,
                title: "Einstellungen",
                state: "closed",
                closed_at: null,
                labels: [],
                milestone: { title: "Version 1" },
              },
            ],
            { headers: { link: '<url>; rel="next"' } },
          ),
        )
        .mockResolvedValueOnce(
          Response.json([
            {
              number: 89,
              state: "open",
              body: "Closes #51",
              pull_request: {},
              labels: [{ name: prLabel }],
            },
          ]),
        ),
    );
    await import("./seite");
    await vi.waitFor(() =>
      expect(document.querySelector('a[href$="/pr-89/"]')).toBeTruthy(),
    );
    expect(document.querySelector("nav")?.textContent).toContain(
      "Zum Testen (1)",
    );
    expect(document.querySelector("#stand")?.textContent).toContain("1 von 1");
    expect(document.body.textContent).toContain("Max");
  },
);
