// #141: gemeinsames Feedback-Formular aller drei pausierten Bildschirme.
// Kein Zugriff auf die Sim außer der explizit übergebenen Momentaufnahme.
import { waffenName } from "../data/waffen";
import type { SimState } from "../sim";
import {
  createFeedbackVersand,
  feedbackZiel,
  FEEDBACK_TEXT_MAX,
  KONTEXT_FELDER,
  type FeedbackKontext,
} from "./feedback-versand";

export const FEEDBACK_KNOPF = "Feedback / Bug melden";

export interface FeedbackFenster {
  zeigen(ausloeser: HTMLElement): void;
  /** Nur schließen, wenn das zugehörige Menü bzw. der Bildschirm verschwindet. */
  verbergen(von: HTMLElement): void;
  dispose(): void;
}
export type FeedbackZugang = Pick<FeedbackFenster, "zeigen" | "verbergen">;

/** Aktueller Einsatz, nicht der gespeicherte Spielstand; nur die geforderten Felder. */
export function feedbackKontext(
  state: {
    einsatz: Pick<SimState["einsatz"], "etappe">;
    wave: Pick<SimState["wave"], "welle">;
    player: Pick<SimState["player"], "haende" | "hand">;
  },
  saat: number,
  spielversion: string,
  win: Window,
): FeedbackKontext {
  const waffen = state.player.haende.map(
    ({ defId, hand }) =>
      waffenName(defId) + (hand === state.player.hand ? " (in der Hand)" : ""),
  );
  return {
    etappe: state.einsatz.etappe,
    welle: state.wave.welle,
    waffen: waffen.join(", ") || "–",
    saat,
    spielversion,
    browser: win.navigator.userAgent,
    bildschirmgroesse: `${win.screen.width} × ${win.screen.height}`,
  };
}

const CSS = `
.hdl-feedback {
  box-sizing:border-box; width:min(520px,94vw); max-height:94vh; overflow:auto;
  padding:20px; color:#e6ece0; background:#141712;
  border:1px solid #d8e2d03d; border-radius:4px;
  font:14px/1.45 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;
  z-index:2147483647;
}
.hdl-feedback::backdrop {background:rgba(8,9,8,.78)}
.hdl-feedback h2 {margin:0 0 12px;font-size:22px;letter-spacing:.04em}
.hdl-feedback form {display:grid;gap:12px}
.hdl-feedback label {display:block}
.hdl-feedback input {accent-color:var(--akzent,#b8dc8c)}
.hdl-feedback select,.hdl-feedback textarea {
  box-sizing:border-box;display:block;width:100%;margin-top:5px;padding:8px;
  font:inherit;color:inherit;background:#10120f;border:1px solid #d8e2d044;border-radius:3px;
}
.hdl-feedback textarea {min-height:100px;resize:vertical}
.hdl-feedback fieldset {border:1px solid #d8e2d033;padding:8px;margin:0;min-width:0}
.hdl-feedback__sterne {display:flex;flex-wrap:wrap;gap:12px}
.hdl-feedback__sterne label {white-space:nowrap;cursor:pointer}
.hdl-feedback__zaehler,.hdl-feedback__hinweis {opacity:.78;font-size:12px;margin:5px 0}
.hdl-feedback dl {display:grid;grid-template-columns:max-content minmax(0,1fr);gap:4px 12px;margin:8px 0}
.hdl-feedback dd {margin:0;overflow-wrap:anywhere}
.hdl-feedback dt {color:#bfc7b8}
.hdl-feedback__status {min-height:1.45em;margin:0;color:#e6c66a}
.hdl-feedback__aktionen {display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap}
.hdl-feedback button {padding:8px 14px;font:inherit;color:inherit;background:#d8e2d01f;border:1px solid #d8e2d044;border-radius:3px;cursor:pointer}
.hdl-feedback button[type=submit] {background:var(--akzent,#b8dc8c);color:var(--kontrast,#10120f);font-weight:600}
.hdl-feedback button:disabled {opacity:.45;cursor:default}
.hdl-feedback :focus-visible {outline:2px solid #e6ece0;outline-offset:2px}
`;

function lokalerSpeicher(doc: Document): Storage | null {
  try {
    return doc.defaultView?.localStorage ?? null;
  } catch {
    return null;
  }
}

