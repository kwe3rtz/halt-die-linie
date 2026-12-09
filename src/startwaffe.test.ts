import { describe, expect, it } from "vitest";
import { startwaffe } from "./startwaffe";

describe("startwaffe", () => {
  it("startwaffe ohne mp18 ist das Langgewehr", () => {
    expect(startwaffe(new URLSearchParams("")).id).toBe("langgewehr-m98");
    expect(startwaffe(new URLSearchParams("?probe")).id).toBe("langgewehr-m98");
    expect(startwaffe(new URLSearchParams("?foo=1")).id).toBe("langgewehr-m98");
  });

  it("startwaffe mit mp18 ist die Sturm-MP 18", () => {
    expect(startwaffe(new URLSearchParams("?mp18")).id).toBe("sturm-mp-18");
  });
});
