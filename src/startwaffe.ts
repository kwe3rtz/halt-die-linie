// Startwaffe des Spielpfads: die Langwaffe aus der Ausrüstung (HL-09,
// Standard: das Langgewehr), die automatische Sturm-MP 18 als Testwaffe über
// `?mp18`, das schwere Tankgewehr M1918 über `?tankgewehr` (HL-26) – der
// Schalter geht vor (`?mp18` vor `?tankgewehr`). HL-11: `null` = ohne Langwaffe (abgelegt),
// dann nur der Spaten.
import { standardWaffe, sturmMp18, tankgewehrM1918 } from "./data/waffen";
import type { WeaponDef } from "./data/schema";

export function startwaffe(
  params: URLSearchParams,
  standard: WeaponDef | null = standardWaffe,
): WeaponDef | null {
  if (params.has("mp18")) return sturmMp18;
  if (params.has("tankgewehr")) return tankgewehrM1918;
  return standard;
}
