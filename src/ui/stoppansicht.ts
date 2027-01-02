// Die Tafel am Stopp (HL-88, design.md §14): oben der Feldbericht, darunter
// die eine Frage des Spiels – heimkehren oder vorrücken? Links steht, was
// sicher ist, rechts, was wartet und was auf dem Spiel steht. Der Sold zählt
// hoch, die Funde erscheinen nacheinander; jede Taste überspringt das. Alle
// Zahlen bleiben unter „Einzelheiten“.
import { sammelbild, zeigeFundtext } from "./fundbilder";
import { FEEDBACK_KNOPF, type FeedbackZugang } from "./feedback";
import {
  ensureBildschirmStyle,
  type Bildschirm,
  type StoppTexte,
} from "./stopp";

/** So lange (ms) zählt der Sold hoch. */
const ZAEHLEN_MS = 1100;
/** Abstand (ms), in dem die Funde erscheinen. */
const FUND_MS = 220;

const STYLE_ID = "hdl-stopp-style";
const CSS = `
.hdl-stopp .hdl-bildschirm__panel {
  width: min(760px, calc(100vw - 32px)); max-height: calc(100vh - 24px); overflow-y: auto;
  padding: 20px 24px 16px; color: #e8dcc0;
  background: linear-gradient(125deg, #3a2f1ff2, #1d1712fa 60%); border: 1px solid #8d7650;
}
.hdl-stopp__kopf { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
.hdl-stopp .hdl-bildschirm__titel { margin: 0; font-size: 14px; letter-spacing: 0.1em; text-transform: uppercase; color: #cbb98f; }
.hdl-stopp__rekord { font-size: 12px; color: #cbb98f; }
.hdl-stopp__bericht { margin: 10px 0 18px; font-size: 16px; line-height: 1.5; }
.hdl-stopp__bericht:empty { display: none; }
.hdl-stopp__frage { margin: 0 0 12px; font-size: 24px; font-weight: 700; text-align: center; }
.hdl-stopp__wahl { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.hdl-stopp__seite { display: flex; flex-direction: column; gap: 7px; min-width: 0; padding: 13px 15px; background: #0e0a0799; border: 1px solid #cbb98f38; border-radius: 3px; }
.hdl-stopp__seite h3 { margin: 0; font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; color: #cbb98f; }
.hdl-stopp__gross { font-size: 27px; line-height: 1.15; font-weight: 700; font-variant-numeric: tabular-nums; }
.hdl-stopp__klein { font-size: 13px; color: #cbb98f; }
.hdl-stopp__risiko { font-size: 13px; }
.hdl-stopp__klein:empty, .hdl-stopp__risiko:empty { display: none; }
.hdl-stopp__funde { display: flex; flex-wrap: wrap; gap: 6px; }
.hdl-stopp__fund { display: flex; align-items: center; gap: 6px; padding: 3px 8px 3px 5px; font-size: 12px; background: #19150d; border: 1px solid #806c466b; }
.hdl-stopp--laeuft .hdl-stopp__fund { animation: hdl-stopp-fund 260ms ease-out both; }
@keyframes hdl-stopp-fund { from { opacity: 0; transform: translateY(6px); } }
.hdl-stopp__seite .hdl-bildschirm__knopf { flex: none; margin-top: auto; padding: 10px 8px; color: #2a2116; background: #d8caa4; border-color: #2a2116; }
.hdl-stopp__seite .hdl-bildschirm__knopf:hover { filter: brightness(1.1); }
.hdl-stopp__seite .hdl-bildschirm__knopf--haupt { color: var(--kontrast, #10120f); background: var(--akzent, #b8dc8c); border-color: var(--akzent, #b8dc8c); }
.hdl-stopp__einzel { margin-top: 12px; font-size: 13px; color: #cbb98f; }
.hdl-stopp__einzel summary { width: fit-content; cursor: pointer; }
.hdl-stopp__einzel summary:focus-visible { outline: 2px solid #e8dcc0; outline-offset: 2px; }
.hdl-stopp__einzel .hdl-bildschirm__zeile { margin: 6px 0 0; font-size: 13px; }
.hdl-stopp__fuss { display: flex; justify-content: flex-end; margin-top: 10px; }
@media (max-width: 620px) { .hdl-stopp__wahl { grid-template-columns: 1fr; } .hdl-stopp__frage { font-size: 20px; } }
@media (prefers-reduced-motion: reduce) { .hdl-stopp--laeuft .hdl-stopp__fund { animation: none; } }
`;

/**
 * HL-16: „Umrüsten“ – je anlegbarem Fund eine Zeile mit Knopf „Anlegen“.
 * Ein Klick sperrt alle Knöpfe bis zum nächsten `zeigen`.
 */
