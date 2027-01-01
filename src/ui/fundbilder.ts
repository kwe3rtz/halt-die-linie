import { ICON_TON } from "./stil";
import { SAMMELSTUECKE } from "../data/sammlung";

/**
 * Bilder der Wertsachen (Rückmeldung #312), `public/assets/icons/<id>.webp`.
 * Fehlt eine Datei noch, bleibt die Stelle leer.
 */
const WERTSACHEN_BILDER: Readonly<Record<string, string>> = {
  Taschenuhr: "taschenuhr",
  "Goldene Taschenuhr": "taschenuhr-gold",
  Feldpostbrief: "feldpostkarte",
  Orden: "orden",
};

/** Bild-Id zum Namen eines Funds ohne Zustand; `null`: keins. */
export function wertsachenBild(name: string): string | null {
  return WERTSACHEN_BILDER[name] ?? null;
}

export function sammelbild(id: string, groesse: number): HTMLImageElement {
  const bild = document.createElement("img");
  bild.src = import.meta.env.BASE_URL + "assets/icons/" + id + ".webp";
  bild.alt = "";
  bild.width = bild.height = groesse;
  bild.style.objectFit = "contain";
  bild.style.filter = ICON_TON;
  bild.style.verticalAlign = "middle";
  bild.addEventListener(
    "error",
    () => {
      bild.hidden = true;
      bild.style.display = "none";
    },
    { once: true },
  );
  return bild;
}

// Die Anzeigen erhalten fertigen Text: fundText markiert Sammelstücke,
// bei Heimkehr steht der Name allein vor dem Soldwert einer Zeile.
export function zeigeFundtext(ziel: HTMLElement, text: string): void {
  ziel.replaceChildren();
  for (const teil of text.split(/(\n| · |, |Funde: |alle Funde \()/)) {
    const stueck = SAMMELSTUECKE.find(
      (s) => teil === s.name || teil.startsWith(s.name + " (Sammelstück)"),
    );
    const id = stueck?.id ?? wertsachenBild(teil.replace(/ eingesteckt$/, ""));
    if (id !== null) {
      const bild = sammelbild(id, 28);
      bild.style.marginRight = "5px";
      ziel.append(bild);
    }
    ziel.append(teil);
  }
}
