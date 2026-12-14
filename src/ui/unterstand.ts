// Unterstand (HL-09, design.md §14): Startbildschirm und Ziel jeder Heimkehr.
// Zeigt Sold, Rekord und die Ausrüstung (vorerst nur die Langwaffe) sowie die
// Hinweise vom Start (Abbruch, defekter oder flüchtiger Spielstand). HL-10:
// die drei Upgrade-Stränge mit Stufe, Preis und Kaufknopf; das Lager kommt mit
// HL-16. Optik wie Stopp/Gefallen, aber fast deckend und eine z-Ebene unter
// dem Pause-Menü, das „Einstellungen“ öffnet. Gekauft wird im Spielablauf,
// die Tafel zeigt nur Texte und Knöpfe.
import { UPGRADES, type Strang, type UpgradeId } from "../data/upgrades";
import { langwaffeDef, naechsterPreis, type Fortschritt } from "../sim";
import type { StartHinweis } from "../spielablauf";
import { ensureBildschirmStyle, rekordText, type Bildschirm } from "./stopp";

export interface UpgradeZeile {
  id: UpgradeId;
  strang: "Waffe" | "Stellung" | "Mann";
  ast: "Schütze" | "Grabenkämpfer" | null;
  name: string;
  /** „Stufe 1/3“ */
  stufe: string;
  /** „120 Sold“, „voll“ oder „kommt bald“ */
  knopf: string;
  /** im Spiel, nicht voll und genug Sold */
  kaufbar: boolean;
}

export interface UnterstandTexte {
  titel: string;
  kopf: string;
  langwaffe: string;
  hinweise: string[];
  upgrades: UpgradeZeile[];
}

const STRANG_NAME: Record<Strang, UpgradeZeile["strang"]> = {
  waffe: "Waffe",
  stellung: "Stellung",
  mann: "Mann",
};

const AST_NAME = {
  schuetze: "Schütze",
  grabenkaempfer: "Grabenkämpfer",
} as const;

/** Die Upgrade-Zeilen in der Reihenfolge der Daten (§11). */
export function upgradeZeilen(f: Readonly<Fortschritt>): UpgradeZeile[] {
  return UPGRADES.map((def) => {
    const stufe = f.upgrades[def.id] ?? 0;
    const preis = naechsterPreis(f, def.id);
    const knopf = !def.imSpiel
      ? "kommt bald"
      : preis === null
        ? "voll"
        : `${preis} Sold`;
    return {
      id: def.id,
      strang: STRANG_NAME[def.strang],
      ast: def.ast === undefined ? null : AST_NAME[def.ast],
      name: def.name,
      stufe: `Stufe ${stufe}/${def.preise.length}`,
      knopf,
      kaufbar: def.imSpiel && preis !== null && f.sold >= preis,
    };
  });
}

export function hinweisText(h: StartHinweis): string {
  switch (h.art) {
    case "abbruch":
      return `Der letzte Einsatz wurde abgebrochen und zählt als gefallen (Etappe ${h.etappe}): ${h.gutschrift} Sold gutgeschrieben, Funde verloren.`;
    case "defekt":
      return "Der Spielstand war beschädigt. Du beginnst neu, der alte Stand ist im Browser gesichert.";
    case "fluechtig":
      return "Dieser Browser lässt kein Speichern zu. Der Fortschritt hält nur bis zum Schließen.";
  }
}

export function unterstandTexte(
  f: Readonly<Fortschritt>,
  hinweise: readonly StartHinweis[],
): UnterstandTexte {
  return {
    titel: "Unterstand",
    kopf: `Sold ${f.sold} · ${rekordText(f.rekord, 0)}`,
    langwaffe: `Langwaffe: ${langwaffeDef(f.ausruestung)?.name ?? "keine"}`,
    hinweise: hinweise.map(hinweisText),
    upgrades: upgradeZeilen(f),
  };
}

const STYLE_ID = "hdl-unterstand-style";

