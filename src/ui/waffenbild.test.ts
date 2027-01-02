import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { alleSchusswaffen, faeuste, nahkampfwaffen } from "../data/waffen";
import { waffenbild } from "./waffenbild";

describe("waffenbild (HL-83)", () => {
  const ids = [...alleSchusswaffen, ...nahkampfwaffen, faeuste].map(
    (w) => w.id,
  );

  it.each(ids)("%s hat eine Bilddatei", (id) => {
    expect(existsSync(`public/${waffenbild(id)}`)).toBe(true);
  });

  it("jede Waffe, die man tragen kann, hat ein eigenes Bild", () => {
    const eigene = [
      "langgewehr-m98",
      "enfeld-mk3",
      "karabiner-m98",
      "grabenflinte-m97",
      "pistole-p08",
      "webbley-mk6",
      ...nahkampfwaffen.map((w) => w.id),
      faeuste.id,
    ].map(waffenbild);
    expect(new Set(eigene).size).toBe(eigene.length);
  });
});
