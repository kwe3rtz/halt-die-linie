// #137: Artilleriefeuer im Bild – das Feldtelefon an der Parados-Wand und die
// Einschläge im Vorfeld (Blitz, Licht, Erdfontäne). Rein optisch: liest nur
// `state.artillerie`, keine Spiellogik.
import {
  Color3,
  MeshBuilder,
  PointLight,
  StandardMaterial,
  Vector3,
  type Mesh,
  type Scene,
} from "@babylonjs/core";
import { EINSCHLAG_SICHTBAR_S } from "../data/artillerie";
import type { SimState } from "../sim";

/** Wie ein Einschlag nach `alter` s aussieht (rein, für Tests). */
export function einschlagBild(alter: number): {
  blitz: number;
  blitzAlpha: number;
  staub: number;
  staubAlpha: number;
  licht: number;
} {
  const t = Math.max(0, Math.min(1, alter / EINSCHLAG_SICHTBAR_S));
  // Der Blitz ist nach 0,25 s weg, der Staub steigt und verweht.
  const blitzT = Math.min(1, alter / 0.25);
  return {
    blitz: 1.5 + 3 * blitzT,
    blitzAlpha: 1 - blitzT,
    staub: 2 + 5 * Math.sqrt(t),
    staubAlpha: 0.75 * (1 - t),
    licht: Math.max(0, 1 - alter / 0.35),
  };
}

interface EinschlagMeshes {
  blitz: Mesh;
  blitzMat: StandardMaterial;
  staub: Mesh;
  staubMat: StandardMaterial;
}

export interface ArtillerieBild {
  sync(a: Readonly<SimState>["artillerie"]): void;
  dispose(): void;
}

export function erzeugeArtillerie(
  scene: Scene,
  gruppe: number,
): ArtillerieBild {
  // Feldtelefon: ein olivgrüner Holzkasten an der Wand, mit heller Kurbel,
  // damit man es im Grabenschatten findet. Erst beim ersten State gebaut.
  let telefon: Mesh | null = null;
  const telefonMat = new StandardMaterial("feldtelefon", scene);
  telefonMat.diffuseColor = new Color3(0.27, 0.3, 0.17);
  telefonMat.emissiveColor = new Color3(0.07, 0.08, 0.04);
  telefonMat.specularColor = new Color3(0, 0, 0);
  const kurbelMat = new StandardMaterial("feldtelefon_kurbel", scene);
  kurbelMat.disableLighting = true;
  kurbelMat.emissiveColor = new Color3(0.9, 0.72, 0.25);
  const baueTelefon = (p: { x: number; y: number; z: number }): Mesh => {
    const kasten = MeshBuilder.CreateBox(
      "feldtelefon",
      { width: 0.32, height: 0.4, depth: 0.18 },
      scene,
    );
    kasten.position.set(p.x, p.y + 1.1, p.z);
    kasten.material = telefonMat;
    kasten.isPickable = false;
    kasten.renderingGroupId = gruppe;
    const kurbel = MeshBuilder.CreateBox(
      "feldtelefon_kurbel",
      { width: 0.04, height: 0.16, depth: 0.04 },
      scene,
    );
    kurbel.parent = kasten;
    kurbel.position.set(0.18, 0, 0.05);
    kurbel.material = kurbelMat;
    kurbel.isPickable = false;
    kurbel.renderingGroupId = gruppe;
    return kasten;
  };

  // Ein Licht für den hellsten (jüngsten) Einschlag reicht.
  const licht = new PointLight("einschlag_licht", Vector3.Zero(), scene);
  licht.diffuse = new Color3(1, 0.62, 0.3);
  licht.specular = new Color3(0, 0, 0);
  licht.range = 40;
  licht.intensity = 0;

  const meshes = new Map<number, EinschlagMeshes>();
  const baueEinschlag = (id: number): EinschlagMeshes => {
    const blitzMat = new StandardMaterial(`einschlag_blitz_${id}`, scene);
    blitzMat.disableLighting = true;
    blitzMat.emissiveColor = new Color3(1, 0.7, 0.3);
    const blitz = MeshBuilder.CreateSphere(
      `einschlag_blitz_${id}`,
      { diameter: 1, segments: 8 },
      scene,
    );
    blitz.material = blitzMat;
    blitz.isPickable = false;
    blitz.renderingGroupId = gruppe;
    const staubMat = new StandardMaterial(`einschlag_staub_${id}`, scene);
    staubMat.diffuseColor = new Color3(0.28, 0.22, 0.16);
    staubMat.emissiveColor = new Color3(0.1, 0.08, 0.06);
    staubMat.specularColor = new Color3(0, 0, 0);
    const staub = MeshBuilder.CreateSphere(
      `einschlag_staub_${id}`,
      { diameter: 1, segments: 8 },
      scene,
    );
    staub.material = staubMat;
    staub.isPickable = false;
    staub.renderingGroupId = gruppe;
    return { blitz, blitzMat, staub, staubMat };
  };
  const entferne = (m: EinschlagMeshes): void => {
    m.blitz.dispose();
    m.blitzMat.dispose();
    m.staub.dispose();
    m.staubMat.dispose();
  };

  return {
    sync(a) {
      if (telefon === null && a.telefon !== null) {
        telefon = baueTelefon(a.telefon);
      }
      const da = new Set<number>();
      let hellster = 0;
      for (const e of a.einschlaege) {
        da.add(e.id);
        let m = meshes.get(e.id);
        if (!m) {
          m = baueEinschlag(e.id);
          meshes.set(e.id, m);
        }
        const b = einschlagBild(e.alter);
        m.blitz.position.set(e.pos.x, e.pos.y + 0.5, e.pos.z);
        m.blitz.scaling.setAll(b.blitz);
        m.blitzMat.alpha = b.blitzAlpha;
        m.blitz.setEnabled(b.blitzAlpha > 0.01);
        // Die Erdfontäne: höher als breit, steigt mit.
        m.staub.position.set(e.pos.x, e.pos.y + b.staub * 0.45, e.pos.z);
        m.staub.scaling.set(b.staub * 0.7, b.staub, b.staub * 0.7);
        m.staubMat.alpha = b.staubAlpha;
        if (b.licht > hellster) {
          hellster = b.licht;
          licht.position.set(e.pos.x, e.pos.y + 2, e.pos.z);
        }
      }
      licht.intensity = 3 * hellster;
      for (const [id, m] of meshes) {
        if (!da.has(id)) {
          entferne(m);
          meshes.delete(id);
        }
      }
    },
    dispose() {
      for (const m of meshes.values()) entferne(m);
      meshes.clear();
      licht.dispose();
      telefon?.dispose();
      telefonMat.dispose();
      kurbelMat.dispose();
    },
  };
}
