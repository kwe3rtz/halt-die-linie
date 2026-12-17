// Trefferkörper der Toten (HL-33, design.md §8): Kapseln je Körperteil, aus
// Skelett und Bewegung der Modelle (`src/sim/zombie-pose.ts`).
import type { Zone } from "./treffer";

/** Körperteil eines Trefferkörpers; je Arm und Bein links (L) und rechts (R). */
export type Glied = "kopf" | "rumpf" | "armL" | "armR" | "beinL" | "beinR";

/** Trefferzone je Körperteil (Panzerung und Durchschlag wie bisher, HL-26). */
export const GLIED_ZONE: Readonly<Record<Glied, Zone>> = {
  kopf: "kopf",
  rumpf: "rumpf",
  armL: "arm",
  armR: "arm",
  beinL: "bein",
  beinR: "bein",
};
