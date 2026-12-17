// `npm run assets:trefferkoerper`: erzeugt src/data/trefferkoerper.ts (HL-33)
// aus den Modellmaßen. Danach `npm run fix` für das Format.
import { writeFileSync } from "node:fs";
import { trefferKoerperQuelltext } from "./trefferkoerper";

const ZIEL = "src/data/trefferkoerper.ts";
writeFileSync(ZIEL, trefferKoerperQuelltext());
console.log(`geschrieben: ${ZIEL}`);
