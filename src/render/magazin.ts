import { grabenflinteM97 } from "../data/neue-waffen";
// HL-45: Die Sim besitzt jedes Magazin und die Aufhebe-Position. Neu
// angelegte Einträge fliegen optisch und behalten den tatsächlichen Landepunkt.
import {
  Color3,
  StandardMaterial,
  type Mesh,
  type Scene,
} from "@babylonjs/core";
import { bauart } from "../data/waffen";
import type { SimState } from "../sim";
import type { LevelBox } from "../sim/collision";
import { sub, type Vec3 } from "../sim/math";
import { erzeugeAbwurfPhysik } from "./huelsen";
import { Bau } from "./gegenstandsformen";
import { liegendesMagazin } from "./gegenstandsmodelle";

type Magazin = SimState["magazine"][number];
type Abwurf = ReturnType<ReturnType<typeof erzeugeAbwurfPhysik>["koerper"]>;

/** Wie bei HL-38 höchstens 20 aktive Flugkörper. Liegeobjekte verwaltet die Sim. */
export const MAX_FLIEGENDE_MAGAZINE = 20;
const MAX_FLUG_MS = 2200;
const EPS = 0.0002;

type Form = { width: number; height: number; depth: number };
function form(waffe: string): Form {
  if (waffe === grabenflinteM97.id)
    return { width: 0.032, height: 0.032, depth: 0.072 };
  if (bauart(waffe) === "gewehr")
    return { width: 0.038, height: 0.102, depth: 0.008 };
  if (bauart(waffe) === "pistole")
    return { width: 0.055, height: 0.145, depth: 0.059 };
  // Nur Gewehre mit Ladestreifen und die P08 sind Teil von HL-45; andere behalten das alte Aussehen.
  return { width: 0.12, height: 0.05, depth: 0.22 };
}
type Flug = {
  physik: Abwurf;
  zeit: number;
};
type Bild = { mesh: Mesh; ziel: Vec3; ruheRoll: number; flug: Flug | null };

