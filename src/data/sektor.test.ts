// HL-02 — der kompakte Grabenabschnitt (design.md §5): 4 Feuernischen mit
// Brüstungslinie und Kletterpunkt, Spawnpunkte außer Sicht am Rand des
// Niemandslands, Fund-Kandidaten, Munitionskiste im Laufgang und der kurze
// Verbindungsgraben-Stummel für den Übergang (HL-08). Dazu die noch gültigen
// räumlichen Zusagen des Graben-Looks aus AP6-01d (Tiefe, Feuertritt, Parapet,
// Verkleidung ohne Kollider, durchgehender Boden, Lichter) — vorher in
// `sektor-grabenlook.test.ts`.
import { describe, expect, it } from "vitest";
import {
  createCollisionWorld,
  moveCapsule,
  sichtlinie,
  STEP_HEIGHT,
  type CollisionWorld,
} from "../sim/collision";
import type { Vec3 } from "../sim/math";
import { kuerzesterPfad, naechsterKnoten } from "../sim/navgraph";
import type { NavGraph } from "../sim/sektor";
import {
  BRUSTWEHR_OBERKANTE,
  FEUERTRITT_OBERKANTE,
  GRABEN_SOHLE,
  OBERFLAECHE,
  PARAPET_OBERKANTE,
} from "./module";
import {
  abschnitt,
  LICHTSTIMMUNGEN,
  REQUISIT_ARTEN,
  sektorGreybox,
} from "./sektor";
import {
  DURCHGAENGE,
  HINTERER_GRABEN,
  NISCHEN_FORM,
  OFFEN,
  STUMMEL,
  TRAVERSEN,
  VERBINDUNGEN,
} from "./graben";
import { NACHT } from "../render/nachtlicht";
import { grabenspaten } from "./waffen";
import { abstandZurLinie } from "../sim/bruestung";
import { imVorfeld } from "../sim/artillerie";
import { sperrenPlatz } from "../sim/sperre";
import { DEPOT_REICHWEITE } from "../sim/sektor";

const DT = 1 / 60;
const PLAYER_EYE = 1.6; // src/sim/index.ts (Platzhalter, nicht exportiert)
const R = 0.35;
const H = 1.8;
const TEMPO = 4.5; // WALK_SPEED

const world: CollisionWorld = createCollisionWorld(sektorGreybox);
const { meta } = sektorGreybox;

function imRechteck(
  r: { minX: number; maxX: number; minZ: number; maxZ: number },
  x: number,
  z: number,
): boolean {
  return x > r.minX && x < r.maxX && z > r.minZ && z < r.maxZ;
}

interface Lauf {
  pos: Vec3;
  minY: number;
  maxY: number;
  /** Größter Y-Sprung zwischen zwei Ticks (Stufen-/Klemm-Detektor). */
  maxDy: number;
  /** Anteil der Ticks, in denen die Kapsel spürbar vorankam. */
  fortschritt: number;
}

/** Lässt eine Kapsel von `von` nach `nach` laufen (X/Z), mit Messwerten. */
function laufe(von: Vec3, nach: { x: number; z: number }, maxS = 30): Lauf {
  let pos: Vec3 = { x: von.x, y: von.y, z: von.z };
  let vel: Vec3 = { x: 0, y: 0, z: 0 };
  let minY = pos.y;
  let maxY = pos.y;
  let maxDy = 0;
  let bewegt = 0;
  let ticks = 0;
  for (let t = 0; t < maxS / DT; t += 1) {
    const dx = nach.x - pos.x;
    const dz = nach.z - pos.z;
    const rest = Math.hypot(dx, dz);
    if (rest < 0.4) {
      break;
    }
    vel = { x: (dx / rest) * TEMPO, y: vel.y, z: (dz / rest) * TEMPO };
    const r = moveCapsule(world, pos, vel, R, H, DT);
    const dh = Math.hypot(r.pos.x - pos.x, r.pos.z - pos.z);
    maxDy = Math.max(maxDy, Math.abs(r.pos.y - pos.y));
    if (dh > TEMPO * DT * 0.5) {
      bewegt += 1;
    }
    ticks += 1;
    pos = r.pos;
    vel = r.vel;
    minY = Math.min(minY, pos.y);
    maxY = Math.max(maxY, pos.y);
  }
  return {
    pos,
    minY,
    maxY,
    maxDy,
    fortschritt: ticks === 0 ? 1 : bewegt / ticks,
  };
}

/** Lässt eine Kapsel an Ort und Stelle fallen und liefert die Landeposition. */
function falle(x: number, y: number, z: number, s = 4): Vec3 {
  let pos: Vec3 = { x, y, z };
  let vel: Vec3 = { x: 0, y: 0, z: 0 };
  for (let t = 0; t < s / DT; t += 1) {
    const r = moveCapsule(world, pos, vel, R, H, DT);
    pos = r.pos;
    vel = r.vel;
  }
  return pos;
}

/** Überlappt die Spielerkapsel (als Quader) einen aktiven Kollider? */
function steckt(pos: Vec3): boolean {
  const eps = 0.02;
  return world.boxes.some(
    (b) =>
      pos.x + R - eps > b.minX &&
      pos.x - R + eps < b.maxX &&
      pos.z + R - eps > b.minZ &&
      pos.z - R + eps < b.maxZ &&
      pos.y + eps < b.maxY &&
      pos.y + H - eps > b.minY,
  );
}

/** Steckt ein Punkt in einem (nicht nur gerenderten) Kollider? */
function punktImKollider(p: Vec3): boolean {
  return sektorGreybox.boxes.some(
    (b) =>
      b.nurRender !== true &&
      Math.abs(p.x - b.center.x) < b.size.x / 2 &&
      Math.abs(p.z - b.center.z) < b.size.z / 2 &&
      p.y >= b.center.y - b.size.y / 2 &&
      p.y < b.center.y + b.size.y / 2,
  );
}

