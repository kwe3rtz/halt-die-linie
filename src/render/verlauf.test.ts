import { describe, expect, it } from "vitest";
import { createVerlauf } from "./verlauf";

describe("Interpolations-Verlauf der Kamera (HL-08)", () => {
  it("neuer Tick schiebt curr nach prev, gleicher Tick ändert nichts", () => {
    const v = createVerlauf<string>();
    v.aufnehmen("a", 1);
    expect([v.prev, v.curr]).toEqual(["a", "a"]);
    v.aufnehmen("b", 2);
    expect([v.prev, v.curr]).toEqual(["a", "b"]);
    v.aufnehmen("c", 2);
    expect([v.prev, v.curr]).toEqual(["a", "b"]);
  });

  it("springen verwirft den alten Blick: neuer Einsatz bzw. Teleport", () => {
    const v = createVerlauf<string>();
    v.aufnehmen("alt", 500);
    v.aufnehmen("alt2", 501);
    // Neuer Einsatz (Tick 0) oder Teleport im selben Tick: kein Lerp vom
    // alten Standort, prev und curr stehen beide am neuen.
    v.springen("neu", 501);
    expect([v.prev, v.curr]).toEqual(["neu", "neu"]);
    // Der nächste Frame im selben Tick bleibt am neuen Stand.
    v.aufnehmen("neu", 501);
    expect([v.prev, v.curr]).toEqual(["neu", "neu"]);
    v.aufnehmen("weiter", 502);
    expect([v.prev, v.curr]).toEqual(["neu", "weiter"]);
  });
});
