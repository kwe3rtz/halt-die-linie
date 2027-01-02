import { grabenflinteM97 } from "../data/neue-waffen";
// HL-38: rein optische Hülsen in Weltkoordinaten, ohne Einfluss auf die Sim.
import {
  Color3,
  MeshBuilder,
  StandardMaterial,
  type Scene,
  type Vector3,
} from "@babylonjs/core";
import { bauart } from "../data/waffen";
import { aabbFromBox, type Aabb, type LevelBox } from "../sim/collision";
import { add, dot, scale, sub, type Vec3 } from "../sim/math";
import { AUSWURF_M97_MS, AUSWURF_M98_MS } from "./waffenmodelle";

const SCHWERKRAFT = 9.81;
const RADIUS = 0.012;
const HALBE_LAENGE = 0.0325;
const MAX_HUELSEN = 20;
const LIEGEZEIT_S = 20;
const SCHRITT = 1 / 120;
const ABSTAND = 0.0001;
const ACHSEN = ["x", "y", "z"] as const;
const MIN = { x: "minX", y: "minY", z: "minZ" } as const;
const MAX = { x: "maxX", y: "maxY", z: "maxZ" } as const;
const NULLVEKTOR = { x: 0, y: 0, z: 0 };

/** Jede Hülse hat etwas anderen Schwung; die Bewegung der Waffe trägt sie mit. */
export function auswurfGeschwindigkeit(
  pistole: boolean,
  yaw: number,
  spieler: Vec3,
  zufall: () => number,
): Vec3 {
  const rechts = (pistole ? 1.65 : 1.3) * (0.65 + 0.7 * zufall());
  const vor = -0.5 + 1.4 * zufall();
  return {
    x: Math.cos(yaw) * rechts + Math.sin(yaw) * vor + spieler.x,
    y: (pistole ? 2 : 1) * (0.6 + 0.8 * zufall()) + spieler.y,
    z: -Math.sin(yaw) * rechts + Math.cos(yaw) * vor + spieler.z,
  };
}

interface Kontakt {
  t: number;
  normale: Vec3;
}

/** Kontinuierlicher Test gegen alle sechs Flächen der erweiterten Boxen.
 * Die konservative Hülle verhindert auch bei schneller Bewegung Tunneln. */
function kontakt(
  start: Vec3,
  weg: Vec3,
  radius: Vec3,
  boxen: readonly Aabb[],
): Kontakt | null {
  let bester: Kontakt | null = null;
  let fruehestens = 1;
  for (const box of boxen) {
    let ein = -Infinity;
    let aus = fruehestens;
    let normale = NULLVEKTOR;
    for (const achse of ACHSEN) {
      const min = box[MIN[achse]] - radius[achse];
      const max = box[MAX[achse]] + radius[achse];
      const p = start[achse];
      const v = weg[achse];
      if (Math.abs(v) < 1e-10) {
        if (p <= min || p >= max) {
          aus = -Infinity;
          break;
        }
        continue;
      }
      const t1 = (min - p) / v;
      const t2 = (max - p) / v;
      const t = Math.min(t1, t2);
      if (t > ein) {
        ein = t;
        normale = { x: 0, y: 0, z: 0, [achse]: -Math.sign(v) };
      }
      aus = Math.min(aus, Math.max(t1, t2));
      if (ein > aus) break;
    }
    if (
      ein >= -1e-8 &&
      ein <= aus &&
      ein <= fruehestens &&
      normale !== NULLVEKTOR
    ) {
      fruehestens = Math.max(0, ein);
      bester = { t: fruehestens, normale };
    }
  }
  return bester;
}

interface Koerper {
  pos: Vec3;
  geschw: Vec3;
  radius: number;
  bodenRadius: number;
  bodenSeit: number;
  /** Letzter tatsächlicher Bodenkontakt, für die optische Ruheposition. */
  bodenKontakt?: Vec3;
  seit: number;
  ruht: boolean;
  yaw: number;
  roll: number;
  drehung: number;
  trudeln: number;
  // Nur Quader im Umkreis prüfen. Die ganze Karte nur bei Ortswechsel filtern.
  nah: readonly Aabb[];
  nahOrt: Vec3;
}

function huelle(h: Koerper): Vec3 {
  return {
    x: h.radius,
    y: Number.isFinite(h.bodenSeit) ? h.bodenRadius : h.radius,
    z: h.radius,
  };
}

