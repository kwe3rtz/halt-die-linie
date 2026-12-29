// HL-76: rein optische/akustische Schwellen, kein Eingriff in Spielwerte.
export type VerletzungsStufe = 0 | 1 | 2 | 3;
export function verletzungsStufe(lp: number): VerletzungsStufe {
  return lp <= 20 ? 3 : lp <= 40 ? 2 : lp <= 70 ? 1 : 0;
}
