// Balancing-Zahlen des Einsatzes (design.md §6). Alle Werte PLATZHALTER.

/**
 * Start-Angriffskraft eines Einsatzes. Sie ist zugleich das Spawn-Budget des
 * Wave-Directors (−1 je Spawn, `src/sim/wave.ts`): 55 tragen genau fünf volle
 * Hauptwellen (5 + 8 + 11 + 14 + 17 Gegner). Kills zermürben sie nicht mehr —
 * die Zermürbungs-Uhr ist seit HL-02 geparkt (design.md §17).
 */
export const START_ANGRIFFSKRAFT = 55;
