// Stil des Unterstands (HL-69): ein Brett im Lampenlicht, darauf Papiere von
// 1916 – Ausrüstungsnachweis, Anforderungsschein, Lagerliste und Feldpost. Nur
// CSS; die Umrisse in `.hdl-unterstand__bild` sind Platzhalter, bis Codex
// Bilder liefert (Haken: `[data-platz]` an der Zeile).
// Ergänzt den gemeinsamen Bildschirm-Stil (`stopp.ts`); HL-58 legt die
// ausgewählte Erdnische aus #247 hinter das Brett.

/** Farben der Papiere; Lesbarkeit prüft `unterstand-optik.test.ts`. */
export const PAPIER = {
  /** Formulare (Ausrüstung, Upgrades, Lager). */
  blatt: "#d8caa4",
  /** Karten und Anhänger auf den Formularen. */
  karte: "#e6dab9",
  /** Feldpost und Meldungen. */
  telegramm: "#d9c48f",
  /** Untergrund hinter den Papieren. */
  brett: "#2a2119",
  tinte: "#2a2116",
  blass: "#574a35",
  stempel: "#8a2419",
  /** Schrift auf dem Brett. */
  kreide: "#e8dcc0",
} as const;

const SCHREIBMASCHINE = `"Courier Prime", "Courier New", Courier, monospace`;
const BUCH = `Georgia, "Times New Roman", serif`;

