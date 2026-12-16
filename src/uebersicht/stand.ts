export const tag = 86400000;
type Paket = {
  title: string;
  state: string;
  closed_at: string | null;
  state_reason?: string | null;
};
export function stand(pakete: Paket[], jetzt: number) {
  const gesamt = 30;
  const fertigSeit = new Map<number, number>();
  for (const p of pakete) {
    const nr = Number(/^HL-(\d+)\b/i.exec(p.title)?.[1]);
    if (
      nr >= 1 &&
      nr <= gesamt &&
      p.state === "closed" &&
      p.closed_at &&
      p.state_reason !== "not_planned"
    )
      fertigSeit.set(nr, Date.parse(p.closed_at));
  }
  const fertig = fertigSeit.size;
  const tempo = [...fertigSeit.values()].filter(
    (t) => t >= jetzt - 14 * tag && t <= jetzt,
  ).length;
  return {
    fertig,
    gesamt,
    tage:
      fertig === gesamt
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
