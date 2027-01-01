// Perks im Unterstand (HL-73): Texte und Liste unter der Ausrüstung. Die
// Wirkung steht wie bei den Upgrades (HL-64) als „vorher → nachher“, beim
// angelegten Perk als aktueller Wert. Alle Zahlen kommen aus
// `kampfwerte`/`simOptionen`; das Aussehen teilt sich die Liste mit den
// Upgrade-Zeilen (`unterstand.ts`).
import {
  PERKS,
  ZWEITER_PERK_PLATZ_AB_REKORD,
  type PerkId,
} from "../data/perks";
import { SPRINT_DAUER_S } from "../data/mann";
import { langgewehrM98 } from "../data/waffen";
import {
  kampfwerte,
  langwaffeDef,
  perkPlaetze,
  simOptionen,
  type Ausruestung,
  type Fortschritt,
  type Kampfwerte,
} from "../sim";
import {
  ausschlagInRuhe,
  LANGWAFFE_FAKTOR,
  schwankenDaempfung,
} from "../sim/schwanken";
import type { PerkAktion } from "../spielablauf";
import { zahl } from "./upgradetext";

export type OnPerk = (aktion: PerkAktion, id: PerkId) => void;

export interface PerkZeile {
  id: PerkId;
  name: string;
  /** „Langgewehr M98: 45 → 70 Schuss Reserve“ */
  wirkung: string;
  /** „angelegt“, „gekauft“ oder leer */
  stand: string;
  /** `aktion` `null`: gerade nicht möglich (zu wenig Sold, kein Platz frei). */
  knopf: { text: string; aktion: PerkAktion | null };
}

export interface PerkTexte {
  /** „Perks (1 von 1 Platz belegt)“ */
  titel: string;
  zeilen: PerkZeile[];
  /** Wie man den zweiten Platz bekommt; `null`, wenn er da ist. */
  hinweis: string | null;
}

/** Auf diese Entfernung wird das Schwanken in cm gezeigt. */
const SCHWANKEN_AUF_M = 40;

/** Seitlicher Ausschlag des Zielpunkts der Langwaffe in cm auf 40 m. */
function schwankenCm(k: Kampfwerte): number {
  const o = simOptionen(k);
  const rad = ausschlagInRuhe({
    gewichtKg: k.langwaffe?.def.gewichtKg ?? 0,
    waffenFaktor: LANGWAFFE_FAKTOR,
    daempfung:
      schwankenDaempfung(o.ausdauer.sprintS, SPRINT_DAUER_S) *
      o.schwankenFaktor,
  });
  return Math.tan(rad) * SCHWANKEN_AUF_M * 100;
}

/** Was der Perk bringt, gerechnet mit allem, was sonst angelegt ist. */
export function perkWirkung(f: Readonly<Fortschritt>, id: PerkId): string {
  const angelegt = f.perks.angelegt.includes(id);
  const andere = f.perks.angelegt.filter((p) => p !== id);
  // Ohne Langwaffe rechnet der Text mit dem M98 (wie bei den Upgrades).
  const a: Ausruestung =
    langwaffeDef(f.ausruestung) !== null
      ? f.ausruestung
      : {
          ...f.ausruestung,
          langwaffe: { art: "gekauft", id: langgewehrM98.id },
        };
  const mit = (perks: PerkId[]): Kampfwerte =>
    kampfwerte({ ...f, perks: { gekauft: perks, angelegt: perks } }, a);
  const vorher = mit(andere);
  const nachher = mit([...andere, id]);
  const paar = (lies: (k: Kampfwerte) => number, stellen: number): string => {
    const neu = zahl(lies(nachher), stellen);
    return angelegt ? neu : `${zahl(lies(vorher), stellen)} → ${neu}`;
  };
  const name = nachher.langwaffe?.def.name ?? langgewehrM98.name;

  switch (id) {
    case "bandelier":
      return `${name}: ${paar((k) => k.langwaffe?.def.reserve ?? 0, 0)} Schuss Reserve`;
    case "schnelllader": {
      const p08 =
        nachher.nebenwaffe === null
          ? ""
          : `, P08 ${paar((k) => k.nebenwaffe?.nachladeS ?? 0, 1)} s`;
      return `${name}: nachladen ${paar((k) => k.langwaffe?.nachladeS ?? 0, 1)} s${p08}`;
    }
    case "ruhigerAtem":
      return `${name}: schwankt beim Zielen ${paar(schwankenCm, 0)} cm auf ${SCHWANKEN_AUF_M} m`;
  }
}

