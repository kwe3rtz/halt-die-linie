// Wirkungszeile je Upgrade im Unterstand (HL-64): was die nächste Stufe
// bringt, als „vorher → nachher“; auf der Höchststufe die aktuelle Wirkung.
// Alle Zahlen kommen aus `kampfwerte`/`simOptionen`, also aus dem, was der Sim
// beim Start bekommt. Hier stehen nur Wörter und Rundung.
import { stahlhelm, WAHLWAFFEN, type Platz } from "../data/mann";
import { NEUE_KURZNAMEN } from "../data/neue-waffen";
import type { WeaponDef } from "../data/schema";
import { ZONEN } from "../data/treffer";
import { LEUCHTRAKETE_DAUER_S, type UpgradeId } from "../data/upgrades";
import {
  bauart,
  faeuste,
  grabendolch,
  grabenkeule,
  grabenspaten,
  langgewehrM98,
  pistoleP08,
  scharfspaten,
} from "../data/waffen";
import { BRUESTUNG_SEGMENT_HP } from "../data/wirtschaft";
import {
  kampfwerte,
  langwaffeDef,
  nebenwaffeDef,
  simOptionen,
  upgradeDef,
  type Ausruestung,
  type AusdauerWerte,
  type Fortschritt,
} from "../sim";

/** Deutsche Zahl mit fester Zahl Nachkommastellen (Komma). */
export function zahl(x: number, stellen: number): string {
  const f = 10 ** stellen;
  return (Math.round(x * f) / f).toFixed(stellen).replace(".", ",");
}

const ganz = (x: number): string => zahl(x, 0);
/** Zeiten zum Nachladen, Sprinten und Erholen: „1,6“. */
const zehntel = (x: number): string => zahl(x, 1);
/** Schlagabstand: bis zu zwei Stellen, ohne Nullen am Ende („0,8“, „0,35“). */
const knapp = (x: number): string => zahl(x, 2).replace(/,?0+$/, "");

/** „85“, bei der Flinte je Schrot: „9 × 16“ (HL-93). */
export function schadenText(
  def: Pick<WeaponDef, "basisSchaden" | "schrote">,
): string {
  const je = ganz(def.basisSchaden);
  return def.schrote ? `${def.schrote.zahl} × ${je}` : je;
}

/** Kurzname der Waffe im Nahkampf-Platz. */
const NAHKAMPF_NAME: Readonly<Record<string, string>> = {
  [grabenspaten.id]: "Spaten",
  [grabendolch.id]: "Dolch",
  [grabenkeule.id]: "Keule",
  [scharfspaten.id]: "Spaten",
  [faeuste.id]: "Fäuste",
};

/** Was der Sim auf einer Stufe bekäme, dazu die vollen Nachladezeiten. */
type Werte = ReturnType<typeof simOptionen> & {
  langNachladenS: number;
  nebenNachladenS: number;
};

/**
 * Die Waffen, für die Spitzgeschoss, Ladedrill und Nahkampfdrill ihre Zahlen
 * zeigen: Enfeld, Karabiner und Webbley, wenn sie im Platz liegen (HL-71),
 * sonst M98 und P08.
 */
function bezug(f: Readonly<Fortschritt>): { lang: string; neben: string } {
  const lang = langwaffeDef(f.ausruestung)?.id;
  return {
    lang:
      lang !== undefined && bauart(lang) === "gewehr" ? lang : langgewehrM98.id,
    neben: nebenwaffeDef(f.ausruestung)?.id ?? pistoleP08.id,
  };
}

/**
 * Rechnet mit `stufe` für `id`. Die Waffen aus `bezug` liegen dafür immer im
 * Platz, damit ihre Upgrades auch dann Zahlen zeigen, wenn die Waffe gerade
 * abgelegt ist. `platz` legt weitere gekaufte Ausrüstung an.
 */
function werte(
  f: Readonly<Fortschritt>,
  id: UpgradeId,
  stufe: number,
  platz: Partial<Record<Platz, string>> = {},
): Werte {
  const a: Ausruestung = { ...f.ausruestung };
  const dazu = {
    langwaffe: bezug(f).lang,
    nebenwaffe: bezug(f).neben,
    ...platz,
  };
  for (const [p, waffe] of Object.entries(dazu)) {
    a[p as Platz] = { art: "gekauft", id: waffe };
  }
  const k = kampfwerte(
    {
      ...f,
      upgrades: { ...f.upgrades, pistole: 1, webbley: 1, [id]: stufe },
    },
    a,
  );
  return {
    ...simOptionen(k),
    langNachladenS: k.langwaffe?.nachladeS ?? 0,
    nebenNachladenS: k.nebenwaffe?.nachladeS ?? 0,
  };
}