function umruestTeil(
  doc: Document,
  onAnlegen: ((index: number) => void) | undefined,
): { node: HTMLElement; zeigen(t: StoppTexte): void } {
  const node = doc.createElement("div");
  node.className = "hdl-bildschirm__umruesten";
  return {
    node,
    zeigen: (t) => {
      const liste = onAnlegen === undefined ? [] : t.umruesten;
      if (liste.length === 0) {
        node.replaceChildren();
        return;
      }
      const titel = doc.createElement("div");
      titel.className = "hdl-bildschirm__zeile hdl-bildschirm__zeile--leise";
      titel.textContent = "Umrüsten";
      const knoepfe: HTMLButtonElement[] = [];
      const zeilen = liste.map((u) => {
        const zeile = doc.createElement("div");
        zeile.className = "hdl-bildschirm__fund";
        const text = doc.createElement("span");
        text.textContent = u.text;
        const k = doc.createElement("button");
        k.type = "button";
        k.className = "hdl-bildschirm__knopf hdl-bildschirm__knopf--klein";
        k.textContent = "Anlegen";
        k.setAttribute("aria-label", `${u.text}: anlegen`);
        k.addEventListener("click", (ev) => {
          if (k.disabled || ev.detail > 1) {
            return;
          }
          for (const x of knoepfe) x.disabled = true;
          onAnlegen?.(u.index);
        });
        knoepfe.push(k);
        zeile.append(text, k);
        return zeile;
      });
      node.replaceChildren(titel, ...zeilen);
    },
  };
}

/** „+87 aus dieser Etappe · +7 für Wertsachen“. */
function soldDazu(w: StoppTexte["wahl"]): string {
  const teile: string[] = [];
  const plus = w.sold - w.soldVorher;
  if (w.soldVorher > 0 && plus > 0) teile.push(`+${plus} in dieser Etappe`);
  if (w.wertsachen > 0) teile.push(`+${w.wertsachen} für Wertsachen`);
  return teile.join(" · ");
}

function risiko(w: StoppTexte["wahl"]): string {
  const weg = [
    ...(w.verlust > 0 ? [`${w.verlust} Sold`] : []),
    ...(w.funde.length > 0 ? ["alle Funde"] : []),
  ];
  return weg.length === 0
    ? "Wenn du fällst, verlierst du fast nichts."
    : `Wenn du fällst, sind ${weg.join(" und ")} weg.`;
}

