// Saat für den ersten Einsatz einer Seite (jeder weitere zählt eins hoch).
// Gewürfelt wird hier, außerhalb der Sim: Sonst brächte jedes Neuladen denselben
// ersten Einsatz. `?seed=N` legt sie fest, für Tests und Fehlersuche (die Saat
// steht im Kontext jeder Rückmeldung).
const SAAT_MAX = 2 ** 31;

export function startSaat(
  params: URLSearchParams,
  wuerfle: () => number = Math.random,
): number {
  const roh = params.get("seed") ?? "";
  const n = Number(roh);
  if (/^\d+$/.test(roh) && n <= SAAT_MAX) {
    return n;
  }
  return 1 + Math.floor(wuerfle() * SAAT_MAX);
}
