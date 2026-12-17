// Die Toten als animierte Modelle (HL-07): einmal laden, je Gegner eine Kopie
// mit eigenem Skelett. Keine Spiellogik — lebende Tote stellt der Renderer
// Bild für Bild nach dem Körperbild der Sim (HL-33), nur das Sterben spielt
// die Animation aus dem Modell (`animationFuer`).
import {
  Color3,
  LoadAssetContainerAsync,
  MeshBuilder,
  Quaternion,
  StandardMaterial,
  TransformNode,
  type AnimationGroup,
  type AssetContainer,
  type BaseTexture,
  type PBRMaterial,
  type Scene,
} from "@babylonjs/core";
import { registerBuiltInLoaders } from "@babylonjs/loaders/dynamic";
import {
  ZOMBIE_ANIMATIONEN,
  ZOMBIE_SCHLEIFE,
  type ZombieAnimation,
} from "./zombie-animation";
import { GELENKE, type GelenkStand } from "../sim/zombie-pose";

export {
  animationFuer,
  type SterbeArt,
  type ZombieAnimation,
} from "./zombie-animation";

export const ZOMBIE_ARTEN = ["schlurfer", "laeufer", "brocken"] as const;

/**
 * Eigenleuchten der Farbtafel: hält die Toten bei Nacht lesbar (Ziele auf
 * 40 m erkennbar, §5) — wie bisher die aufgehellte Kapsel-Tönung.
 */
const LEUCHTEN = new Color3(0.36, 0.36, 0.36);
/** Überblendung zwischen zwei Animationen (Anteil je Bild). */
const UEBERBLENDUNG = 0.12;

export interface ZombieInstanz {
  /** Wurzel des Modells; der Renderer hängt sie an seinen Kipp-Knoten. */
  wurzel: TransformNode;
  material: StandardMaterial;
  /** Grundfarbe des Eigenleuchtens (Treffer- und Angriffstönung setzen darauf auf). */
  leuchten: Color3;
  /**
   * Spielt eine Animation aus dem Modell (nur noch das Sterben; gleiche: nur
   * Tempo anpassen). Blendet vom zuletzt gestellten Bild über.
   */
  spiele(anim: ZombieAnimation, tempo: number): void;
  /**
   * HL-33: stellt die Gelenke genau auf den Stand aus dem Körperbild der Sim
   * (lebende Tote) – dieselbe Haltung, aus der die Trefferkörper entstehen.
   */
  stelle(stand: GelenkStand): void;
  dispose(): void;
}

export interface ZombieVorlagen {
  /** `null`, solange die Modelle laden. Unbekannte Arten nehmen den Schlurfer. */
  erzeuge(defId: string): ZombieInstanz | null;
  readonly bereit: boolean;
  dispose(): void;
}

