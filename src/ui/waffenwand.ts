// Waffenwand im Unterstand (HL-87): jede Waffe und der Helm als Karte mit Bild
// und Werten, direkt kaufen oder nehmen. Vorher kaufte man Waffen in der
// Upgrade-Liste und wechselte sie reihum mit einem Knopf. Alle Zahlen kommen
// aus `kampfwerte`, also mit den gekauften Upgrades.
import { FREI_DURCH, stahlhelm, type Platz } from "../data/mann";
import {
  enfeldMk3,
  grabenflinteM97,
  karabinerM98,
  webbleyMk6,
} from "../data/neue-waffen";
import type { UpgradeId } from "../data/upgrades";
import {
  langgewehrM98,
  nahkampfwaffen,
  pistoleP08,
  waffenName,
} from "../data/waffen";
import {
  freigeschaltet,
  kampfwerte,
  naechsterPreis,
  type Fortschritt,
} from "../sim";
import { schadenText, upgradeWirkung, zahl } from "./upgradetext";
import { waffenbild } from "./waffenbild";

export interface WaffenKarte {
  platz: Platz;
  id: string;
  name: string;
  bild: string;
  /** Womit man sie kauft; `null`: von Anfang an da. */
  upgrade: UpgradeId | null;
  status: "getragen" | "da" | "kaufbar" | "zu-teuer";
  /** „in Gebrauch“, „nehmen“ oder „110 Sold“ */
  knopf: string;
  /** Anteil 0–1 am Besten im selben Platz, damit man vergleichen kann. */
  werte: { name: string; anteil: number; text: string }[];
  /** „lädt 3,2 s · 4,0 kg“ */
  detail: string;
}

export const PLATZ_NAME: Readonly<
  Record<Platz, "Langwaffe" | "Nebenwaffe" | "Nahkampf" | "Kopf">
> = {
  langwaffe: "Langwaffe",
  nebenwaffe: "Nebenwaffe",
  nahkampf: "Nahkampf",
  kopf: "Kopf",
};

/** Was an der Wand hängt, je Platz in fester Reihenfolge. */
const WAND: readonly (readonly [Platz, readonly string[]])[] = [
  [
    "langwaffe",
    [langgewehrM98.id, enfeldMk3.id, karabinerM98.id, grabenflinteM97.id],
  ],
  ["nebenwaffe", [pistoleP08.id, webbleyMk6.id]],
  ["nahkampf", nahkampfwaffen.map((w) => w.id)],
  ["kopf", [stahlhelm.id]],
];

/** Bild eines Ausrüstungsstücks: Waffen aus dem Modell, der Helm als Icon. */
export function ausruestungsBild(id: string): string {
  return id === stahlhelm.id ? "assets/icons/stahlhelm.webp" : waffenbild(id);
}

type Rohwert = { name: string; wert: number; text: string };

function rohwerte(
  f: Readonly<Fortschritt>,
  platz: Platz,
  id: string,
): { werte: Rohwert[]; detail: string } {
  const kauf = FREI_DURCH[id] ?? null;
  const k = kampfwerte(
    kauf === null
      ? f
      : {
          ...f,
          upgrades: {
            ...f.upgrades,
            [kauf]: Math.max(1, f.upgrades[kauf] ?? 0),
          },
        },
    { ...f.ausruestung, [platz]: { art: "gekauft", id } },
  );
  const kg = (x: number): string => `${zahl(x, 1)} kg`;
  const schuss = platz === "langwaffe" ? k.langwaffe : k.nebenwaffe;
  if (platz === "nahkampf") {
    const d = k.nahkampf.def;
    const extra =
      d.zieleMax > 1
        ? `trifft bis zu ${d.zieleMax}`
        : (d.wucht?.betaeubung ?? 0) > 0
          ? "stößt und betäubt"
          : "trifft genau einen";
    return {
      werte: [
        { name: "Schaden", wert: d.schaden, text: zahl(d.schaden, 0) },
        {
          name: "Tempo",
          wert: 1 / d.intervall,
          text: `${zahl(1 / d.intervall, 1)}/s`,
        },
        {
          name: "Reichweite",
          wert: d.reichweite,
          text: `${zahl(d.reichweite, 1)} m`,
        },
      ],
      detail: `${extra} · ${kg(d.gewichtKg)}`,
    };
  }
  if (platz === "kopf" || schuss === null) {
    return {
      werte: [],
      detail: `${upgradeWirkung(f, "stahlhelm")}`,
    };
  }
  const d = schuss.def;
  return {
    werte: [
      {
        name: "Schaden",
        wert: d.basisSchaden * (d.schrote?.zahl ?? 1),
        text: schadenText(d),
      },
      { name: "Tempo", wert: d.kadenz, text: `${zahl(d.kadenz, 0)}/min` },
      { name: "Magazin", wert: d.magazin, text: `${d.magazin}` },
    ],
    detail: `lädt ${zahl(schuss.nachladeS, 1)} s · ${kg(d.gewichtKg)}`,
  };
}

