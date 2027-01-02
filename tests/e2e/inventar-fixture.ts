// Reine Darstellungsprobe für den vollen Brotbeutel; keine Änderung an der Sim
// und kein Teil des Produktionsbundles.
import { waffenbild } from "../../src/ui/waffenbild";
import { createInventar } from "../../src/ui/inventar";

createInventar(document.body).zeigen({
  waffen: [
    {
      taste: "1",
      platz: "Langwaffe",
      name: "Langgewehr M98",
      bild: waffenbild("langgewehr-m98"),
      aktiv: true,
      munition: "3 geladen · 30 Schuss Reserve · 6 Ladestreifen",
    },
    {
      taste: "2",
      platz: "Nebenwaffe",
      name: "Pistole P08",
      bild: waffenbild("pistole-p08"),
      aktiv: false,
      munition: "8 geladen · 24 Schuss Reserve · 3 Magazine",
    },
    {
      taste: "3",
      platz: "Nahkampf",
      name: "Grabenspaten",
      bild: waffenbild("grabenspaten"),
      aktiv: false,
      munition: null,
    },
  ],
  funde: [
    {
      art: "wertsache",
      name: "Erkennungsmarke",
      zustand: null,
      wertSold: 10,
      sammelstueck: "erkennungsmarke",
    },
    {
      art: "wertsache",
      name: "Vergilbte Fotografie",
      zustand: null,
      wertSold: 12,
      sammelstueck: "fotografie",
    },
    { art: "pistole", name: "P08", zustand: 0.55, wertSold: null },
    { art: "grabendolch", name: "Grabendolch", zustand: 0.62, wertSold: null },
  ],
  perks: [
    { id: "bandelier", name: "Bandelier" },
    { id: "ruhigerAtem", name: "Ruhiger Atem" },
  ],
});
