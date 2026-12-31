// HL-80: Knopf zur festen Version 1. Der Ordner /v1/ entsteht erst mit der
// Abnahme; bis dahin bleibt der Knopf gesperrt statt ins Leere zu führen.
// Fragt nur die Pages-Seite, nicht die GitHub-API (zählt nicht zum Limit).
import { PAGES } from "./logik";

export const VERSION1_URL = `${PAGES}/v1/`;

export async function zeigeVersion1(
  knopf: HTMLAnchorElement,
  holen: (url: string, init: RequestInit) => Promise<Response> = fetch,
): Promise<void> {
  try {
    if (!(await holen(VERSION1_URL, { method: "HEAD" })).ok) return;
  } catch {
    return;
  }
  knopf.href = VERSION1_URL;
  knopf.textContent = "Version 1 spielen";
  knopf.removeAttribute("aria-disabled");
}
