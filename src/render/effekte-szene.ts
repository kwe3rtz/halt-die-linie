// Treffer-Effekte in der Szene (HL-03): Schuss-Effekt (Mündungsblitz, Tracer,
// Mündungslicht, Kamerastoß je Waffe) und Kopftreffer-Splitter. Die Zeitverläufe kommen
// aus `effekte.ts` (rein, getestet); hier nur das Babylon-Gerüst.
import {
  Color3,
  type LinesMesh,
  type Mesh,
  MeshBuilder,
  PointLight,
  type Scene,
  StandardMaterial,
  Vector3,
} from "@babylonjs/core";
import type { SimEreignis } from "../sim";
import type { Vec3 } from "../sim/math";
import {
  type AktiverStoss,
  erzeugeStoss,
  KLETTERN_RUHE,
  type KletterZustand,
  kletternNachSchuss,
  kletterVersatz,
  rueckstossFuer,
  summiereStoesse,
  MUENDUNGSLICHT_FARBE,
  MUENDUNGSLICHT_INTENSITAET,
  MUENDUNGSLICHT_REICHWEITE,
  muendungFuer,
  muendungslicht,
  SPLITTER_ANZAHL,
  SPLITTER_MS,
} from "./effekte";

type Schuss = Extract<SimEreignis, { art: "schuss" }>;

/** Sichtdauer von Mündungsblitz und Tracer nach dem letzten Schuss. */
const BLITZ_MS = 50;
/**
 * Abstand des Tracer-Starts / Mündungsblitzes vom Augpunkt entlang des Strahls.
 * Groß genug, dass die Linie nie an der Near-Plane (minZ 0.1) beschnitten wird —
 * genau der Bug „heller Strich quer über den Bildschirm".
 */
const MUZZLE_ABSTAND = 0.6;
/** Höchstens so viele Kamerastöße laufen gleichzeitig (HL-04). */
const MAX_STOESSE = 12;

export interface SchussEffekt {
  /** Startet den Effekt neu (jeder `schuss` der Frame-Liste). */
  ausloesen(schuss: Schuss, now: number): void;
  /** Blitz, Tracer und Licht für den aktuellen Frame; nach dem Kamera-Update. */
  aktualisieren(now: number): void;
  /**
   * Kamerastoß für den aktuellen Frame in rad: `pitch` nach oben, `yaw`
   * seitlich. Summe aller laufenden Stöße plus Kletter-Rest; Werte je Waffe aus den Daten
   * (`gefuehl.rueckstoss`), Höhe und Seite streuen je Schuss (HL-04).
   */
  stoss(now: number): { pitch: number; yaw: number };
  dispose(): void;
}

