// Einstellungen (#38): das Pause-Menü als DOM-Overlay im Stil des HUD. Das
// Menü kennt weder Loop noch Pointer-Lock – es meldet nur Änderungen und „Weiter“ (siehe `pause.ts`).
import { normalisiereEinstellungen } from "../sim";
import { farbStil, farbwaehler } from "./farbwaehler";
import { zeichneFadenkreuz } from "./fadenkreuz";
import { STEUERUNG } from "../input/steuerung";
import { FEEDBACK_KNOPF, type FeedbackZugang } from "./feedback";
import {
  FORMEN,
  STANDARD_EINSTELLUNGEN,
  GRENZEN,
  ZIEL_MODI,
  type Einstellungen,
  type ZielModus,
} from "../data/einstellungen";

type ZahlFeld = keyof typeof GRENZEN;

export interface Menue {
  hauptmenue(onSpielen: () => void): void;
  /** Ohne Text: „Spielen“ bzw. nach dem ersten Spielen „Weiter“. */
  zeigen(knopfText?: string): void;
  verbergen(): void;
  sichtbar(): boolean;
  /** Kurzer Hinweis unter dem Knopf; `null` blendet ihn aus. */
  hinweis(text: string | null): void;
  dispose(): void;
}

const STYLE_ID = "hdl-menue-style";

const CSS = `
${farbStil}
.hdl-menue {
  position: fixed;
  inset: 0;
  z-index: 2147483646;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: auto;
  background: rgba(8, 9, 8, 0.78);
  font: 13px/1.4 ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  color: #e6ece0;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.7);
}
.hdl-menue[hidden] { display: none; }
.hdl-menue__panel {
  pointer-events: auto;
  width: min(350px, 96%);
  max-height: 96%;
  overflow: auto;
  box-sizing: border-box;
  padding: 16px 18px 12px;
  background: rgba(16, 18, 15, 0.82);
  border: 1px solid rgba(216, 226, 208, 0.14);
  border-radius: 4px;
}
.hdl-menue__panel--breit { width: min(690px, 96%); }
.hdl-menue__seite { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(240px,100%),1fr)); gap:14px; }
.hdl-menue fieldset { margin:0 0 10px; padding:12px; min-width:0; border:1px solid #ffffff30; }
.hdl-menue legend { font-weight:700; letter-spacing:.06em; padding:0 6px; }
.hdl-menue fieldset button { font-size:12px; color:inherit; background:#ffffff14; }
.hdl-menue__kopf { align-items:center; }
.hdl-menue input { accent-color:var(--akzent); }
.hdl-vorschau { height:96px; display:grid; place-items:center; background:radial-gradient(#555a50,#242521); margin-bottom:12px; }
.hdl-menue__titel { outline:none; margin: 0 0 12px; font-size: 22px; font-weight: 600; letter-spacing: 0.08em; }
.hdl-menue__zeile { display: block; margin-bottom: 10px; }
.hdl-menue__kopf { display: flex; justify-content: space-between; gap: 12px; }
.hdl-menue__wert { font-variant-numeric: tabular-nums; opacity: 0.85; }
.hdl-menue__zeile input[type="range"] { width: 100%; margin: 4px 0 0; accent-color: var(--akzent,#b8dc8c); }
.hdl-menue__knopf {
  width: 100%;
  padding: 8px 0;
  font: inherit;
  font-size: 15px;
  font-weight: 600;
  margin-top:6px; color:var(--kontrast,#10120f);
  background: var(--akzent,#b8dc8c);
  border: 0;
  border-radius: 3px;
  cursor: pointer;
}
.hdl-menue__knopf:hover { filter: brightness(1.15); }
.hdl-menue__knopf:focus-visible { outline: 2px solid #e6ece0; outline-offset: 2px; }
.hdl-menue__hinweis { margin-top: 8px; color: #e6c66a; font-size: 12px; text-align: center; }
.hdl-menue__knopf--neben { color:inherit; background:#ffffff14; }
.hdl-steuerung { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(280px,100%),1fr)); gap:0 14px; }
.hdl-steuerung__knoepfe { display:flex; gap:14px; }
.hdl-steuerung fieldset { padding:6px 12px 8px; }
.hdl-steuerung dl { display:grid; grid-template-columns:minmax(96px,auto) 1fr; gap:2px 10px; margin:0; }
.hdl-steuerung dt { font-weight:600; color:#e6c66a; white-space:nowrap; }
.hdl-steuerung dd { margin:0; }
.hdl-menue__tasten { margin-top: 10px; font-size: 11px; opacity: 0.65; text-align: center; }
`;

