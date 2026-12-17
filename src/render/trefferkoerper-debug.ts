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

export function erzeugeTrefferKoerperDebug(
  scene: Scene,
  renderingGroupId: number,
): TrefferKoerperDebug {
  let an = false;
  let mesh: LinesMesh | null = null;
  const weg = (): void => {
    mesh?.dispose();
    mesh = null;
  };
  return {
    setAn: (wert) => {
      an = wert;
      if (!an) weg();
    },
    aktualisieren: (enemies) => {
      if (!an) return;
      weg();
      const lines: Vector3[][] = [];
      const colors: Color4[][] = [];
      for (const e of enemies) {
        for (const k of koerperVon(e.defId, e)) {
          for (const l of kapselLinien(k)) {
            lines.push(l.map((p) => new Vector3(p.x, p.y, p.z)));
            colors.push(l.map(() => FARBE[k.glied]));
          }
        }
      }
      if (lines.length === 0) return;
      mesh = MeshBuilder.CreateLineSystem(
        "trefferkoerper_debug",
        { lines, colors },
        scene,
      );
      mesh.isPickable = false;
      mesh.renderingGroupId = renderingGroupId;
    },
    dispose: weg,
  };
}
