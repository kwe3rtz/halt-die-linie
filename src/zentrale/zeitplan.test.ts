import {
  LAEUFE,
  berlinMinuten,
  dauerText,
  minutenVon,
  naechsterLauf,
} from "./zeitplan";

describe("Zeitplan der Läufe", () => {
  it("ist nach Uhrzeit sortiert", () => {
    const m = LAEUFE.map((l) => minutenVon(l.zeit));
    expect([...m].sort((a, b) => a - b)).toEqual(m);
  });

  it("findet den nächsten Lauf, auch über Mitternacht", () => {
    expect(LAEUFE[naechsterLauf(LAEUFE, minutenVon("13:20")).index]?.zeit).toBe(
      "13:43",
    );
    expect(naechsterLauf(LAEUFE, minutenVon("13:20")).inMinuten).toBe(23);
    const nacht = naechsterLauf(LAEUFE, minutenVon("22:00"));
    expect(LAEUFE[nacht.index]?.zeit).toBe("08:47");
    expect(nacht.inMinuten).toBe(10 * 60 + 47);
    expect(naechsterLauf(LAEUFE, minutenVon("13:43")).inMinuten).toBe(0);
  });

  it("schreibt die Wartezeit lesbar", () => {
    expect(dauerText(0)).toBe("jetzt");
    expect(dauerText(23)).toBe("in 23 Min.");
    expect(dauerText(120)).toBe("in 2 Std.");
    expect(dauerText(647)).toBe("in 10 Std. 47 Min.");
  });

  it("rechnet in deutscher Zeit (Winter UTC+1, Sommer UTC+2)", () => {
    expect(berlinMinuten(new Date("2026-12-21T12:25:00Z"))).toBe(13 * 60 + 25);
    expect(berlinMinuten(new Date("2026-07-01T12:25:00Z"))).toBe(14 * 60 + 25);
  });
});
