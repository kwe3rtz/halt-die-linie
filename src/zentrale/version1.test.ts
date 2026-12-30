// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { VERSION1_URL, zeigeVersion1 } from "./version1";

describe("Link zu Version 1 (HL-80)", () => {
  let a: HTMLAnchorElement;
  beforeEach(() => {
    document.body.innerHTML = new DOMParser().parseFromString(
      readFileSync("zentrale/index.html", "utf8"),
      "text/html",
    ).body.innerHTML;
    a = document.getElementById("version1") as HTMLAnchorElement;
  });

  const erwarteGesperrt = () => {
    expect(a.hasAttribute("href")).toBe(false);
    expect(a.getAttribute("aria-disabled")).toBe("true");
    expect(a.textContent?.trim()).toBe("Version 1 folgt");
  };

  it("vor der Antwort und ohne Ordner /v1/ gibt es keinen toten Link", async () => {
    erwarteGesperrt();
    await zeigeVersion1(a, async () => new Response("", { status: 404 }));
    erwarteGesperrt();
  });

  it("ohne Netz bleibt der Knopf gesperrt, statt zu werfen", async () => {
    await zeigeVersion1(a, () => Promise.reject(new Error("offline")));
    erwarteGesperrt();
  });

  it("liegt Version 1 dort, führt der Knopf hin", async () => {
    const holen = vi.fn(async () => new Response("", { status: 200 }));
    await zeigeVersion1(a, holen);
    expect(holen).toHaveBeenCalledWith(VERSION1_URL, { method: "HEAD" });
    expect(a.href).toBe("https://kwe3rtz.github.io/halt-die-linie/v1/");
    expect(a.hasAttribute("aria-disabled")).toBe(false);
    expect(a.textContent).toBe("Version 1 spielen");
  });
});