/** Die Wirkung der nächsten Stufe; auf der Höchststufe die aktuelle. */
export function upgradeWirkung(
  f: Readonly<Fortschritt>,
  id: UpgradeId,
): string {
  const stufe = f.upgrades[id] ?? 0;
  const max = upgradeDef(id).preise.length;
  const voll = stufe >= max;
  const vorher = werte(f, id, stufe);
  const nachher = voll ? vorher : werte(f, id, stufe + 1);
  const lang = NEUE_KURZNAMEN[bezug(f).lang] ?? "M98";
  const neben = NEUE_KURZNAMEN[bezug(f).neben] ?? "P08";
  /** „1,6 → 1,3“, auf der Höchststufe nur „1,0“. */
  const paar = (
    lies: (w: Werte) => number,
    zeige: (x: number) => string,
  ): string =>
    voll
      ? zeige(lies(vorher))
      : `${zeige(lies(vorher))} → ${zeige(lies(nachher))}`;

  switch (id) {
    case "spitzgeschoss": {
      const schaden = (w: Werte): number => w.weapon?.basisSchaden ?? 0;
      return `${lang}: ${paar(schaden, ganz)} Schaden je Treffer, Kopf ${paar((w) => schaden(w) * ZONEN.kopf.faktor, ganz)}`;
    }
    case "ladedrill":
      return `${lang}: ${paar((w) => w.weapon?.kadenz ?? 0, ganz)} Schuss je Minute, nachladen ${paar((w) => w.langNachladenS, zehntel)} s`;
    case "pistole": {
      const w = werte(f, id, 1, { nebenwaffe: pistoleP08.id });
      const p = w.nebenwaffe ?? pistoleP08;
      return `Taste 2: ${ganz(p.basisSchaden)} Schaden, ${p.magazin} Schuss, nachladen ${zehntel(w.nebenNachladenS)} s, ${zehntel(p.gewichtKg)} kg`;
    }
    case "enfeld":
    case "karabiner":
    case "webbley":
    case "flinte": {
      // HL-71: mit den Upgrades, die auch für diese Waffe gelten.
      const { platz, id: waffe } = WAHLWAFFEN[id]!;
      const w = werte(f, id, 1, { [platz]: waffe });
      const [def, nachladen, taste] =
        platz === "langwaffe"
          ? [w.weapon, w.langNachladenS, 1]
          : [w.nebenwaffe, w.nebenNachladenS, 2];
      if (def === null) return "";
      return `Taste ${taste}: ${schadenText(def)} Schaden, ${def.magazin} Schuss, ${ganz(def.kadenz)}/min, lädt ${zehntel(nachladen)} s, ${zehntel(def.gewichtKg)} kg`;
    }
    case "grabendolch":
    case "grabenkeule":
    case "scharfspaten": {
      // Upgrade- und Waffen-Id sind hier gleich.
      const d = werte(f, id, 1, { nahkampf: id }).nahkampf;
      const mehrere = d.zieleMax > 1 ? `trifft bis zu ${d.zieleMax}` : null;
      if (voll) {
        return `Taste 3: ${ganz(d.schaden)} Schaden alle ${knapp(d.intervall)} s, ${zehntel(d.reichweite)} m weit, ${mehrere ?? `${zehntel(d.gewichtKg)} kg`}`;
      }
      const s = werte(f, id, 0, { nahkampf: grabenspaten.id }).nahkampf;
      return `Statt Spaten: ${ganz(s.schaden)} → ${ganz(d.schaden)} Schaden alle ${knapp(s.intervall)} → ${knapp(d.intervall)} s, ${mehrere ?? `${zehntel(s.reichweite)} → ${zehntel(d.reichweite)} m weit`}`;
    }
    case "nahkampfdrill": {
      const name = NAHKAMPF_NAME[vorher.nahkampf.id] ?? vorher.nahkampf.name;
      return `${name}: ${paar((w) => w.nahkampf.schaden, ganz)} Schaden alle ${paar((w) => w.nahkampf.intervall, knapp)} s, ${neben} lädt ${paar((w) => w.nebenNachladenS, zehntel)} s`;
    }
    case "bruestung":
      // Gerundet wie `createBruestung`.
      return `Jeder Abschnitt hält ${paar((w) => BRUESTUNG_SEGMENT_HP * w.bruestungHpFaktor, ganz)} Schaden aus`;
    case "stacheldraht":
      return `Tote im Draht: Tempo ${paar((w) => w.draht.tempoFaktor * 100, ganz)} %, Schaden ${paar((w) => w.draht.schadenProS, ganz)} je Sekunde`;
    case "leuchtraketen":
      return `Taste G: ${nachher.leuchtraketen} je Etappe, je ${LEUCHTRAKETE_DAUER_S} s Licht über dem Vorfeld`;
    case "stahlhelm": {
      const h = werte(f, id, 1, { kopf: stahlhelm.id });
      return `Aufgesetzt: ${ganz((1 - h.erlittenFaktor) * 100)} % weniger Schaden, wiegt ${zehntel(stahlhelm.gewichtKg)} kg`;
    }
    case "ausdauer": {
      // Mit dem Gewicht, das er wirklich trägt: Es kostet Ausdauer (§7).
      const takt = (n: number): AusdauerWerte =>
        simOptionen(
          kampfwerte({ upgrades: { ...f.upgrades, [id]: n } }, f.ausruestung),
        ).ausdauer;
      const jetzt = takt(stufe);
      const dann = voll ? jetzt : takt(stufe + 1);
      const sekunden = (lies: (w: AusdauerWerte) => number): string =>
        voll
          ? zehntel(lies(jetzt))
          : `${zehntel(lies(jetzt))} → ${zehntel(lies(dann))}`;
      // Ruhig zielen kostet so viel wie der Sprint (HL-65), also gleich lange.
      return `Sprint und ruhiges Zielen ${sekunden((w) => w.sprintS / w.verbrauchFaktor)} s, Erholung ${sekunden((w) => w.erholungS)} s`;
    }
  }
}