export function perkTexte(f: Readonly<Fortschritt>): PerkTexte {
  const plaetze = perkPlaetze(f);
  const belegt = f.perks.angelegt.length;
  const zeilen = PERKS.map((def): PerkZeile => {
    const gekauft = f.perks.gekauft.includes(def.id);
    const angelegt = f.perks.angelegt.includes(def.id);
    let knopf: PerkZeile["knopf"];
    if (!gekauft) {
      knopf = {
        text: `${def.preis} Sold`,
        aktion: f.sold >= def.preis ? "kaufen" : null,
      };
    } else if (angelegt) {
      knopf = { text: "ablegen", aktion: "ablegen" };
    } else {
      knopf =
        belegt < plaetze
          ? { text: "anlegen", aktion: "anlegen" }
          : { text: "Platz voll", aktion: null };
    }
    return {
      id: def.id,
      name: def.name,
      wirkung: perkWirkung(f, def.id),
      stand: angelegt ? "angelegt" : gekauft ? "gekauft" : "",
      knopf,
    };
  });
  return {
    titel: `Perks (${belegt} von ${plaetze} ${plaetze === 1 ? "Platz" : "Plätzen"} belegt)`,
    zeilen,
    hinweis:
      f.rekord >= ZWEITER_PERK_PLATZ_AB_REKORD
        ? null
        : `Zweiter Platz, sobald du Etappe ${ZWEITER_PERK_PLATZ_AB_REKORD} gehalten hast.`,
  };
}

export function createPerkListe(
  doc: Document,
  onPerk: OnPerk | undefined,
): { element: HTMLElement; zeigen(t: PerkTexte): void } {
  const el = (tag: string, cls: string): HTMLElement => {
    const node = doc.createElement(tag);
    node.className = cls;
    return node;
  };
  const element = el("div", "hdl-unterstand__perks");
  const titel = el("h4", "hdl-unterstand__strang");
  const liste = el("div", "hdl-unterstand__perk-liste");
  const hinweis = el("div", "hdl-unterstand__lager-leer");
  element.append(titel, liste, hinweis);

  // Je Perk eine feste Zeile, damit Knopf und Fokus beim Aktualisieren
  // dieselben bleiben.
  const zeilen = PERKS.map(({ id, name: perkName }) => {
    const zeile = el("div", "hdl-unterstand__upgrade");
    // Bis Codex Icons liefert: der Anfangsbuchstabe als Abzeichen.
    const abzeichen = el("span", "hdl-unterstand__upgrade-bild");
    abzeichen.setAttribute("aria-hidden", "true");
    abzeichen.dataset.zeichen = perkName.slice(0, 1);
    const name = el("span", "hdl-unterstand__upgrade-name");
    name.textContent = perkName;
    const stand = el("span", "hdl-unterstand__upgrade-stufe");
    const wirkung = el("span", "hdl-unterstand__upgrade-wirkung");
    wirkung.id = `hdl-perk-wirkung-${id}`;
    const knopf = doc.createElement("button");
    knopf.className = "hdl-unterstand__kauf";
    knopf.type = "button";
    knopf.dataset.perk = id;
    knopf.setAttribute("aria-describedby", wirkung.id);
    const eintrag = {
      id,
      stand,
      wirkung,
      knopf,
      aktion: null as PerkAktion | null,
    };
    // Klick-Schutz wie beim Kaufen: Der zweite Klick eines Doppelklicks und
    // die gehaltene Taste zählen nicht, frei erst beim nächsten `zeigen`.
    knopf.addEventListener("click", (ev) => {
      const { aktion } = eintrag;
      if (knopf.disabled || aktion === null || ev.detail > 1) {
        return;
      }
      knopf.disabled = true;
      onPerk?.(aktion, id);
    });
    knopf.addEventListener("keydown", (ev) => {
      if (ev.repeat) {
        ev.preventDefault();
      }
    });
    zeile.append(abzeichen, name, stand, knopf, wirkung);
    liste.append(zeile);
    return eintrag;
  });

  return {
    element,
    zeigen(t) {
      titel.textContent = t.titel;
      hinweis.textContent = t.hinweis ?? "";
      hinweis.hidden = t.hinweis === null;
      for (const e of zeilen) {
        const z = t.zeilen.find((x) => x.id === e.id);
        if (z === undefined) {
          continue;
        }
        e.stand.textContent = z.stand;
        e.wirkung.textContent = z.wirkung;
        e.aktion = z.knopf.aktion;
        e.knopf.textContent = z.knopf.text;
        e.knopf.disabled = z.knopf.aktion === null || onPerk === undefined;
        e.knopf.setAttribute("aria-label", `${z.name}: ${z.knopf.text}`);
      }
    },
  };
}
