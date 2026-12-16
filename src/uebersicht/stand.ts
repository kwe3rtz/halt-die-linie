export const tag = 86400000;
export type Eintrag = {
  milestone?: { title: string } | null;
  pull_request?: unknown;
  state: string;
  closed_at: string | null;
  state_reason?: string | null;
};
export function stand(daten: Eintrag[], jetzt: number) {
  const version = daten.filter(
    (a) =>
      !a.pull_request &&
      a.milestone?.title === "Version 1" &&
      a.state_reason !== "not_planned",
  );
  const gesamt = version.length;
  const abgeschlossen = version.filter((a) => a.state === "closed");
  const fertig = abgeschlossen.length;
  const tempo = abgeschlossen.filter((a) => {
    if (!a.closed_at) return false;
    const t = Date.parse(a.closed_at);
    return t >= jetzt - 14 * tag && t <= jetzt;
  }).length;
  return {
    fertig,
    gesamt,
    tage:
      gesamt > 0 && fertig === gesamt
        ? 0
        : tempo
          ? Math.ceil((14 * (gesamt - fertig)) / tempo)
          : null,
  };
}
export function abhaengigkeiten(text: string) {
  return (
    /Abhängig von:([^\n.]*)/i.exec(text)?.[1]?.match(/HL-\d+|#\d+/gi) ?? []
  );
}
