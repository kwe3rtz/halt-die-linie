// #141: nur die ausdrücklich angezeigten Daten verlassen das Spiel.
// Die Ziel-URL ist öffentliche Client-Konfiguration, kein geheimer Schlüssel.
export interface FeedbackKontext {
  etappe: number;
  welle: number;
  waffen: string;
  saat: number;
  spielversion: string;
  browser: string;
  bildschirmgroesse: string;
}

export interface FeedbackMeldung extends FeedbackKontext {
  art: "Feedback" | "Fehler";
  bewertung: number;
  text: string;
}

export const FEEDBACK_TEXT_MAX = 1000;
const SPERRE_MS = 60_000;
const TIMEOUT_MS = 15_000;
const SPEICHER_KEY = "hdl-feedback-letzter-versuch";

export const KONTEXT_FELDER = [
  ["etappe", "Etappe"],
  ["welle", "Welle"],
  ["waffen", "Waffen"],
  ["saat", "Saat"],
  ["spielversion", "Spielversion"],
  ["browser", "Browser"],
  ["bildschirmgroesse", "Bildschirmgröße"],
] as const satisfies readonly (readonly [keyof FeedbackKontext, string])[];

/** Nur HTTPS (lokaler HTTP-Testserver ausdrücklich möglich), keine Zugangsdaten. */
export function feedbackZiel(roh: string | undefined): string | null {
  if (!roh?.trim()) return null;
  try {
    const url = new URL(roh.trim());
    const lokal = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (
      url.username ||
      url.password ||
      (url.protocol !== "https:" && !(lokal && url.protocol === "http:"))
    )
      return null;
    return url.href;
  } catch {
    return null;
  }
}

/** Formspree/Relay: flache JSON-Felder. Discord: ein Embed, keine Ping-Erwähnungen. */
export function webhookInhalt(ziel: string, m: FeedbackMeldung) {
  const url = new URL(ziel);
  // Kein Host-Substring-Test: eine fremde Domain ist kein Discord-Webhook.
  if (
    [
      "discord.com",
      "discordapp.com",
      "canary.discord.com",
      "ptb.discord.com",
    ].includes(url.hostname) &&
    /^\/api\/(?:v\d+\/)?webhooks\//.test(url.pathname)
  ) {
    return {
      allowed_mentions: { parse: [] },
      embeds: [
        {
          title: `${m.art} · ${m.bewertung}/5 Sterne`,
          description: m.text,
          fields: KONTEXT_FELDER.map(([key, name]) => ({
            name,
            value: String(m[key]) || "–",
          })),
        },
      ],
    };
  }
  // Explizite Liste statt Verbreiten unbekannter Felder eines Objekts.
  return {
    art: m.art,
    bewertung: m.bewertung,
    text: m.text,
    etappe: m.etappe,
    welle: m.welle,
    waffen: m.waffen,
    saat: m.saat,
    spielversion: m.spielversion,
    browser: m.browser,
    bildschirmgroesse: m.bildschirmgroesse,
  };
}

export type FeedbackErgebnis = { ok: true } | { ok: false; hinweis: string };

export interface FeedbackVersand {
  wartezeitMs(): number;
  laeuft(): boolean;
  senden(meldung: FeedbackMeldung): Promise<FeedbackErgebnis>;
}

/** Auch ein fehlgeschlagener Sendeversuch belegt die Sperre. Nur der Zeitpunkt
 * wird gespeichert, nie Meldung, Metadaten oder Name. Clientseitige Bremse,
 * kein Ersatz für serverseitige Limits eines öffentlichen Webhooks. */
export function createFeedbackVersand(optionen: {
  ziel: string;
  fetcher?: typeof fetch;
  jetzt?: () => number;
  speicher: Pick<Storage, "getItem" | "setItem"> | null;
}): FeedbackVersand {
  const jetzt = optionen.jetzt ?? Date.now;
  const fetcher = optionen.fetcher ?? globalThis.fetch.bind(globalThis);
  let letzterVersuch = -Infinity;
  let laeuft = false;
  function wartezeitMs(): number {
    try {
      const gespeichert = optionen.speicher?.getItem(SPEICHER_KEY);
      const zeit = gespeichert == null ? NaN : Number(gespeichert);
      if (Number.isFinite(zeit) && zeit >= 0 && zeit <= jetzt()) {
        letzterVersuch = Math.max(zeit, letzterVersuch);
      }
    } catch {
      /* privater Modus: Sitzungssperre reicht als Rückfall */
    }
    return Math.max(0, SPERRE_MS - (jetzt() - letzterVersuch));
  }
  return {
    wartezeitMs,
    laeuft: () => laeuft,
    async senden(m) {
      if (
        !["Feedback", "Fehler"].includes(m.art) ||
        !Number.isInteger(m.bewertung) ||
        m.bewertung < 1 ||
        m.bewertung > 5 ||
        !m.text.trim() ||
        m.text.length > FEEDBACK_TEXT_MAX
      ) {
        return {
          ok: false,
          hinweis:
            "Bitte 1–5 Sterne wählen und eine Beschreibung mit höchstens 1000 Zeichen eingeben.",
        };
      }
      if (laeuft || wartezeitMs() > 0) {
        return {
          ok: false,
          hinweis: "Bitte warte eine Minute zwischen zwei Sendeversuchen.",
        };
      }
      letzterVersuch = jetzt();
      try {
        optionen.speicher?.setItem(SPEICHER_KEY, String(letzterVersuch));
      } catch {
        /* Sitzungssperre bleibt wirksam */
      }
      laeuft = true;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
      try {
        const antwort = await fetcher(optionen.ziel, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(webhookInhalt(optionen.ziel, m)),
          credentials: "omit",
          referrerPolicy: "no-referrer",
          redirect: "error",
          signal: controller.signal,
        });
        if (!antwort.ok) {
          return {
            ok: false,
            hinweis: `Meldung nicht gesendet (HTTP ${antwort.status}). Bitte später erneut versuchen.`,
          };
        }
        return { ok: true };
      } catch {
        return {
          ok: false,
          hinweis:
            "Meldung nicht gesendet. Verbindung oder Ziel-Dienst nicht erreichbar. Bitte später erneut versuchen.",
        };
      } finally {
        clearTimeout(timer);
        laeuft = false;
      }
    },
  };
}