export function erzeugeMagazine(
  scene: Scene,
  boxen: readonly LevelBox[],
  zufall = Math.random,
) {
  const mat = new StandardMaterial("magazin", scene);
  // HL-66: Die Farbe steckt in der Form. Volles fällt durch etwas
  // Eigenhelligkeit auf, Leeres bleibt stumpf.
  mat.diffuseColor = new Color3(0.86, 0.85, 0.83);
  mat.emissiveColor = new Color3(0.42, 0.39, 0.32);
  mat.specularColor = new Color3(0.26, 0.26, 0.26);
  const leer = new StandardMaterial("magazinLeer", scene);
  leer.diffuseColor = new Color3(0.6, 0.6, 0.6);
  leer.emissiveColor = new Color3(0.05, 0.05, 0.05);
  leer.specularColor = new Color3(0.16, 0.16, 0.16);
  const physik = erzeugeAbwurfPhysik(boxen);
  const bilder = new Map<number, Bild>();
  const fliegende = new Set<Bild>();
  let letzteZeit: number | null = null;
  let restMs = 0;

  function legeHin(bild: Bild, pos = bild.ziel) {
    const { mesh } = bild;
    mesh.position.set(pos.x, pos.y, pos.z);
    mesh.rotation.z = bild.ruheRoll;
    bild.flug = null;
    fliegende.delete(bild);
  }

  function neuesBild(m: Magazin) {
    const f = form(m.waffe);
    const b = new Bau();
    liegendesMagazin(b, m.waffe, m.kugeln);
    const mesh = b.meshes(`magazin_${m.id}`, scene)[0]!.mesh;
    mesh.material = m.kugeln > 0 ? mat : leer;
    mesh.isPickable = false;
    mesh.renderingGroupId = 0;
    const bewegt = m.waffe === grabenflinteM97.id || bauart(m.waffe) !== null;
    const bild: Bild = {
      mesh,
      ziel: {
        x: m.pos.x,
        y: m.pos.y + (bewegt ? f.width / 2 + EPS : 0.03),
        z: m.pos.z,
      },
      ruheRoll: bewegt ? Math.PI / 2 : 0,
      flug: null,
    };
    bilder.set(m.id, bild);
    legeHin(bild);
    return bild;
  }

  function wirf(
    bild: Bild,
    m: Magazin,
    start: Vec3,
    yaw: number,
    spieler: Vec3,
    kamera: Vec3,
  ) {
    if (fliegende.size >= MAX_FLIEGENDE_MAGAZINE) return;
    const f = form(m.waffe);
    const m98 = bauart(m.waffe) === "gewehr";
    // Das P08-Magazin fällt unter dem Griff, der Streifen springt aufwärts/rechts.
    // Die horizontale Geschwindigkeit zielt grob auf den Sim-Liegepunkt.
    const vy = (m98 ? 1.65 : -0.85) + spieler.y * 0.25;
    const hoehe = Math.max(0, start.y - bild.ziel.y);
    const g = physik.schwerkraft;
    const dauer = Math.max(0.18, (vy + Math.sqrt(vy * vy + 2 * g * hoehe)) / g);
    const zielWeg = sub(bild.ziel, start);
    const rechtsX = Math.cos(yaw);
    const rechtsZ = -Math.sin(yaw);
    // Links oder rechts auswerfen, abhängig vom leicht versetzten Sim-Punkt.
    // So bleibt der seitliche Sprung sichtbar und in der Aufhebe-Nähe.
    const seite = zielWeg.x * rechtsX + zielWeg.z * rechtsZ < 0 ? -1 : 1;
    const quer = (m98 ? 0.35 : 0.12) * (0.8 + zufall() * 0.4) * seite;
    const geschw = {
      x: (zielWeg.x * 0.8) / dauer + rechtsX * quer + spieler.x * 0.15,
      y: vy,
      z: (zielWeg.z * 0.8) / dauer + rechtsZ * quer + spieler.z * 0.15,
    };
    if (m98) {
      const querTempo = (rechtsX * geschw.x + rechtsZ * geschw.z) * seite;
      const zusatz = Math.max(0, 0.25 - querTempo) * seite;
      geschw.x += rechtsX * zusatz;
      geschw.z += rechtsZ * zusatz;
    }
    const stoss = physik.koerper(
      start,
      geschw,
      Math.hypot(f.width, f.height, f.depth) / 2,
      f.width / 2,
      yaw,
      zufall,
      kamera,
      m.pos.y,
    );
    bild.flug = { physik: stoss, zeit: 0 };
    fliegende.add(bild);
    const { pos, roll } = stoss.h;
    bild.mesh.position.set(pos.x, pos.y, pos.z);
    bild.mesh.rotation.set(0, yaw, roll);
  }

  function schritt(bild: Bild) {
    const flug = bild.flug!;
    flug.zeit += physik.schrittMs;
    const { h } = flug.physik;
    const { mesh } = bild;
    flug.physik.schritt(flug.zeit);
    mesh.position.set(h.pos.x, h.pos.y, h.pos.z);
    mesh.rotation.set(0, h.yaw, h.roll);
    // Kein Ausrollen zum Sim-Punkt: das Mesh bleibt exakt an seinem letzten
    // Kontakt stehen, auch wenn der Spieler weiterläuft oder sich umdreht.
    if (h.ruht) legeHin(bild, h.pos);
    else if (flug.zeit >= MAX_FLUG_MS) {
      // Sicherheitsgrenze für ungewöhnliche Geometrie: bevorzugt den letzten
      // tatsächlich erreichten Boden; nur ohne jeden Boden den Sim-Punkt.
      legeHin(bild, h.bodenKontakt ?? bild.ziel);
    }
  }

  function entferne(bild: Bild) {
    fliegende.delete(bild);
    bild.mesh.dispose();
  }

  function gleicheBestandAb(magazine: readonly Magazin[]) {
    // Aufgehobene Magazine auch mitten im Flug ausblenden.
    const da = new Set(magazine.map((m) => m.id));
    for (const [id, bild] of bilder) {
      if (!da.has(id)) {
        entferne(bild);
        bilder.delete(id);
      }
    }
  }

  function sync(
    magazine: readonly Magazin[],
    now: number,
    punkt: (waffe: string) => Vec3 | null,
    yaw: number,
    spieler: Vec3,
    kamera: Vec3,
  ) {
    gleicheBestandAb(magazine);
    restMs += Math.min(3000, Math.max(0, now - (letzteZeit ?? now)));
    letzteZeit = now;
    while (restMs >= physik.schrittMs && fliegende.size) {
      restMs -= physik.schrittMs;
      for (const bild of fliegende) schritt(bild);
    }
    restMs %= physik.schrittMs;
    // Abwurf-IDs kommen von der Sim erst mit Abschluss des Nachladeblocks,
    // also automatisch passend zu Waffenzeit, Ladedrill und Abbruch.
    for (const m of magazine) {
      if (bilder.has(m.id)) continue;
      const bild = neuesBild(m);
      if (bauart(m.waffe) === null && m.waffe !== grabenflinteM97.id) continue;
      const start = punkt(m.waffe);
      if (start) wirf(bild, m, start, yaw, spieler, kamera);
    }
  }

  function leeren() {
    for (const bild of bilder.values()) entferne(bild);
    bilder.clear();
    letzteZeit = null;
    restMs = 0;
  }
  return {
    sync,
    flugAnzahl: () => fliegende.size,
    springen(magazine: readonly Magazin[]) {
      // Ein Sprung in der Kameraführung versetzt keine bereits vorhandenen
      // Magazine. Neue/alte Sim-IDs abgleichen, laufende Flüge fortsetzen.
      gleicheBestandAb(magazine);
      letzteZeit = null;
      restMs = 0;
      for (const m of magazine) if (!bilder.has(m.id)) neuesBild(m);
    },
    dispose() {
      leeren();
      mat.dispose();
      leer.dispose();
    },
  };
}