// Ergänzt den gemeinsamen Bildschirm-Stil (`stopp.ts`).
const CSS = `
.hdl-bildschirm.hdl-bildschirm--unterstand {
  z-index: 2147483645;
  background: rgba(8, 9, 8, 0.92);
}
/* Das HUD (z 2147483646) läge sonst samt Fadenkreuz über der Tafel. */
body:has(.hdl-bildschirm--unterstand:not([hidden])) .hdl-hud { display: none; }
.hdl-bildschirm--unterstand .hdl-bildschirm__panel {
  width: min(720px, calc(100vw - 32px));
  max-height: calc(100vh - 32px);
  overflow-y: auto;
}
.hdl-unterstand__spalten {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr);
  gap: 18px;
}
@media (max-width: 640px) {
  .hdl-unterstand__spalten { grid-template-columns: minmax(0, 1fr); }
}
.hdl-unterstand__strang {
  margin: 10px 0 4px;
  font-size: 13px;
  font-weight: 600;
  color: #e6c66a;
}
.hdl-unterstand__strang:first-of-type { margin-top: 0; }
.hdl-unterstand__ast {
  margin: 6px 0 2px;
  font-size: 11px;
  opacity: 0.6;
}
.hdl-unterstand__upgrade {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto 96px;
  align-items: center;
  gap: 8px;
  padding: 3px 0;
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}
.hdl-unterstand__upgrade-stufe { opacity: 0.7; font-size: 12px; }
.hdl-unterstand__kauf {
  padding: 4px 6px;
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  color: #e6ece0;
  background: rgba(216, 226, 208, 0.12);
  border: 1px solid rgba(216, 226, 208, 0.25);
  border-radius: 3px;
  cursor: pointer;
}
.hdl-unterstand__kauf:hover:not(:disabled) { background: rgba(216, 226, 208, 0.22); }
.hdl-unterstand__kauf:disabled { cursor: default; opacity: 0.45; }
.hdl-unterstand__kauf:focus-visible { outline: 2px solid #e6ece0; outline-offset: 2px; }
.hdl-unterstand__kopf {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px 16px;
  margin-bottom: 14px;
}
.hdl-unterstand__kopf .hdl-bildschirm__titel { margin: 0; }
.hdl-unterstand__abschnitt {
  margin: 0 0 6px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  opacity: 0.6;
}
.hdl-unterstand__hinweise { margin-top: 12px; }
.hdl-unterstand__hinweise:empty { display: none; }
.hdl-unterstand__hinweis {
  margin-bottom: 6px;
  padding: 6px 8px;
  font-size: 12px;
  color: #e6c66a;
  background: rgba(230, 198, 106, 0.08);
  border-left: 2px solid rgba(230, 198, 106, 0.6);
}
`;

function ensureStyle(doc: Document): void {
  ensureBildschirmStyle(doc);
  if (doc.getElementById(STYLE_ID)) {
    return;
  }
  const style = doc.createElement("style");
  style.id = STYLE_ID;
  style.textContent = CSS;
  doc.head.appendChild(style);
}

