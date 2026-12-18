// HL-33: Debug-Ansicht der Trefferkörper (Cheat-Menü). Zeichnet die Kapseln
// der lebenden Toten als Drahtgitter: Kopf rot, Rumpf gelb, Arme grün,
// Beine blau.
import {
  Color4,
  MeshBuilder,
  Vector3,
  type LinesMesh,
  type Scene,
} from "@babylonjs/core";
import type { EnemyView } from "../sim";
import { koerperVon } from "../sim/trefferkoerper";
import type { Glied } from "../data/trefferkoerper-typen";
import { kapselLinien } from "./trefferkoerper-linien";

const FARBE: Readonly<Record<Glied, Color4>> = {
  kopf: new Color4(1, 0.2, 0.2, 1),
  rumpf: new Color4(1, 0.85, 0.2, 1),
  armL: new Color4(0.3, 1, 0.4, 1),
  armR: new Color4(0.3, 1, 0.4, 1),
  beinL: new Color4(0.3, 0.8, 1, 1),
  beinR: new Color4(0.3, 0.8, 1, 1),
};

export interface TrefferKoerperDebug {
  setAn(an: boolean): void;
  aktualisieren(enemies: readonly EnemyView[]): void;
  dispose(): void;
}

/**
 * Eigene Zeichen-Ebene über allem (Tiefe vorher geleert): das Gitter ist auch
 * hinter der Brüstung und im Nachtnebel zu sehen.
 */
const GROUP_DEBUG = 3;

/** So viele Tote zeigt das Gitter höchstens (Lastprobe: 30). */
const MAX_TOTE = 64;
/** Höchstzahl Kapseln je Toter (HL-44: Rumpf, Schultern, Helm, Rock, Stiefel). */
export const KAPSELN_JE_TOTEN = 18;

export function erzeugeTrefferKoerperDebug(scene: Scene): TrefferKoerperDebug {
  scene.setRenderingAutoClearDepthStencil(GROUP_DEBUG, true, true, true);
  let an = false;
  let mesh: LinesMesh | null = null;
  // Feste Größe: das Netz wird einmal gebaut und danach nur verschoben
  // (`instance`), sonst fehlt es in Bildern, in denen es noch nicht bereit ist.
  // Unbenutzte Linien fallen auf einen Punkt unter der Welt zusammen.
  const vorlage = kapselLinien({
    glied: "kopf",
    a: { x: 0, y: 0, z: 0 },
    b: { x: 0, y: 1, z: 0 },
    r: 1,
  });
  const anzahl = MAX_TOTE * KAPSELN_JE_TOTEN;
  const lines: Vector3[][] = [];
  const colors: Color4[][] = [];
  for (let i = 0; i < anzahl; i += 1) {
    for (const l of vorlage) {
      lines.push(l.map(() => new Vector3(0, -1000, 0)));
      colors.push(l.map(() => FARBE.kopf));
    }
  }
  const weg = (): void => {
    mesh?.dispose();
    mesh = null;
  };
  return {
    setAn: (wert) => {
      an = wert;
      mesh?.setEnabled(an);
    },
    aktualisieren: (enemies) => {
      if (!an) return;
      let i = 0;
      for (const e of enemies) {
        for (const k of koerperVon(e.defId, e)) {
          if (i >= lines.length) break;
          for (const l of kapselLinien(k)) {
            const ziel = lines[i];
            const farbe = colors[i];
            i += 1;
            if (!ziel || !farbe) continue;
            l.forEach((p, j) => {
              ziel[j]?.set(p.x, p.y, p.z);
              farbe[j] = FARBE[k.glied];
            });
          }
        }
      }
      for (let n = i; n < lines.length; n += 1) {
        for (const v of lines[n] ?? []) v.set(0, -1000, 0);
      }
      if (!mesh) {
        mesh = MeshBuilder.CreateLineSystem(
          "trefferkoerper_debug",
          { lines, colors, updatable: true },
          scene,
        );
        mesh.isPickable = false;
        mesh.applyFog = false;
        mesh.alwaysSelectAsActiveMesh = true;
        mesh.renderingGroupId = GROUP_DEBUG;
      } else {
        MeshBuilder.CreateLineSystem(
          "trefferkoerper_debug",
          { lines, colors, instance: mesh },
          scene,
        );
      }
    },
    dispose: weg,
  };
}
