import { stand, abhaengigkeiten } from "./stand";
const jetzt = Date.parse("2026-12-16T12:00Z");
const paket = (nr: number, datum: string | null) => ({
  title: "HL-" + nr + ": Test",
  closed_at: datum,
  state: datum ? "closed" : "open",
});
test("nur Version 1, Tempo aus den letzten 14 Tagen", () => {
  expect(
    stand(
      [
        paket(10, "2026-12-02T12:00Z"),
        paket(11, "2026-12-02T11:59Z"),
        paket(31, "2026-12-15"),
        paket(30, null),
      ],
      jetzt,
    ),
  ).toEqual({ fertig: 2, gesamt: 30, tage: 392 });
});
test("ohne Tempo keine Prognose, bei Abschluss keine Restzeit", () => {
  expect(stand([], jetzt).tage).toBeNull();
  expect(
    stand(
      Array.from({ length: 30 }, (_, i) => paket(i + 1, "2026-11-01")),
      jetzt,
    ).tage,
  ).toBe(0);
});
test("Abhängigkeiten ohne Größenangabe", () => {
  expect(
    abhaengigkeiten("**Abhängig von:** HL-12, HL-13. **Größe:** M"),
  ).toEqual(["HL-12", "HL-13"]);
});
