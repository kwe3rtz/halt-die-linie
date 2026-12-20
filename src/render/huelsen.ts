// HL-38: rein optische Hülsen in Weltkoordinaten, ohne Einfluss auf die Sim.
import {
  Color3,
  MeshBuilder,
  StandardMaterial,
  type Scene,
  type Vector3,
} from "@babylonjs/core";
import { langgewehrM98, pistoleP08 } from "../data/waffen";
import type { LevelBox } from "../sim/collision";
import type { Vec3 } from "../sim/math";
import { AUSWURF_M98_MS } from "./waffenmodelle";

const SCHWERKRAFT = 9.81;
const RADIUS = 0.012;
const MAX_HUELSEN = 20;
const LIEGEZEIT_S = 20;

/** Zeitpunkt auf dem absteigenden Ast der Parabel an einer gegebenen Höhe. */
function fallzeit(startY: number, vy: number, hoehe: number): number {
  const d = vy * vy + 2 * SCHWERKRAFT * (startY - hoehe);
  return d < 0 ? Infinity : (vy + Math.sqrt(d)) / SCHWERKRAFT;
}

/** Die erste von oben getroffene sichtbare Boden-/Stufenfläche. */
export function huelsenLandung(
  start: Vec3,
  geschw: Vec3,
  boxen: readonly LevelBox[],
  fussY: number,
): number {
  let zeit = Infinity;
  for (const box of boxen) {
    if (box.unsichtbar) continue;
    const o = box.center;
    const s = box.size;
    const t = fallzeit(start.y, geschw.y, o.y + s.y / 2 + RADIUS);
    if (t <= 0 || t >= zeit) continue;
    const x = start.x + geschw.x * t;
    const z = start.z + geschw.z * t;
    if (Math.abs(x - o.x) <= s.x / 2 && Math.abs(z - o.z) <= s.z / 2) zeit = t;
  }
  return Number.isFinite(zeit)
    ? zeit
    : fallzeit(start.y, geschw.y, Math.min(start.y, fussY + RADIUS));
}

/** Geschlossene Flugbahn; nach dem Aufsetzen bleibt der Ort gleich. */
export function huelsenBahn(
  start: Vec3,
  geschw: Vec3,
  sekunden: number,
  landung: number,
): Vec3 {
  const t = Math.max(0, Math.min(sekunden, landung));
  return {
    x: start.x + geschw.x * t,
    y: start.y + geschw.y * t - (SCHWERKRAFT * t * t) / 2,
    z: start.z + geschw.z * t,
  };
}

export function erzeugeHuelsen(scene: Scene, boxen: readonly LevelBox[]) {
  const messing = new StandardMaterial("Hülsenmessing", scene);
  messing.diffuseColor = Color3.FromHexString("#B28946");
  messing.specularColor = new Color3(0.35, 0.32, 0.22);
  messing.emissiveColor = messing.diffuseColor.scale(0.22);
  const vorrat = Array.from({ length: MAX_HUELSEN }, (_, i) => {
    const mesh = MeshBuilder.CreateCylinder(
      `Hülse_${i}`,
      { diameter: 2 * RADIUS, height: 0.065, tessellation: 8 },
      scene,
    );
    mesh.material = messing;
    mesh.isPickable = false;
    mesh.setEnabled(false);
    return {
      mesh,
      start: { x: 0, y: 0, z: 0 },
      geschw: { x: 0, y: 0, z: 0 },
      seit: 0,
      landung: 0,
      liegt: false,
      yaw: 0,
    };
  });
  let naechste = 0;
  let ausstehend: { waffe: string; zeit: number }[] = [];
  return {
    schuss(waffe: string, now: number) {
      if (waffe === langgewehrM98.id || waffe === pistoleP08.id) {
        ausstehend.push({
          waffe,
          zeit: now + (waffe === langgewehrM98.id ? AUSWURF_M98_MS : 0),
        });
      }
    },
    aktualisieren(
      now: number,
      waffe: string | null,
      punkt: () => Vector3 | null,
      yaw: number,
      fussY: number,
    ) {
      ausstehend = ausstehend.filter((a) => {
        if (a.waffe !== waffe) return false;
        if (a.zeit > now) return true;
        const start = punkt();
        if (!start) return false;
        const h = vorrat[naechste]!;
        naechste = (naechste + 1) % MAX_HUELSEN;
        const pistole = a.waffe === pistoleP08.id;
        const rechts = pistole ? 1.65 : 1.3;
        const vor = 0.22;
        const geschw = {
          x: Math.cos(yaw) * rechts + Math.sin(yaw) * vor,
          y: pistole ? 2 : 1,
          z: -Math.sin(yaw) * rechts + Math.cos(yaw) * vor,
        };
        h.start = start;
        h.geschw = geschw;
        h.seit = now;
        h.landung = huelsenLandung(start, geschw, boxen, fussY);
        h.liegt = false;
        h.yaw = yaw;
        h.mesh.scaling.y = pistole ? 0.6 : 1;
        h.mesh.setEnabled(true);
        return false;
      });
      for (const h of vorrat) {
        if (!h.mesh.isEnabled()) continue;
        const t = (now - h.seit) / 1000;
        if (t >= h.landung + LIEGEZEIT_S) {
          h.mesh.setEnabled(false);
          continue;
        }
        if (h.liegt) continue; // Ruhende Hülsen brauchen keine neuen Matrizen.
        const p = huelsenBahn(h.start, h.geschw, t, h.landung);
        h.mesh.position.set(p.x, p.y, p.z);
        h.mesh.rotation.set(
          0,
          h.yaw + Math.min(t, h.landung) * 5,
          t >= h.landung ? Math.PI / 2 : t * 9,
        );
        h.liegt = t >= h.landung;
      }
    },
    zuruecksetzen() {
      ausstehend = [];
      naechste = 0;
      for (const h of vorrat) h.mesh.setEnabled(false);
    },
    dispose() {
      for (const h of vorrat) h.mesh.dispose();
      messing.dispose();
    },
  };
}
