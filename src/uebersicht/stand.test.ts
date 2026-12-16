import { stand, abhaengigkeiten } from "./stand";
const jetzt = Date.parse("2026-12-16T12:00Z");
const paket = (nr: number, datum: string | null) => ({
  title: "HL-" + nr + ": Test",
  milestone: { title: "Version 1" },
  closed_at: datum,
  state: datum ? "closed" : "open",
});
test("nur Version 1, Tempo aus den letzten 14 Tagen", () => {
  expect(
    stand(
      [
        { ...paket(10, "2026-12-02T12:00Z"), title: "Einstellungen-Menü" },
        { ...paket(11, "2026-12-02T11:59Z"), title: "HL-27a: Wesen" },
        paket(31, "2026-12-15"),
        paket(30, null),
        { ...paket(1, null), milestone: { title: "Version 2" } },
        { ...paket(2, null), milestone: null },
        { ...paket(3, "2026-12-12"), state_reason: "not_planned" },
        { ...paket(4, "2026-12-12"), pull_request: {} },
      ],
      jetzt,
    ),
  ).toEqual({ fertig: 3, gesamt: 4, tage: 7 });
});
test("ohne Tempo keine Prognose, bei Abschluss keine Restzeit", () => {
  expect(stand([paket(1, null)], jetzt).tage).toBeNull();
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