/** Läuft den Graben-Knoten nach von `von` nach `nach` (um die Traversen). */
function wandere(von: Vec3, nach: Vec3): Lauf {
  const g = meta.navGraph;
  const imGraben = (k: { zone: string }) => k.zone === "frontlinie";
  const pfad = kuerzesterPfad(
    g,
    naechsterKnoten(g, von, imGraben),
    naechsterKnoten(g, nach, imGraben),
  );
  let pos: Vec3 = { ...von, y: GRABEN_SOHLE + 0.3 };
  for (const id of pfad) {
    pos = laufe(pos, g.knoten.find((k) => k.id === id)!.pos).pos;
  }
  return laufe(pos, nach);
}

describe("Gebrochener Graben (HL-50)", () => {
  it("man sieht im Graben nirgends weiter als 25 m (früher 63)", () => {
    // Augen und Ziele auf einem Raster über alle offenen Flächen.
    const y = GRABEN_SOHLE + PLAYER_EYE;
    const punkte: Vec3[] = [];
    for (let x = -31.5; x <= 31.5; x += 1) {
      for (let z = 2.6; z <= 25; z += 0.8) {
        const p = { x, y, z };
        if (OFFEN.some((r) => imRechteck(r, x, z)) && !punktImKollider(p)) {
          punkte.push(p);
        }
      }
    }
    expect(punkte.length).toBeGreaterThan(300);
    let weiteste = 0;
    for (const a of punkte) {
      for (const b of punkte) {
        const d = Math.hypot(a.x - b.x, a.z - b.z);
        if (d > weiteste && sichtlinie(world, a, b)) weiteste = d;
      }
    }
    expect(weiteste).toBeLessThan(25);
    expect(weiteste).toBeGreaterThan(15);
  });

  it("jede offene Stelle hängt zusammen: vom Start zu Fuß in jede Fläche", () => {
    const start = meta.spielerSpawn[0]!;
    for (const r of OFFEN) {
      const ziel = {
        x: (r.minX + r.maxX) / 2,
        y: 0,
        z: Math.min((r.minZ + r.maxZ) / 2, r.minZ + 2),
      };
      const l = wandere(start, ziel);
      expect(
        Math.hypot(l.pos.x - ziel.x, l.pos.z - ziel.z),
        `Fläche bei ${ziel.x}/${ziel.z}`,
      ).toBeLessThan(0.5);
    }
  });

  it("Nischen springen verschieden weit vor, Traversen sind verschieden dick", () => {
    const vor = NISCHEN_FORM.map((n) => n.bruestungZ);
    expect(new Set(vor).size).toBe(4);
    const dick = TRAVERSEN.map((t) => Number((t.maxX - t.minX).toFixed(2)));
    expect(new Set(dick).size).toBe(3);
  });

  it("quer über den Feuertritt steigt man nie mehr als eine Stufe", () => {
    for (const n of NISCHEN_FORM) {
      const von = n.stuecke[0]!;
      const bis = n.stuecke.at(-1)!;
      for (const zurueck of [0.45, 0.9, 1.5, 2.1]) {
        const z = Math.min(von.maxZ, bis.maxZ) - zurueck;
        const start = falle(von.minX + 0.5, 0.2, z);
        const l = laufe(start, { x: bis.maxX - 0.5, z });
        expect(l.maxDy, `${n.knoten} z ${z}`).toBeLessThanOrEqual(
          STEP_HEIGHT + 1e-6,
        );
        expect(l.fortschritt, `${n.knoten} z ${z}`).toBeGreaterThan(0.95);
      }
    }
  });
});

describe("Zweiter Graben (HL-68)", () => {
  const imGraben = (k: { zone: string }) => k.zone === "frontlinie";

  it("zwei Rundwege: Fällt eine Verbindung aus, bleibt alles erreichbar", () => {
    expect(VERBINDUNGEN.length).toBe(3);
    const g = meta.navGraph;
    const ids = g.knoten.filter(imGraben).map((k) => k.id);
    for (const zu of ["va", "vb", "vc"]) {
      const ohne: NavGraph = {
        knoten: g.knoten,
        kanten: g.kanten.filter((k) => k.von !== zu && k.nach !== zu),
      };
      for (const id of ids) {
        if (id === zu) continue;
        expect(
          kuerzesterPfad(ohne, "front-front", id).length,
          `${id} ohne ${zu}`,
        ).toBeGreaterThan(0);
      }
    }
  });

  it("überall im Graben ist der nächste Nav-Knoten frei zu sehen", () => {
    // Sonst liefe ein Toter zu einem Knoten hinter der Mauer.
    const verdeckt: string[] = [];
    let geprueft = 0;
    for (const r of [...HINTERER_GRABEN, ...VERBINDUNGEN, STUMMEL]) {
      for (let x = r.minX + 0.4; x < r.maxX - 0.3; x += 0.5) {
        for (let z = r.minZ + 0.4; z < r.maxZ - 0.3; z += 0.5) {
          const p = { x, y: GRABEN_SOHLE + 0.3, z };
          const id = naechsterKnoten(meta.navGraph, p, imGraben);
          const k = meta.navGraph.knoten.find((n) => n.id === id)!;
          geprueft += 1;
          if (!sichtlinie(world, p, { ...k.pos, y: p.y })) {
            verdeckt.push(`${x.toFixed(1)}/${z.toFixed(1)} → ${id}`);
          }
        }
      }
    }
    expect(geprueft).toBeGreaterThan(300);
    expect(verdeckt).toEqual([]);
  });

  it("in jedem hinteren Gang lässt sich eine Sperre bauen, die ihn schließt", () => {
    for (const r of [...HINTERER_GRABEN.slice(0, 4), ...VERBINDUNGEN]) {
      const laengs = r.maxX - r.minX > r.maxZ - r.minZ;
      const fuss = {
        // Neben den Einmündungen in der Mitte.
        x: laengs ? r.minX + 0.35 * (r.maxX - r.minX) : (r.minX + r.maxX) / 2,
        y: GRABEN_SOHLE + 0.04,
        z: laengs ? (r.minZ + r.maxZ) / 2 : r.minZ + 0.8,
      };
      const p = sperrenPlatz(fuss, laengs ? Math.PI / 2 : 0, world);
      expect(p.ok, `${fuss.x}/${fuss.z}`).toBe(true);
      const breite = laengs ? p.box.maxZ - p.box.minZ : p.box.maxX - p.box.minX;
      expect(breite).toBeCloseTo(2.2, 1);
    }
  });

  it("Artillerie schlägt nie in den hinteren Graben", () => {
    const weit = { x: 0, y: 0, z: 200 };
    for (const r of [...HINTERER_GRABEN, ...VERBINDUNGEN, STUMMEL]) {
      for (const x of [r.minX, r.maxX]) {
        for (const z of [r.minZ, r.maxZ]) {
          expect(imVorfeld({ x, y: 0, z }, abschnitt.nischen, weit)).toBe(
            false,
          );
        }
      }
    }
  });

  it("Kiste und Telefon liegen hinten, die Startplätze vorn an der Brüstung", () => {
    const hinten = (p: Vec3) =>
      HINTERER_GRABEN.some((r) => imRechteck(r, p.x, p.z));
    expect(hinten(abschnitt.munitionskiste)).toBe(true);
    expect(hinten(abschnitt.feldtelefon)).toBe(true);
    for (const s of meta.spielerSpawn) expect(s.z).toBeGreaterThan(17.4);
    // Suchen lohnt sich auch hinten.
    expect(abschnitt.fundKandidaten.filter(hinten).length).toBeGreaterThan(3);
  });
});

