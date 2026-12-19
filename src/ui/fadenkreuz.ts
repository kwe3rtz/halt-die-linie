import type { Einstellungen } from "../data/einstellungen";

/** Dieselbe Zeichnung in Vorschau und Spiel. Nur bei Änderungen neu bauen. */
/**
 * HL-44: Streuwinkel (rad) als Pixel am Bildschirm: so weit vom Bildmittelpunkt
 * kann ein Schuss höchstens landen (senkrechtes Sichtfeld `sichtfeldGrad`,
 * Bildhöhe `hoehePx`).
 */
export function streuPixel(
  winkel: number,
  sichtfeldGrad: number,
  hoehePx: number,
): number {
  if (winkel <= 0) return 0;
  const halb = (sichtfeldGrad * Math.PI) / 360;
  return (Math.tan(winkel) / Math.tan(halb)) * (hoehePx / 2);
}

/**
 * Zeichnet das Fadenkreuz. `streuung` (Pixel, HL-44) öffnet es: Striche
 * rücken nach außen, der Kreis wird größer.
 */
export function zeichneFadenkreuz(
  ziel: HTMLElement,
  e: Einstellungen,
  streuung = 0,
): void {
  const doc = ziel.ownerDocument;
  const ns = "http://www.w3.org/2000/svg";
  const svg = doc.createElementNS(ns, "svg");
  const offen = e.abstand + streuung;
  const radius = e.groesse + offen;
  const rand = radius + e.dicke;
  svg.setAttribute("viewBox", [-rand, -rand, 2 * rand, 2 * rand].join(" "));
  svg.setAttribute("width", String(2 * rand));
  svg.setAttribute("height", String(2 * rand));
  svg.setAttribute("stroke", e.farbe);
  svg.setAttribute("stroke-width", String(e.dicke));
  svg.setAttribute("fill", "none");
  svg.setAttribute("aria-hidden", "true");
  svg.style.display = "block";
  const kreis = (r: number) => {
    const k = doc.createElementNS(ns, "circle");
    k.setAttribute("r", String(r));
    svg.append(k);
    return k;
  };
  if (e.form === "Kreis") kreis(radius);
  else {
    const a = offen;
    const linien = doc.createElementNS(ns, "path");
    linien.setAttribute(
      "d",
      `M-${radius} 0H-${a} M${a} 0H${radius} M0 ${a}V${radius}` +
        (e.form === "Kreuz" ? ` M0 -${a}V-${radius}` : ""),
    );
    svg.append(linien);
  }
  if (e.punkt) {
    const punkt = kreis(e.dicke);
    punkt.setAttribute("fill", e.farbe);
    punkt.setAttribute("stroke", "none");
  }
  ziel.replaceChildren(svg);
}