export function waffenKarten(f: Readonly<Fortschritt>): WaffenKarte[] {
  return WAND.flatMap(([platz, ids]) => {
    const roh = ids.map((id) => rohwerte(f, platz, id));
    const getragen = f.ausruestung[platz];
    return ids.map((id, i): WaffenKarte => {
      const upgrade = FREI_DURCH[id] ?? null;
      const preis = upgrade === null ? null : naechsterPreis(f, upgrade);
      const status =
        getragen?.art === "gekauft" && getragen.id === id
          ? "getragen"
          : freigeschaltet(f, id)
            ? "da"
            : preis !== null && f.sold >= preis
              ? "kaufbar"
              : "zu-teuer";
      return {
        platz,
        id,
        name: platz === "kopf" ? stahlhelm.name : waffenName(id),
        bild: ausruestungsBild(id),
        upgrade,
        status,
        knopf:
          status === "getragen"
            ? "in Gebrauch"
            : status === "da"
              ? "nehmen"
              : `${preis ?? 0} Sold`,
        werte: (roh[i]?.werte ?? []).map((w, n) => ({
          name: w.name,
          text: w.text,
          anteil: w.wert / Math.max(...roh.map((r) => r.werte[n]?.wert ?? 0)),
        })),
        detail: roh[i]?.detail ?? "",
      };
    });
  });
}

export function createWaffenwand(
  doc: Document,
  aktionen: {
    onKaufen(id: UpgradeId): void;
    onUmruesten(platz: Platz, id: string): void;
  },
): { element: HTMLElement; zeigen(karten: readonly WaffenKarte[]): void } {
  const el = (tag: string, cls: string, text = ""): HTMLElement => {
    const node = doc.createElement(tag);
    node.className = cls;
    node.textContent = text;
    return node;
  };
  const element = el("div", "hdl-wand");
  type Zeile = {
    karte: HTMLElement;
    knopf: HTMLButtonElement;
    werte: HTMLElement;
    detail: HTMLElement;
    daten: WaffenKarte;
  };
  const zeilen = new Map<string, Zeile>();

  const baue = (karten: readonly WaffenKarte[]): void => {
    const gruppen = new Map<Platz, HTMLElement>();
    for (const k of karten) {
      let gruppe = gruppen.get(k.platz);
      if (gruppe === undefined) {
        gruppe = el("section", "hdl-wand__gruppe");
        gruppe.dataset.platz = k.platz;
        gruppe.append(el("h4", "hdl-wand__titel", PLATZ_NAME[k.platz]));
        gruppen.set(k.platz, gruppe);
        element.append(gruppe);
      }
      const karte = el("div", "hdl-wand__karte");
      karte.dataset.waffe = k.id;
      const bild = doc.createElement("img");
      bild.className = "hdl-wand__bild";
      bild.src = k.bild;
      bild.alt = "";
      const werte = el("div", "hdl-wand__werte");
      const detail = el("div", "hdl-wand__detail");
      detail.id = `hdl-wand-${k.id}`;
      const knopf = doc.createElement("button");
      knopf.type = "button";
      knopf.className = "hdl-unterstand__kauf";
      if (k.upgrade !== null) knopf.dataset.upgrade = k.upgrade;
      knopf.setAttribute("aria-describedby", detail.id);
      const zeile: Zeile = { karte, knopf, werte, detail, daten: k };
      // Klick-Schutz: Der zweite Klick eines Doppelklicks und die gehaltene
      // Taste zählen nicht, frei erst beim nächsten `zeigen`.
      knopf.addEventListener("click", (ev) => {
        if (knopf.disabled || ev.detail > 1) return;
        for (const z of zeilen.values()) z.knopf.disabled = true;
        const { status, upgrade, platz, id } = zeile.daten;
        if (status === "da") aktionen.onUmruesten(platz, id);
        else if (upgrade !== null) aktionen.onKaufen(upgrade);
      });
      knopf.addEventListener("keydown", (ev) => {
        if (ev.repeat) ev.preventDefault();
      });
      karte.append(
        bild,
        el("div", "hdl-wand__name", k.name),
        werte,
        detail,
        knopf,
      );
      gruppe.append(karte);
      zeilen.set(k.id, zeile);
    }
  };

  return {
    element,
    zeigen(karten) {
      if (zeilen.size === 0) baue(karten);
      for (const k of karten) {
        const z = zeilen.get(k.id);
        if (z === undefined) continue;
        z.daten = k;
        z.karte.dataset.status = k.status;
        z.detail.textContent = k.detail;
        z.werte.replaceChildren(
          ...k.werte.flatMap((w) => {
            const balken = el("span", "hdl-wand__balken");
            const fuellung = el("i", "");
            fuellung.style.width = `${Math.round(w.anteil * 100)}%`;
            balken.append(fuellung);
            return [
              el("span", "hdl-wand__wertname", w.name),
              balken,
              el("span", "hdl-wand__wert", w.text),
            ];
          }),
        );
        z.knopf.textContent = k.knopf;
        z.knopf.disabled = k.status === "getragen" || k.status === "zu-teuer";
        z.knopf.setAttribute("aria-label", `${k.name}: ${k.knopf}`);
      }
    },
  };
}