describe("Grabenabschnitt (HL-02)", () => {
  it("abschnitt hat 4 Nischen mit je einem Kletterpunkt", () => {
    expect(abschnitt.nischen.length).toBe(4);
    const ids = new Set(abschnitt.nischen.map((n) => n.id));
    expect(ids.size).toBe(4);
    const mitten = abschnitt.nischen.map(
      (n) => (n.bruestungsLinie.a.x + n.bruestungsLinie.b.x) / 2,
    );
    expect(mitten.map((x) => Number(x.toFixed(2)))).toEqual([
      -20.9, -5.5, 7.8, 21.5,
    ]);
    for (const n of abschnitt.nischen) {
      const { a, b } = n.bruestungsLinie;
      // Die Brüstungslinie läuft an der Brustwehr entlang (quer zum Graben).
      expect(a.z, n.id).toBeCloseTo(b.z, 6);
      expect(b.x - a.x, n.id).toBeGreaterThan(3);
      // Der Kletterpunkt liegt feldseitig davor, mittig vor der Nische.
      expect(n.kletterPunkt.z, n.id).toBeGreaterThan(a.z);
      expect(n.kletterPunkt.x, n.id).toBeGreaterThan(a.x);
      expect(n.kletterPunkt.x, n.id).toBeLessThan(b.x);
    }
  });

  it("jeder Spawnpunkt hat per Navgraph einen Weg vor jede Nische", () => {
    const g = meta.navGraph;
    expect(abschnitt.spawnPunkte.length).toBeGreaterThanOrEqual(3);
    expect(abschnitt.spawnPunkte).toBe(sektorGreybox.enemySpawnPoints);
    for (const s of [
      ...abschnitt.spawnPunkte,
      ...(sektorGreybox.flankenSpawnPoints ?? []),
    ]) {
      const start = naechsterKnoten(g, s);
      for (const n of abschnitt.nischen) {
        // HL-06: bis vor die Brüstung; hinein geht es nur durchs Klettern.
        const ziel = n.vorKnoten;
        expect(
          kuerzesterPfad(g, start, ziel).length,
          `${start} → ${ziel}`,
        ).toBeGreaterThan(0);
      }
    }
  });

  /**
   * Augen: auf jedem Laufgang-Knoten (y + 1,6) und auf dem Feuertritt jeder
   * Nische — dort liegt das Auge 10 cm über der Kronenhöhe und sieht über die Brust-
   * wehr. Je Nische zwei Standplätze links und rechts der Mitte.
   */
  const augen = (): { name: string; p: Vec3 }[] => [
    ...meta.navGraph.knoten
      .filter((k) => k.id.startsWith("rl-"))
      .map((k) => ({
        name: k.id,
        p: { x: k.pos.x, y: k.pos.y + PLAYER_EYE, z: k.pos.z },
      })),
    ...abschnitt.nischen.flatMap((n) =>
      [-3, 3].map((dx) => ({
        name: `${n.id} Feuertritt ${dx > 0 ? "Ost" : "West"}`,
        p: {
          x: (n.bruestungsLinie.a.x + n.bruestungsLinie.b.x) / 2 + dx,
          y: FEUERTRITT_OBERKANTE + PLAYER_EYE,
          z: n.bruestungsLinie.a.z - R, // Kapsel an der Brustwehr-Innenfläche
        },
      })),
    ),
  ];

  /** Wer von `augen()` sieht Brust (y + 1,2) oder Kopf (y + 1,7) an `s`? */
  const werSieht = (s: Vec3): string[] => {
    const sichtbar: string[] = [];
    for (const [teil, dy] of [
      ["Brust", 1.2],
      ["Kopf", 1.7],
    ] as const) {
      const ziel = { x: s.x, y: s.y + dy, z: s.z };
      for (const auge of augen()) {
        if (sichtlinie(world, auge.p, ziel)) {
          sichtbar.push(`${auge.name} sieht ${teil} von (${s.x}, ${s.z})`);
        }
      }
    }
    return sichtbar;
  };

  it("kein Spawnpunkt ist vom Laufgang aus sichtbar", () => {
    expect(augen().length).toBeGreaterThanOrEqual(7 + 8);
    // Gegenprobe: das Feuertritt-Auge liegt 10 cm über der Kronenhöhe.
    expect(FEUERTRITT_OBERKANTE + PLAYER_EYE).toBeCloseTo(
      PARAPET_OBERKANTE + 0.1,
      6,
    );
    expect(abschnitt.spawnPunkte.flatMap(werSieht)).toEqual([]);
    // HL-40: auch die Flanken-Spawns, samt seitlichem Trupp-Versatz.
    for (const f of sektorGreybox.flankenSpawnPoints ?? []) {
      for (const dx of [-1.2, 0, 1.2]) {
        expect(werSieht({ ...f, x: f.x + dx })).toEqual([]);
      }
    }
    expect(sektorGreybox.flankenSpawnPoints?.length).toBe(2);
  });

  it("verstärkungs-knoten ist von keiner nische aus sichtbar", () => {
    // Der Watchdog setzt festgefahrene Tote auf den verdeckten Knoten
    // (src/sim/enemies.ts) — nie im Blickfeld vom Laufgang oder Feuertritt.
    const id = meta.frontLinie.reinfKnoten;
    const k = meta.navGraph.knoten.find((n) => n.id === id);
    expect(k, id).toBeDefined();
    expect(werSieht(k!.pos)).toEqual([]);
  });

  it("mindestens 8 Fund-Kandidaten, alle begehbar", () => {
    expect(abschnitt.fundKandidaten.length).toBeGreaterThanOrEqual(8);
    for (const f of abschnitt.fundKandidaten) {
      const wo = `Fund (${f.x}, ${f.y}, ${f.z})`;
      // Der Spieler fällt auf tragenden Boden knapp unter dem Marker …
      const p = falle(f.x, f.y + 1, f.z);
      expect(p.y, wo).toBeLessThanOrEqual(f.y + 1e-6);
      expect(p.y, wo).toBeGreaterThan(f.y - 0.35);
      // … landet an Ort und Stelle (nicht von einer Kante abgerutscht) …
      expect(Math.hypot(p.x - f.x, p.z - f.z), wo).toBeLessThan(0.05);
      // … und steckt weder in Trichterwand noch Drahtverhau.
      expect(steckt(p), wo).toBe(false);
    }
  });

  it("Spieler startet vor einer Nische, nicht mit Blick auf eine Traverse", () => {
    for (const s of meta.spielerSpawn) {
      const nische = abschnitt.nischen.some(
        (n) => Math.abs(n.kletterPunkt.x - s.x) < 1,
      );
      expect(nische, `Start bei x ${s.x}`).toBe(true);
    }
  });

  it("feldtelefon (#137) hängt hinten an einer Wand und ist begehbar erreichbar", () => {
    const t = abschnitt.feldtelefon;
    expect(punktImKollider({ ...t, y: t.y + 0.05 })).toBe(false);
    // Dahinter ist wirklich eine Wand, an der es hängt.
    expect(punktImKollider({ x: t.x + 0.35, y: t.y + 1.1, z: t.z })).toBe(true);
    for (const s of meta.spielerSpawn) {
      const r = wandere(s, t);
      expect(
        Math.hypot(r.pos.x - t.x, r.pos.z - t.z),
        `von (${s.x}, ${s.z})`,
      ).toBeLessThan(1.5);
    }
  });

  it("munitionskiste liegt hinten im graben und ist begehbar erreichbar", () => {
    const k = abschnitt.munitionskiste;
    expect(k).toEqual(meta.frontLinie.depot);
    // Knapp über der Sohle, in keinem Kollider.
    expect(k.y).toBeCloseTo(GRABEN_SOHLE + 0.2, 6);
    expect(punktImKollider({ ...k, y: k.y + 0.05 })).toBe(false);
    // Von jedem Spieler-Spawn aus zu Fuß erreichbar.
    for (const s of meta.spielerSpawn) {
      const r = wandere(s, k);
      expect(
        Math.hypot(r.pos.x - k.x, r.pos.z - k.z),
        `von (${s.x}, ${s.z})`,
      ).toBeLessThan(1.0);
    }
  });

  it("requisiten-kandidaten liegen frei und im Abschnitt", () => {
    expect(abschnitt.requisitenKandidaten.length).toBeGreaterThanOrEqual(4);
    for (const r of abschnitt.requisitenKandidaten) {
      const wo = `Requisit (${r.x}, ${r.y}, ${r.z})`;
      expect(punktImKollider({ ...r, y: r.y + 0.05 }), wo).toBe(false);
      expect(Math.abs(r.x), wo).toBeLessThan(31.5);
    }
  });

  it("uebergangStrecke ist ein begehbarer, abgeschlossener Grabenstummel hinter dem hinteren Graben", () => {
    const s = abschnitt.uebergangStrecke;
    expect(s.length).toBeGreaterThanOrEqual(2);
    // Beginnt im hinteren Graben, führt nach hinten hinaus (HL-68).
    expect(imRechteck(HINTERER_GRABEN[1]!, s[0]!.x, s[0]!.z)).toBe(true);
    expect(s.at(-1)!.z).toBeLessThan(HINTERER_GRABEN[1]!.minZ - 3);
    // Die ganze Strecke ist zu Fuß begehbar, ohne Sprung und ohne Absturz.
    let pos: Vec3 = { ...s[0]!, y: GRABEN_SOHLE + 0.3 };
    for (const ziel of s.slice(1)) {
      const r = laufe(pos, ziel);
      expect(Math.hypot(r.pos.x - ziel.x, r.pos.z - ziel.z)).toBeLessThan(1.0);
      expect(r.maxDy).toBeLessThanOrEqual(STEP_HEIGHT + 1e-6);
      expect(r.minY).toBeGreaterThan(GRABEN_SOHLE - 0.2);
      pos = r.pos;
    }
    // Abgeschlossen: weiter nach Süden geht es nicht (auch nicht hinauf).
    const ende = s.at(-1)!;
    const weiter = laufe(pos, { x: ende.x, z: ende.z - 6 }, 4);
    expect(weiter.pos.z).toBeGreaterThan(ende.z - 1.0);
    expect(weiter.maxY).toBeLessThan(GRABEN_SOHLE + 0.5);
  });

  it("nachzüglerpunkte liegen frei, im Graben, ≥ 8 m vom Stummel-Südende", () => {
    const ende = abschnitt.uebergangStrecke.at(-1)!;
    expect(abschnitt.nachzueglerPunkte.length).toBeGreaterThanOrEqual(1);
    for (const p of abschnitt.nachzueglerPunkte) {
      const wo = `Nachzügler (${p.x}, ${p.y}, ${p.z})`;
      // Im Graben: knapp über der Sohle, zwischen Parados und Feuertritt.
      expect(p.y, wo).toBeCloseTo(GRABEN_SOHLE + 0.2, 6);
      expect(punktImKollider({ ...p, y: p.y + 0.05 }), wo).toBe(false);
      const gelandet = falle(p.x, p.y + 1, p.z);
      expect(Math.hypot(gelandet.x - p.x, gelandet.z - p.z), wo).toBeLessThan(
        0.05,
      );
      expect(steckt(gelandet), wo).toBe(false);
      expect(Math.hypot(p.x - ende.x, p.z - ende.z), wo).toBeGreaterThanOrEqual(
        8,
      );
    }
  });

  it("von jedem Nachzüglerpunkt führt ein Nav-Weg zum uebergangKnoten, und vom uebergangKnoten ist das Stummel-Südende zu Fuß erreichbar", () => {
    const ziel = meta.navGraph.knoten.find(
      (k) => k.id === abschnitt.uebergangKnoten,
    );
    expect(ziel).toBeDefined();
    for (const p of abschnitt.nachzueglerPunkte) {
      const start = naechsterKnoten(meta.navGraph, p);
      const pfad = kuerzesterPfad(
        meta.navGraph,
        start,
        abschnitt.uebergangKnoten,
      );
      expect(pfad.length, `von (${p.x}, ${p.z})`).toBeGreaterThan(0);
      expect(pfad.at(-1)).toBe(abschnitt.uebergangKnoten);
      // Auch zu Fuß: Kapsel läuft die Wegpunkte ab.
      let pos: Vec3 = { ...p, y: GRABEN_SOHLE + 0.3 };
      for (const id of pfad) {
        const k = meta.navGraph.knoten.find((n) => n.id === id)!;
        const r = laufe(pos, k.pos);
        expect(
          Math.hypot(r.pos.x - k.pos.x, r.pos.z - k.pos.z),
          `${id} von (${p.x}, ${p.z})`,
        ).toBeLessThan(1.0);
        pos = r.pos;
      }
    }
    const ende = abschnitt.uebergangStrecke.at(-1)!;
    const r = laufe({ ...ziel!.pos, y: GRABEN_SOHLE + 0.3 }, ende);
    expect(Math.hypot(r.pos.x - ende.x, r.pos.z - ende.z)).toBeLessThan(1.0);
    expect(r.maxDy).toBeLessThanOrEqual(STEP_HEIGHT + 1e-6);
  });

  it("LICHTSTIMMUNGEN: Faktoren in [0,9; 1,1]", () => {
    expect(LICHTSTIMMUNGEN.map((l) => l.id).sort()).toEqual([
      "dunst",
      "klar",
      "wolkig",
    ]);
    for (const l of LICHTSTIMMUNGEN) {
      for (const f of [l.himmel, l.mond, l.nebelEnde]) {
        expect(f, l.id).toBeGreaterThanOrEqual(0.9);
        expect(f, l.id).toBeLessThanOrEqual(1.1);
      }
    }
    expect(REQUISIT_ARTEN.length).toBe(4);
  });

  it("jeder Nav-Knoten im Graben liegt auf offener Sohle, einer auch im Stummel", () => {
    for (const k of meta.navGraph.knoten) {
      if (k.zone === "frontlinie") {
        expect(
          OFFEN.some((r) => imRechteck(r, k.pos.x, k.pos.z)),
          k.id,
        ).toBe(true);
      }
      expect(k.id, k.id).not.toMatch(/^(home|vg|parados|hb|hrl)-/);
    }
  });
});

