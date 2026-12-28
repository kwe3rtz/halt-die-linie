// HL-54: lokale Viewmodel-Geometrie. Hände/Ärmel hängen am selben
// Drehpunkt wie die Waffe. Keine Kollision, keine neue Zeit in der Sim.
import {
  Mesh,
  MeshBuilder,
  Quaternion,
  TransformNode,
  Vector3,
  type Scene,
  type StandardMaterial,
} from "@babylonjs/core";
import { GEHEN_M_S } from "../data/mann";
import { weich } from "./sichtfeld";

export type Wippen = { x: number; y: number; roll: number };
const RUHE: Wippen = { x: 0, y: 0, roll: 0 };

/** Weiches Anlaufen/Abklingen, Frequenz an das tatsächliche Gehtempo gebunden. */
export class Laufwippen {
  private zeit: number | null = null;
  private tempo = 0;
  private phase = 0;

  schritt(now: number, tempo: number, zielen: number): Wippen {
    const dt =
      this.zeit === null
        ? 0
        : Math.max(0, Math.min(0.1, (now - this.zeit) / 1000));
    this.zeit = now;
    const ziel = Math.max(0, Math.min(1.6, tempo / GEHEN_M_S));
    this.tempo += (ziel - this.tempo) * (1 - Math.exp(-dt * 12));
    if (this.tempo < 0.001 && ziel === 0) this.tempo = 0;
    this.phase =
      (this.phase + dt * this.tempo * 2 * Math.PI * 1.65) % (2 * Math.PI);
    const a = this.tempo * (1 - weich(zielen));
    if (a === 0) return RUHE;
    return {
      x: 0.013 * a * Math.sin(this.phase),
      y: 0.009 * a * Math.sin(this.phase * 2),
      roll: 0.025 * a * Math.sin(this.phase),
    };
  }
}

type Punkt = readonly [number, number, number];

/** Pro Arm genau zwei Meshes: Hand mit Fingern, konischer Stoffärmel. */
export function baueSpielerarm(
  scene: Scene,
  parent: TransformNode,
  name: string,
  seite: -1 | 1,
  haut: StandardMaterial,
  stoff: StandardMaterial,
  gruppe: number,
  griffweite = 1,
) {
  const griff = new TransformNode(`Spielergriff ${name}`, scene);
  griff.parent = parent;
  griff.rotationQuaternion = Quaternion.Identity();
  const teile: Mesh[] = [];
  function kugel(ort: Punkt, mass: Punkt) {
    const m = MeshBuilder.CreateSphere(
      "Handform",
      { diameter: 1, segments: 4 },
      scene,
    );
    m.position.set(...ort);
    m.scaling.set(...mass);
    teile.push(m);
  }
  function finger(punkte: Punkt[], radius: number) {
    const m = MeshBuilder.CreateTube(
      "Fingerform",
      {
        path: punkte.map((p) => new Vector3(...p)),
        radiusFunction: (i) => radius * (1 - (0.14 * i) / (punkte.length - 1)),
        tessellation: 6,
        cap: Mesh.CAP_ALL,
      },
      scene,
    );
    teile.push(m);
    kugel(punkte[punkte.length - 1]!, [
      radius * 1.7,
      radius * 1.7,
      radius * 1.7,
    ]);
  }
  const s = seite;
  // Handfläche, vier gegliederte Finger um den Griff und der gegenüberliegende Daumen.
  kugel([s * 0.043, -0.003, -0.01], [0.038, 0.087, 0.063]);
  for (let i = 0; i < 4; i++) {
    const y = 0.029 - i * 0.019;
    const laenge = [0.026, 0.032, 0.029, 0.02][i]!;
    finger(
      [
        [s * 0.043, y, 0.004],
        [s * 0.034, y, 0.033],
        [0, y, 0.041],
        [-s * laenge, y, 0.023],
      ],
      i === 3 ? 0.008 : 0.0095,
    );
  }
  finger(
    [
      [s * 0.039, 0.022, -0.032],
      [s * 0.022, 0.043, -0.039],
      [-s * 0.007, 0.037, -0.03],
    ],
    0.012,
  );
  kugel([s * 0.047, -0.04, -0.022], [0.048, 0.047, 0.043]);
  const hand = Mesh.MergeMeshes(teile, true, true)!;
  hand.name = `Spielerhand ${name}`;
  hand.parent = griff;
  hand.scaling.set(griffweite, 1, griffweite);
  hand.material = haut;
  const aermel = MeshBuilder.CreateCylinder(
    `Spielerärmel ${name}`,
    { height: 1, diameterTop: 0.067, diameterBottom: 0.12, tessellation: 10 },
    scene,
  );
  aermel.parent = parent;
  aermel.material = stoff;
  aermel.rotationQuaternion = Quaternion.Identity();
  for (const mesh of [hand, aermel]) {
    mesh.isPickable = false;
    mesh.renderingGroupId = gruppe;
  }
  const handgelenk = new Vector3(
    s * 0.047 * griffweite,
    -0.04,
    -0.022 * griffweite,
  );
  const oben = Vector3.Up();
  const wrist = new Vector3();
  const richtung = new Vector3();
  const ellbogen = new Vector3();
  function pose(ort: Punkt, winkel: Punkt, armEnde: Punkt) {
    griff.position.set(...ort);
    Quaternion.RotationYawPitchRollToRef(
      winkel[1],
      winkel[0],
      winkel[2],
      griff.rotationQuaternion!,
    );
    handgelenk.rotateByQuaternionToRef(griff.rotationQuaternion!, wrist);
    wrist.addInPlace(griff.position);
    ellbogen.set(...armEnde);
    wrist.subtractToRef(ellbogen, richtung);
    const laenge = richtung.length();
    aermel.position.copyFrom(ellbogen).addInPlace(wrist).scaleInPlace(0.5);
    aermel.scaling.y = Math.max(0.001, laenge);
    if (laenge > 0.001) {
      richtung.scaleInPlace(1 / laenge);
      Quaternion.FromUnitVectorsToRef(
        oben,
        richtung,
        aermel.rotationQuaternion!,
      );
    }
  }
  return { pose };
}