function ensureStyle(doc: Document): void {
  if (doc.getElementById(STYLE_ID)) {
    return;
  }
  const style = doc.createElement("style");
  style.id = STYLE_ID;
  style.textContent = CSS;
  doc.head.appendChild(style);
}

const FORMAT: Record<ZahlFeld, (v: number) => string> = {
  groesse: (v) => v + " px",
  dicke: (v) => v + " px",
  abstand: (v) => v + " px",
  skalierung: (v) => v + " %",
  empfindlichkeit: (v) => v.toFixed(2).replace(".", ","),
  lautstaerke: (v) => `${Math.round(v * 100)} %`,
  sichtfeldGrad: (v) => `${Math.round(v)}°`,
};

const BESCHRIFTUNG: Record<keyof Einstellungen, string> = {
  form: "Form",
  farbe: "Farbe",
  dicke: "Dicke",
  groesse: "Größe",
  abstand: "Abstand",
  punkt: "Punkt in der Mitte",
  akzent: "Akzentfarbe",
  hudFarbe: "HUD-Farbe",
  skalierung: "Skalierung",
  yUmkehren: "Maus-Y-Achse umkehren",
  empfindlichkeit: "Maus-Empfindlichkeit",
  lautstaerke: "Lautstärke Effekte",
  sichtfeldGrad: "Sichtfeld",
  zielen: "Zielen (rechte Maustaste)",
};

/** Anzeige der Zielen-Modi (HL-39). */
const ZIEL_TEXT: Record<ZielModus, string> = {
  halten: "Halten",
  umschalten: "Umschalten",
};

