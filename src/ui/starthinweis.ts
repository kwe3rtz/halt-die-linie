// Sichtbare Hinweise, wenn das Spiel auf einem Gerät nicht laufen kann.
// Rückmeldung eines Testers (17.12.2026): Am PC blieb nur eine leere dunkle
// Seite (Fehler nur in der Konsole), am Handy ließ sich „Weiter“ nicht drücken.

/** Text für den Startfehler: WebGL fehlt → konkrete Abhilfe, sonst allgemein. */
export function startfehlerText(fehler: unknown): {
  titel: string;
  text: string;
} {
  const meldung = fehler instanceof Error ? fehler.message : String(fehler);
  if (/webgl/i.test(meldung)) {
    return {
      titel: "Dein Browser kann hier kein 3D anzeigen",
      text:
        "Halt die Linie braucht WebGL. Meist hilft: in den Browser-Einstellungen " +
        "„Hardwarebeschleunigung verwenden“ einschalten, den Browser neu starten " +
        "oder einen aktuellen Chrome, Edge oder Firefox nehmen.",
    };
  }
  return {
    titel: "Halt die Linie konnte nicht starten",
    text:
      "Bitte die Seite neu laden. Hilft das nicht, schick uns diese Meldung: " +
      meldung,
  };
}

/** Ein Gerät ohne Maus (Handy, Tablet) – dort fehlt der Mausfang fürs Zielen. */
export function istTouchGeraet(win: Pick<Window, "matchMedia">): boolean {
  if (typeof win.matchMedia !== "function") return false;
  return (
    win.matchMedia("(pointer: coarse)").matches &&
    !win.matchMedia("(any-pointer: fine)").matches
  );
}

function kasten(doc: Document, klasse: string, titel: string, text: string) {
  const box = doc.createElement("div");
  box.className = `hdl-starthinweis ${klasse}`;
  box.setAttribute("role", "alert");
  const h = doc.createElement("strong");
  h.textContent = titel;
  const p = doc.createElement("p");
  p.textContent = text;
  box.append(h, p);
  doc.body.appendChild(box);
  return box;
}

/** Zeigt den Startfehler groß in der Mitte statt nur in der Konsole. */
export function zeigeStartfehler(doc: Document, fehler: unknown): HTMLElement {
  const { titel, text } = startfehlerText(fehler);
  return kasten(doc, "hdl-starthinweis--fehler", titel, text);
}

/** Schmaler Hinweis oben auf Handy/Tablet, wegklickbar. */
export function zeigeTouchHinweis(doc: Document): HTMLElement {
  const box = kasten(
    doc,
    "hdl-starthinweis--touch",
    "Nur am PC spielbar",
    "Halt die Linie braucht Maus und Tastatur. Am Handy oder Tablet kannst du " +
      "dich umsehen, aber nicht spielen. (Tippen zum Schließen)",
  );
  box.addEventListener("click", () => box.remove());
  return box;
}
