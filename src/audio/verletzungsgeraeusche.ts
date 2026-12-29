import { verletzungsStufe, type VerletzungsStufe } from "../data/verletzung";

/** Taktgeber auf der Audio-Uhr, keine neuen Sim-Werte und kein Aufstauen. */
export function erzeugeVerletzungsTakt() {
  let stufe: VerletzungsStufe = 0;
  let atemAb = 0;
  let herzAb = 0;
  return {
    zuruecksetzen() {
      stufe = 0;
      atemAb = herzAb = 0;
    },
    schritt(lp: number, jetzt: number) {
      const neu = verletzungsStufe(lp);
      const wechsel = neu !== stufe;
      if (wechsel) {
        stufe = neu;
        atemAb = herzAb = jetzt;
      }
      const atem = stufe >= 2 && jetzt >= atemAb;
      const herz = stufe === 3 && jetzt >= herzAb;
      if (atem) atemAb = jetzt + (stufe === 3 ? 1.1 : 1.6);
      if (herz) herzAb = jetzt + 0.6;
      return { stufe, atem, herz, wechsel };
    },
  };
}