function naheBoxen(ort: Vec3, boxen: readonly Aabb[]): readonly Aabb[] {
  return boxen.filter(
    (b) =>
      b.minX <= ort.x + 2 &&
      b.maxX >= ort.x - 2 &&
      b.minZ <= ort.z + 2 &&
      b.maxZ >= ort.z - 2,
  );
}

function aktualisiereUmkreis(h: Koerper, boxen: readonly Aabb[]) {
  if (
    Math.abs(h.pos.x - h.nahOrt.x) > 1 ||
    Math.abs(h.pos.z - h.nahOrt.z) > 1
  ) {
    h.nah = naheBoxen(h.pos, boxen);
    h.nahOrt = h.pos;
  }
}

/** Falls eine Ecke schon den Auswurf überlappt, auf die nächste freie Seite
 * setzen. Der zusätzliche Kamerastrahl verhindert den Start hinter einer Wand. */
function ausBoxen(ort: Vec3, radius: Vec3, boxen: readonly Aabb[]): Vec3 {
  let p = { x: ort.x, y: ort.y, z: ort.z };
  for (let runde = 0; runde < 6; runde++) {
    let verschiebung = Infinity;
    let richtung = NULLVEKTOR;
    for (const b of boxen) {
      if (
        !ACHSEN.every(
          (a) => p[a] > b[MIN[a]] - radius[a] && p[a] < b[MAX[a]] + radius[a],
        )
      )
        continue;
      for (const a of ACHSEN) {
        for (const rand of [
          b[MIN[a]] - radius[a] - ABSTAND,
          b[MAX[a]] + radius[a] + ABSTAND,
        ]) {
          const d = rand - p[a];
          if (Math.abs(d) < verschiebung) {
            verschiebung = Math.abs(d);
            richtung = { x: 0, y: 0, z: 0, [a]: d };
          }
        }
      }
    }
    if (!Number.isFinite(verschiebung)) break;
    p = add(p, richtung);
  }
  return p;
}

function physikSchritt(
  h: Koerper,
  dt: number,
  zeit: number,
  boxen: readonly Aabb[],
) {
  if (h.ruht) return;
  aktualisiereUmkreis(h, boxen);
  h.geschw.y -= SCHWERKRAFT * dt;
  h.yaw += h.drehung * dt;
  if (!Number.isFinite(h.bodenSeit)) h.roll += h.trudeln * dt;
  let rest = dt;
  for (let stoss = 0; stoss < 4 && rest > 1e-6; stoss++) {
    const weg = scale(h.geschw, rest);
    const k = kontakt(h.pos, weg, huelle(h), h.nah);
    if (!k) {
      h.pos = add(h.pos, weg);
      break;
    }
    h.pos = add(add(h.pos, scale(weg, k.t)), scale(k.normale, ABSTAND));
    rest *= 1 - k.t;
    const vn = dot(h.geschw, k.normale);
    // Boden bremst tangential stärker; die Hülse springt, rutscht und rollt aus.
    const boden = k.normale.y > 0;
    const tangente = sub(h.geschw, scale(k.normale, vn));
    h.geschw = add(
      scale(tangente, boden ? 0.68 : 0.82),
      scale(k.normale, -vn * (boden ? 0.32 : 0.48)),
    );
    h.drehung *= boden ? 0.72 : -0.8;
    if (boden) {
      if (!Number.isFinite(h.bodenSeit)) h.bodenSeit = zeit;
      h.roll = Math.PI / 2;
      // Nach dem ersten Kontakt ist die Hülle flach. Der nächste Kontakt
      // liefert die tatsächliche Höhe eines liegenden Körpers.
      h.bodenKontakt = { ...h.pos };
      if (Math.abs(vn) < 0.22 && Math.hypot(h.geschw.x, h.geschw.z) < 0.08) {
        h.ruht = true;
        h.geschw = { ...NULLVEKTOR };
        break;
      }
    }
  }
}

/** Die liegende Hülse belegt konservativ ihren ganzen halben Längs-Radius.
 * Auch ruhende Hülsen werden von später aufprallenden verschoben. */