export function createStoppBildschirm(
  parent: HTMLElement,
  aktionen: {
    onVorruecken(): void;
    onHeimkehren(): void;
    /** HL-16: Fund `index` aus dem Brotbeutel anlegen. */
    onAnlegen?(index: number): void;
    feedback?: FeedbackZugang;
  },
): Bildschirm<StoppTexte> {
  const doc = parent.ownerDocument;
  const fenster = doc.defaultView;
  ensureBildschirmStyle(doc);
  if (!doc.getElementById(STYLE_ID)) {
    const style = doc.createElement("style");
    style.id = STYLE_ID;
    style.textContent = CSS;
    doc.head.append(style);
  }
  function el<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    klasse = "",
    text = "",
  ): HTMLElementTagNameMap[K] {
    const n = doc.createElement(tag);
    if (klasse) n.className = klasse;
    if (text) n.textContent = text;
    return n;
  }
  function knopf(text: string, haupt: boolean, onKlick: () => void) {
    const k = el("button", "hdl-bildschirm__knopf", text);
    if (haupt) k.classList.add("hdl-bildschirm__knopf--haupt");
    k.type = "button";
    k.addEventListener("click", onKlick);
    return k;
  }

  const root = el("div", "hdl-bildschirm hdl-stopp");
  root.hidden = true;
  const panel = el("div", "hdl-bildschirm__panel");
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Stopp");

  const kopf = el("div", "hdl-stopp__kopf");
  const titel = el("h2", "hdl-bildschirm__titel");
  const rekord = el("span", "hdl-stopp__rekord");
  kopf.append(titel, rekord);
  const bericht = el("p", "hdl-stopp__bericht");
  const frage = el("p", "hdl-stopp__frage", "Heimkehren oder vorrücken?");

  const heim = el("section", "hdl-stopp__seite");
  const sold = el("div", "hdl-stopp__gross");
  const dazu = el("div", "hdl-stopp__klein");
  const funde = el("div", "hdl-stopp__funde");
  heim.append(
    el("h3", "", "Das nimmst du sicher mit"),
    sold,
    dazu,
    funde,
    knopf("Zurück in den Unterstand", false, aktionen.onHeimkehren),
  );

  const vor = el("section", "hdl-stopp__seite");
  const ziel = el("div", "hdl-stopp__gross");
  const wartet = el("div", "hdl-stopp__klein");
  const gefahr = el("div", "hdl-stopp__risiko");
  const warnung = el(
    "div",
    "hdl-bildschirm__zeile hdl-bildschirm__zeile--warnung",
  );
  vor.append(
    el("h3", "", "Das wartet auf dich"),
    ziel,
    wartet,
    gefahr,
    warnung,
    knopf("Vorrücken", true, aktionen.onVorruecken),
  );
  const wahl = el("div", "hdl-stopp__wahl");
  wahl.append(heim, vor);

  const umruesten = umruestTeil(doc, aktionen.onAnlegen);

  const einzel = el("details", "hdl-stopp__einzel");
  einzel.append(el("summary", "", "Einzelheiten"));
  const FELDER = [
    "sold",
    "gesamt",
    "linie",
    "lp",
    "funde",
    "wertsachen",
    "getragen",
    "naechste",
  ] as const;
  const zeilen = FELDER.map((feld) => {
    const node = el("div", "hdl-bildschirm__zeile");
    einzel.append(node);
    return { feld, node };
  });

  panel.append(kopf, bericht, frage, wahl, umruesten.node, einzel);
  if (aktionen.feedback) {
    const f = el(
      "button",
      "hdl-bildschirm__knopf hdl-bildschirm__knopf--klein",
      FEEDBACK_KNOPF,
    );
    f.type = "button";
    f.addEventListener("click", () => {
      if (!root.hidden) aktionen.feedback?.zeigen(f);
    });
    const fuss = el("div", "hdl-stopp__fuss");
    fuss.append(f);
    panel.append(fuss);
  }
  root.append(panel);
  parent.append(root);

  // Die Abrechnung läuft nur beim ersten Zeigen; Umrüsten zeichnet neu, ohne
  // sie zu wiederholen.
  let bild = 0;
  let endstand = 0;
  const fertig = (): void => {
    if (bild !== 0) fenster?.cancelAnimationFrame(bild);
    bild = 0;
    root.classList.remove("hdl-stopp--laeuft");
    sold.textContent = `${endstand} Sold`;
  };
  const abrechnen = (von: number, bis: number): void => {
    const ruhig =
      fenster?.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? true;
    if (!fenster || ruhig) return;
    root.classList.add("hdl-stopp--laeuft");
    sold.textContent = `${von} Sold`;
    let start: number | null = null;
    const dauer = Math.max(ZAEHLEN_MS, funde.children.length * FUND_MS + 300);
    const schritt = (t: number): void => {
      start ??= t;
      const weg = t - start;
      if (weg >= dauer) {
        fertig();
        return;
      }
      const a = Math.min(1, weg / ZAEHLEN_MS);
      sold.textContent = `${Math.round(von + (bis - von) * a)} Sold`;
      bild = fenster.requestAnimationFrame(schritt);
    };
    bild = fenster.requestAnimationFrame(schritt);
  };
  const ueberspringen = (): void => {
    if (!root.hidden && bild !== 0) fertig();
  };
  doc.addEventListener("keydown", ueberspringen);
  root.addEventListener("pointerdown", ueberspringen);

  return {
    zeigen: (t) => {
      const neu = root.hidden;
      const w = t.wahl;
      titel.textContent = t.titel;
      rekord.textContent = t.rekord;
      bericht.textContent = t.bericht;
      endstand = w.sold;
      dazu.textContent = soldDazu(w);
      funde.replaceChildren(
        ...w.funde.map((f, i) => {
          const n = el("div", "hdl-stopp__fund");
          n.style.animationDelay = `${(i + 1) * FUND_MS}ms`;
          if (f.bild !== null) n.append(sammelbild(f.bild, 28));
          n.append(el("span", "", f.name));
          return n;
        }),
      );
      ziel.textContent = `Etappe ${w.etappe}`;
      wartet.textContent = [
        ...(w.neu.length > 0 ? [`Neu: ${w.neu.join(", ")}`] : []),
        `etwa ${w.soldNaechste} Sold zu holen`,
        ...(w.lp === null ? [] : [`du gehst mit ${w.lp} LP los`]),
      ].join(" · ");
      gefahr.textContent = risiko(w);
      warnung.textContent = t.warnung;
      umruesten.zeigen(t);
      for (const z of zeilen) {
        if (z.feld === "funde") zeigeFundtext(z.node, t.funde);
        else z.node.textContent = t[z.feld];
      }
      fertig();
      root.hidden = false;
      if (neu) {
        einzel.open = false;
        abrechnen(w.soldVorher, w.sold);
      }
      // Bewusst kein Autofokus (HL-08): Wer beim Erscheinen gerade springt,
      // löste sonst mit der Leertaste sofort den Hauptknopf aus.
    },
    verbergen: () => {
      aktionen.feedback?.verbergen(root);
      fertig();
      // Fokus raus, sonst trifft die Leertaste den verborgenen Knopf.
      const aktiv = doc.activeElement;
      if (aktiv instanceof HTMLElement && root.contains(aktiv)) aktiv.blur();
      root.hidden = true;
    },
    offen: () => !root.hidden,
    dispose: () => {
      aktionen.feedback?.verbergen(root);
      fertig();
      doc.removeEventListener("keydown", ueberspringen);
      root.remove();
    },
  };
}
