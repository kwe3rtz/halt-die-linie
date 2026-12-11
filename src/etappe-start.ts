// Debug-Schalter `?etappe=N`: Spielstart in einer späteren Etappe (Testhilfe).
// Fehlend, ungültig oder kleiner als 1 ergibt Etappe 1; große Werte werden auf
// `MAX_START_ETAPPE` geklemmt (sonst friert der Tab beim Füllen der Warteschlange ein).
import { MAX_START_ETAPPE } from "./data/wirtschaft";

export function startEtappe(params: URLSearchParams): number {
  const roh = params.get("etappe");
  if (roh === null || roh.trim() === "") {
    return 1;
  }
  const n = Math.floor(Number(roh));
  return Number.isFinite(n) && n >= 1 ? Math.min(n, MAX_START_ETAPPE) : 1;
}
