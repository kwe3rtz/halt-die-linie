// HL-78: lesbare Momentaufnahme, keine Aktionen und keine Spielwerte.
import { BROTBEUTEL_PLAETZE } from "../data/funde";
import { PERKS } from "../data/perks";
import { sammelstueck } from "../data/sammlung";
import { waffenName } from "../data/waffen";
import type { SimState, WaffenMunition } from "../sim";
import type { Fortschritt } from "../sim/fortschritt";
import type { Fund } from "../sim/funde";
import type { Hand } from "../data/mann";
import { wertsachenBild } from "./fundbilder";
import { ICON_TON, SCHRIFT } from "./stil";
import { waffenbild } from "./waffenbild";

export interface InventarDaten {
  waffen: {
    taste: string;
    platz: string;
    name: string;
    /** Waffenbild (HL-83); `null`: Platz leer. */
    bild: string | null;
    aktiv: boolean;
    munition: string | null;
  }[];
  funde: readonly Fund[];
  perks: { id: string; name: string }[];
}

const PLAETZE: readonly [Hand, string, string][] = [
  ["langwaffe", "1", "Langwaffe"],
  ["nebenwaffe", "2", "Nebenwaffe"],
  ["nahkampf", "3", "Nahkampf"],
];

function munitionText(m: WaffenMunition): string {
  const packungen =
    m.einheit === "streifen"
      ? ` · ${m.reservePackungen} Ladestreifen`
      : m.einheit === "magazin"
        ? ` · ${m.reservePackungen} ${m.reservePackungen === 1 ? "Magazin" : "Magazine"}`
        : "";
  return `${m.imLauf} geladen · ${m.reserve} Schuss Reserve${packungen}`;
}

export function inventarDaten(
  state: Readonly<SimState>,
  f: Pick<Fortschritt, "perks">,
  munition: readonly WaffenMunition[],
): InventarDaten {
  return {
    waffen: PLAETZE.map(([hand, taste, platz]) => {
      const w = state.player.haende.find((w) => w.hand === hand);
      const m = munition.find((m) => m.hand === hand);
      return {
        taste,
        platz,
        name: w ? waffenName(w.defId) : "Leer",
        bild: w ? waffenbild(w.defId) : null,
        aktiv: w !== undefined && state.player.hand === hand,
        munition: m ? munitionText(m) : null,
      };
    }),
    funde: state.einsatz.brotbeutel,
    perks: f.perks.angelegt.map((id) => ({
      id,
      name: PERKS.find((p) => p.id === id)?.name ?? id,
    })),
  };
}

const CSS = `
.hdl-inventar { position:fixed; inset:0; z-index:2147483646; display:grid; place-items:center;
  pointer-events:none; user-select:none; background:#0a08054d; font:14px/1.35 ${SCHRIFT}; color:#e7ddc4; }
.hdl-inventar[hidden] { display:none; }
.hdl-inventar__tafel { width:min(840px,calc(100% - 36px)); box-sizing:border-box; max-height:calc(100% - 30px); overflow:hidden;
  padding:18px 22px; background:linear-gradient(125deg,#473923ee,#211b14fa 56%); border:1px solid #a68e58;
  box-shadow:inset 0 0 0 3px #20180c,0 16px 55px #000b; }
.hdl-inventar__kopf { display:flex; justify-content:space-between; align-items:baseline; gap:12px; border-bottom:1px solid #ac925b; padding-bottom:9px; }
.hdl-inventar__kopf h2 { font-size:23px; letter-spacing:.12em; margin:0; }
.hdl-inventar__kopf span { color:#bdaa84; font-size:12px; }
.hdl-inventar__raster { display:grid; grid-template-columns:1fr 1fr; gap:15px; margin-top:12px; }
.hdl-inventar h3 { margin:0 0 7px; color:#d5bb87; font-size:13px; letter-spacing:.07em; text-transform:uppercase; }
.hdl-inventar__waffe, .hdl-inventar__fund, .hdl-inventar__perk, .hdl-inventar__stueck { border:1px solid #806c466b; background:#19150da6; padding:7px 9px; min-width:0; box-sizing:border-box; }
.hdl-inventar__waffe { position:relative; margin-bottom:5px; padding-right:112px; }
.hdl-inventar .hdl-inventar__waffenbild { position:absolute; right:9px; top:50%; width:96px; height:36px; object-fit:contain; transform:translateY(-50%); filter:${ICON_TON} drop-shadow(0 2px 2px #000); }
.hdl-inventar__perk { display:flex; align-items:center; gap:6px; }
.hdl-inventar__perk img { width:32px; height:32px; }
.hdl-inventar__waffe[data-aktiv=true] { border-color:#c3a76a; background:#5a4528aa; }
.hdl-inventar__platz { font-size:11px; color:#bbaa81; text-transform:uppercase; }
.hdl-inventar__name { font-weight:bold; overflow-wrap:anywhere; }
.hdl-inventar__detail { font-size:12px; color:#d2c3a0; overflow-wrap:anywhere; }
.hdl-inventar__funde { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:5px; }
.hdl-inventar__fund { display:flex; align-items:center; gap:6px; min-height:57px; }
.hdl-inventar img { width:40px; height:40px; object-fit:contain; flex:none; filter:${ICON_TON}; }
.hdl-inventar__leer { color:#ad9e7d; border-style:dashed; }
.hdl-inventar__liste { display:flex; gap:5px; flex-wrap:wrap; }
.hdl-inventar__stueck { display:flex; align-items:center; gap:5px; font-size:12px; }
.hdl-inventar__stueck img { width:32px; height:32px; }
@media(max-width:680px) { .hdl-inventar__tafel { padding:10px 12px; width:calc(100% - 18px); }
  .hdl-inventar__raster { gap:8px; grid-template-columns:1fr 1fr; }
  .hdl-inventar__fund { padding:4px; min-height:48px; }
  .hdl-inventar__fund img { width:27px; height:27px; }
  .hdl-inventar__name { font-size:12px; }
  .hdl-inventar__kopf h2 { font-size:18px; } }
@media(max-height:500px) { .hdl-inventar__tafel { padding:8px 12px; } .hdl-inventar__raster { margin-top:6px; gap:6px; }
  .hdl-inventar__waffe,.hdl-inventar__fund { padding:4px 5px; min-height:0; } .hdl-inventar img { width:24px; height:24px; } }
`;