export function erzeugeSchussEffekt(
  scene: Scene,
  gruppeBlitz: number,
): SchussEffekt {
  // Mündungsblitz: kurzlebiger Welt-Quader auf dem Schuss-Strahl, vor der
  // Kamera platziert (keine Viewmodel-/Kamera-Kind-Geometrie — die war die
  // Fehlerquelle). Liegt wie das Viewmodel über der Welt — sonst steckt der
  // Blitz beim Schuss aus nächster Nähe in der Wand, in die man feuert.
  const blitzMat = new StandardMaterial("muzzle", scene);
  blitzMat.emissiveColor = new Color3(1, 0.86, 0.5);
  blitzMat.disableLighting = true;
  const blitz = MeshBuilder.CreateBox("muzzleFlash", { size: 0.09 }, scene);
  blitz.material = blitzMat;
  blitz.isPickable = false;
  blitz.isVisible = false;
  blitz.renderingGroupId = gruppeBlitz;

  // Mündungslicht: warm, ~12 m, linearer Abfall (FALLOFF_STANDARD) — hellt
  // die Umgebung kurz auf, ohne nahe Wände auszubrennen (die quadratische
  // glTF-Dämpfung der Laternen würde bei 0,5 m Wandabstand überstrahlen).
  // Bleibt dauerhaft eingeschaltet (Intensität 0 in Ruhe): An/Aus je Schuss
  // würde jedes Material neu durchrechnen lassen. Kein Schattenwurf.
  const licht = new PointLight("muendungslicht", Vector3.Zero(), scene);
  licht.diffuse = new Color3(...MUENDUNGSLICHT_FARBE);
  licht.specular = Color3.Black();
  licht.range = MUENDUNGSLICHT_REICHWEITE;
  licht.falloffType = PointLight.FALLOFF_STANDARD;
  licht.shadowEnabled = false;
  licht.intensity = 0;

  let tracer: LinesMesh | null = null;
  let letzterSchuss = -Infinity;
  // Mündungslicht je Waffe (HL-12): die P08 blitzt kleiner.
  let muendung = 1;
  let stoesse: AktiverStoss[] = [];
  let klettern: KletterZustand = KLETTERN_RUHE;

  const tracerWeg = (): void => {
    tracer?.dispose();
    tracer = null;
  };

  return {
    ausloesen(schuss, now) {
      letzterSchuss = now;
      muendung = muendungFuer(schuss.waffe);
      licht.range = MUENDUNGSLICHT_REICHWEITE * muendung;
      blitz.scaling.setAll(schuss.schrote ? muendung : 1);
      // Je Schuss ein eigener Stoß aus den Werten der Waffe; Zufall nur im
      // Client (Darstellung), die Sim bleibt deterministisch.
      const gefuehl = rueckstossFuer(schuss.waffe);
      stoesse.push(erzeugeStoss(gefuehl, now, Math.random(), Math.random()));
      // Langsamer Rest-Versatz: Dauerfeuer klettert spürbar.
      klettern = kletternNachSchuss(klettern, gefuehl, now, Math.random());
      if (stoesse.length > MAX_STOESSE) {
        stoesse.splice(0, stoesse.length - MAX_STOESSE);
      }
      // Alles aus den Sim-Werten (`pos` = Augpunkt, `richtung` = Hitscan-
      // Richtung, `nach` = Trefferpunkt/Reichweitenende) — keine eigene Herkunft.
      const von = new Vector3(schuss.pos.x, schuss.pos.y, schuss.pos.z);
      const dir = new Vector3(
        schuss.richtung.x,
        schuss.richtung.y,
        schuss.richtung.z,
      );
      const nach = new Vector3(schuss.nach.x, schuss.nach.y, schuss.nach.z);
      const gesamt = Vector3.Distance(von, nach);
      // Tracer beginnt ein Stück vor dem Auge (nie an der Near-Plane), endet
      // exakt am Trefferpunkt. Das Licht sitzt am Mündungspunkt, aber nie
      // hinter der getroffenen Wand.
      const startAbstand = Math.min(MUZZLE_ABSTAND, gesamt * 0.5);
      const start = von.add(dir.scale(startAbstand));

      blitz.position.copyFrom(von.add(dir.scale(MUZZLE_ABSTAND)));
      blitz.isVisible = gesamt > MUZZLE_ABSTAND * 0.5;
      licht.position.copyFrom(start);

      tracerWeg();
      if (gesamt > 0.2) {
        // Ein gemeinsamer Blitz, je Schrot nur die Strecke bis zum Sim-Treffer.
        const enden = schuss.schrote?.length ? schuss.schrote : [nach];
        tracer = MeshBuilder.CreateLineSystem(
          "tracer",
          { lines: enden.map((p) => [start, new Vector3(p.x, p.y, p.z)]) },
          scene,
        );
        tracer.alpha = schuss.schrote?.length ? 0.32 : 1;
        tracer.color = new Color3(1, 0.9, 0.65);
        tracer.isPickable = false;
      }
    },
    aktualisieren(now) {
      const alter = now - letzterSchuss;
      licht.intensity =
        MUENDUNGSLICHT_INTENSITAET * muendung * muendungslicht(alter);
      if (alter > BLITZ_MS) {
        blitz.isVisible = false;
        tracerWeg();
      }
    },
    stoss(now) {
      // Abgelaufene Stöße fallen raus.
      stoesse = stoesse.filter((s) => now - s.start < s.dauerMs);
      const kick = summiereStoesse(stoesse, now);
      const rest = kletterVersatz(klettern, now);
      return { pitch: kick.pitch + rest.pitch, yaw: kick.yaw + rest.yaw };
    },
    dispose() {
      tracerWeg();
      licht.dispose();
      blitz.dispose();
      blitzMat.dispose();
    },
  };
}