export function createMenue(
  parent: HTMLElement,
  startwerte: Einstellungen,
  aufrufe: {
    onAendern(e: Einstellungen): void;
    onWeiter(): void;
    feedback?: FeedbackZugang;
    /** HL-63: „Hinweise erneut zeigen“ in der Übersicht. Fehlt: kein Knopf. */
    onHinweiseErneut?(): void;
    /** HL-76: reine Anzeigeeinstellung, getrennt vom Sim-Spielstand. */
    lpZahl?: { start: boolean; onAendern(sichtbar: boolean): void };
  },
  ton?: { start: number; onAendern(wert: number): void },
): Menue {
  const doc = parent.ownerDocument;
  ensureStyle(doc);
  let werte: Einstellungen = normalisiereEinstellungen(startwerte);

  const el = <K extends keyof HTMLElementTagNameMap>(
    tag: K,
    cls = "",
  ): HTMLElementTagNameMap[K] => {
    const node = doc.createElement(tag);
    if (cls) {
      node.className = cls;
    }
    return node;
  };

  const root = el("div", "hdl-menue");
  root.hidden = true;
  const panel = el("div", "hdl-menue__panel");
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Pause");
  const titel = el("h2", "hdl-menue__titel");
  titel.textContent = "Pause";
  panel.append(titel);

  function taste(text: string, aktion: () => void) {
    const b = el("button", "hdl-menue__knopf");
    b.type = "button";
    b.textContent = text;
    b.addEventListener("click", aktion);
    return b;
  }
  function feld(name: keyof Einstellungen) {
    if (name === "farbe" || name === "akzent" || name === "hudFarbe") {
      const wahl = farbwaehler(doc, name, BESCHRIFTUNG[name], (hex) =>
        aendern({ [name]: hex }),
      );
      sync.push(() => wahl.abgleichen(werte[name]));
      return wahl.gruppe;
    }
    const zeile = el("label", "hdl-menue__zeile");
    const kopf = el("span", "hdl-menue__kopf");
    kopf.textContent = BESCHRIFTUNG[name];
    zeile.append(kopf);
    if (name === "form") {
      const wahl = el("select");
      wahl.name = name;
      for (const form of FORMEN) {
        const option = el("option");
        option.textContent = form;
        wahl.append(option);
      }
      sync.push(() => {
        wahl.value = werte.form;
      });
      wahl.addEventListener("change", () =>
        aendern({
          form: FORMEN[wahl.selectedIndex] ?? STANDARD_EINSTELLUNGEN.form,
        }),
      );
      kopf.append(wahl);
      return zeile;
    }
    if (name === "zielen") {
      const wahl = el("select");
      wahl.name = name;
      for (const modus of ZIEL_MODI) {
        const option = el("option");
        option.value = modus;
        option.textContent = ZIEL_TEXT[modus];
        wahl.append(option);
      }
      sync.push(() => {
        wahl.value = werte.zielen;
      });
      wahl.addEventListener("change", () =>
        aendern({
          zielen:
            ZIEL_MODI[wahl.selectedIndex] ?? STANDARD_EINSTELLUNGEN.zielen,
        }),
      );
      kopf.append(wahl);
      return zeile;
    }
    const input = el("input");
    input.name = name;
    if (name === "punkt" || name === "yUmkehren") {
      input.type = "checkbox";
      sync.push(() => {
        input.checked = werte[name];
      });
      input.addEventListener("change", () =>
        aendern({ [name]: input.checked }),
      );
      kopf.append(input);
    } else {
      const wert = el("span", "hdl-menue__wert");
      kopf.append(wert);
      input.type = "range";
      const g = GRENZEN[name];
      input.min = String(g.min);
      input.max = String(g.max);
      input.step = String(g.schritt);
      sync.push(() => {
        input.value = String(werte[name]);
        wert.textContent = FORMAT[name](werte[name]);
      });
      input.addEventListener("input", () =>
        aendern({ [name]: Number(input.value) }),
      );
      zeile.append(input);
    }
    return zeile;
  }
  function bereich(
    name: string,
    felder: (keyof Einstellungen)[],
    extra?: HTMLElement,
  ) {
    const gruppe = el("fieldset");
    const legende = el("legend");
    legende.textContent = name;
    gruppe.append(legende);
    if (extra) gruppe.append(extra);
    const reset = taste("Zurücksetzen", () => {
      aendern(
        Object.fromEntries(felder.map((f) => [f, STANDARD_EINSTELLUNGEN[f]])),
      );
    });
    reset.setAttribute("aria-label", name + " zurücksetzen");
    gruppe.append(...felder.map(feld), reset);
    return gruppe;
  }
  const sync: (() => void)[] = [];
  const vorschau = el("div", "hdl-vorschau");
  function aktualisieren() {
    for (const abgleichen of sync) abgleichen();
    zeichneFadenkreuz(vorschau, werte);
  }
  function aendern(neu: Partial<Einstellungen>) {
    werte = normalisiereEinstellungen({ ...werte, ...neu });
    aktualisieren();
    aufrufe.onAendern({ ...werte });
  }

  const tasten = el("div", "hdl-menue__tasten");
  tasten.textContent = "Esc: Pause · T: Ton an/aus";
  const weiter = taste("Spielen", () => {
    if (imHauptmenue) startseite();
    else aufrufe.onWeiter();
  });
  weiter.classList.add("hdl-menue__weiter");
  const rechts = el("div");
  const tonBereich = bereich("Ton", ["lautstaerke"]);
  if (ton) {
    const zeile = el("label", "hdl-menue__zeile");
    const kopf = el("span", "hdl-menue__kopf");
    kopf.textContent = "Lautstärke Umgebung";
    const wert = el("span", "hdl-menue__wert");
    kopf.append(wert);
    const input = el("input");
    input.type = "range";
    input.name = "umgebungsLautstaerke";
    input.min = String(GRENZEN.lautstaerke.min);
    input.max = String(GRENZEN.lautstaerke.max);
    input.step = String(GRENZEN.lautstaerke.schritt);
    function setzen(v: number) {
      input.value = String(v);
      wert.textContent = FORMAT.lautstaerke(v);
    }
    setzen(ton.start);
    input.addEventListener("input", () => {
      const v = Number(input.value);
      setzen(v);
      ton.onAendern(v);
    });
    zeile.append(kopf, input);
    const reset = tonBereich.querySelector("button")!;
    tonBereich.insertBefore(zeile, reset);
    reset.addEventListener("click", () => {
      setzen(STANDARD_EINSTELLUNGEN.lautstaerke);
      ton.onAendern(STANDARD_EINSTELLUNGEN.lautstaerke);
    });
  }
  const oberflaeche = bereich("Oberfläche", [
    "akzent",
    "hudFarbe",
    "skalierung",
  ]);
  if (aufrufe.lpZahl) {
    const zeile = el("label", "hdl-menue__zeile");
    const kopf = el("span", "hdl-menue__kopf");
    kopf.textContent = "Lebenspunkte als Zahl zeigen";
    const k = el("input");
    k.type = "checkbox";
    k.name = "lpZahl";
    k.checked = aufrufe.lpZahl.start;
    k.addEventListener("change", () => aufrufe.lpZahl?.onAendern(k.checked));
    kopf.append(k);
    zeile.append(kopf);
    const reset = oberflaeche.querySelector(
      'button[aria-label="Oberfläche zurücksetzen"]',
    )!;
    oberflaeche.insertBefore(zeile, reset);
    reset.addEventListener("click", () => {
      k.checked = false;
      aufrufe.lpZahl?.onAendern(false);
    });
  }
  rechts.append(
    oberflaeche,
    bereich("Steuerung", [
      "empfindlichkeit",
      "yUmkehren",
      "zielen",
      "sichtfeldGrad",
    ]),
    tonBereich,
  );
  const seite = el("div", "hdl-menue__seite");
  seite.append(
    bereich(
      "Fadenkreuz",
      ["form", "farbe", "groesse", "dicke", "abstand", "punkt"],
      vorschau,
    ),
    rechts,
  );
  const optionen = el("div");
  const zurSteuerung = taste("Steuerung", () => {
    const name = titel.textContent ?? "";
    zeigeSteuerung(() => anzeigen(name, optionen), zurSteuerung);
  });
  zurSteuerung.classList.add("hdl-menue__knopf--neben");
  zurSteuerung.style.marginBottom = "12px";
  optionen.append(zurSteuerung, seite, weiter);
  const feedbackKnopf = aufrufe.feedback
    ? taste(FEEDBACK_KNOPF, () => {
        if (feedbackKnopf && !feedbackKnopf.hidden)
          aufrufe.feedback?.zeigen(feedbackKnopf);
      })
    : null;
  if (feedbackKnopf) {
    feedbackKnopf.hidden = true;
    optionen.append(feedbackKnopf);
  }
  optionen.append(tasten);
  const start = el("div");
  const neu = el("div");
  const meldung = el("p");
  meldung.textContent =
    "Gestalte dein Fadenkreuz und passe Farben und Größe der Oberfläche an. Auch in der Pause kannst du alles ändern.";
  neu.append(
    meldung,
    taste("Zurück", () => startseite()),
  );
  // HL-63: Übersicht aller Tasten, aus Hauptmenü und Pause erreichbar.
  const steuerung = el("div");
  const tafel = el("div", "hdl-steuerung");
  for (const g of STEUERUNG) {
    const gruppe = el("fieldset");
    const legende = el("legend");
    legende.textContent = g.titel;
    const liste = el("dl");
    for (const z of g.zeilen) {
      const dt = el("dt");
      dt.textContent = z.taste;
      const dd = el("dd");
      dd.textContent = z.text;
      liste.append(dt, dd);
    }
    gruppe.append(legende, liste);
    tafel.append(gruppe);
  }
  const steuerungKnoepfe = el("div", "hdl-steuerung__knoepfe");
  steuerung.append(tafel, steuerungKnoepfe);
  const hinweisStatus = el("div", "hdl-menue__hinweis");
  hinweisStatus.setAttribute("role", "status");
  if (aufrufe.onHinweiseErneut) {
    const erneut = taste("Hinweise erneut zeigen", () => {
      aufrufe.onHinweiseErneut?.();
      hinweisStatus.textContent = "Die Hinweise erscheinen wieder im Einsatz.";
    });
    erneut.classList.add("hdl-menue__knopf--neben");
    steuerungKnoepfe.append(erneut);
  }
  let zurueckVonSteuerung = () => {};
  steuerungKnoepfe.append(taste("Zurück", () => zurueckVonSteuerung()));
  steuerung.append(hinweisStatus);
  function zeigeSteuerung(zurueck: () => void, knopf: HTMLElement) {
    zurueckVonSteuerung = () => {
      zurueck();
      knopf.focus();
    };
    hinweisStatus.textContent = "";
    anzeigen("Steuerung", steuerung);
  }
  let spielen: () => void;
  let imHauptmenue = false;
  let gespielt = false;
  function anzeigen(name: string, inhalt: HTMLElement) {
    if (feedbackKnopf) {
      feedbackKnopf.hidden =
        inhalt !== optionen || name !== "Pause · Einstellungen";
      if (feedbackKnopf.hidden) aufrufe.feedback?.verbergen(root);
    }
    titel.textContent = name;
    panel.setAttribute("aria-label", name);
    panel.classList.toggle(
      "hdl-menue__panel--breit",
      inhalt === optionen || inhalt === steuerung,
    );
    for (const teil of [start, neu, optionen, steuerung])
      teil.hidden = teil !== inhalt;
    root.hidden = false;
    panel.scrollTop = 0;
    titel.focus();
  }
  function startseite() {
    anzeigen("Halt die Linie", start);
  }
  const startSteuerung = taste("Steuerung", () =>
    zeigeSteuerung(startseite, startSteuerung),
  );
  // Esc wirkt wie „Zurück“, wo es einen Rückweg gibt. In der Pause selbst nicht:
  // Ohne Klick gäbe der Browser die Maus nicht wieder her.
  const beiEsc = (e: KeyboardEvent) => {
    if (e.key !== "Escape" || e.repeat || e.defaultPrevented || root.hidden)
      return;
    if (!steuerung.hidden) zurueckVonSteuerung();
    else if (!neu.hidden) startseite();
    else if (!optionen.hidden && weiter.textContent === "Zurück")
      weiter.click();
  };
  const win = doc.defaultView ?? window;
  win.addEventListener("keydown", beiEsc);
  start.append(
    taste("Spielen", () => {
      verbergen();
      spielen();
    }),
    taste("Einstellungen", () => {
      weiter.textContent = "Zurück";
      anzeigen("Einstellungen", optionen);
    }),
    startSteuerung,
    taste("Was ist neu", () => anzeigen("Was ist neu", neu)),
  );
  const tonQuelle = el("div", "hdl-menue__tasten");
  tonQuelle.textContent = "Geräusche: erzeugt mit ElevenLabs";
  start.append(tonQuelle);
  titel.tabIndex = -1;
  const hinweisZeile = el("div", "hdl-menue__hinweis");
  hinweisZeile.hidden = true;
  panel.append(start, neu, optionen, steuerung, hinweisZeile);
  root.append(panel);
  parent.appendChild(root);
  aktualisieren();
  function hinweis(text: string | null) {
    hinweisZeile.hidden = text === null;
    hinweisZeile.textContent = text ?? "";
  }
  function verbergen() {
    aufrufe.feedback?.verbergen(root);
    if (!root.hidden) gespielt = true;
    imHauptmenue = false;
    const aktiv = doc.activeElement;
    if (aktiv instanceof HTMLElement && root.contains(aktiv)) aktiv.blur();
    root.hidden = true;
    hinweis(null);
  }
  return {
    hauptmenue(onSpielen) {
      spielen = onSpielen;
      imHauptmenue = true;
      startseite();
    },
    zeigen(knopfText) {
      imHauptmenue = false;
      weiter.textContent = knopfText ?? (gespielt ? "Weiter" : "Spielen");
      anzeigen(knopfText ? "Einstellungen" : "Pause · Einstellungen", optionen);
    },
    verbergen,
    sichtbar: () => !root.hidden,
    hinweis,
    dispose: () => {
      aufrufe.feedback?.verbergen(root);
      win.removeEventListener("keydown", beiEsc);
      root.remove();
    },
  };
}
