// Startwaffe des Spielpfads: standardmäßig das Langgewehr (Zielbild),
// die automatische Sturm-MP 18 nur als Testwaffe über `?mp18`.
import { standardWaffe, sturmMp18 } from "./data/waffen";
import type { WeaponDef } from "./data/schema";

export function startwaffe(params: URLSearchParams): WeaponDef {
  return params.has("mp18") ? sturmMp18 : standardWaffe;
}