export interface KopfSplitter {
  /** Kleiner Splitterstoß am Trefferpunkt, grob in Schussrichtung. */
  ausloesen(pos: Vec3, richtung: Vec3, now: number): void;
  aktualisieren(now: number): void;
  dispose(): void;
}

/** Gleichzeitig sichtbare Kopftreffer-Stöße; ältere werden überschrieben. */
const SPLITTER_STOESSE = 4;
const SPLITTER_GROESSE = 0.05;
const SPLITTER_SCHWERE = 9.81;

interface Splitter {
  mesh: Mesh;
  start: Vector3;
  geschw: Vector3;
}

/**
 * Kopftreffer-Splitter: ein fester Vorrat kleiner dunkelroter Quader (kein
 * Anlegen je Treffer), je Stoß `SPLITTER_ANZAHL` Stück für `SPLITTER_MS`.
 * Bahn geschlossen berechnet (Start + v·t + ½g·t²), schrumpfen zum Ende hin.
 */
export function erzeugeKopfSplitter(scene: Scene): KopfSplitter {
  const mat = new StandardMaterial("kopfSplitter", scene);
  mat.diffuseColor = new Color3(0.35, 0.02, 0.02);
  // Eigenleuchten, damit die Splitter nachts nicht im Dunkel verschwinden.
  mat.emissiveColor = new Color3(0.28, 0.02, 0.02);
  mat.specularColor = Color3.Black();

  const stoesse: { splitter: Splitter[]; seit: number }[] = [];
  for (let s = 0; s < SPLITTER_STOESSE; s++) {
    const splitter: Splitter[] = [];
    for (let i = 0; i < SPLITTER_ANZAHL; i++) {
      const mesh = MeshBuilder.CreateBox(
        `kopfSplitter_${s}_${i}`,
        { size: SPLITTER_GROESSE },
        scene,
      );
      mesh.material = mat;
      mesh.isPickable = false;
      mesh.setEnabled(false);
      splitter.push({ mesh, start: Vector3.Zero(), geschw: Vector3.Zero() });
    }
    stoesse.push({ splitter, seit: -Infinity });
  }
  let naechster = 0;

  // Render-Schicht: Zufall nur fürs Aussehen, die Sim bleibt unberührt.
  const streu = (breite: number): number => (Math.random() * 2 - 1) * breite;

  return {
    ausloesen(pos, richtung, now) {
      const stoss = stoesse[naechster]!;
      naechster = (naechster + 1) % stoesse.length;
      stoss.seit = now;
      for (const s of stoss.splitter) {
        s.start.set(pos.x, pos.y, pos.z);
        s.geschw.set(
          richtung.x * 1.6 + streu(1.1),
          1.4 + streu(0.9),
          richtung.z * 1.6 + streu(1.1),
        );
        s.mesh.position.copyFrom(s.start);
        s.mesh.rotation.set(streu(Math.PI), streu(Math.PI), 0);
        s.mesh.scaling.setAll(1);
        s.mesh.setEnabled(true);
      }
    },
    aktualisieren(now) {
      for (const stoss of stoesse) {
        const alter = now - stoss.seit;
        const aktiv = alter >= 0 && alter < SPLITTER_MS;
        const t = alter / 1000;
        for (const s of stoss.splitter) {
          if (!aktiv) {
            if (s.mesh.isEnabled()) s.mesh.setEnabled(false);
            continue;
          }
          s.mesh.position.set(
            s.start.x + s.geschw.x * t,
            s.start.y + s.geschw.y * t - 0.5 * SPLITTER_SCHWERE * t * t,
            s.start.z + s.geschw.z * t,
          );
          s.mesh.scaling.setAll(1 - 0.7 * (alter / SPLITTER_MS));
        }
      }
    },
    dispose() {
      for (const stoss of stoesse) {
        for (const s of stoss.splitter) s.mesh.dispose();
      }
      mat.dispose();
    },
  };
}
