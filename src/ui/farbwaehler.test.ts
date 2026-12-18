import { expect, it } from "vitest";
import { ausHex, alsHex } from "./farbwaehler";

it("ordnet Farbtöne dem Farbkreis zu und schließt bei 360 Grad", () => {
  expect(alsHex(0, 1, 1)).toBe("#ff0000");
  expect(alsHex(120, 1, 1)).toBe("#00ff00");
  expect(alsHex(240, 1, 1)).toBe("#0000ff");
  expect(alsHex(360, 1, 1)).toBe("#ff0000");
  expect(alsHex(30, 0.5, 1)).toBe("#ffbf80");
});
it.each([
  "#000000",
  "#ffffff",
  "#818181",
  "#123456",
  "#aB29C6",
  "#ed4512",
  "#04fe92",
  "#e6ece0",
])("liest gespeicherte Farbe %s verlustfrei", (hex) => {
  const { ton, satt, hell } = ausHex(hex);
  expect(alsHex(ton, satt, hell)).toBe(hex.toLowerCase());
});