export function createInventar(parent: HTMLElement) {
  const doc = parent.ownerDocument;
  if (!doc.getElementById("hdl-inventar-style")) {
    const style = doc.createElement("style");
    style.id = "hdl-inventar-style";
    style.textContent = CSS;
    doc.head.append(style);
  }
  function el<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    klasse = "",
    text = "",
  ) {
    const node = doc.createElement(tag);
    node.className = klasse;
    node.textContent = text;
    return node;
  }
  const root = el("div", "hdl-inventar");
  root.hidden = true;
  root.setAttribute("role", "region");
  root.setAttribute("aria-label", "Inventar");
  const tafel = el("div", "hdl-inventar__tafel");
  const kopf = el("header", "hdl-inventar__kopf");
  kopf.append(
    el("h2", "", "Inventar"),
    el("span", "", "Tab loslassen zum Schließen"),
  );
  const raster = el("div", "hdl-inventar__raster");
  tafel.append(kopf, raster);
  root.append(tafel);
  parent.append(root);
  let vorher = "";

  function icon(id: string) {
    const bild = el("img");
    bild.src = `${import.meta.env.BASE_URL}assets/icons/${id}.webp`;
    bild.alt = "";
    bild.addEventListener(
      "error",
      () => {
        bild.hidden = true;
      },
      { once: true },
    );
    return bild;
  }
  function abschnitt(titel: string, inhalt: HTMLElement) {
    const s = el("section");
    s.append(el("h3", "", titel), inhalt);
    return s;
  }
  function update(d: InventarDaten) {
    const key = JSON.stringify(d);
    if (key === vorher) return;
    vorher = key;
    const waffen = el("div");
    for (const w of d.waffen) {
      const zeile = el("div", "hdl-inventar__waffe");
      zeile.dataset.aktiv = String(w.aktiv);
      zeile.append(
        el(
          "div",
          "hdl-inventar__platz",
          `${w.taste} · ${w.platz}${w.aktiv ? " · in der Hand" : ""}`,
        ),
        el("div", "hdl-inventar__name", w.name),
      );
      if (w.munition)
        zeile.append(el("div", "hdl-inventar__detail", w.munition));
      if (w.bild !== null) {
        const bild = doc.createElement("img");
        bild.className = "hdl-inventar__waffenbild";
        bild.src = w.bild;
        bild.alt = "";
        zeile.append(bild);
      }
      waffen.append(zeile);
    }
    const beutel = el("div", "hdl-inventar__funde");
    const stuecke = el("div", "hdl-inventar__liste");
    for (let i = 0; i < BROTBEUTEL_PLAETZE; i++) {
      const f = d.funde[i];
      const zeile = el("div", "hdl-inventar__fund");
      if (!f) {
        zeile.classList.add("hdl-inventar__leer");
        zeile.textContent = "Leer";
      } else {
        const s = sammelstueck(f.sammelstueck);
        const bildId =
          s?.id ??
          (f.art === "pistole"
            ? "p08"
            : f.art === "grabendolch" || f.art === "stahlhelm"
              ? f.art
              : wertsachenBild(f.name));
        if (bildId) zeile.append(icon(bildId));
        const text = el("div");
        text.append(el("div", "hdl-inventar__name", f.name));
        if (f.zustand !== null)
          text.append(
            el(
              "div",
              "hdl-inventar__detail",
              `Zustand ${Math.round(f.zustand * 100)} %`,
            ),
          );
        else if (f.wertSold !== null)
          text.append(
            el(
              "div",
              "hdl-inventar__detail",
              `${f.wertSold} Sold bei Heimkehr`,
            ),
          );
        zeile.append(text);
        if (s) {
          const stueck = el("div", "hdl-inventar__stueck");
          stueck.append(icon(s.id), el("span", "", s.name));
          stuecke.append(stueck);
        }
      }
      beutel.append(zeile);
    }
    if (!stuecke.children.length)
      stuecke.append(el("div", "hdl-inventar__detail", "Keine Sammelstücke"));
    const perks = el("div", "hdl-inventar__liste");
    if (d.perks.length)
      for (const p of d.perks) {
        const perk = el("div", "hdl-inventar__perk");
        perk.append(icon(p.id), el("span", "", p.name));
        perks.append(perk);
      }
    else perks.append(el("div", "hdl-inventar__detail", "Keine angelegt"));
    raster.replaceChildren(
      abschnitt("Waffenplätze & Munition", waffen),
      abschnitt(`Brotbeutel ${d.funde.length}/${BROTBEUTEL_PLAETZE}`, beutel),
      abschnitt("Aktive Perks", perks),
      abschnitt("Sammelstücke dieses Einsatzes", stuecke),
    );
  }
  return {
    zeigen(d: InventarDaten) {
      update(d);
      root.hidden = false;
    },
    update,
    offen: () => !root.hidden,
    verbergen() {
      root.hidden = true;
    },
    dispose() {
      root.remove();
    },
  };
}
