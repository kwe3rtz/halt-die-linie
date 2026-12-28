// HL-66: Gegenstände im Graben und Vorfeld – Laternen, Feldtelefon,
// Munitionskiste, Fundstellen, Requisiten und Sperre. Die Formen stehen in
// `gegenstandsmodelle.ts`, die Plätze leitet `standort.ts` aus den Daten ab.
// Reine Darstellung ohne Kollider: liest nur, was die Sim meldet.
import {
  Color3,
  Constants,
  StandardMaterial,
  Texture,
  TransformNode,
  Mesh,
  type BaseTexture,
  type Scene,
} from "@babylonjs/core";
import type { RequisitArt } from "../data/sektor";
import type { FundstellenArt, SimState } from "../sim";
import type { LevelBox } from "../sim/collision";
import type { Vec3 } from "../sim/math";
import type { SchildDef } from "../sim/sektor";
import { baueSackStapel } from "./grabengrafik";
import { Bau, type Oberflaechenart } from "./gegenstandsformen";
import {
  drahtrolle,
  fass,
  feldtelefon,
  fundkiste,
  gefallener,
  laterne,
  MASSE,
  munitionskiste,
  requisitkiste,
  spanischerReiter,
  tornister,
} from "./gegenstandsmodelle";
import {
  bodenHoehe,
  findeStandort,
  wandPunkt,
  type Standflaeche,
  type Standort,
} from "./standort";
import { baueSchriften, schildBrett, schildOrt } from "./schilder";
import { waffenOberflaeche } from "./waffenformen";

/**
 * Eigenhelligkeit als Anteil der Bauteilfarbe (wie beim Kornstahl der Waffen):
 * `ruhe` = Ausstattung, `fund` = hier gibt es etwas, `nah` = in Reichweite,
 * `leer` = geplündert oder ausgeräumt.
 */
export const HELLIGKEIT = {
  ruhe: new Color3(0.14, 0.14, 0.14),
  fund: new Color3(0.36, 0.335, 0.28),
  nah: new Color3(0.95, 0.85, 0.62),
  leer: new Color3(0.05, 0.05, 0.05),
} as const;
const LEER_TON = 0.62;
export type Schein = keyof typeof HELLIGKEIT;

/** Oberflächen mit eigenem Bild; der Rest bekommt den feinen Abrieb. */
const BILD: Partial<Record<Oberflaechenart, string>> = {
  holz: "pfahl",
  stoff: "tuch",
  fell: "fell",
};

/** Je Oberfläche und Schein genau ein Material, erst bei Bedarf angelegt. */
export function erzeugeGegenstandMaterial(scene: Scene) {
  const mats = new Map<string, StandardMaterial>();
  const texturen = new Map<Oberflaechenart, BaseTexture>();
  const glanz: Partial<Record<Oberflaechenart, number>> = {
    holz: 0.04,
    metall: 0.26,
  };
  const textur = (art: Oberflaechenart): BaseTexture | null => {
    if (art === "glut" || art === "glas") return null;
    let t = texturen.get(art);
    if (!t) {
      const datei = BILD[art];
      if (datei) {
        const bild = new Texture(`assets/texturen/${datei}.webp`, scene);
        bild.anisotropicFilteringLevel = 4;
        t = bild;
      } else {
        // Feiner Abrieb wie am Waffenstahl, für Glattes und Metall gemeinsam.
        t =
          texturen.get(art === "tuch" ? "metall" : "tuch") ??
          waffenOberflaeche(scene, "stahl");
      }
      texturen.set(art, t);
    }
    return t;
  };
  return {
    hole(art: Oberflaechenart, schein: Schein = "ruhe"): StandardMaterial {
      const leuchtet = art === "glut" || art === "glas";
      const name = leuchtet
        ? `gegenstand_${art}`
        : `gegenstand_${art}_${schein}`;
      let m = mats.get(name);
      if (m) return m;
      m = new StandardMaterial(name, scene);
      const g = glanz[art] ?? 0;
      m.specularColor = new Color3(g, g, g);
      m.diffuseTexture = textur(art);
      if (leuchtet) {
        m.disableLighting = true;
        m.emissiveColor = Color3.White();
        if (art === "glas") {
          // Der Schein im Glas legt sich hell über die Flamme.
          m.alpha = 0.75;
          m.alphaMode = Constants.ALPHA_ADD;
        }
      } else {
        m.emissiveColor = HELLIGKEIT[schein].clone();
        // Ausgeräumtes tritt auch unter der Laterne zurück.
        if (schein === "leer") m.diffuseColor.scaleInPlace(LEER_TON);
      }
      mats.set(name, m);
      return m;
    },
    anzahl: () => mats.size,
    dispose() {
      for (const m of mats.values()) m.dispose();
      for (const t of texturen.values()) t.dispose();
      mats.clear();
      texturen.clear();
    },
  };
}