export const UNTERSTAND_CSS = `
.hdl-bildschirm.hdl-bildschirm--unterstand {
  z-index: 2147483645;
  container-type: inline-size;
  background-color: #170f09;
  background-image:
    linear-gradient(rgba(12, 9, 6, 0.18), rgba(12, 9, 6, 0.38)),
    url("assets/hintergruende/247-raum-erdnische.webp");
  background-position: center;
  background-size: cover;
  background-repeat: no-repeat;
  font-family: ${BUCH};
  color: ${PAPIER.kreide};
  text-shadow: none;
}
/* Das HUD (z 2147483646) läge sonst samt Fadenkreuz über der Tafel. */
body:has(.hdl-bildschirm--unterstand:not([hidden])) .hdl-hud { display: none; }

/* Das Brett */
.hdl-bildschirm--unterstand .hdl-bildschirm__panel {
  width: min(1180px, calc(100% - 32px));
  max-height: calc(100% - 32px);
  padding: 14px 18px 0;
  overflow-y: auto;
  /* Mit Tab angesprungene Knöpfe landen nicht unter der Fußleiste. */
  scroll-padding-bottom: 80px;
  scrollbar-color: #8d7650 transparent;
  background:
    repeating-linear-gradient(180deg, transparent 0 118px, rgba(0, 0, 0, 0.45) 118px 120px),
    repeating-linear-gradient(181deg, rgba(255, 220, 160, 0.025) 0 2px, transparent 2px 7px),
    rgba(42, 33, 25, 0.8);
  border: 1px solid #54432d;
  border-radius: 3px;
  box-shadow: 0 18px 50px rgba(0, 0, 0, 0.6);
}

/* Kopf: Titel, Poststempel, Soldbuch und Rekord */
.hdl-unterstand__kopf {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin-bottom: 12px;
}
.hdl-unterstand__kopf .hdl-bildschirm__titel {
  margin: 0;
  font-size: 26px;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}
.hdl-unterstand__poststempel {
  display: grid;
  place-content: center;
  box-sizing: border-box;
  width: 58px;
  height: 58px;
  margin: -4px 0;
  font: 700 8px/1.3 ${SCHREIBMASCHINE};
  letter-spacing: 0.06em;
  text-align: center;
  color: #c9a982;
  border: 2px solid currentColor;
  border-radius: 50%;
  outline: 1px solid currentColor;
  outline-offset: -6px;
  opacity: 0.75;
  transform: rotate(-11deg);
}
.hdl-unterstand__poststempel-jahr { font-size: 13px; line-height: 1; }
.hdl-unterstand__sold {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0 0 0 auto;
  font: 700 16px/1.2 ${SCHREIBMASCHINE};
}
.hdl-unterstand__kopfkarte {
  display: flex;
  align-items: center;
  padding: 7px 12px 6px;
  color: ${PAPIER.tinte};
  background: ${PAPIER.karte};
  border-left: 4px double ${PAPIER.blass};
  box-shadow: 0 2px 5px rgba(0, 0, 0, 0.5);
}
.hdl-unterstand__kopfkarte--rekord {
  color: ${PAPIER.stempel};
  border: 2px solid ${PAPIER.stempel};
  outline: 1px solid ${PAPIER.stempel};
  outline-offset: -5px;
  letter-spacing: 0.04em;
}
/* Trennt nur für Vorlesehilfe und Kopieren; sichtbar trennen die Karten. */
.hdl-unterstand__kopf-trenner { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }

/* Papiere */
.hdl-unterstand__spalten {
  display: grid;
  grid-template-areas: "links rechts lager";
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.45fr) minmax(0, 0.95fr);
  align-items: start;
  gap: 14px;
}
.hdl-unterstand__links { grid-area: links; }
.hdl-unterstand__rechts { grid-area: rechts; }
.hdl-unterstand__lagerblatt { grid-area: lager; }
.hdl-unterstand__blatt {
  box-sizing: border-box;
  min-width: 0;
  padding: 12px 14px 14px;
  color: ${PAPIER.tinte};
  background:
    radial-gradient(ellipse at 88% 94%, rgba(110, 72, 28, 0.13), transparent 38%),
    linear-gradient(90deg, rgba(110, 72, 28, 0.12), transparent 14px),
    ${PAPIER.blatt};
  box-shadow: 0 3px 9px rgba(0, 0, 0, 0.55);
}
.hdl-unterstand__abschnitt {
  margin: 0 0 8px;
  padding-bottom: 5px;
  font: 700 14px/1.2 ${SCHREIBMASCHINE};
  letter-spacing: 0.1em;
  text-transform: uppercase;
  border-bottom: 3px double ${PAPIER.blass};
}

/* Knöpfe auf Papier */
.hdl-unterstand__kauf {
  padding: 5px 8px;
  font: 700 12px/1.15 ${SCHREIBMASCHINE};
  color: ${PAPIER.karte};
  background: #4a4a30;
  border: 1px solid #2f2f1d;
  border-radius: 2px;
  cursor: pointer;
}
.hdl-unterstand__kauf:hover:not(:disabled) { background: #62623f; }
.hdl-unterstand__kauf:disabled {
  color: ${PAPIER.blass};
  background: transparent;
  border: 1px dashed ${PAPIER.blass};
  cursor: default;
}
.hdl-unterstand__kauf:focus-visible { outline: 2px solid ${PAPIER.stempel}; outline-offset: 2px; }

/* Ausrüstung: je Platz eine Karte */
.hdl-unterstand__platz {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px 8px;
  margin-bottom: 6px;
  padding: 6px 8px;
  font-size: 13px;
  line-height: 1.25;
  font-variant-numeric: tabular-nums;
  background: ${PAPIER.karte};
  border: 1px solid rgba(87, 74, 53, 0.45);
}
.hdl-unterstand__platz[data-herkunft="leer"] { background: transparent; border-style: dashed; }
.hdl-unterstand__platz[data-herkunft="fund"] { border-left: 4px solid ${PAPIER.stempel}; }
.hdl-unterstand__bild { flex: none; width: 44px; height: 26px; background: ${PAPIER.blass}; }
.hdl-unterstand__platz[data-herkunft="leer"] .hdl-unterstand__bild { opacity: 0.35; }
.hdl-unterstand__platz[data-platz="langwaffe"] .hdl-unterstand__bild {
  clip-path: polygon(0 52%, 24% 40%, 36% 38%, 38% 30%, 44% 30%, 45% 38%, 72% 40%, 72% 43%, 100% 44%, 100% 49%, 72% 50%, 71% 55%, 42% 57%, 39% 66%, 35% 66%, 34% 57%, 27% 57%, 3% 78%);
}
.hdl-unterstand__platz[data-platz="nebenwaffe"] .hdl-unterstand__bild {
  clip-path: polygon(18% 22%, 30% 14%, 46% 24%, 84% 27%, 84% 37%, 50% 42%, 48% 58%, 38% 60%, 34% 98%, 16% 94%, 25% 46%);
}
.hdl-unterstand__platz[data-platz="nahkampf"] .hdl-unterstand__bild {
  clip-path: polygon(4% 42%, 28% 42%, 28% 24%, 34% 24%, 34% 38%, 80% 38%, 97% 50%, 80% 62%, 34% 62%, 34% 76%, 28% 76%, 28% 58%, 4% 58%);
}
.hdl-unterstand__platz[data-platz="kopf"] .hdl-unterstand__bild {
  clip-path: polygon(20% 58%, 23% 28%, 36% 10%, 56% 7%, 72% 18%, 78% 50%, 92% 72%, 90% 80%, 72% 76%, 40% 76%, 34% 92%, 14% 88%);
}
.hdl-unterstand__platz-text { flex: 1 1 120px; min-width: 0; }
.hdl-unterstand__platz-titel {
  display: block;
  font: 700 11px/1.3 ${SCHREIBMASCHINE};
  color: ${PAPIER.blass};
}
.hdl-unterstand__gewicht {
  margin-top: 9px;
  font: 12px/1.4 ${SCHREIBMASCHINE};
}

/* Feldpost und Meldungen */
.hdl-unterstand__hinweise:empty { display: none; }
.hdl-unterstand__hinweis {
  position: relative;
  margin-top: 12px;
  padding: 9px 12px 10px;
  font: 12.5px/1.45 ${SCHREIBMASCHINE};
  color: ${PAPIER.tinte};
  background: ${PAPIER.telegramm};
  border-top: 5px solid ${PAPIER.blass};
  box-shadow: 0 3px 9px rgba(0, 0, 0, 0.55);
}
.hdl-unterstand__hinweis-text { white-space: pre-line; }
.hdl-unterstand__hinweis[data-art="Meldung"] { border-top-color: ${PAPIER.stempel}; }
.hdl-unterstand__hinweis-art {
  display: block;
  margin-bottom: 4px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.hdl-unterstand__hinweis[data-art="Meldung"] .hdl-unterstand__hinweis-art { color: ${PAPIER.stempel}; }

/* Upgrades: der Anforderungsschein */
.hdl-unterstand__strang {
  margin: 10px 0 2px;
  padding: 2px 7px;
  font: 700 12px/1.3 ${SCHREIBMASCHINE};
  letter-spacing: 0.08em;
  color: ${PAPIER.karte};
  background: ${PAPIER.blass};
}
.hdl-unterstand__strang:first-of-type { margin-top: 0; }
.hdl-unterstand__ast {
  margin: 5px 0 0;
  font-size: 12px;
  font-style: italic;
  color: ${PAPIER.blass};
}
.hdl-unterstand__upgrade {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto 84px;
  align-items: center;
  gap: 0 10px;
  padding: 4px 0;
  font-size: 14px;
  line-height: 1.25;
  font-variant-numeric: tabular-nums;
  border-bottom: 1px dotted rgba(87, 74, 53, 0.7);
}
.hdl-unterstand__upgrade-name { font-weight: 700; }
/* HL-64: die Wirkung unter Name und Stufe, der Knopf daneben über beide. */
.hdl-unterstand__upgrade-wirkung {
  grid-column: 1 / 3;
  grid-row: 2;
  font-size: 12.5px;
  color: ${PAPIER.blass};
}
.hdl-unterstand__upgrade .hdl-unterstand__kauf { grid-column: 3; grid-row: 1 / 3; }
.hdl-unterstand__upgrade-stand { display: flex; align-items: center; gap: 7px; }
.hdl-unterstand__upgrade-stufe { font: 11px/1.2 ${SCHREIBMASCHINE}; color: ${PAPIER.blass}; }
.hdl-unterstand__marken { display: flex; gap: 3px; }
.hdl-unterstand__marke {
  box-sizing: border-box;
  width: 9px;
  height: 9px;
  border: 1px solid ${PAPIER.stempel};
  border-radius: 50%;
}
.hdl-unterstand__marke--voll { background: ${PAPIER.stempel}; }
/* Höchststufe: kein Knopf mehr, sondern ein Stempel. */
.hdl-unterstand__upgrade[data-status="voll"] .hdl-unterstand__kauf {
  justify-self: center;
  padding: 3px 10px;
  font-size: 13px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: ${PAPIER.stempel};
  border: 2px solid ${PAPIER.stempel};
  transform: rotate(-5deg);
}

/* Lager: zwölf Fächer, darunter die Funde als Anhänger */
.hdl-unterstand__faecher {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 3px;
  margin-bottom: 9px;
}
.hdl-unterstand__fach { height: 9px; border: 1px solid ${PAPIER.blass}; }
.hdl-unterstand__fach--belegt { background: ${PAPIER.blass}; }
.hdl-unterstand__lager-zeile {
  display: grid;
  gap: 5px;
  margin-bottom: 6px;
  padding: 6px 8px 7px;
  font-size: 13px;
  line-height: 1.25;
  font-variant-numeric: tabular-nums;
  background: ${PAPIER.karte};
  border: 1px solid rgba(87, 74, 53, 0.45);
}
.hdl-unterstand__zustand { height: 5px; background: rgba(87, 74, 53, 0.25); }
.hdl-unterstand__zustand-fuellung { display: block; height: 100%; background: #56663a; }
.hdl-unterstand__zustand-fuellung[data-note="brauchbar"] { background: #a06f1c; }
.hdl-unterstand__zustand-fuellung[data-note="schlecht"] { background: ${PAPIER.stempel}; }
.hdl-unterstand__lager-knoepfe { display: flex; flex-wrap: wrap; gap: 5px; }
.hdl-unterstand__lager-leer { font-size: 13px; font-style: italic; color: ${PAPIER.blass}; }

/* Fußleiste: bleibt beim Rollen sichtbar */
.hdl-bildschirm--unterstand .hdl-bildschirm__knoepfe {
  position: sticky;
  bottom: 0;
  z-index: 1;
  margin: 14px -18px 0;
  padding: 10px 18px 12px;
  background: ${PAPIER.brett};
  border-top: 1px solid #54432d;
}
.hdl-bildschirm--unterstand .hdl-bildschirm__knopf {
  padding: 10px 12px;
  font: 700 14px/1.2 ${SCHREIBMASCHINE};
  color: ${PAPIER.tinte};
  background: ${PAPIER.blatt};
  border: 1px solid ${PAPIER.tinte};
  border-radius: 2px;
}
.hdl-bildschirm--unterstand .hdl-bildschirm__knopf:hover { filter: brightness(1.1); }
.hdl-bildschirm--unterstand .hdl-bildschirm__knopf:focus-visible { outline-color: ${PAPIER.kreide}; }
/* Der Hauptknopf behält die Akzentfarbe aus den Einstellungen. */
.hdl-bildschirm--unterstand .hdl-bildschirm__knopf--haupt {
  flex: 2.4;
  font-size: 18px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--kontrast, #10120f);
  background: var(--akzent, #b8dc8c);
  border-color: var(--akzent, #b8dc8c);
}

/* Container statt Fenster: rechnet die eingestellte Skalierung mit. */
@container (max-width: 1000px) {
  .hdl-unterstand__spalten {
    grid-template-areas: "links rechts" "lager rechts";
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.35fr);
    grid-template-rows: auto 1fr;
  }
}
@container (max-width: 640px) {
  .hdl-unterstand__spalten {
    grid-template-areas: "links" "rechts" "lager";
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: none;
  }
  .hdl-unterstand__poststempel { display: none; }
  .hdl-unterstand__sold { margin-left: 0; }
}
`;
