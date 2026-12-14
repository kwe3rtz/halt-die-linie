import { describe, expect, it } from "vitest";
import { standardWaffe, sturmMp18, tankgewehrM1918 } from "./data/waffen";
import { startwaffe } from "./startwaffe";

describe("startwaffe", () => {
  it("startwaffe ohne mp18 ist das Langgewehr", () => {
    expect(startwaffe(new URLSearchParams(""))?.id).toBe("langgewehr-m98");
    expect(startwaffe(new URLSearchParams("?probe"))?.id).toBe(
      "langgewehr-m98",
    );
    expect(startwaffe(new URLSearchParams("?foo=1"))?.id).toBe(
      "langgewehr-m98",
    );
  });

  it("startwaffe mit mp18 ist die Sturm-MP 18", () => {
    expect(startwaffe(new URLSearchParams("?mp18"))?.id).toBe("sturm-mp-18");
  });

  it("ohne ?mp18 die übergebene Standardwaffe, mit ?mp18 die Sturm-MP 18", () => {
    const andere = { ...standardWaffe, id: "test-gewehr" };
    expect(startwaffe(new URLSearchParams(""), andere)).toBe(andere);
    expect(startwaffe(new URLSearchParams("?mp18"), andere)).toBe(sturmMp18);
  });

  it("ohne Langwaffe (null): ohne ?mp18 null, mit ?mp18 die Sturm-MP 18", () => {
    expect(startwaffe(new URLSearchParams(""), null)).toBeNull();
    expect(startwaffe(new URLSearchParams("?mp18"), null)).toBe(sturmMp18);
  });

  it("startwaffe mit tankgewehr ist das Tankgewehr M1918, ?mp18 geht vor", () => {
    expect(startwaffe(new URLSearchParams("?tankgewehr"))).toBe(
      tankgewehrM1918,
    );
    expect(startwaffe(new URLSearchParams("?tankgewehr"), null)).toBe(
      tankgewehrM1918,
    );
    expect(startwaffe(new URLSearchParams("?mp18&tankgewehr"))).toBe(sturmMp18);
  });
});
