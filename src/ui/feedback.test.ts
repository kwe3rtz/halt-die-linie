// @vitest-environment jsdom
import { createInput } from "../input";
import { afterEach, describe, expect, it, vi } from "vitest";
import { STANDARD_EINSTELLUNGEN } from "../data/einstellungen";
import { createMenue } from "./einstellungen";
import { stoppTexte } from "./stopp";
import { createStoppBildschirm } from "./stoppansicht";
import { createGefallenBildschirm, gefallenTexte } from "./gefallen";
import { createSim, kampfwerte, neuerFortschritt } from "../sim";
import { sektorGreybox } from "../data/sektor";
import {
  createFeedback,
  feedbackKontext,
  type FeedbackFenster,
} from "./feedback";
import type { FeedbackKontext } from "./feedback-versand";

const kontext: FeedbackKontext = {
  etappe: 3,
  welle: 2,
  waffen: "M98, Grabenspaten",
  saat: 7,
  spielversion: "abcdef",
  browser: "Testbrowser",
  bildschirmgroesse: "1600 × 900",
};
const name = "Feedback / Bug melden";
function taste(text: string, root: ParentNode = document) {
  const b = [...root.querySelectorAll("button")].find(
    (k) => k.textContent === text,
  );
  if (!b) throw new Error("Knopf fehlt: " + text);
  return b;
}
const feld = <T extends HTMLElement>(sel: string) => {
  const el = document.querySelector<T>(sel);
  if (!el) throw new Error("Feld fehlt: " + sel);
  return el;
};