function trenne(a: Koerper, b: Koerper) {
  if (a.ruht && b.ruht) return;
  if (Math.abs(a.pos.y - b.pos.y) >= huelle(a).y + huelle(b).y) return;
  const dx = b.pos.x - a.pos.x;
  const dz = b.pos.z - a.pos.z;
  const dist = Math.hypot(dx, dz);
  const fehlend = a.radius + b.radius - dist;
  if (fehlend <= 0) return;
  const n =
    dist > 1e-7 ? { x: dx / dist, y: 0, z: dz / dist } : { x: 1, y: 0, z: 0 };
  // Keine Hülse durch die Wand schieben, auch wenn sie dort eingeklemmt ist.
  function verschiebe(h: Koerper, weg: Vec3) {
    const k = kontakt(h.pos, weg, huelle(h), h.nah);
    const anteil = k ? Math.max(0, k.t - 0.001) : 1;
    h.pos = add(h.pos, scale(weg, anteil));
    return anteil;
  }
  const anteil = verschiebe(a, scale(n, -fehlend / 2));
  const zweit = verschiebe(b, scale(n, fehlend * (1 - anteil / 2)));
  if (zweit < 1)
    verschiebe(a, scale(n, -fehlend * (1 - anteil / 2) * (1 - zweit)));
  const relativ = dot(sub(b.geschw, a.geschw), n);
  if (relativ < -0.01) {
    const impuls = scale(n, -relativ * 0.65);
    a.geschw = sub(a.geschw, impuls);
    b.geschw = add(b.geschw, impuls);
    a.ruht = b.ruht = false;
  }
}

/**
 * HL-45: dieselben kleinen Kollisionsschritte wie bei den Hülsen.
 * Der liegende Abwurf hat eine eigene Dicke; Flug und Abprallen bleiben gleich.
 */
export function erzeugeAbwurfPhysik(boxen: readonly LevelBox[]) {
  const boxKollider = boxen.filter((b) => !b.unsichtbar).map(aabbFromBox);
  const koerper = (
    ort: Vec3,
    geschw: Vec3,
    radius: number,
    bodenRadius: number,
    yaw: number,
    zufall: () => number,
    kamera: Vec3,
    fussY: number,
  ) => {
    const welt = boxKollider.length
      ? boxKollider
      : [
          {
            minX: -Infinity,
            maxX: Infinity,
            minZ: -Infinity,
            maxZ: Infinity,
            minY: fussY - 1,
            maxY: fussY,
          },
        ];
    const r = { x: radius, y: radius, z: radius };
    const nah = naheBoxen(ort, welt);
    const weg = sub(ort, kamera);
    const k = kontakt(kamera, weg, r, nah);
    const pos = ausBoxen(
      k ? add(add(kamera, scale(weg, k.t)), scale(k.normale, ABSTAND)) : ort,
      r,
      nah,
    );
    const h: Koerper = {
      pos,
      geschw: { ...geschw },
      radius,
      bodenRadius,
      seit: 0,
      bodenSeit: Infinity,
      ruht: false,
      yaw,
      roll: 0,
      drehung: (zufall() - 0.5) * 12,
      trudeln: 5 + zufall() * 7,
      nah,
      nahOrt: { ...pos },
    };
    return {
      h,
      schritt(zeit: number) {
        physikSchritt(h, SCHRITT, zeit, welt);
      },
    };
  };
  return { koerper, schrittMs: SCHRITT * 1000, schwerkraft: SCHWERKRAFT };
}