/** Sprint (leichteste Ausrüstung, Nahkampf in der Hand), springt am Boden. */
function springe(von: Vec3, zu: { x: number; z: number }, s: number): Vec3[] {
  // Alle Plätze, auf denen er dabei steht.
  const spur: Vec3[] = [];
  let pos = { ...von };
  let vel: Vec3 = { x: 0, y: 0, z: 0 };
  let boden = false;
  for (let i = 0; i < s * 60; i += 1) {
    const dx = zu.x - pos.x;
    const dz = zu.z - pos.z;
    const l = Math.hypot(dx, dz);
    if (boden && l < 0.3) break;
    vel = { x: (dx / l) * 8.5, y: boden ? 7.2 : vel.y, z: (dz / l) * 8.5 };
    const m = moveCapsule(world, pos, vel, R, H, DT);
    ({ pos, vel, onGround: boden } = m);
    if (boden) spur.push(pos);
  }
  return spur;
}

describe("Keine Plätze, die kein Toter erreicht", () => {
  it("über den Parados kommt man nicht, auch nicht aus der Luft", () => {
    for (const x of [-22, -14, -6, 0, 9, 15, 24]) {
      const d = DURCHGAENGE.find((r) => x > r.minX && x < r.maxX);
      const wand = d ? d.minZ : 17.4;
      let pos: Vec3 = { x, y: 1.5, z: wand + 1.2 };
      let vel: Vec3 = { x: 0, y: 7.2, z: 0 };
      for (let i = 0; i < 20; i += 1) {
        ({ pos, vel } = moveCapsule(world, pos, { ...vel, z: -8.5 }, R, H, DT));
      }
      expect(pos.z, `x ${x}`).toBeGreaterThanOrEqual(wand);
    }
  });

  it("auf jede Traverse kommt man vom Feuertritt hinauf, und die Toten haben Stellen zum Nachklettern (HL-50)", () => {
    const g = meta.navGraph;
    expect(meta.traversen?.length).toBe(3);
    for (const [i, t] of meta.traversen!.entries()) {
      const f = TRAVERSEN[i]!;
      const x = (f.minX + f.maxX) / 2;
      const spur = springe(
        {
          x: f.minX - 1,
          y: FEUERTRITT_OBERKANTE,
          z: NISCHEN_FORM[i]!.stuecke.at(-1)!.maxZ - 0.4,
        },
        { x, z: f.maxZ - 2 },
        3,
      );
      const oben = spur.at(-1)!;
      expect(imRechteck(f, oben.x, oben.z), `Traverse ${i}`).toBe(true);
      expect(oben.y).toBeCloseTo(t.oben, 6);
      expect(t.stellen.length).toBe(4);
      for (const s of t.stellen) {
        // Unten frei und vom Knoten aus zu Fuß erreichbar, oben fester Stand.
        const k = g.knoten.find((n) => n.id === s.knoten)!;
        const l = laufe({ ...k.pos, y: GRABEN_SOHLE + 0.3 }, s.unten, 6);
        expect(
          Math.hypot(l.pos.x - s.unten.x, l.pos.z - s.unten.z),
          `${s.knoten} Traverse ${i}`,
        ).toBeLessThan(0.45);
        const stand = falle(s.oben.x, s.oben.y + 0.1, s.oben.z, 1);
        expect(stand.y).toBeCloseTo(t.oben, 6);
        expect(imRechteck(f, stand.x, stand.z)).toBe(true);
      }
      // Vorn ins Feld: Dort ist Platz.
      expect(steckt({ ...t.feld, y: 0.02 })).toBe(false);
    }
  });

  it("auf die Erdinseln und hinter den hinteren Graben kommt man nicht (HL-68)", () => {
    // Springend aus jedem hinteren Stück gegen alle vier Wände.
    for (const r of [...HINTERER_GRABEN, ...VERBINDUNGEN, STUMMEL]) {
      const mitte = { x: (r.minX + r.maxX) / 2, z: (r.minZ + r.maxZ) / 2 };
      for (const [dx, dz] of [
        [20, 0],
        [-20, 0],
        [0, 20],
        [0, -20],
      ] as const) {
        const spur = springe(
          { ...mitte, y: GRABEN_SOHLE + 0.1 },
          { x: mitte.x + dx, z: mitte.z + dz },
          3,
        );
        for (const p of spur) {
          // Nach vorn durch die Nische hinaus darf man.
          if (p.z > 17.4) break;
          expect(
            OFFEN.some((o) => imRechteck(o, p.x, p.z)),
            `${p.x.toFixed(1)}/${p.z.toFixed(1)}`,
          ).toBe(true);
        }
      }
    }
  });

  it("die Ruinen im Niemandsland lassen sich nicht ersteigen (#217)", () => {
    for (const [x, z] of [
      [-25, 36],
      [26, 36],
      [-25, 51],
      [26, 51],
      [7, 50],
      [-2, 33.5], // Mauerrest, über den Trümmerhaufen (0 · 33) daneben
    ] as const) {
      const von =
        x === -2 ? { x: 1.5, y: 0.5, z: 33 } : { x, y: 0.1, z: z - 6 };
      const spur = springe(von, { x, z }, 3);
      expect(Math.max(...spur.map((s) => s.y)), `${x}/${z}`).toBeLessThan(1);
    }
  });

  it("aus jeder Nische springt man ins Vorfeld und wieder zurück", () => {
    for (const { bruestungX: x, bruestungZ: z } of NISCHEN_FORM) {
      const raus = springe({ x, y: -0.8, z: z - 0.4 }, { x, z: z + 5 }, 4);
      const vorn = raus.at(-1)!;
      expect(vorn.z, `hinaus ${x}`).toBeGreaterThan(z + 3);
      const zurueck = springe(vorn, { x, z: z - 3.6 }, 4);
      const drin = zurueck.at(-1)!;
      expect(drin.z, `zurück ${x}`).toBeLessThan(z);
    }
  });

  it("die Kartengrenze reicht bis auf die Grabensohle: Der Laufgang endet dort", () => {
    // Sonst liefe man unter ihr hindurch aus der Karte und außen herum.
    for (const x of [-60, 60]) {
      const lauf = laufe(
        { x: Math.sign(x) * 27, y: -2.5, z: 18.2 },
        { x, z: 18.2 },
        5,
      );
      expect(Math.abs(lauf.pos.x)).toBeLessThan(32);
    }
  });
});