describe("Feedback-Fenster (#141)", () => {
  let feedback: FeedbackFenster | null;
  afterEach(() => {
    feedback?.dispose();
    feedback = null;
    document.body.replaceChildren();
  });

  it("ohne Ziel gibt es weder Formular noch Knopf", () => {
    feedback = createFeedback(document.body, {
      ziel: undefined,
      kontext: () => kontext,
      speicher: null,
    });
    expect(feedback).toBeNull();
    const m = createMenue(document.body, STANDARD_EINSTELLUNGEN, {
      onAendern: vi.fn(),
      onWeiter: vi.fn(),
    });
    const s = createStoppBildschirm(document.body, {
      onVorruecken: vi.fn(),
      onHeimkehren: vi.fn(),
    });
    const g = createGefallenBildschirm(document.body, { onWeiter: vi.fn() });
    m.zeigen();
    expect(document.body.textContent).not.toContain(name);
    m.dispose();
    s.dispose();
    g.dispose();
  });

  it("zeigt in Pause, Stopp und Gefallen denselben Zugang, nicht im Hauptmenü oder Unterstand", () => {
    feedback = createFeedback(document.body, {
      ziel: "https://example.com/test",
      kontext: () => kontext,
      speicher: null,
    })!;
    const m = createMenue(document.body, STANDARD_EINSTELLUNGEN, {
      onAendern: vi.fn(),
      onWeiter: vi.fn(),
      feedback,
    });
    const s = createStoppBildschirm(document.body, {
      onVorruecken: vi.fn(),
      onHeimkehren: vi.fn(),
      feedback,
    });
    const g = createGefallenBildschirm(document.body, {
      onWeiter: vi.fn(),
      feedback,
    });
    const knopf = taste(name, feld(".hdl-menue"));
    m.hauptmenue(vi.fn());
    expect(knopf.hidden).toBe(true);
    m.zeigen("Zurück");
    expect(knopf.hidden).toBe(true);
    m.zeigen();
    expect(knopf.hidden).toBe(false);
    knopf.click();
    expect(feld<HTMLDialogElement>(".hdl-feedback").open).toBe(true);
    m.verbergen();
    expect(feld<HTMLDialogElement>(".hdl-feedback").open).toBe(false);
    const state = createSim(7, sektorGreybox).getState();
    const f = neuerFortschritt();
    s.zeigen(stoppTexte(state.einsatz, 0, kampfwerte(f, f.ausruestung)));
    taste(name, feld(".hdl-bildschirm:not(.hdl-bildschirm--gefallen)")).click();
    expect(feld<HTMLDialogElement>(".hdl-feedback").open).toBe(true);
    s.verbergen();
    expect(feld<HTMLDialogElement>(".hdl-feedback").open).toBe(false);
    g.zeigen(gefallenTexte(state.einsatz, 0));
    taste(name, feld(".hdl-bildschirm--gefallen")).click();
    expect(feld<HTMLDialogElement>(".hdl-feedback").open).toBe(true);
    g.verbergen();
    expect(feld<HTMLDialogElement>(".hdl-feedback").open).toBe(false);
    m.dispose();
    s.dispose();
    g.dispose();
  });

  it("liest die tatsächliche Etappe, Welle, Waffen und Saat aus dem Einsatz", () => {
    const data = feedbackKontext(
      {
        einsatz: { etappe: 8 },
        wave: { welle: 4 },
        player: {
          hand: "nebenwaffe",
          haende: [
            { hand: "langwaffe", defId: "langgewehr-m98" },
            { hand: "nebenwaffe", defId: "pistole-p08" },
            { hand: "nahkampf", defId: "grabenspaten" },
          ],
        },
      },
      23,
      "abc456",
      window,
    );
    expect(data).toMatchObject({
      etappe: 8,
      welle: 4,
      saat: 23,
      spielversion: "abc456",
    });
    expect(data.waffen).toContain("Pistole P08 (in der Hand)");
    expect(data.waffen).toContain("Grabenspaten");
    expect(data.browser).toBe(window.navigator.userAgent);
  });

  it("zeigt exakt die Metadaten vor dem Absenden und bestätigt Erfolg", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(null, { status: 204 }));
    feedback = createFeedback(document.body, {
      ziel: "https://example.com/test",
      kontext: () => kontext,
      fetcher,
      speicher: null,
    })!;
    const ausloeser = document.createElement("button");
    document.body.append(ausloeser);
    feedback.zeigen(ausloeser);
    const dialog = feld<HTMLDialogElement>(".hdl-feedback");
    for (const wert of Object.values(kontext))
      expect(dialog.textContent).toContain(String(wert));
    const beschreibung = feld<HTMLTextAreaElement>(".hdl-feedback textarea");
    expect(beschreibung.maxLength).toBe(1000);
    beschreibung.value = "Ein Test";
    feld<HTMLInputElement>('.hdl-feedback input[value="4"]').click();
    feld<HTMLSelectElement>(".hdl-feedback select").value = "Fehler";
    feld<HTMLFormElement>(".hdl-feedback form").dispatchEvent(
      new Event("submit", { bubbles: true, cancelable: true }),
    );
    await vi.waitFor(() =>
      expect(dialog.textContent).toContain("Meldung gesendet"),
    );
    expect(fetcher).toHaveBeenCalledTimes(1);
    const init = fetcher.mock.calls[0]?.[1];
    expect(JSON.parse(String(init?.body))).toEqual({
      ...kontext,
      art: "Fehler",
      bewertung: 4,
      text: "Ein Test",
    });
    expect(taste("Senden", dialog).disabled).toBe(true);
    taste("Schließen", dialog).click();
    expect(dialog.open).toBe(false);
    expect(document.activeElement).toBe(ausloeser);
  });

  it("Fehler bleibt sichtbar, Text bleibt erhalten, Schließen ist möglich", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockRejectedValue(new Error("offline"));
    feedback = createFeedback(document.body, {
      ziel: "https://example.com/test",
      kontext: () => kontext,
      fetcher,
      speicher: null,
    })!;
    const b = document.createElement("button");
    document.body.append(b);
    feedback.zeigen(b);
    const text = feld<HTMLTextAreaElement>(".hdl-feedback textarea");
    text.value = "Testtext";
    feld<HTMLInputElement>('.hdl-feedback input[value="5"]').click();
    feld<HTMLFormElement>(".hdl-feedback form").dispatchEvent(
      new Event("submit", { bubbles: true, cancelable: true }),
    );
    await vi.waitFor(() =>
      expect(feld(".hdl-feedback").textContent).toContain("nicht gesendet"),
    );
    expect(text.value).toBe("Testtext");
    taste("Schließen", feld(".hdl-feedback")).click();
    expect(feld<HTMLDialogElement>(".hdl-feedback").open).toBe(false);
    feedback.zeigen(b);
    expect(taste("Senden", feld(".hdl-feedback")).disabled).toBe(true);
  });

  it("verhindert Spiel-Tastenkürzel beim Schreiben", () => {
    feedback = createFeedback(document.body, {
      ziel: "https://example.com/test",
      kontext: () => kontext,
      speicher: null,
    })!;
    const b = document.createElement("button");
    document.body.append(b);
    feedback.zeigen(b);
    const listener = vi.fn();
    window.addEventListener("keydown", listener);
    try {
      feld(".hdl-feedback textarea").dispatchEvent(
        new KeyboardEvent("keydown", { key: "t", bubbles: true }),
      );
      expect(listener).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener("keydown", listener);
    }
  });
  it("lässt das Loslassen durch, damit eine gehaltene Lauftaste nicht klemmt", () => {
    feedback = createFeedback(document.body, {
      ziel: "https://example.com/test",
      kontext: () => kontext,
      speicher: null,
    })!;
    const b = document.createElement("button");
    document.body.append(b);
    feedback.zeigen(b);
    const input = createInput(document.createElement("canvas"));
    try {
      window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyW" }));
      expect(input.poll().move.y).toBe(1);
      feld(".hdl-feedback textarea").dispatchEvent(
        new KeyboardEvent("keyup", { code: "KeyW", bubbles: true }),
      );
      expect(input.poll().move.y).toBe(0);
    } finally {
      input.dispose();
    }
  });
});
