// Startwaffe des Spielpfads: die Langwaffe aus der Ausrüstung (HL-09,
// Standard: das Langgewehr), die automatische Sturm-MP 18 als Testwaffe über
// `?mp18` – der Schalter geht vor.
import { standardWaffe, sturmMp18 } from "./data/waffen";
import type { WeaponDef } from "./data/schema";

export function startwaffe(
  params: URLSearchParams,
  standard: WeaponDef = standardWaffe,
): WeaponDef {
  return params.has("mp18") ? sturmMp18 : standard;
}
