// Debug-Schalter `?etappe=N`: Spielstart in einer späteren Etappe (Testhilfe).
// Fehlend, ungültig oder kleiner als 1 ergibt Etappe 1.
export function startEtappe(params: URLSearchParams): number {
  const roh = params.get("etappe");
  if (roh === null || roh.trim() === "") {
    return 1;
  }
  const n = Math.floor(Number(roh));
  return Number.isFinite(n) && n >= 1 ? n : 1;
}
