import { expect, it } from "vitest";
import { KI_FARBE, KI_LEGENDE } from "./ki-anzeige";

it("jeder Zustand hat eine eigene Farbe, die Legende nennt alle (HL-40)", () => {
  const farben = Object.values(KI_FARBE);
  expect(new Set(farben).size).toBe(4);
  for (const f of farben) expect(f).toMatch(/^#[0-9a-f]{6}$/i);
  for (const w of ["schlurft", "aufmerksam", "jagt", "belagert"])
    expect(KI_LEGENDE).toContain(w);
});