export function createUnterstand(
  parent: HTMLElement,
  aktionen: {
    onInDenGraben(): void;
    onEinstellungen(): void;
    onKaufen(id: UpgradeId): void;
  },
): Bildschirm<UnterstandTexte> {
  const doc = parent.ownerDocument;
  ensureStyle(doc);

  const el = <K extends keyof HTMLElementTagNameMap>(
    tag: K,
    cls: string,
  ): HTMLElementTagNameMap[K] => {
    const node = doc.createElement(tag);
    node.className = cls;
    return node;
  };

  const root = el("div", "hdl-bildschirm hdl-bildschirm--unterstand");
  root.hidden = true;
  const panel = el("div", "hdl-bildschirm__panel");
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Unterstand");

  const kopfZeile = el("div", "hdl-unterstand__kopf");
  const titel = el("h2", "hdl-bildschirm__titel");
  const kopf = el(
    "div",
    "hdl-bildschirm__zeile hdl-bildschirm__zeile--gross hdl-unterstand__sold",
  );
  kopfZeile.append(titel, kopf);

  const abschnitt = el("h3", "hdl-unterstand__abschnitt");
  abschnitt.textContent = "Ausrüstung";
  const langwaffe = el("div", "hdl-bildschirm__zeile");
  const hinweise = el("div", "hdl-unterstand__hinweise");
  const links = el("div", "hdl-unterstand__links");
  links.append(abschnitt, langwaffe, hinweise);

  const upgradeTitel = el("h3", "hdl-unterstand__abschnitt");
  upgradeTitel.textContent = "Upgrades";
  const upgradeListe = el("div", "hdl-unterstand__upgrades");
  const rechts = el("div", "hdl-unterstand__rechts");
  rechts.append(upgradeTitel, upgradeListe);
  const spalten = el("div", "hdl-unterstand__spalten");
  spalten.append(links, rechts);

  // Je Upgrade eine feste Zeile; gebaut beim ersten `zeigen`, danach nur
  // aktualisiert, damit ein gesperrter Knopf derselbe bleibt.
  const zeilen = new Map<
    UpgradeId,
    { stufe: HTMLElement; knopf: HTMLButtonElement }
  >();
  let gliederung = "";
  const baueUpgrades = (liste: readonly UpgradeZeile[]): void => {
    zeilen.clear();
    const kinder: HTMLElement[] = [];
    let strang: string | null = null;
    let ast: string | null = null;
    for (const z of liste) {
      if (z.strang !== strang) {
        strang = z.strang;
        ast = null;
        const h = el("h4", "hdl-unterstand__strang");
        h.textContent = z.strang;
        kinder.push(h);
      }
      if (z.ast !== ast) {
        ast = z.ast;
        if (z.ast !== null) {
          const a = el("div", "hdl-unterstand__ast");
          a.textContent = z.ast;
          kinder.push(a);
        }
      }
      const zeile = el("div", "hdl-unterstand__upgrade");
      const name = el("span", "hdl-unterstand__upgrade-name");
      name.textContent = z.name;
      const stufe = el("span", "hdl-unterstand__upgrade-stufe");
      const kauf = el("button", "hdl-unterstand__kauf");
      kauf.type = "button";
      kauf.dataset.upgrade = z.id;
      const id = z.id;
      kauf.addEventListener("click", (ev) => {
        // Ein Klick = höchstens ein Kauf: sperren vor dem Aufruf, frei gibt
        // nur das nächste `zeigen` (Doppelklick, Review Focus 1). Die App
        // zeigt gleich nach dem Kauf neu an; der zweite Klick eines
        // Doppelklicks (`detail` 2) kauft deshalb ausdrücklich nicht.
        if (kauf.disabled || ev.detail > 1) {
          return;
        }
        kauf.disabled = true;
        aktionen.onKaufen(id);
      });
      // Gehaltene Eingabe-/Leertaste löst je Wiederholung einen Klick aus –
      // das würde den Sold ungewollt leeren. Nur der erste Druck kauft.
      kauf.addEventListener("keydown", (ev) => {
        if (ev.repeat) {
          ev.preventDefault();
        }
      });
      zeile.append(name, stufe, kauf);
      kinder.push(zeile);
      zeilen.set(z.id, { stufe, knopf: kauf });
    }
    upgradeListe.replaceChildren(...kinder);
  };

  const leiste = el("div", "hdl-bildschirm__knoepfe");
  const knopf = (text: string, haupt: boolean, onKlick: () => void): void => {
    const k = el(
      "button",
      haupt
        ? "hdl-bildschirm__knopf hdl-bildschirm__knopf--haupt"
        : "hdl-bildschirm__knopf",
    );
    k.type = "button";
    k.textContent = text;
    k.addEventListener("click", () => {
      onKlick();
    });
    leiste.append(k);
  };
  knopf("Einstellungen", false, () => aktionen.onEinstellungen());
  knopf("In den Graben", true, () => aktionen.onInDenGraben());

  panel.append(kopfZeile, spalten, leiste);
  root.append(panel);
  parent.appendChild(root);

  return {
    zeigen: (t) => {
      titel.textContent = t.titel;
      kopf.textContent = t.kopf;
      langwaffe.textContent = t.langwaffe;
      hinweise.replaceChildren(
        ...t.hinweise.map((text) => {
          const zeile = el("div", "hdl-unterstand__hinweis");
          zeile.textContent = text;
          return zeile;
        }),
      );
      const neu = t.upgrades
        .map((z) => `${z.id}:${z.strang}:${z.ast ?? ""}:${z.name}`)
        .join("|");
      if (neu !== gliederung) {
        gliederung = neu;
        baueUpgrades(t.upgrades);
      }
      for (const z of t.upgrades) {
        const zeile = zeilen.get(z.id);
        if (zeile === undefined) {
          continue;
        }
        zeile.stufe.textContent = z.stufe;
        zeile.knopf.textContent = z.knopf;
        zeile.knopf.disabled = !z.kaufbar;
        zeile.knopf.setAttribute("aria-label", `${z.name}: ${z.knopf}`);
      }
      root.hidden = false;
      // Kein Autofokus wie bei Stopp/Gefallen (HL-08).
    },
    verbergen: () => {
      // Fokus raus, sonst trifft die Leertaste den verborgenen Knopf.
      const aktiv = doc.activeElement;
      if (aktiv instanceof HTMLElement && root.contains(aktiv)) {
        aktiv.blur();
      }
      root.hidden = true;
    },
    offen: () => !root.hidden,
    dispose: () => {
      root.remove();
    },
  };
}