export function ladeZombies(
  scene: Scene,
  basisUrl: string,
  fortschritt: (geladen: number, gesamt: number) => void,
): ZombieVorlagen {
  registerBuiltInLoaders();
  const vorlagen = new Map<string, AssetContainer>();
  let bereit = false;
  /** Kein Modell ladbar: Ersatz-Kapseln, damit die Toten sichtbar bleiben. */
  let notfall = false;
  let entsorgt = false;
  let geladen = 0;
  fortschritt(0, ZOMBIE_ARTEN.length);
  const ladeEine = async (art: string): Promise<void> => {
    const c = await LoadAssetContainerAsync(
      `${basisUrl}assets/zombies/${art}.glb`,
      scene,
    );
    if (entsorgt) {
      c.dispose();
      return;
    }
    // glTF bringt PBR; die Szene beleuchtet alles mit Standard-Materialien.
    const umgebaut = new Map<PBRMaterial, StandardMaterial>();
    for (const m of c.meshes) {
      const pbr = m.material as PBRMaterial | null;
      if (!pbr) continue;
      let std = umgebaut.get(pbr);
      if (!std) {
        const tex: BaseTexture | null = pbr.albedoTexture;
        std = new StandardMaterial(`zombie_${art}`, scene);
        std.diffuseTexture = tex;
        std.emissiveTexture = tex;
        std.emissiveColor = LEUCHTEN.clone();
        std.specularColor = new Color3(0, 0, 0);
        std.backFaceCulling = false;
        umgebaut.set(pbr, std);
        c.materials.push(std);
      }
      m.material = std;
    }
    for (const pbr of umgebaut.keys()) {
      const i = c.materials.indexOf(pbr);
      if (i >= 0) c.materials.splice(i, 1);
      pbr.dispose(false, false);
    }
    for (const g of c.animationGroups) g.stop();
    vorlagen.set(art, c);
    geladen++;
    fortschritt(geladen, ZOMBIE_ARTEN.length);
  };

  // Was lädt, wird genutzt; fehlende Arten nehmen den Schlurfer, fehlt auch
  // der, gibt es Ersatz-Kapseln (die Toten dürfen nie unsichtbar angreifen).
  void Promise.allSettled(ZOMBIE_ARTEN.map(ladeEine)).then((erg) => {
    if (entsorgt) return;
    for (const e of erg) {
      if (e.status === "rejected") {
        console.error("Zombie-Modell nicht geladen", e.reason);
      }
    }
    if (erg.some((e) => e.status === "rejected")) {
      fortschritt(-1, ZOMBIE_ARTEN.length);
    }
    notfall = vorlagen.size === 0;
    bereit = true;
  });

  const erzeuge = (defId: string): ZombieInstanz | null => {
    if (!bereit) return null;
    if (notfall) return ersatzKapsel(scene);
    const c = vorlagen.get(defId) ?? vorlagen.get("schlurfer");
    if (!c) return null;
    const kopie = c.instantiateModelsToScene((n) => n, false, {
      doNotInstantiate: true,
    });
    const wurzel = kopie.rootNodes[0] as TransformNode;
    // Eigenes Material je Toten (Treffer- und Angriffstönung), Textur geteilt.
    const vorlage = c.meshes.find((m) => m.material)?.material as
      StandardMaterial | undefined;
    const material = new StandardMaterial(`zombie_${defId}`, scene);
    material.diffuseTexture = vorlage?.diffuseTexture ?? null;
    material.emissiveTexture = vorlage?.emissiveTexture ?? null;
    material.emissiveColor = LEUCHTEN.clone();
    material.specularColor = new Color3(0, 0, 0);
    material.backFaceCulling = false;
    for (const m of wurzel.getChildMeshes(false)) {
      m.isPickable = false;
      m.material = material;
    }

    const gruppen = new Map<string, AnimationGroup>();
    for (const g of kopie.animationGroups) {
      g.stop();
      g.enableBlending = true;
      g.blendingSpeed = UEBERBLENDUNG;
      gruppen.set(g.name, g);
    }
    for (const a of ZOMBIE_ANIMATIONEN) {
      if (!gruppen.has(a)) console.warn(`Animation „${a}“ fehlt im Modell`);
    }
    const gelenke = new Map<string, TransformNode>();
    for (const k of wurzel.getChildTransformNodes(false)) {
      if ((GELENKE as readonly string[]).includes(k.name))
        gelenke.set(k.name, k);
    }

    let grund: ZombieAnimation | null = null;
    return {
      wurzel,
      material,
      leuchten: LEUCHTEN,
      spiele(anim, tempo) {
        if (anim === grund) {
          const g = gruppen.get(anim);
          if (g) g.speedRatio = tempo;
          return;
        }
        grund = anim;
        for (const g of gruppen.values()) if (g.isPlaying) g.stop();
        gruppen.get(anim)?.start(ZOMBIE_SCHLEIFE[anim], tempo);
      },
      stelle(stand) {
        if (grund !== null) {
          for (const g of gruppen.values()) if (g.isPlaying) g.stop();
          grund = null;
        }
        for (const [name, k] of gelenke) {
          const q = stand.rot[name as keyof GelenkStand["rot"]];
          if (!q) continue;
          if (k.rotationQuaternion) {
            k.rotationQuaternion.set(q[0], q[1], q[2], q[3]);
          } else {
            k.rotationQuaternion = new Quaternion(q[0], q[1], q[2], q[3]);
          }
          if (name === "huefte") {
            k.position.set(stand.huefte[0], stand.huefte[1], stand.huefte[2]);
          }
        }
      },
      dispose() {
        kopie.dispose();
        material.dispose();
      },
    };
  };

  return {
    erzeuge,
    get bereit() {
      return bereit;
    },
    dispose() {
      entsorgt = true;
      bereit = false;
      for (const c of vorlagen.values()) c.dispose();
      vorlagen.clear();
    },
  };
}

/** Ersatz, wenn kein Modell lädt: die alte Kapsel, ohne Animationen. */
function ersatzKapsel(scene: Scene): ZombieInstanz {
  const wurzel = new TransformNode("zombieErsatz", scene);
  const material = new StandardMaterial("zombieErsatz", scene);
  material.diffuseColor = new Color3(0.44, 0.48, 0.47);
  material.specularColor = new Color3(0, 0, 0);
  const kapsel = MeshBuilder.CreateCapsule(
    "zombieErsatz",
    { radius: 0.35, height: 1.8 },
    scene,
  );
  kapsel.material = material;
  kapsel.isPickable = false;
  kapsel.parent = wurzel;
  kapsel.position.y = 0.9;
  return {
    wurzel,
    material,
    leuchten: new Color3(0, 0, 0),
    spiele() {},
    stelle() {},
    dispose() {
      kapsel.dispose();
      wurzel.dispose();
      material.dispose();
    },
  };
}
