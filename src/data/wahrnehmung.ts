// Zahlen für das Verhalten der Toten (HL-25, design.md §6 „Verhalten“).
// Reine Daten; die Regeln dazu stehen in `src/sim/wahrnehmung.ts` und
// `src/sim/druck.ts`. Startwerte aus §6 sind [C], der Rest Setzungen von HL-25.

/**
 * Wie weit ein Schuss die Toten anlockt (m), je Waffe. §6: M98 etwa 40 m,
 * P08 25 m. Die MP 18 (nur über `?mp18`) liegt dazwischen. **[C]**
 */
export const SCHUSS_LAERM_M: Readonly<Record<string, number>> = {
  "langgewehr-m98": 40,
  "pistole-p08": 25,
  "sturm-mp-18": 30,
};
/** Für Waffen ohne eigenen Eintrag. **[C]** */
export const SCHUSS_LAERM_STANDARD_M = 30;

/** Lärm der eigenen Schritte (m). §6: Sprinten 8 m, Gehen 4 m. **[C]** */
export const LAERM_SPRINT_M = 8;
export const LAERM_GEHEN_M = 4;
/** Schleichen ist fast lautlos (HL-25). **[C]** */
export const LAERM_SCHLEICHEN_M = 1;
/** Nahkampf ist leise, aber nicht stumm. §6: 3 m. **[C]** */
export const LAERM_NAHKAMPF_M = 3;

/** Schleichtempo als Faktor auf das Gehtempo. **[C]** */
export const SCHLEICH_TEMPO = 0.5;

/** Sichtweite der Toten bei Nachtlicht (m). **[C]** */
export const SICHT_M = 18;
/** Halber Blickwinkel (Grad): was dahinter liegt, sieht ein Toter nicht. **[C]** */
export const SICHT_HALBWINKEL_GRAD = 70;
/** So nah riecht ein Toter den Spieler, auch hinter einer Traverse. **[C]** */
export const GERUCH_M = 2.5;
/**
 * So lange (s) jagt ein Toter nach dem letzten Wahrnehmen weiter zur letzten
 * bekannten Stelle, bevor er wieder streift. **[C]**
 */
export const GEDAECHTNIS_S = 5;
/** Sinne werden je Etappe um diesen Anteil schärfer (härter, §6). **[C]** */
export const SINNE_JE_ETAPPE = 0.08;

// --- Druck verteilen (src/sim/druck.ts) -------------------------------------

/** Ab diesem Abstand (m) zum Spieler gilt ein Segment als unbewacht. **[C]** */
export const UNBEWACHT_AB_M = 10;
/** Gewicht bei der Nischenwahl: 1 + unbewacht + Schaden. **[C]** */
export const DRUCK_UNBEWACHT = 1;
/** Ein ganz zerstörtes Segment zieht so viel mehr an (anteilig). **[C]** */
export const DRUCK_SCHADEN = 2;
/**
 * Chance je Spawn, dass ein Trupp gezielt zur Nische am weitesten vom Spieler
 * geht („in den Rücken fallen“), Etappe 1, und Zuwachs je Etappe. **[C]**
 */
export const TRUPP_CHANCE = 0.06;
export const TRUPP_CHANCE_JE_ETAPPE = 0.02;
export const TRUPP_CHANCE_MAX = 0.2;
/** So viele Tote gehören zu einem Trupp. **[C]** */
export const TRUPP_GROESSE = 3;

// --- Gedränge (src/sim/enemies.ts) --------------------------------------------

/**
 * Anteil der eigenen Geschwindigkeit, mit dem ein Toter den vor ihm schiebt,
 * wenn sie sich berühren („die hinteren drücken nach“). **[C]**
 */
export const NACHDRUECKEN = 0.5;

// --- Eigenschaften der Toten (HL-27a, src/sim/wesen.ts) ------------------------

/**
 * Jeder Tote bekommt beim Spawn ein eigenes Wesen (§6 „Arten mit eigenem
 * Wesen“). Spannweiten der gleichverteilten Würfe. **[C]**
 *
 * Aggression wirkt im Graben: so viel länger (oder kürzer) jagt er der Fährte
 * nach (`GEDAECHTNIS_S` × Aggression), und so viel schneller (oder langsamer)
 * läuft er, solange er jagt (`JAGD_TEMPO_JE_AGGRESSION`).
 */
export const AGGRESSION_MIN = 0.7;
export const AGGRESSION_MAX = 1.4;
/** Tempo beim Jagen: `1 + JAGD_TEMPO_JE_AGGRESSION × (Aggression − 1)`. **[C]** */
export const JAGD_TEMPO_JE_AGGRESSION = 0.25;
/** Schärfe von Augen und Ohren, Faktor auf Sicht- und Lärm-Reichweite. **[C]** */
export const SINNE_MIN = 0.8;
export const SINNE_MAX = 1.25;
/**
 * Manche Tote haben eine feine Nase und riechen den Spieler schon auf 30 m
 * (§6 [M]: „manche riechen den Spieler schon auf 30 m“). Chance je Toter. **[C]**
 */
export const FEINE_NASE_CHANCE = 0.08;
export const FEINE_NASE_M = 30;

// --- Zombie-KI im Niemandsland (HL-40, src/sim/ki.ts) --------------------------

/** Tempo beim Schlurfen (niemand bemerkt), Faktor aufs Marschtempo. **[C]** */
export const SCHLURF_TEMPO = 0.6;
/** Chance je Sekunde, dass ein Schlurfer stehen bleibt und sich umdreht. **[C]** */
export const SCHLURF_PAUSE_JE_S = 0.12;
/** Dauer so einer Pause (s), gleichverteilt. **[C]** */
export const SCHLURF_PAUSE_MIN_S = 1;
export const SCHLURF_PAUSE_MAX_S = 2.5;
/** Wer den Spieler sieht, ruft die anderen in diesem Umkreis (m) mit. **[C]** */
export const RUF_M = 10;
/** Ab dieser Etappe kommen ab und zu Trupps von den Flanken. **[C]** */
export const FLANKE_AB_ETAPPE = 3;
/** Chance je Trupp, dass er von einer Flanke kommt (ab `FLANKE_AB_ETAPPE`). **[C]** */
export const FLANKE_CHANCE = 0.1;
/** Größter Trupp je Spawn (1 bis so viele, gleichverteilt). **[C]** */
export const SPAWN_TRUPP_MAX = 3;
/** Seitlicher Abstand (m) der Toten eines Trupps beim Spawn. **[C]** */
export const SPAWN_TRUPP_ABSTAND_M = 1.2;