export function createFeedback(
  parent: HTMLElement,
  optionen: {
    ziel: string | undefined;
    kontext(): FeedbackKontext;
    fetcher?: typeof fetch;
    jetzt?: () => number;
    speicher?: Pick<Storage, "getItem" | "setItem"> | null;
  },
): FeedbackFenster | null {
  const ziel = feedbackZiel(optionen.ziel);
  if (!ziel) return null;
  const doc = parent.ownerDocument;
  const versand = createFeedbackVersand({
    ziel,
    speicher:
      optionen.speicher === undefined
        ? lokalerSpeicher(doc)
        : optionen.speicher,
    ...(optionen.fetcher ? { fetcher: optionen.fetcher } : {}),
    ...(optionen.jetzt ? { jetzt: optionen.jetzt } : {}),
  });
  const el = <K extends keyof HTMLElementTagNameMap>(
    tag: K,
    text?: string,
  ): HTMLElementTagNameMap[K] => {
    const node = doc.createElement(tag);
    if (text !== undefined) node.textContent = text;
    return node;
  };
  if (!doc.getElementById("hdl-feedback-style")) {
    const style = el("style", CSS);
    style.id = "hdl-feedback-style";
    doc.head.append(style);
  }
  const dialog = el("dialog");
  dialog.className = "hdl-feedback";
  dialog.setAttribute("aria-label", FEEDBACK_KNOPF);
  const titel = el("h2", FEEDBACK_KNOPF);
  const form = el("form");
  const artLabel = el("label", "Art der Meldung");
  const art = el("select");
  for (const wert of ["Feedback", "Fehler"] as const) {
    const option = el("option", wert);
    option.value = wert;
    art.append(option);
  }
  artLabel.append(art);
  const gruppe = el("fieldset");
  gruppe.append(el("legend", "Bewertung (1–5 Sterne)"));
  const sterne = el("div");
  sterne.className = "hdl-feedback__sterne";
  const radios: HTMLInputElement[] = [];
  for (let i = 1; i <= 5; i++) {
    const label = el("label");
    const radio = el("input");
    radio.type = "radio";
    radio.name = "hdl-feedback-bewertung";
    radio.value = String(i);
    radio.required = true;
    label.append(radio, ` ${i} ★`);
    sterne.append(label);
    radios.push(radio);
  }
  gruppe.append(sterne);
  const textLabel = el("label", "Beschreibung");
  const text = el("textarea");
  text.maxLength = FEEDBACK_TEXT_MAX;
  text.required = true;
  text.rows = 4;
  text.placeholder =
    "Was ist dir aufgefallen? Bitte keine persönlichen Daten eingeben.";
  const zaehler = el("p");
  zaehler.className = "hdl-feedback__zaehler";
  textLabel.append(text, zaehler);
  const aktualisiereZaehler = () => {
    zaehler.textContent = `${text.value.length}/${FEEDBACK_TEXT_MAX} Zeichen`;
  };
  text.addEventListener("input", aktualisiereZaehler);
  const daten = el("fieldset");
  daten.append(el("legend", "Diese Angaben werden mitgeschickt"));
  const liste = el("dl");
  daten.append(liste);
  const hinweis = el(
    "p",
    "Die Meldung geht an den konfigurierten Feedback-Dienst. Bitte keine Namen oder anderen persönlichen Daten eingeben.",
  );
  hinweis.className = "hdl-feedback__hinweis";
  const status = el("p");
  status.className = "hdl-feedback__status";
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  const wartezeit = el("p");
  wartezeit.className = "hdl-feedback__hinweis";
  const leiste = el("div");
  leiste.className = "hdl-feedback__aktionen";
  const schliessen = el("button", "Schließen");
  schliessen.type = "button";
  const senden = el("button", "Senden");
  senden.type = "submit";
  leiste.append(schliessen, senden);
  form.append(
    artLabel,
    gruppe,
    textLabel,
    daten,
    hinweis,
    status,
    wartezeit,
    leiste,
  );
  dialog.append(titel, form);
  parent.append(dialog);

  let ausloeser: HTMLElement | null = null;
  let kontext: FeedbackKontext | null = null;
  let timer: ReturnType<typeof setInterval> | undefined;
  let generation = 0;
  let entsorgt = false;
  function abgleichen() {
    const rest = versand.wartezeitMs();
    senden.disabled = versand.laeuft() || rest > 0;
    wartezeit.textContent = versand.laeuft()
      ? "Meldung wird gesendet …"
      : rest > 0
        ? `Nächster Sendeversuch in ${Math.ceil(rest / 1000)} s möglich.`
        : "";
  }
  function schliessenDialog(fokus = true) {
    if (!dialog.open) return;
    generation++;
    if (timer !== undefined) {
      clearInterval(timer);
      timer = undefined;
    }
    if (typeof dialog.close === "function") dialog.close();
    else dialog.removeAttribute("open");
    if (fokus && ausloeser?.isConnected) ausloeser.focus();
    ausloeser = null;
    kontext = null;
  }
  schliessen.addEventListener("click", () => schliessenDialog());
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    schliessenDialog();
  });
  // Beim Tippen dürfen T, Ü, F3 usw. keine Spiel-Kürzel auslösen.
  // Das Loslassen geht durch: sonst klemmte eine beim Öffnen gehaltene
  // Lauftaste nach dem Schließen.
  dialog.addEventListener("keydown", (e) => e.stopPropagation());
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!kontext || senden.disabled) return;
    const nr = generation;
    const bewertung = Number(radios.find((r) => r.checked)?.value);
    const auftrag = versand.senden({
      ...kontext,
      art: art.value === "Fehler" ? "Fehler" : "Feedback",
      bewertung,
      text: text.value,
    });
    status.textContent = "";
    abgleichen();
    void auftrag.then((ergebnis) => {
      if (entsorgt || !dialog.open) return;
      if (generation === nr) {
        status.textContent = ergebnis.ok
          ? "Danke! Meldung gesendet."
          : ergebnis.hinweis;
        if (ergebnis.ok) {
          text.value = "";
          aktualisiereZaehler();
        }
      }
      abgleichen();
    });
  });
  return {
    zeigen(knopf) {
      if (entsorgt || dialog.open) return;
      ausloeser = knopf;
      generation++;
      // Momentaufnahme: Liste und Versand benutzen dasselbe Objekt.
      const momentaufnahme = { ...optionen.kontext() };
      kontext = momentaufnahme;
      liste.replaceChildren(
        ...KONTEXT_FELDER.flatMap(([key, label]) => [
          el("dt", label),
          el("dd", String(momentaufnahme[key])),
        ]),
      );
      form.reset();
      status.textContent = "";
      aktualisiereZaehler();
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
      art.focus();
      abgleichen();
      timer = setInterval(abgleichen, 1000);
    },
    verbergen(von) {
      if (ausloeser && von.contains(ausloeser)) schliessenDialog(false);
    },
    dispose() {
      entsorgt = true;
      schliessenDialog(false);
      dialog.remove();
    },
  };
}
