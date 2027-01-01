// Stil des Unterstands (HL-69, geordnet mit HL-87): hinten die Erdnische aus
// #247, links die Ausrüstung am Brett, rechts drei Reiter – die Waffenwand aus
// Brettern, der Ausbau auf Papieren von 1916 und das Lager als Kiste mit Fächern.
// Ergänzt den gemeinsamen Bildschirm-Stil (`stopp.ts`).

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

/* Die Tafel füllt den Bildschirm; gerollt wird höchstens im Reiter. */
.hdl-bildschirm--unterstand .hdl-bildschirm__panel {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  box-sizing: border-box;
  width: min(1280px, calc(100% - 24px));
  height: min(800px, calc(100% - 24px));
  max-height: none;
  padding: 12px 16px 0;
  overflow: hidden;
  background: rgba(24, 18, 13, 0.8);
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
  margin-bottom: 10px;
}
.hdl-unterstand__kopf .hdl-bildschirm__titel {
  margin: 0;
  font-size: 24px;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}
.hdl-unterstand__poststempel {
  display: grid;
  place-content: center;
  box-sizing: border-box;
  width: 52px;
  height: 52px;
  margin: -8px 0;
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

/* Links die Ausrüstung, rechts der gewählte Reiter */
.hdl-unterstand__spalten {
  display: grid;
  grid-template-columns: minmax(0, 250px) minmax(0, 1fr);
  gap: 16px;
  min-height: 0;
}
.hdl-unterstand__links {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow-y: auto;
  scrollbar-color: #8d7650 transparent;
}
.hdl-unterstand__rechts { display: flex; flex-direction: column; min-width: 0; min-height: 0; }
.hdl-unterstand__abschnitt {
  margin: 0 0 8px;
  padding: 7px 0 6px;
  font: 700 14px/1.2 ${SCHREIBMASCHINE};
  letter-spacing: 0.1em;
  text-transform: uppercase;
  border-bottom: 1px solid #6d5939;
}
.hdl-unterstand__reiter { display: flex; flex: none; gap: 4px; }
.hdl-unterstand__reiterknopf {
  padding: 8px 18px 7px;
  font: 700 14px/1.2 ${SCHREIBMASCHINE};
  color: ${PAPIER.kreide};
  background: rgba(70, 54, 36, 0.75);
  border: 1px solid #54432d;
  border-bottom: 0;
  border-radius: 4px 4px 0 0;
  cursor: pointer;
}
.hdl-unterstand__reiterknopf:hover { background: #5a4630; }
.hdl-unterstand__reiterknopf[aria-selected="true"] { color: ${PAPIER.tinte}; background: ${PAPIER.blatt}; }
.hdl-unterstand__reiterknopf:focus-visible { outline: 2px solid ${PAPIER.kreide}; outline-offset: -3px; }
.hdl-unterstand__seite {
  flex: 1;
  min-height: 0;
  padding: 8px 10px;
  overflow-y: auto;
  scrollbar-color: #8d7650 transparent;
  background: linear-gradient(rgba(14, 10, 7, 0.35), rgba(14, 10, 7, 0.6)), url("assets/texturen/bretter.webp") center / 620px;
  border-top: 4px solid ${PAPIER.blatt};
  box-shadow: inset 0 0 60px rgba(0, 0, 0, 0.7);
}
.hdl-unterstand__seite[hidden] { display: none; }

/* Waffenwand: je Platz eine Reihe, die Waffen hängen direkt am Holz. Der
   Platzname steht hochkant, so passen drei Reihen auch auf kleine Fenster. */
.hdl-wand {
  display: grid;
  grid-auto-flow: dense;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  align-content: space-evenly;
  gap: 6px 10px;
  min-height: 100%;
}
.hdl-wand__gruppe { display: flex; gap: 8px; }
.hdl-wand__gruppe[data-platz="langwaffe"], .hdl-wand__gruppe[data-platz="nahkampf"] { grid-column: 1 / -1; }
.hdl-wand__gruppe[data-platz="nebenwaffe"] { grid-column: span 8; }
.hdl-wand__gruppe[data-platz="kopf"] { grid-column: span 4; }
.hdl-wand__titel {
  flex: none;
  margin: 0;
  font: 700 11px/1.2 ${SCHREIBMASCHINE};
  letter-spacing: 0.08em;
  text-align: center;
  text-transform: uppercase;
  writing-mode: vertical-rl;
  transform: rotate(180deg);
  color: #cbb98f;
}
.hdl-wand__karte {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  flex: 1 1 0;
  align-content: start;
  align-items: center;
  gap: 1px 8px;
  min-width: 0;
  padding: 5px 9px 6px;
  background: rgba(14, 10, 7, 0.72);
  border: 1px solid rgba(203, 185, 143, 0.22);
  border-radius: 3px;
}
.hdl-wand__bild {
  grid-column: 1;
  width: 100%;
  height: 36px;
  object-fit: contain;
  object-position: left center;
  filter: drop-shadow(0 4px 3px rgba(0, 0, 0, 0.9));
}
.hdl-wand__karte > .hdl-unterstand__kauf { grid-column: 2; grid-row: 1; }
.hdl-wand__name { grid-column: 1 / -1; overflow: hidden; font-size: 14px; font-weight: 700; line-height: 1.25; text-overflow: ellipsis; white-space: nowrap; }
.hdl-wand__werte {
  display: grid;
  grid-column: 1 / -1;
  grid-template-columns: auto minmax(24px, 1fr) auto;
  align-items: center;
  gap: 1px 8px;
  font: 11px/1.3 ${SCHREIBMASCHINE};
  font-variant-numeric: tabular-nums;
}
.hdl-wand__balken { height: 5px; background: rgba(232, 220, 192, 0.16); }
.hdl-wand__balken > i { display: block; height: 100%; background: #cbb98f; }
.hdl-wand__wert { text-align: right; }
.hdl-wand__detail { grid-column: 1 / -1; font-size: 12px; line-height: 1.25; color: #cbb98f; }
/* Getragen: heller Rahmen. Noch nicht gekauft: nur der Schatten der Waffe. */
.hdl-wand__karte[data-status="getragen"] { background: rgba(64, 52, 28, 0.8); border-color: #e6c66a; }
.hdl-wand__karte[data-status="getragen"] .hdl-wand__balken > i { background: #e6c66a; }
.hdl-wand__karte[data-status="kaufbar"] .hdl-wand__bild { filter: brightness(0.62) drop-shadow(0 4px 3px rgba(0, 0, 0, 0.9)); }
.hdl-wand__karte[data-status="zu-teuer"] .hdl-wand__bild { filter: brightness(0.34) drop-shadow(0 0 1px rgba(203, 185, 143, 0.5)); }
.hdl-wand__karte .hdl-unterstand__kauf:disabled { color: #cbb98f; border-color: rgba(203, 185, 143, 0.5); }
.hdl-wand__karte[data-status="getragen"] .hdl-unterstand__kauf:disabled { color: #e6c66a; border: 0; }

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

/* Ausrüstung: was man trägt */
.hdl-unterstand__platz {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 2px 8px;
  min-height: 46px;
  margin-bottom: 5px;
  padding: 5px 8px;
  font-size: 13px;
  line-height: 1.25;
  font-variant-numeric: tabular-nums;
  background: rgba(14, 10, 7, 0.6);
  border-left: 3px solid #cbb98f;
}
.hdl-unterstand__platz[data-herkunft="leer"] { border-left-color: rgba(203, 185, 143, 0.3); }
.hdl-unterstand__platz[data-herkunft="fund"] { border-left-color: #d0654f; }
.hdl-unterstand__platz-titel { font: 700 11px/1.3 ${SCHREIBMASCHINE}; color: #cbb98f; }
.hdl-unterstand__bild { object-fit: contain; filter: drop-shadow(0 3px 2px rgba(0, 0, 0, 0.9)); }
.hdl-unterstand__bild[hidden] { display: none; }
.hdl-unterstand__platz > .hdl-unterstand__bild { grid-row: 2; grid-column: 1; width: 100%; height: 28px; object-position: left center; }
.hdl-unterstand__platz-inhalt { grid-row: 3; grid-column: 1 / -1; }
.hdl-unterstand__platz > .hdl-unterstand__kauf { grid-row: 1 / 3; grid-column: 2; }
.hdl-unterstand__gewicht { margin-top: 3px; font: 12px/1.4 ${SCHREIBMASCHINE}; color: #cbb98f; }

/* Feldpost und Meldungen */
.hdl-unterstand__hinweise:empty { display: none; }
.hdl-unterstand__hinweis {
  position: relative;
  margin-top: 10px;
  padding: 7px 10px 8px;
  font: 12px/1.4 ${SCHREIBMASCHINE};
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

/* Ausbau: je Strang ein Blatt Papier */
.hdl-unterstand__ausbau { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); align-items: start; gap: 12px; }
.hdl-unterstand__blatt {
  box-sizing: border-box;
  min-width: 0;
  padding: 8px 11px;
  color: ${PAPIER.tinte};
  background:
    radial-gradient(ellipse at 88% 94%, rgba(110, 72, 28, 0.13), transparent 38%),
    linear-gradient(90deg, rgba(110, 72, 28, 0.12), transparent 14px),
    ${PAPIER.blatt};
  box-shadow: 0 3px 9px rgba(0, 0, 0, 0.55);
}
.hdl-unterstand__strang {
  margin: 0 0 2px;
  padding-bottom: 5px;
  font: 700 14px/1.2 ${SCHREIBMASCHINE};
  letter-spacing: 0.08em;
  text-transform: uppercase;
  border-bottom: 3px double ${PAPIER.blass};
}
.hdl-unterstand__perks { margin-top: 9px; }
.hdl-unterstand__perks .hdl-unterstand__strang { font-size: 12px; letter-spacing: 0; }
.hdl-unterstand__upgrade {
  display: grid;
  grid-template-columns: 40px minmax(0, 1fr) auto;
  align-items: center;
  gap: 1px 9px;
  padding: 5px 0;
  font-size: 14px;
  line-height: 1.25;
  font-variant-numeric: tabular-nums;
  border-bottom: 1px dotted rgba(87, 74, 53, 0.7);
}
.hdl-unterstand__upgrade-bild { grid-column: 1; grid-row: 1 / 3; align-self: start; width: 40px; height: 40px; object-fit: contain; }
.hdl-unterstand__upgrade-bild[data-zeichen]::before {
  content: attr(data-zeichen);
  display: grid;
  place-content: center;
  box-sizing: border-box;
  height: 38px;
  font: 700 18px/1 ${SCHREIBMASCHINE};
  color: ${PAPIER.stempel};
  border: 2px solid currentColor;
  border-radius: 50%;
}
.hdl-unterstand__upgrade-name { font-weight: 700; }
.hdl-unterstand__upgrade-name { grid-column: 2; grid-row: 1; }
.hdl-unterstand__upgrade > .hdl-unterstand__kauf { grid-column: 3; grid-row: 1; min-width: 76px; }
/* HL-64: die Wirkung unter dem Namen, darunter die Stufe. */
.hdl-unterstand__upgrade-wirkung { grid-column: 2 / 4; grid-row: 2; font-size: 12.5px; color: ${PAPIER.blass}; }
.hdl-unterstand__upgrade-stand, .hdl-unterstand__upgrade > .hdl-unterstand__upgrade-stufe { grid-column: 2 / 4; grid-row: 3; }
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

/* Lager: eine Kiste mit zwölf Fächern */
.hdl-unterstand__lager { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); grid-auto-rows: minmax(110px, auto); gap: 8px; }
.hdl-unterstand__fach {
  display: grid;
  place-content: center;
  font-size: 13px;
  font-style: italic;
  color: rgba(203, 185, 143, 0.55);
  background: rgba(10, 7, 5, 0.6);
  border: 1px solid rgba(203, 185, 143, 0.2);
  box-shadow: inset 0 4px 14px rgba(0, 0, 0, 0.8);
}
.hdl-unterstand__fach--belegt {
  place-content: stretch;
  align-content: start;
  gap: 5px;
  padding: 7px 9px 8px;
  font-style: normal;
  line-height: 1.25;
  font-variant-numeric: tabular-nums;
  color: ${PAPIER.kreide};
  border-color: #cbb98f;
}
.hdl-unterstand__fach .hdl-unterstand__kauf { padding: 4px 6px; font-size: 11px; }
.hdl-unterstand__fach .hdl-unterstand__bild { justify-self: center; width: 100%; height: 38px; }
.hdl-unterstand__zustand { height: 5px; background: rgba(232, 220, 192, 0.16); }
.hdl-unterstand__zustand-fuellung { display: block; height: 100%; background: #93a866; }
.hdl-unterstand__zustand-fuellung[data-note="brauchbar"] { background: #d99a35; }
.hdl-unterstand__zustand-fuellung[data-note="schlecht"] { background: #d0654f; }
.hdl-unterstand__lager-knoepfe { display: flex; flex-wrap: wrap; gap: 5px; }
.hdl-unterstand__lager-leer { font-size: 13px; font-style: italic; color: ${PAPIER.blass}; }

/* Fußleiste */
.hdl-bildschirm--unterstand .hdl-bildschirm__knoepfe { margin: 10px 0 0; padding-bottom: 10px; }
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

/* Hohe Fenster: die Bilder dürfen größer werden. */
@media (min-height: 760px) {
  .hdl-wand__bild { height: 64px; }
  .hdl-wand__karte { gap: 3px 8px; padding: 9px 12px 10px; }
  .hdl-unterstand__platz > .hdl-unterstand__bild { height: 42px; }
  .hdl-unterstand__upgrade { padding: 9px 0; }
  .hdl-unterstand__lager { grid-auto-rows: minmax(150px, auto); }
}
/* Container statt Fenster: rechnet die eingestellte Skalierung mit. */
@container (max-width: 980px) {
  .hdl-wand__gruppe { grid-column: 1 / -1 !important; }
  .hdl-wand__gruppe { flex-wrap: wrap; }
  .hdl-wand__titel { flex: 0 0 100%; text-align: left; writing-mode: horizontal-tb; transform: none; }
  .hdl-wand__karte { flex: 1 1 190px; }
  .hdl-unterstand__ausbau { grid-template-columns: minmax(0, 1fr); }
  .hdl-unterstand__lager { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@container (max-width: 700px) {
  .hdl-unterstand__spalten { display: block; overflow-y: auto; }
  .hdl-unterstand__links { margin-bottom: 12px; }
  .hdl-unterstand__reiterknopf { flex: 1; padding: 8px 4px 7px; font-size: 12px; }
  .hdl-unterstand__poststempel { display: none; }
  .hdl-unterstand__sold { margin-left: 0; }
}
`;