export function erzeugeHuelsen(
  scene: Scene,
  boxen: readonly LevelBox[],
  zufall = Math.random,
) {
  const pappe = new StandardMaterial("M97-Hülsenpapier", scene);
  pappe.diffuseColor = Color3.FromHexString("#A74229");
  pappe.emissiveColor = pappe.diffuseColor.scale(0.28);
  const messing = new StandardMaterial("Hülsenmessing", scene);
  messing.diffuseColor = Color3.FromHexString("#B28946");
  messing.specularColor = new Color3(0.35, 0.32, 0.22);
  messing.emissiveColor = messing.diffuseColor.scale(0.22);
  const kollider = boxen.filter((b) => !b.unsichtbar).map(aabbFromBox);
  const vorrat = Array.from({ length: MAX_HUELSEN }, (_, i) => {
    const mesh = MeshBuilder.CreateCylinder(
      `Hülse_${i}`,
      { diameter: 2 * RADIUS, height: HALBE_LAENGE * 2, tessellation: 8 },
      scene,
    );
    mesh.material = messing;
    mesh.isPickable = false;
    mesh.setEnabled(false);
    return { mesh, koerper: null as Koerper | null };
  });
  let naechste = 0;
  let ausstehend: { waffe: string; zeit: number }[] = [];
  let letzteZeit: number | null = null;
  let restzeit = 0;
  return {
    schuss(waffe: string, now: number) {
      // Der Revolver (HL-71) wirft beim Schuss nichts aus.
      const art = bauart(waffe);
      if (
        waffe === grabenflinteM97.id ||
        art === "gewehr" ||
        art === "pistole"
      ) {
        ausstehend.push({
          waffe,
          zeit:
            now +
            (waffe === grabenflinteM97.id
              ? AUSWURF_M97_MS
              : art === "gewehr"
                ? AUSWURF_M98_MS
                : 0),
        });
      }
    },
    aktualisieren(
      now: number,
      waffe: string | null,
      punkt: () => Vector3 | null,
      yaw: number,
      fussY: number,
      spielerGeschw: Vec3 = NULLVEKTOR,
      kamera?: Vec3,
    ) {
      const aktiv = vorrat.flatMap((h) => (h.koerper ? [h.koerper] : []));
      const alt = letzteZeit ?? now;
      // Auch bei langen Frames kleine Kollisionsschritte; nach einer Pause
      // höchstens drei Sekunden Physik nachholen, die Liegezeit läuft weiter.
      restzeit += Math.min(3, Math.max(0, (now - alt) / 1000));
      letzteZeit = now;
      let zeit = alt;
      const welt = kollider.length
        ? kollider
        : [
            {
              minX: -Infinity,
              maxX: Infinity,
              minZ: -Infinity,
              maxZ: Infinity,
              minY: fussY - 1,
              maxY: fussY,
            },
          ];
      while (restzeit >= SCHRITT && aktiv.some((h) => !h.ruht)) {
        zeit += SCHRITT * 1000;
        restzeit -= SCHRITT;
        for (const h of aktiv) physikSchritt(h, SCHRITT, zeit, welt);
        for (let i = 0; i < aktiv.length; i++) {
          for (let j = i + 1; j < aktiv.length; j++)
            trenne(aktiv[i]!, aktiv[j]!);
        }
      }
      restzeit %= SCHRITT;
      for (const h of vorrat) {
        if (!h.koerper) continue;
        const k = h.koerper;
        if (
          now >= k.bodenSeit + LIEGEZEIT_S * 1000 ||
          now - k.seit > 26000 ||
          k.pos.y < fussY - 20
        ) {
          h.koerper = null;
          h.mesh.setEnabled(false);
        } else {
          h.mesh.position.set(k.pos.x, k.pos.y, k.pos.z);
          h.mesh.rotation.set(0, k.yaw, k.roll);
        }
      }
      ausstehend = ausstehend.filter((a) => {
        if (a.waffe !== waffe) return false;
        if (a.zeit > now) return true;
        const start = punkt();
        if (!start) return false;
        const h = vorrat[naechste]!;
        naechste = (naechste + 1) % MAX_HUELSEN;
        const pistole = bauart(a.waffe) === "pistole";
        const radius = Math.hypot(HALBE_LAENGE * (pistole ? 0.6 : 1), RADIUS);
        const r = { x: radius, y: radius, z: radius };
        const nah = naheBoxen(start, welt);
        let pos: Vec3 = { x: start.x, y: start.y, z: start.z };
        if (kamera) {
          const weg = sub(pos, kamera);
          const k = kontakt(kamera, weg, r, nah);
          if (k)
            pos = add(add(kamera, scale(weg, k.t)), scale(k.normale, ABSTAND));
        }
        pos = ausBoxen(pos, r, nah);
        const geschw = auswurfGeschwindigkeit(
          pistole,
          yaw,
          spielerGeschw,
          zufall,
        );
        const koerper: Koerper = {
          pos,
          geschw,
          radius,
          bodenRadius: RADIUS,
          seit: now,
          bodenSeit: Infinity,
          ruht: false,
          yaw: yaw + zufall() * Math.PI * 2,
          roll: zufall() * Math.PI,
          drehung: (zufall() - 0.5) * 18,
          trudeln: 7 + zufall() * 12,
          nah,
          nahOrt: { ...pos },
        };
        h.koerper = koerper;
        h.mesh.material = a.waffe === grabenflinteM97.id ? pappe : messing;
        h.mesh.scaling.y = pistole ? 0.6 : 1;
        h.mesh.position.set(pos.x, pos.y, pos.z);
        h.mesh.rotation.set(0, koerper.yaw, koerper.roll);
        h.mesh.setEnabled(true);
        return false;
      });
    },
    zuruecksetzen() {
      ausstehend = [];
      naechste = 0;
      letzteZeit = null;
      restzeit = 0;
      for (const h of vorrat) {
        h.koerper = null;
        h.mesh.setEnabled(false);
      }
    },
    dispose() {
      for (const h of vorrat) h.mesh.dispose();
      pappe.dispose();
      messing.dispose();
    },
  };
}
