import { afterEach, describe, expect, it, vi } from "vitest";
import { createServer, type Server } from "node:http";
import {
  createFeedbackVersand,
  feedbackZiel,
  webhookInhalt,
  type FeedbackMeldung,
} from "./feedback-versand";

const meldung: FeedbackMeldung = {
  art: "Fehler",
  bewertung: 4,
  text: "Brett fehlt",
  etappe: 2,
  welle: 3,
  waffen: "Langgewehr M98, Grabenspaten",
  saat: 12,
  spielversion: "abc123",
  browser: "Testbrowser",
  bildschirmgroesse: "1920 × 1080",
};

describe("Feedback-Versand (#141)", () => {
  let server: Server | undefined;
  afterEach(async () => {
    if (server) {
      server.closeAllConnections();
      await new Promise<void>((resolve) => server!.close(() => resolve()));
      server = undefined;
    }
  });

  it("deaktiviert leere, ungültige und unsichere Zieladressen", () => {
    for (const ziel of [
      undefined,
      "",
      "   ",
      "kein URL",
      "javascript:alert(1)",
      "http://example.com",
      "https://name:pass@example.com",
    ]) {
      expect(feedbackZiel(ziel)).toBeNull();
    }
    expect(feedbackZiel(" https://formspree.io/f/demo ")).toBe(
      "https://formspree.io/f/demo",
    );
    expect(feedbackZiel("http://127.0.0.1:8080/test")).not.toBeNull();
  });

  it("sendet nur die sichtbaren Angaben, bei Discord ohne Erwähnungen", () => {
    expect(webhookInhalt("https://formspree.io/f/demo", meldung)).toEqual(
      meldung,
    );
    const discord = webhookInhalt("https://discord.com/api/webhooks/1/test", {
      ...meldung,
      text: "@everyone",
    });
    expect(discord).toMatchObject({ allowed_mentions: { parse: [] } });
    expect(JSON.stringify(discord)).toContain("@everyone");
    for (const wert of Object.values(meldung).filter(
      (v) => v !== meldung.text,
    )) {
      expect(JSON.stringify(discord)).toContain(String(wert));
    }
  });

  it("überträgt die ausgewählten Felder an einen echten lokalen Test-Webhook", async () => {
    let erhalten: unknown;
    server = createServer((req, res) => {
      let body = "";
      req.on("data", (chunk: Buffer) => {
        body += chunk.toString();
      });
      req.on("end", () => {
        erhalten = JSON.parse(body);
        expect(req.method).toBe("POST");
        expect(req.headers["content-type"]).toContain("application/json");
        res.writeHead(204).end();
      });
    });
    await new Promise<void>((resolve) =>
      server!.listen(0, "127.0.0.1", resolve),
    );
    const adresse = server.address();
    if (!adresse || typeof adresse === "string")
      throw new Error("Kein Testport");
    const versand = createFeedbackVersand({
      ziel: `http://127.0.0.1:${adresse.port}/test`,
      speicher: null,
    });
    expect(await versand.senden(meldung)).toEqual({ ok: true });
    expect(erhalten).toEqual(meldung);
  });

  it("weist leere, zu lange und ungültig bewertete Meldungen vor dem Netz ab", async () => {
    const fetcher = vi.fn<typeof fetch>();
    const versand = createFeedbackVersand({
      ziel: "https://example.com/test",
      fetcher,
      speicher: null,
    });
    for (const teil of [
      { text: "  " },
      { text: "x".repeat(1001) },
      { bewertung: 0 },
      { bewertung: 5.5 },
    ]) {
      expect((await versand.senden({ ...meldung, ...teil })).ok).toBe(false);
    }
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("sperrt sofort für 60 s, auch parallele Anfragen und Fehler", async () => {
    let jetzt = 100_000;
    const fetcher = vi
      .fn<typeof fetch>()
      .mockRejectedValue(new Error("offline"));
    const v = createFeedbackVersand({
      ziel: "https://example.com/test",
      fetcher,
      jetzt: () => jetzt,
      speicher: null,
    });
    const erste = v.senden(meldung);
    expect((await v.senden(meldung)).ok).toBe(false);
    expect((await erste).ok).toBe(false);
    expect(fetcher).toHaveBeenCalledTimes(1);
    jetzt += 59_999;
    expect(v.wartezeitMs()).toBe(1);
    expect((await v.senden(meldung)).ok).toBe(false);
    jetzt += 1;
    fetcher.mockResolvedValue(new Response(null, { status: 204 }));
    expect(await v.senden(meldung)).toEqual({ ok: true });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("behält die Sperre nach Neuladen und ohne verfügbaren Speicher", async () => {
    let wert: string | null = null;
    const speicher = {
      getItem: () => wert,
      setItem: (_k: string, v: string) => {
        wert = v;
      },
    };
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(null, { status: 204 }));
    const optionen = {
      ziel: "https://example.com/test",
      fetcher,
      jetzt: () => 100_000,
      speicher,
    };
    await createFeedbackVersand(optionen).senden(meldung);
    expect(createFeedbackVersand(optionen).wartezeitMs()).toBe(60_000);
    const gesperrt = {
      getItem: () => {
        throw new Error("gesperrt");
      },
      setItem: () => {
        throw new Error("gesperrt");
      },
    };
    const v = createFeedbackVersand({ ...optionen, speicher: gesperrt });
    expect(await v.senden(meldung)).toEqual({ ok: true });
    expect(v.wartezeitMs()).toBe(60_000);
  });

  it("meldet HTTP-Fehler ohne Erfolg", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(null, { status: 429 }));
    const v = createFeedbackVersand({
      ziel: "https://example.com/test",
      fetcher,
      speicher: null,
    });
    expect(await v.senden(meldung)).toMatchObject({
      ok: false,
      hinweis: expect.stringContaining("429"),
    });
  });
});