describe("Graben-Look — Tiefe & Feuertritt (AP6-01d)", () => {
  it("auf der Sohle im Feuergraben sieht das Auge nicht über die Brustwehr", () => {
    // Laufgang hinter der zweiten Feuernische.
    const y = falle(-7, 0, 18.2).y;
    expect(y).toBeCloseTo(GRABEN_SOHLE + 0.04, 2); // Laufrost-Oberkante
    expect(y + PLAYER_EYE).toBeLessThan(BRUSTWEHR_OBERKANTE - 1.5);
  });

  it("über den Feuertritt steigt die Kapsel ohne Sprung auf Kimmen-Höhe", () => {
    // Aus der zweiten Feuernische nach Norden gegen die Brustwehr (z 25,2).
    const r = laufe({ x: -4, y: GRABEN_SOHLE + 0.3, z: 21 }, { x: -4, z: 25 });
    expect(r.pos.z).toBeGreaterThan(24); // an der Wand angekommen
    expect(r.pos.y).toBeCloseTo(FEUERTRITT_OBERKANTE, 1); // auf der Bank
    expect(r.maxDy).toBeLessThanOrEqual(STEP_HEIGHT + 1e-6);
    // Auge auf der Bank ≈ Sandsack-Kronenhöhe → über die Kimme schießbar.
    expect(
      Math.abs(r.pos.y + PLAYER_EYE - PARAPET_OBERKANTE),
    ).toBeLessThanOrEqual(0.15);
  });

  it("die Parapet-Krone ist keine Lauffläche — vom Niemandsland aus nicht begehbar", () => {
    // Vor jeder Nische, jeder Traverse und an den Kanten dazwischen.
    for (let x = -31; x <= 31; x += 1) {
      const r = laufe({ x, y: 0.1, z: 29 }, { x, z: 18 }, 8);
      expect(r.pos.z, `x ${x}`).toBeGreaterThan(23.6); // davor gestoppt
      expect(r.maxY, `x ${x}`).toBeLessThan(0.3); // nie hinaufgestiegen
    }
    expect(BRUSTWEHR_OBERKANTE - OBERFLAECHE).toBeGreaterThan(STEP_HEIGHT);
  });
});

