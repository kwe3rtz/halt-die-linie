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
  "enfeld-mk3": 40,
  "karabiner-m98": 40,
  "webbley-mk6": 30,
  "grabenflinte-m97": 40,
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
/**
 * Wer so lange (s) vergeblich durch den Graben streift, sucht als Nächstes dort,
 * wo der Spieler ist (HL-50): Im verwinkelten Graben liefen die Letzten sonst
 * minutenlang an einem stillen Spieler vorbei. **[C]**
 */
export const STREIF_GEDULD_S = 40;
/**
 * Steht der Spieler dabei oben auf einer Traverse oder im Vorfeld, folgt er
 * dieser Spur so lange (s), statt sie nach dem Gedächtnis zu verlieren: Das
 * reicht einmal quer durchs Niemandsland. **[C]**
 */
export const STREIF_SPUR_S = 45;
/** Sinne werden je Etappe um diesen Anteil schärfer (härter, §6). **[C]** */
export const SINNE_JE_ETAPPE = 0.08;

// --- Freies Ziehen (src/sim/druck.ts, HL-49) -------------------------------

/**
 * Streuung (m) bei der Wahl des Grabenteils: Ein Teil, der d m weiter weg ist
 * als der nächste, hat das Gewicht exp(−d / Streuung). **[C]**
 */
export const ZIEL_STREU_M = 4;
/** Ab diesem seitlichen Abstand (m) zum Spieler gilt eine Seite als unbewacht. **[C]** */
export const UNBEWACHT_AB_M = 10;
/** Schubs beim Erscheinen: Gewicht 1 + unbewacht + Schaden. **[C]** */
export const DRUCK_UNBEWACHT = 1;
/** Ein ganz zerstörtes Segment vor dem Spawnplatz zählt so viel (anteilig). **[C]** */
export const DRUCK_SCHADEN = 2;
/** Segmente bis so weit (m, seitlich) vor einem Spawnplatz zählen. **[C]** */
export const SCHUBS_NAH_M = 12;

// --- Den Weg abschneiden (HL-68, src/sim/abschneiden.ts) -------------------------

/**
 * Von so vielen Toten, die den Spieler im Graben jagen, geht einer außen herum
 * und kommt ihm über den anderen Rundweg entgegen … **[C]**
 */
export const ABSCHNEIDEN_JE = 3;
/** … aber nie mehr als so viele zugleich. **[C]** */
export const ABSCHNEIDEN_MAX = 3;
/** Längster Umweg (m), den dafür einer geht: fast ein ganzer Rundweg. **[C]** */
export const ABSCHNEIDEN_WEG_M = 70;
/** So lange (s) verliert er dabei die Spur nicht. **[C]** */
export const ABSCHNEIDEN_SPUR_S = 30;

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
/**
 * HL-90: So viele Trupps sind stur. Ein Schuss aus der Ferne macht sie nur
 * zügig, sie behalten ihren Weg. Alle anderen gehen zur Schussstelle. Gilt je
 * Trupp für immer, sonst lockte Dauerfeuer am Ende doch alle an. **[C]**
 */
export const STUR_ANTEIL = 1 / 3;
/**
 * HL-90: Wer schon so nah (m) an seinem Grabenteil ist, lässt sich von einem
 * fernen Schuss nicht mehr weglocken. Ohne diese Grenze lohnte sich das
 * Stehenbleiben fast so sehr wie das Laufen (gemessen mit `tools/duell.ts`). **[C]**
 */
export const LOCK_AB_M = 20;
/** HL-90: So lange (s) stockt einer, der plötzlich einen Schuss hört. **[C]** */
export const STUTZEN_MIN_S = 0.4;
export const STUTZEN_MAX_S = 0.9;
/**
 * Aus diesem Anteil der Hörweite kommt auch ein Sturer zum Schuss, beim M98
 * (40 m) also bis 20 m. Für leise Geräusche (Schritte, Nahkampf) gilt das bei
 * allen (HL-49). **[C]**
 */
export const HOER_KOMMT_ANTEIL = 0.5;
/** Ab dieser Etappe zählen die Flanken als eigene Seiten des Drehbuchs. **[C]** */
export const FLANKE_AB_ETAPPE = 3;
/** Größter Trupp je Spawn (1 bis so viele, gleichverteilt). **[C]** */
export const SPAWN_TRUPP_MAX = 3;
/** Seitlicher Abstand (m) der Toten eines Trupps beim Spawn. **[C]** */
export const SPAWN_TRUPP_ABSTAND_M = 1.2;
