// @vitest-environment jsdom
import { expect, it } from "vitest";
import { zeigeFundtext } from "./fundbilder";

it("zeigt einzelne und wiederholte Sammelstücke, ohne den Fundtext zu verändern", () => {
  const ziel = document.createElement("div");
  for (const [text, anzahl] of [
    ["Soldbuch (Sammelstück) eingesteckt", 1],
    ["Funde: Soldbuch (Sammelstück) · Soldbuch (Sammelstück) · 2/3", 2],
    ["Verloren: alle Funde (Soldbuch (Sammelstück)) · 0 Sold", 1],
    ["Heimgekehrt.\nSoldbuch · 3 Sold\nNeu in der Sammlung: Soldbuch", 1],
    ["Goldene Taschenuhr eingesteckt", 1],
  ] as const) {
    zeigeFundtext(ziel, text);
    expect(ziel.textContent).toBe(text);
    expect(ziel.querySelectorAll("img")).toHaveLength(anzahl);
  }
});