describe("Verkleidung kollidiert nicht (AP6-01d, Spieltest-Korrektur 1)", () => {
  it("kein Formdetail steckt in der Kollisionswelt", () => {
    const detail = sektorGreybox.boxes.filter((b) => b.nurRender === true);
    expect(detail.length).toBeGreaterThan(200); // Pfosten, Bohlen, Sandsäcke …
    expect(createCollisionWorld(sektorGreybox).boxes.length).toBe(
      sektorGreybox.boxes.length - detail.length,
    );
  });

  it("an der verkleideten Brustwehr entlanglaufen: kein Hängenbleiben, keine Stufe", () => {
    // Dicht an der Wand (Kapselrand 1 cm davor) quer durch die zweite
    // Feuernische — vor AP6-01d hing man hier an jeder Pfostenkante.
    const start: Vec3 = { x: -9, y: FEUERTRITT_OBERKANTE, z: 25.2 - R - 0.01 };
    const r = laufe(start, { x: -2, z: start.z });
    expect(r.pos.x).toBeGreaterThan(-2.5); // durchgelaufen
    expect(r.fortschritt).toBeGreaterThan(0.98); // fast jeder Tick bringt Weg
    expect(r.maxDy).toBeLessThan(0.05); // keine Mikro-Stufe (Kamera-Zittern)
  });

  it("am Parados entlanglaufen: kein Hängenbleiben, keine Stufe", () => {
    // Kapselrand 1 cm vor der Rückwand des mittleren Durchgangs (z 15), von West
    // nach Ost über die Mündung des Stummels hinweg.
    const start: Vec3 = { x: -4, y: GRABEN_SOHLE + 0.3, z: 15 + R + 0.01 };
    const r = laufe(start, { x: 6, z: start.z });
    expect(r.pos.x).toBeGreaterThan(5.5);
    expect(r.fortschritt).toBeGreaterThan(0.98);
    expect(r.maxDy).toBeLessThan(0.05);
  });
});

