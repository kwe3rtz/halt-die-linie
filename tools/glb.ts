// Kleiner glTF-2.0-Binär-Schreiber und -Prüfer (HL-07). Ohne Abhängigkeiten,
// damit Modell-Skript und `npm run assets:pruefen` nichts nachinstallieren.
import { crc32, deflateSync } from "node:zlib";

/* eslint-disable @typescript-eslint/no-explicit-any -- glTF-JSON ist frei geformt */

const GLB_MAGIC = 0x46546c67; // "glTF"
const CHUNK_JSON = 0x4e4f534a;
const CHUNK_BIN = 0x004e4942;

export const FLOAT = 5126;
export const UNSIGNED_SHORT = 5123;
export const UNSIGNED_BYTE = 5121;

/** Sammelt Puffer-Abschnitte und Accessoren für eine GLB-Datei. */
export class GltfBau {
  readonly json: any = {
    asset: { version: "2.0", generator: "halt-die-linie tools/glb.ts" },
    buffers: [{ byteLength: 0 }],
    bufferViews: [],
    accessors: [],
  };
  private teile: Uint8Array[] = [];
  private laenge = 0;

  /** Hängt Bytes (4-Byte-ausgerichtet) an und gibt den bufferView-Index zurück. */
  view(daten: Uint8Array, target?: number): number {
    const pad = (4 - (this.laenge % 4)) % 4;
    if (pad) {
      this.teile.push(new Uint8Array(pad));
      this.laenge += pad;
    }
    const bv: any = {
      buffer: 0,
      byteOffset: this.laenge,
      byteLength: daten.byteLength,
    };
    if (target !== undefined) bv.target = target;
    this.teile.push(daten);
    this.laenge += daten.byteLength;
    this.json.bufferViews.push(bv);
    return this.json.bufferViews.length - 1;
  }

  accessor(
    daten: Float32Array | Uint16Array | Uint8Array,
    typ: "SCALAR" | "VEC2" | "VEC3" | "VEC4" | "MAT4",
    opts: { target?: number; minMax?: boolean } = {},
  ): number {
    const komponenten = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[typ];
    const componentType =
      daten instanceof Float32Array
        ? FLOAT
        : daten instanceof Uint16Array
          ? UNSIGNED_SHORT
          : UNSIGNED_BYTE;
    const bytes = new Uint8Array(
      daten.buffer,
      daten.byteOffset,
      daten.byteLength,
    );
    const acc: any = {
      bufferView: this.view(bytes.slice(), opts.target),
      componentType,
      count: daten.length / komponenten,
      type: typ,
    };
    if (opts.minMax) {
      const min = new Array<number>(komponenten).fill(Infinity);
      const max = new Array<number>(komponenten).fill(-Infinity);
      for (let i = 0; i < daten.length; i++) {
        const k = i % komponenten;
        const w = daten[i] ?? 0;
        min[k] = Math.min(min[k] ?? Infinity, w);
        max[k] = Math.max(max[k] ?? -Infinity, w);
      }
      acc.min = min;
      acc.max = max;
    }
    this.json.accessors.push(acc);
    return this.json.accessors.length - 1;
  }

  glb(): Uint8Array {
    const bin = new Uint8Array(this.laenge);
    let o = 0;
    for (const t of this.teile) {
      bin.set(t, o);
      o += t.byteLength;
    }
    this.json.buffers[0].byteLength = bin.byteLength;
    return schreibeGlb(this.json, bin);
  }
}

export function schreibeGlb(json: unknown, bin: Uint8Array): Uint8Array {
  const jsonText = new TextEncoder().encode(JSON.stringify(json));
  const jsonLaenge = Math.ceil(jsonText.byteLength / 4) * 4;
  const binLaenge = Math.ceil(bin.byteLength / 4) * 4;
  const gesamt = 12 + 8 + jsonLaenge + 8 + binLaenge;
  const out = new Uint8Array(gesamt);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, GLB_MAGIC, true);
  dv.setUint32(4, 2, true);
  dv.setUint32(8, gesamt, true);
  dv.setUint32(12, jsonLaenge, true);
  dv.setUint32(16, CHUNK_JSON, true);
  out.fill(0x20, 20, 20 + jsonLaenge);
  out.set(jsonText, 20);
  const b = 20 + jsonLaenge;
  dv.setUint32(b, binLaenge, true);
  dv.setUint32(b + 4, CHUNK_BIN, true);
  out.set(bin, b + 8);
  return out;
}

export function liesGlb(bytes: Uint8Array): { json: any; bin: Uint8Array } {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (dv.getUint32(0, true) !== GLB_MAGIC) throw new Error("keine GLB-Datei");
  const jsonLaenge = dv.getUint32(12, true);
  const json = JSON.parse(
    new TextDecoder().decode(bytes.subarray(20, 20 + jsonLaenge)),
  );
  const b = 20 + jsonLaenge;
  const binLaenge = b < bytes.byteLength ? dv.getUint32(b, true) : 0;
  return { json, bin: bytes.subarray(b + 8, b + 8 + binLaenge) };
}

export interface GlbBefund {
  dreiecke: number;
  texturen: number;
  animationen: string[];
}

/** Zählt Dreiecke, Texturen und Animationen einer GLB-Datei. */
export function pruefeGlb(bytes: Uint8Array): GlbBefund {
  const { json } = liesGlb(bytes);
  let dreiecke = 0;
  for (const mesh of json.meshes ?? []) {
    for (const p of mesh.primitives ?? []) {
      const modus = p.mode ?? 4;
      if (modus !== 4) continue;
      const acc =
        p.indices !== undefined
          ? json.accessors[p.indices]
          : json.accessors[p.attributes.POSITION];
      dreiecke += Math.floor(acc.count / 3);
    }
  }
  return {
    dreiecke,
    texturen: (json.images ?? []).length,
    animationen: (json.animations ?? []).map((a: any) => String(a.name)),
  };
}

/** Unkomprimierte RGBA-Pixel als PNG (8 Bit, ohne Filter). */
export function pngAusRgba(
  breite: number,
  hoehe: number,
  rgba: Uint8Array,
): Uint8Array {
  const roh = new Uint8Array(hoehe * (breite * 4 + 1));
  for (let y = 0; y < hoehe; y++) {
    roh[y * (breite * 4 + 1)] = 0;
    roh.set(
      rgba.subarray(y * breite * 4, (y + 1) * breite * 4),
      y * (breite * 4 + 1) + 1,
    );
  }
  const chunk = (typ: string, daten: Uint8Array): Uint8Array => {
    const out = new Uint8Array(12 + daten.byteLength);
    const dv = new DataView(out.buffer);
    dv.setUint32(0, daten.byteLength);
    const typDaten = new TextEncoder().encode(typ);
    out.set(typDaten, 4);
    out.set(daten, 8);
    dv.setUint32(
      8 + daten.byteLength,
      crc32(out.subarray(4, 8 + daten.byteLength)),
    );
    return out;
  };
  const ihdr = new Uint8Array(13);
  const ih = new DataView(ihdr.buffer);
  ih.setUint32(0, breite);
  ih.setUint32(4, hoehe);
  ihdr[8] = 8; // Bit-Tiefe
  ihdr[9] = 6; // RGBA
  const teile = [
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", new Uint8Array(deflateSync(roh, { level: 9 }))),
    chunk("IEND", new Uint8Array(0)),
  ];
  const out = new Uint8Array(teile.reduce((s, t) => s + t.byteLength, 0));
  let o = 0;
  for (const t of teile) {
    out.set(t, o);
    o += t.byteLength;
  }
  return out;
}
