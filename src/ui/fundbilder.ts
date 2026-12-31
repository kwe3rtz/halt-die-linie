import { SAMMELSTUECKE, type SammelstueckId } from "../data/sammlung";

export function sammelbild(
  id: SammelstueckId,
  groesse: number,
): HTMLImageElement {
  const bild = document.createElement("img");
  bild.src = import.meta.env.BASE_URL + "assets/icons/" + id + ".webp";
  bild.alt = "";
  bild.width = bild.height = groesse;
  bild.style.objectFit = "contain";
  bild.style.verticalAlign = "middle";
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
    if (stueck) {
      const bild = sammelbild(stueck.id, 28);
      bild.style.marginRight = "5px";
      ziel.append(bild);
    }
    ziel.append(teil);
  }
}
