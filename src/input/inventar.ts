/** HL-78: Client-Taste, kein Sim-Kommando. */
export const INVENTAR_TASTE = "Tab";

/** Nur mit Mausfang im laufenden Einsatz; nie Fokuswechsel in Menüs abfangen. */
export function verbindeInventar(
  win: Window,
  aktiv: () => boolean,
  zeigen: () => void,
  verbergen: () => void,
) {
  let gehalten = false;
  function schliessen() {
    if (!gehalten) return;
    gehalten = false;
    verbergen();
  }
  const runter = (e: KeyboardEvent) => {
    if (
      e.code !== INVENTAR_TASTE ||
      !aktiv() ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      e.defaultPrevented
    )
      return;
    e.preventDefault();
    if (gehalten || e.repeat) return;
    gehalten = true;
    zeigen();
  };
  const hoch = (e: KeyboardEvent) => {
    if (e.code === INVENTAR_TASTE) schliessen();
  };
  const sperrwechsel = () => {
    if (!aktiv()) schliessen();
  };
  win.addEventListener("keydown", runter);
  win.addEventListener("keyup", hoch);
  win.addEventListener("blur", schliessen);
  win.document.addEventListener("pointerlockchange", sperrwechsel);
  return {
    schliessen,
    dispose() {
      schliessen();
      win.removeEventListener("keydown", runter);
      win.removeEventListener("keyup", hoch);
      win.removeEventListener("blur", schliessen);
      win.document.removeEventListener("pointerlockchange", sperrwechsel);
    },
  };
}