describe("Durchgehender Boden (Jank-Pass, AP6-01d)", () => {
  it("an jeder Zonengrenze trägt der Boden über die volle Breite", () => {
    const grenzen = meta.zonen.flatMap((z) => [z.bounds.minZ, z.bounds.maxZ]);
    for (const z of new Set(grenzen)) {
      for (const x of [-30, -18, -6, 6, 18, 30]) {
        const y = falle(x, 1.5, z, 3).y;
        expect(y, `Zonengrenze z=${z}, x=${x}`).toBeGreaterThan(
          GRABEN_SOHLE - 1.2,
        );
      }
    }
  });

  it("ein Marsch durch den ganzen Feuergraben bleibt immer auf tragendem Boden", () => {
    // Von der West- zur Ost-Nische dem Nav-Graphen nach (alle Kanten offen):
    // Nische → Laufgang → um jede Traverse herum → Nische. Anders als
    // `navgraph-begehbarkeit.test.ts` läuft die Kapsel **eine** durchgehende
    // Strecke, ohne Zurücksetzen.
    const g = meta.navGraph;
    const alleOffen: NavGraph = {
      knoten: g.knoten,
      kanten: g.kanten.map((k) => ({ ...k, offen: true })),
    };
    const pfad = kuerzesterPfad(alleOffen, "front-fw", "front-e");
    expect(pfad.length).toBeGreaterThan(6);
    const knoten = new Map(g.knoten.map((k) => [k.id, k.pos]));
    let pos: Vec3 = { ...knoten.get(pfad[0]!)!, y: GRABEN_SOHLE + 0.3 };
    let tiefstes = pos.y;
    for (const id of pfad.slice(1)) {
      const ziel = knoten.get(id)!;
      const r = laufe(pos, { x: ziel.x, z: ziel.z }, 40);
      tiefstes = Math.min(tiefstes, r.minY);
      expect(
        Math.hypot(r.pos.x - ziel.x, r.pos.z - ziel.z),
        `Etappe ${id} nicht erreicht`,
      ).toBeLessThan(1.2);
      pos = r.pos;
    }
    expect(tiefstes).toBeGreaterThan(GRABEN_SOHLE - 1.0);
  });
});

describe("Nacht-Lichter (AP6-01d)", () => {
  it("kein Licht steckt in einem Kollider", () => {
    for (const l of meta.lichter) {
      expect(
        punktImKollider(l),
        `Licht (${l.x}, ${l.y}, ${l.z}) steckt im Kollider`,
      ).toBe(false);
    }
  });

  it("jede Zone hat mindestens ein Licht in Reichweite", () => {
    const reichweite = 22;
    for (const z of meta.zonen) {
      if (z.id === "feindseite") {
        continue; // bewusst dunkel: die Nacht-Überquerung
      }
      const mitte = {
        x: (z.bounds.minX + z.bounds.maxX) / 2,
        z: (z.bounds.minZ + z.bounds.maxZ) / 2,
      };
      const nah = meta.lichter.some(
        (l) => Math.hypot(l.x - mitte.x, l.z - mitte.z) < reichweite,
      );
      expect(nah, `Zone ${z.id} ohne Licht in Reichweite`).toBe(true);
    }
  });

  it("die Lichter bleiben beim Abschnitt: Kiste, Nischen, Vorfeld", () => {
    for (const l of meta.lichter) {
      expect(l.z, `Licht (${l.x}, ${l.z})`).toBeGreaterThan(STUMMEL.maxZ);
    }
    // Mehr Laternen beleuchtet kein Material (Himmel, Mond, Mündungslicht und
    // Leuchtrakete brauchen auch einen Platz).
    expect(meta.lichter.length).toBeLessThanOrEqual(
      NACHT.lichterJeMaterial - 4,
    );
  });
});

