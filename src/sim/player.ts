// Spieler-Kampfzustand: Lebenspunkte und Tod.
// Reine, in-place fortgeschriebene Logik — kein Babylon, kein Math.random,
// keine Browser-Globals (goldene Regel).
//
// HL-05: Der Tod beendet die Etappe (design.md §4) — kein Respawn mehr. Das
// Feld `respawnRest` bleibt für die Anzeige-Schnittstelle und steht immer auf 0.

export interface PlayerCombat {
  hp: number;
  maxHp: number;
  tot: boolean;
  /** Seit HL-05 immer 0 (kein Respawn). */
  respawnRest: number;
}

export const DEFAULT_MAX_HP = 100;

// Keine Selbstheilung im Kampf (design.md §7); die Atempause am
// Stopp-Bildschirm kommt mit einem späteren Paket.

export function createPlayerCombat(maxHp = DEFAULT_MAX_HP): PlayerCombat {
  return { hp: maxHp, maxHp, tot: false, respawnRest: 0 };
}

/**
 * Schadens-Eingang. Mutiert `combat`. Im Tod-Zustand und bei `menge <= 0` ein
 * No-op. `quelle` ist ein freies Etikett (z. B. "nahkampf", eine Gegner-Id).
 * Tot bleibt tot.
 */
export function applyDamage(
  combat: PlayerCombat,
  menge: number,
  quelle?: string,
): void {
  void quelle; // für Trefferfeedback / Statistik vorgesehen
  if (combat.tot || menge <= 0) {
    return;
  }
  combat.hp = Math.max(0, combat.hp - menge);
  if (combat.hp <= 0) {
    combat.tot = true;
  }
}