type Teil = { art: Oberflaechenart; mesh: Mesh };
type Fundstelle = Readonly<SimState>["fundstellen"][number];
type Sperre = Readonly<SimState>["stellung"]["sperre"];
type Kiste = Readonly<SimState>["player"]["munitionskiste"];

const FUND_FORM: Record<FundstellenArt, (b: Bau, voll: boolean) => void> = {
  leiche: gefallener,
  kiste: fundkiste,
  tornister,
};
const REQUISIT_FORM: Record<
  Exclude<RequisitArt, "sandsaecke">,
  {
    bau: (b: Bau) => void;
    mass: { breite: number; tiefe: number; hoehe: number };
  }
> = {
  kiste: { bau: requisitkiste, mass: MASSE.requisitkiste },
  fass: { bau: fass, mass: MASSE.fass },
  drahtrolle: { bau: drahtrolle, mass: MASSE.drahtrolle },
};

export function erzeugeGegenstaende(
  scene: Scene,
  boxen: readonly LevelBox[],
  gruppe: number,
  sackMat: StandardMaterial,
) {
  const material = erzeugeGegenstandMaterial(scene);
  const amOrt = (b: Bau, s: Standort, bau: () => void) =>
    b.an({ x: s.x, y: s.y, z: s.z, ry: s.yaw }, bau);

  // Was schon steht, gilt für alles Folgende als Hindernis: Kein Gefallener
  // liegt in einer Kiste. Reihenfolge: Laternen, Kiste, Requisiten, Funde.
  type Belegung = { von: string; box: LevelBox };
  let belegt: Belegung[] = [];
  const raeume = (von: string) => {
    belegt = belegt.filter((x) => x.von !== von);
  };
  const stelle = (von: string, p: Vec3, f: Standflaeche): Standort => {
    const s = findeStandort([...boxen, ...belegt.map((x) => x.box)], p, f);
    belege(von, s, f);
    return s;
  };
  const belege = (von: string, s: Standort, f: Standflaeche) => {
    const sin = Math.abs(Math.sin(s.yaw));
    const cos = Math.abs(Math.cos(s.yaw));
    belegt.push({
      von,
      box: {
        center: { x: s.x, y: s.y + f.hoehe / 2, z: s.z },
        size: {
          x: f.breite * cos + f.tiefe * sin,
          y: f.hoehe,
          z: f.breite * sin + f.tiefe * cos,
        },
      },
    });
  };

  /** Fertige Meshes in Weltkoordinaten, ab jetzt unbeweglich. */
  const setze = (name: string, b: Bau, schein: Schein = "ruhe"): Teil[] => {
    const teile = b.meshes(name, scene);
    for (const { art, mesh } of teile) {
      mesh.material = material.hole(art, schein);
      mesh.renderingGroupId = gruppe;
      mesh.freezeWorldMatrix();
    }
    return teile;
  };
  const weg = (teile: Teil[]) => {
    for (const t of teile) t.mesh.dispose();
    teile.length = 0;
  };

  // --- Laternen: alle zusammen, je Oberfläche ein Mesh --------------------
  const laternen: Teil[] = [];
  const baueLaternen = (orte: readonly Vec3[]) => {
    weg(laternen);
    raeume("laternen");
    const b = new Bau();
    for (const p of orte) {
      // Der Sockel gleicht aus, wie hoch der Lichtpunkt über dem Boden liegt.
      const y = bodenHoehe(boxen, p.x, p.z, p.y + 0.05) ?? p.y;
      const s = { x: p.x, y, z: p.z, yaw: (p.x * 1.7) % 1 };
      belege("laternen", s, MASSE.laterne);
      amOrt(b, s, () => laterne(b, Math.min(0.35, p.y - y)));
    }
    if (orte.length) laternen.push(...setze("laternen", b));
  };

  // --- Wegweiser (HL-68): Bretter ein Mesh, Schriften ein Mesh -------------
  const bretter: Teil[] = [];
  let schriften: ReturnType<typeof baueSchriften> | null = null;
  const baueSchilder = (schilder: readonly SchildDef[]) => {
    weg(bretter);
    schriften?.dispose();
    schriften = null;
    if (!schilder.length) return;
    const mitOrt = schilder.map((def) => ({
      def,
      ort: schildOrt(boxen, def),
    }));
    const b = new Bau();
    for (const { ort } of mitOrt) schildBrett(b, ort);
    bretter.push(...setze("schilder", b));
    schriften = baueSchriften(scene, mitOrt, gruppe);
  };

  // --- Feldtelefon ---------------------------------------------------------
  const telefon: Teil[] = [];
  const syncTelefon = (p: Vec3 | null) => {
    if (p === null || telefon.length) return;
    const b = new Bau();
    const s = wandPunkt(boxen, p, { breite: 0.5, vonY: 1, bisY: 1.75 });
    amOrt(b, s, () => feldtelefon(b));
    telefon.push(...setze("feldtelefon", b));
  };

  // --- Munitionskiste (HL-53): voll oder bis zur nächsten Welle leer --------
  const kiste: Teil[] = [];
  let kisteVoll: boolean | null = null;
  const syncKiste = (p: Vec3 | null, stand: Kiste) => {
    const voll = stand !== "leer";
    if (p === null || voll === kisteVoll) return;
    kisteVoll = voll;
    weg(kiste);
    raeume("munitionskiste");
    const b = new Bau();
    amOrt(b, stelle("munitionskiste", p, MASSE.munitionskiste), () =>
      munitionskiste(b, voll),
    );
    kiste.push(...setze("munitionskiste", b, voll ? "fund" : "leer"));
  };

  // --- Fundstellen (HL-15) --------------------------------------------------
  const funde = new Map<
    string,
    { ort: Standort; teile: Teil[]; voll: boolean; schein: Schein }
  >();
  const syncFundstellen = (
    stellen: readonly Fundstelle[],
    nah: string | null,
  ) => {
    // Schlüssel mit Art und Ort: Jede neue Sim fängt wieder bei `f1-0` an.
    const schluessel = (f: Fundstelle) =>
      `${f.id}|${f.art}|${f.pos.x}|${f.pos.y}|${f.pos.z}`;
    // Erst wegräumen, was es nicht mehr gibt, dann ist der Platz frei.
    const da = new Set(stellen.map(schluessel));
    for (const [id, v] of funde)
      if (!da.has(id)) {
        weg(v.teile);
        raeume(id);
        funde.delete(id);
      }
    for (const f of stellen) {
      const id = schluessel(f);
      const schein: Schein = !f.gefuellt
        ? "leer"
        : f.id === nah
          ? "nah"
          : "fund";
      let v = funde.get(id);
      if (!v || v.voll !== f.gefuellt) {
        const ort = v?.ort ?? stelle(id, f.pos, MASSE[f.art]);
        if (v) weg(v.teile);
        const b = new Bau();
        amOrt(b, ort, () => FUND_FORM[f.art](b, f.gefuellt));
        v = {
          ort,
          teile: setze(`fund_${f.art}_${f.id}`, b, schein),
          voll: f.gefuellt,
          schein,
        };
        funde.set(id, v);
      } else if (v.schein !== schein) {
        v.schein = schein;
        for (const t of v.teile) t.mesh.material = material.hole(t.art, schein);
      }
    }
  };

  // --- Requisiten des Abschnitts (HL-08): je Oberfläche ein Mesh ------------
  const requisiten: Mesh[] = [];
  const syncRequisiten = (
    liste: readonly { art: RequisitArt; pos: Vec3 }[],
  ) => {
    for (const m of requisiten) m.dispose();
    requisiten.length = 0;
    raeume("requisiten");
    const b = new Bau();
    const saecke: Mesh[] = [];
    liste.forEach((r, i) => {
      if (r.art === "sandsaecke") {
        const { breite, tiefe, hoehe } = MASSE.sandsaecke;
        const s = stelle("requisiten", r.pos, MASSE.sandsaecke);
        const m = baueSackStapel(
          `requisit_saecke_${i}`,
          { x: breite, y: hoehe, z: tiefe * 0.8 },
          scene,
          i + 3,
        );
        m.position.set(s.x, s.y + hoehe / 2, s.z);
        m.rotation.y = s.yaw;
        saecke.push(m);
        return;
      }
      const f = REQUISIT_FORM[r.art];
      amOrt(b, stelle("requisiten", r.pos, f.mass), () => f.bau(b));
    });
    requisiten.push(...setze("requisiten", b).map((t) => t.mesh));
    if (saecke.length) {
      const m = Mesh.MergeMeshes(saecke, true, true)!;
      m.name = "requisiten_saecke";
      m.material = sackMat;
      m.isPickable = false;
      m.renderingGroupId = gruppe;
      m.freezeWorldMatrix();
      requisiten.push(m);
    }
  };

  // --- Sperre (#138): Spanischer Reiter samt Vorschau -----------------------
  type Reiter = { knoten: TransformNode; teile: Teil[]; form: string };
  let steht: Reiter | null = null;
  let vorschau: Reiter | null = null;
  const vorschauMat = new StandardMaterial("sperre_vorschau", scene);
  vorschauMat.disableLighting = true;
  vorschauMat.alpha = 0.5;
  const masse = (b: NonNullable<Sperre["steht"]>["box"]) => {
    const dx = b.maxX - b.minX;
    const dz = b.maxZ - b.minZ;
    return {
      breite: Math.max(dx, dz),
      tiefe: Math.min(dx, dz),
      hoehe: b.maxY - b.minY,
      yaw: dx >= dz ? 0 : Math.PI / 2,
    };
  };
  const reiter = (name: string, breite: number, t: number, h: number) => {
    const knoten = new TransformNode(name, scene);
    const b = new Bau();
    spanischerReiter(b, breite, t, h);
    const teile = b.meshes(name, scene);
    for (const { mesh } of teile) {
      mesh.parent = knoten;
      mesh.renderingGroupId = gruppe;
    }
    return { knoten, teile, form: `${breite}|${t}|${h}` };
  };
  const loese = (r: Reiter | null) => {
    if (!r) return;
    weg(r.teile);
    r.knoten.dispose();
  };
  const syncSperre = (s: Sperre) => {
    if (s.steht) {
      const m = masse(s.steht.box);
      if (steht?.form !== `${m.breite}|${m.tiefe}|${m.hoehe}`) {
        loese(steht);
        steht = reiter("sperre", m.breite, m.tiefe, m.hoehe);
        for (const t of steht.teile) t.mesh.material = material.hole(t.art);
      }
      const b = s.steht.box;
      steht.knoten.position.set(
        (b.minX + b.maxX) / 2,
        b.minY,
        (b.minZ + b.maxZ) / 2,
      );
      // Je mehr Schaden, desto tiefer sackt das Gestell (bis auf ein Drittel).
      const rest = s.steht.maxHp > 0 ? s.steht.hp / s.steht.maxHp : 0;
      steht.knoten.scaling.y = 1 / 3 + (2 / 3) * rest;
      steht.knoten.rotation.set(0, m.yaw, 0.09 * (1 - rest));
    } else if (steht) {
      loese(steht);
      steht = null;
    }
    if (s.vorschau) {
      const b = s.vorschau.box;
      const m = masse(b);
      if (!vorschau) {
        vorschau = reiter("sperre_vorschau", 2, 0.6, 1.2);
        for (const t of vorschau.teile) {
          t.mesh.useVertexColors = false;
          t.mesh.material = vorschauMat;
        }
      }
      vorschau.knoten.setEnabled(true);
      vorschau.knoten.position.set(
        (b.minX + b.maxX) / 2,
        b.minY,
        (b.minZ + b.maxZ) / 2,
      );
      vorschau.knoten.rotation.y = m.yaw;
      vorschau.knoten.scaling.set(
        m.breite / 2,
        (m.hoehe / 1.2) * (0.15 + 0.85 * s.vorschau.anteil),
        m.tiefe / 0.6,
      );
      if (s.vorschau.ok) vorschauMat.emissiveColor.set(0.3, 0.9, 0.35);
      else vorschauMat.emissiveColor.set(0.95, 0.25, 0.2);
    } else vorschau?.knoten.setEnabled(false);
  };

  return {
    baueLaternen,
    baueSchilder,
    syncTelefon,
    syncKiste,
    syncFundstellen,
    syncRequisiten,
    syncSperre,
    materialAnzahl: material.anzahl,
    dispose() {
      for (const l of [laternen, bretter, telefon, kiste]) weg(l);
      schriften?.dispose();
      for (const v of funde.values()) weg(v.teile);
      funde.clear();
      for (const m of requisiten) m.dispose();
      requisiten.length = 0;
      loese(steht);
      loese(vorschau);
      steht = vorschau = null;
      vorschauMat.dispose();
      material.dispose();
    },
  };
}