describe("Brüstung je Nische (HL-06)", () => {
  it("vier Nischen: bruestungsLinie auf der Innenkante in Kronenhöhe, angriffsLinie und landePunkt frei von Kollidern (Kapsel passt), vor-/grabenKnoten existieren", () => {
    expect(abschnitt.nischen.length).toBe(4);
    expect(meta.nischen).toBe(abschnitt.nischen);
    const ids = new Set(meta.navGraph.knoten.map((k) => k.id));
    for (const [i, n] of abschnitt.nischen.entries()) {
      const { a, b } = n.bruestungsLinie;
      // Die Innenkante liegt da, wo das Nischen-Stück am Segment endet.
      const INNENKANTE = NISCHEN_FORM[i]!.stuecke.find(
        (s) => s.minX <= a.x && s.maxX >= b.x,
      )!.maxZ;
      expect(a.z, n.id).toBeCloseTo(INNENKANTE, 6);
      expect(b.z, n.id).toBeCloseTo(INNENKANTE, 6);
      expect(a.y, n.id).toBeCloseTo(BRUSTWEHR_OBERKANTE, 6);
      expect(b.x - a.x, n.id).toBeCloseTo(7, 6);
      // Auf der Innenkante steht wirklich die Brustwehr (Kollider dahinter).
      expect(
        punktImKollider({ x: (a.x + b.x) / 2, y: 0, z: INNENKANTE + 0.1 }),
        n.id,
      ).toBe(true);
      // Angriffslinie: über die volle Länge passt eine Kapsel auf dem Feld.
      const l = n.angriffsLinie;
      expect(l.a.y, n.id).toBeCloseTo(OBERFLAECHE, 6);
      for (let t = 0; t <= 1 + 1e-9; t += 0.1) {
        const p: Vec3 = {
          x: l.a.x + (l.b.x - l.a.x) * t,
          y: l.a.y,
          z: l.a.z + (l.b.z - l.a.z) * t,
        };
        expect(steckt(p), `${n.id} Angriffslinie t=${t.toFixed(1)}`).toBe(
          false,
        );
      }
      expect(steckt(n.landePunkt), `${n.id} Landepunkt`).toBe(false);
      expect(n.landePunkt.z, n.id).toBeLessThan(INNENKANTE);
      // HL-06 Task 3: Der Landepunkt liegt auf echtem Boden (einer Stufe des
      // Feuertritts), nicht in der Luft — knapp darunter steckt ein Kollider.
      expect(
        punktImKollider({ ...n.landePunkt, y: n.landePunkt.y - 0.05 }),
        `${n.id} Landepunkt auf Boden`,
      ).toBe(true);
      expect(n.landePunkt.y, n.id).toBeLessThan(0);
      // Nav-Knoten: vor der Nische auf dem Feld, in der Nische im Graben.
      expect(ids.has(n.vorKnoten), n.vorKnoten).toBe(true);
      expect(ids.has(n.grabenKnoten), n.grabenKnoten).toBe(true);
      const vor = meta.navGraph.knoten.find((k) => k.id === n.vorKnoten)!;
      expect(vor.pos.x, n.id).toBeCloseTo(n.kletterPunkt.x, 6);
      expect(vor.pos.z, n.id).toBeCloseTo(n.kletterPunkt.z, 6);
      expect(vor.zone, n.id).toBe("niemandsland");
    }
  });

  it("Spaten reicht über die Brüstung: Abstand (Innenkante − 0,35) zur angriffsLinie ≤ grabenspaten.reichweite − 0,2", () => {
    for (const n of abschnitt.nischen) {
      const x = (n.angriffsLinie.a.x + n.angriffsLinie.b.x) / 2;
      const spieler: Vec3 = {
        x,
        y: FEUERTRITT_OBERKANTE,
        z: n.bruestungsLinie.a.z - R,
      };
      expect(
        abstandZurLinie(spieler, n.angriffsLinie),
        n.id,
      ).toBeLessThanOrEqual(grabenspaten.reichweite - 0.2);
    }
  });

  it("Munitionskiste ist mehr als DEPOT_REICHWEITE + 1,6 m von jeder bruestungsLinie entfernt", () => {
    for (const n of abschnitt.nischen) {
      expect(
        abstandZurLinie(abschnitt.munitionskiste, n.bruestungsLinie),
        n.id,
      ).toBeGreaterThan(DEPOT_REICHWEITE + 1.6);
    }
  });

  it("keine getaggten Boxen mehr, Brustwehr ohne Lücke", () => {
    expect(sektorGreybox.boxes.filter((b) => b.tag !== undefined)).toEqual([]);
    // Vor jedem Nischen-Stück und jeder Traverse steht die Brustwehr, in jedem
    // Stück liegt davor die Feuertritt-Bank.
    const stuecke = NISCHEN_FORM.flatMap((n) => n.stuecke);
    for (const r of [...stuecke, ...TRAVERSEN]) {
      for (let x = r.minX + 0.1; x < Math.min(r.maxX, 31.9); x += 0.25) {
        const z = r.maxZ;
        expect(punktImKollider({ x, y: 0.5, z: z + 0.6 }), `x ${x}`).toBe(true);
        if (!stuecke.includes(r)) continue;
        expect(
          punktImKollider({ x, y: FEUERTRITT_OBERKANTE - 0.05, z: z - 0.3 }),
          `Feuertritt x ${x}`,
        ).toBe(true);
      }
    }
  });
});
