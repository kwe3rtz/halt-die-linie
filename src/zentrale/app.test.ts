// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";

describe("Schnell-Ticket in der Zentrale (HL-62)", () => {
  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it("übernimmt eine Idee editierbar, legt sie ausdrücklich an und ruft dabei keinen Codex auf", async () => {
    vi.useFakeTimers();
    const html = readFileSync("zentrale/index.html", "utf8");
    document.body.innerHTML = new DOMParser().parseFromString(
      html,
      "text/html",
    ).body.innerHTML;
    localStorage.setItem("hdl-zentrale-token", "test-token");
    const post: { url: string; body: unknown }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string, init?: RequestInit) => {
        if (init?.method === "POST") {
          post.push({
            url: input,
            body: JSON.parse(String(init.body)) as unknown,
          });
          return new Response(
            JSON.stringify({
              number: 999,
              html_url: "https://github.invalid/issues/999",
            }),
          );
        }
        if (input.endsWith("/user"))
          return new Response(JSON.stringify({ login: "kwe3rtz" }));
        if (input.endsWith("/CHANGELOG.md")) return new Response("");
        return new Response("[]");
      }),
    );
    await import("./app");
    const feld = (id: string) =>
      document.getElementById(id) as HTMLInputElement;
    await vi.waitFor(() => expect(feld("ticket").hidden).toBe(false));
    feld("t-ideentext").value =
      "**Titel:** Idee: Nasse Bretter\n## Was soll sich im Spiel ändern?\nBretter wirken nass.\n## Zahlen und Begriffe\nOffen\n## Woran merkt man, dass es fertig ist?\n- Nässe erkennbar\n## Hängt ab von\n#123\n## Besprochen mit\nGemini, 2026-12-23";
    feld("t-uebernehmen").click();
    expect(feld("t-titel").value).toBe("Idee: Nasse Bretter");
    expect(feld("t-text").value).toBe("Bretter wirken nass.");
    expect(feld("t-zahlen").value).toBe("Offen");
    expect(feld("t-fertig").value).toBe("- Nässe erkennbar");
    expect(feld("t-abhaengig").value).toBe("#123");
    expect(feld("t-besprochen").value).toBe("Gemini, 2026-12-23");
    expect(post).toEqual([]);
    feld("t-art").value = "bug";
    feld("t-art").dispatchEvent(new Event("change"));
    expect(feld("t-idee-import").hidden).toBe(true);
    expect(feld("t-idee-felder").hidden).toBe(true);
    feld("t-art").value = "idee";
    feld("t-art").dispatchEvent(new Event("change"));
    expect(feld("t-idee-felder").hidden).toBe(false);
    feld("t-text").value = "Bretter wirken sichtbar nass. @codex";
    feld("t-an").value = "codex";
    feld("t-meilenstein").value = "";
    feld("ticket-form").dispatchEvent(
      new Event("submit", { cancelable: true }),
    );
    await vi.waitFor(() =>
      expect(feld("t-meldung").textContent).toBe("Angelegt: #999"),
    );
    expect(post).toHaveLength(1);
    expect(post[0]?.url).toBe(
      "https://api.github.com/repos/kwe3rtz/halt-die-linie/issues",
    );
    expect(post[0]?.body).toMatchObject({
      title: "Idee: Nasse Bretter",
      labels: ["idee"],
      body: expect.stringContaining("**Abhängig von:** #123"),
    });
    expect(post[0]?.body).toMatchObject({
      body: expect.stringContaining("Bretter wirken sichtbar nass. ＠codex"),
    });
    expect(feld("t-titel").value).toBe("");
    expect(feld("t-ideentext").value).toBe("");
  });
});
