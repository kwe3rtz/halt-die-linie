// Babylon-Renderer: liest den Sim-State und zeichnet. Keine Spiellogik.
// Die Kamera folgt strikt der (interpolierten) Spielerposition aus der Sim —
// kein `attachControl`, keine Babylon-eigene Steuerung.
import {
  Color3,
  Color4,
  DirectionalLight,
  DynamicTexture,
  Engine,
  HemisphericLight,
  Mesh,
  MeshBuilder,
  PointLight,
  Scene,
  StandardMaterial,
  TransformNode,
  Vector3,
  VertexBuffer,
  SceneInstrumentation,
} from "@babylonjs/core";
import type {
  EnemyView,
  KiZustand,
  SimEreignis,
  SimState,
  SektorMeta,
  ZonenId,
} from "../sim";
import { PITCH_LIMIT, zoneAt } from "../sim";
import { KI_FARBE, VETERAN_FARBE } from "./ki-anzeige";
import type { LevelBox, LevelData, Oberflaeche } from "../sim/collision";
import type { Vec3 } from "../sim/math";
import { NACHT, leuchtBahn, type Rgb } from "./nachtlicht";
import { atmosphaere } from "./atmosphaere";
import { erzeugeSpielerKamera, richteKamera } from "./kamera";
import { sichtfeldRad, zielSichtfeld } from "./sichtfeld";
import { createVerlauf } from "./verlauf";
import { erzeugeArtillerie } from "./artillerie";
import {
  bildschirmRuck,
  dolchStich,
  handhaltung,
  kippRichtung,
  pitchMitStoss,
  spatenSchwung,
  umfallRichtung,
  umfallTempo,
  ziehenVersatz,
  zucken,
} from "./effekte";
import { erzeugeKopfSplitter, erzeugeSchussEffekt } from "./effekte-szene";
import { erzeugeTrefferKoerperDebug } from "./trefferkoerper-debug";
import {
  animationFuer,
  ladeZombies,
  type SterbeArt,
  type ZombieInstanz,
} from "./zombies";
import { sterbeArt, sterbeBlick } from "./zombie-animation";
import { artVon, bildRollen, bildStand, bildVersatz } from "../sim/koerperbild";
import { ZIEHEN_S } from "../data/mann";
import { baueWaffen } from "./waffenmodelle";
import { erzeugeHuelsen } from "./huelsen";
import { erzeugeMagazine } from "./magazin";
import { faeuste, grabendolch, grabenspaten } from "../data/waffen";
import { lagenAnzahl, sichtbareLagen } from "./sandsack-lagen";
import { PARAPET_OBERKANTE } from "../data/module";
import {
  baueSackReihe,
  baueSackStapel,
  baueErdwand,
  baueLaufrost,
  baueDraht,
  faerbeMesh,
  baueTexturBox,
  baueTrichter,
  istStrebe,
  istTrichter,
  texturiere,
} from "./grabengrafik";

const ENEMY_HIT_FLASH_MS = 90;
const BILLBOARD_ALL = 7;

const EYE_HEIGHT = 1.6;
const ENEMY_HEIGHT = 1.8;
const farbe3 = (c: Rgb): Color3 => new Color3(c[0], c[1], c[2]);

// HL-07: Die Toten sind Modelle (`./zombies`); im Angriff glühen sie leicht
// rötlich, beim Treffer kurz hell. Grundleuchten: `ZombieInstanz.leuchten`.
const ENEMY_ANGRIFF_GLUEHEN = new Color3(0.42, 0.16, 0.12);
const ENEMY_TREFFER_GLUEHEN = new Color3(0.9, 0.9, 0.9);

// Gegner-HP-Balken: Maße in Weltmetern, Höhe über dem Kopf.
const BAR_W = 0.9;
const BAR_H = 0.12;
const BAR_HOEHE = ENEMY_HEIGHT + 0.28;

// Render-Reihenfolge (Babylon leert den Tiefenpuffer vor jeder Gruppe > 0):
//  0 = Welt, Gegner, Tracer     — normale Tiefenprüfung
//  1 = Viewmodel + Mündungsblitz — eigener Tiefenraum, liegt immer über der Welt
//  2 = Bildschirm-Effekt (Schaden/Tod) — ganz oben, dimmt auch die Waffe
const GROUP_WORLD = 0;
const GROUP_VIEWMODEL = 1;
const GROUP_SCREENFX = 2;

export interface Renderer {
  sync(
    state: Readonly<SimState>,
    alpha: number,
    ereignisse: readonly SimEreignis[],
  ): void;
  /**
   * Ohne Interpolation auf `state` springen und zeichnen (HL-08): nach einem
   * neuen Einsatz oder dem Teleport beim Vorrücken — sonst zeigte der erste
   * Frame noch den alten Blick.
   */
  springen(state: Readonly<SimState>): void;
  /** Vertikales Sichtfeld in Grad (#38). */
  setSichtfeld(grad: number): void;
  /** Draw Calls im letzten Bild (HL-13, Debug-Overlay). */
  drawCalls(): number;
  /** HL-33: Trefferkörper als Drahtgitter zeigen (Cheat-Menü). */
  setTrefferKoerper(an: boolean): void;
  /** HL-40: Farbmarke „was er denkt“ über jedem Toten (Cheat-Menü). */
  setKiAnzeige(an: boolean): void;
  dispose(): void;
}

interface PlayerSnapshot {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
}

function toSnapshot(state: Readonly<SimState>): PlayerSnapshot {
  const p = state.player;
  return { x: p.pos.x, y: p.pos.y, z: p.pos.z, yaw: p.yaw, pitch: p.pitch };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpAngle(a: number, b: number, t: number): number {
  let delta = b - a;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  return a + delta * t;
}

// Zonen-Farbtöne — Nacht-Palette (AP6-01, AP6-06 angehoben): entsättigt und
// klar „Nacht", aber je Zone noch unterscheidbar (KONZEPT.md §3 Lesbarkeit) und
// nirgends nahe Schwarz. Feindseite kalt-rötlich, Niemandsland erdig, Frontlinie
// am hellsten (Bezugsanker). Hinterland und Home-Line sind seit HL-02 weg.
// AP6-06: jeder Kanal ~+0,06 — die Greybox fiel im Spieltest an lichtfernen
// Stellen ins Schwarze; die Relativabstände (Zonen-Lesbarkeit) bleiben.
const ZONEN_TON: Record<ZonenId, Rgb> = {
  feindseite: [0.18, 0.15, 0.16],
  niemandsland: NACHT.niemandslandBoden,
  frontlinie: [0.26, 0.25, 0.22],
};

export function createRenderer(
  canvas: HTMLCanvasElement,
  level: LevelData,
  meta?: SektorMeta,
): Renderer {
  const engine = new Engine(canvas, true, { stencil: true });
  const scene = new Scene(engine);
  // Leistungsanzeige (HL-13): Draw Calls fürs Debug-Overlay. Der Zähler
  // beginnt je Bild bei 0; nach dem Zeichnen steht dort das ganze Bild.
  const messung = new SceneInstrumentation(scene);
  let letzteDrawCalls = 0;
  const nachDemBild = scene.onAfterRenderObservable.add(() => {
    letzteDrawCalls = messung.drawCallsCounter.current;
  });
  // #34: Die Scene hängt sich sonst selbst an den Canvas und unterdrückt per
  // preventDefault auf pointerdown die Maus-Ereignisse – Linksklicks gingen
  // verloren. Eingaben liest allein `src/input`.
  scene.detachControl();
  // Jedes Material sieht Himmel, Mond und alle Laternen (Babylon-Standard
  // wären nur 4 Lichter — dann blieben die Vorfeld-Laternen wirkungslos).
  scene.onNewMaterialAddedObservable.add((m) => {
    if (m instanceof StandardMaterial) {
      m.maxSimultaneousLights = NACHT.lichterJeMaterial;
    }
  });
  // Nacht (AP6-01, HL-02): dunkelblauer Nachthimmel. Alle Werte in
  // `nachtlicht.ts` — Ziele müssen auf 40 m erkennbar sein (design.md §5),
  // deshalb beginnt der Nebel erst bei 40 m. Nebelfarbe = Nachthimmel.
  const [hr, hg, hb] = NACHT.himmel;
  scene.clearColor = new Color4(hr, hg, hb, 1);
  scene.fogMode = Scene.FOGMODE_LINEAR;
  scene.fogColor = farbe3(NACHT.himmel);
  scene.fogStart = NACHT.nebelStart;
  scene.fogEnd = NACHT.nebelEnde;

  // Mondlicht (AP6-06 neu abgestimmt): der Hemispheric ist der globale Boden —
  // kräftig genug, dass KEINE Fläche als reines Schwarz rendert, auch ohne
  // Feuerschein in der Nähe. `groundColor` hebt zusätzlich die abgewandten /
  // nach unten zeigenden Flächen. Ein Hauch Richtungslicht gibt den Boxen
  // Kanten. Die warmen Akzente kommen von den statischen Lichtern
  // (`meta.lichter`) — die sind jetzt Akzent, nicht Scheinwerfer.
  const sky = new HemisphericLight("sky", new Vector3(0, 1, 0), scene);
  sky.intensity = NACHT.himmelIntensitaet;
  sky.diffuse = farbe3(NACHT.himmelFarbe);
  sky.groundColor = farbe3(NACHT.himmelBodenFarbe);
  const sun = new DirectionalLight("mond", new Vector3(-0.3, -1, 0.4), scene);
  sun.intensity = NACHT.mondIntensitaet;
  sun.diffuse = farbe3(NACHT.mondFarbe);

  const camera = erzeugeSpielerKamera(scene, EYE_HEIGHT);
  camera.minZ = 0.1;
  camera.fov = 1.15;
  // Eingestelltes Sichtfeld (#38); beim Zielen wird es enger (HL-39).
  let sichtfeldGrad = 66;

  // Tiefenpuffer vor Gruppe 1 (Viewmodel) und 2 (Screen-FX) leeren, damit das
  // Viewmodel nie in Wänden steckt und der Screen-FX zuverlässig obenauf liegt.
  scene.setRenderingAutoClearDepthStencil(GROUP_VIEWMODEL, true, true, true);
  scene.setRenderingAutoClearDepthStencil(GROUP_SCREENFX, true, true, true);

  const modelle = baueWaffen(scene, camera, GROUP_VIEWMODEL);
  const huelsen = erzeugeHuelsen(scene, level.boxes);
  const { spaten: spatenDreh, dolch: dolchDreh, faust: faustDreh } = modelle;
  let schussSeit = -Infinity;
  let schussWaffe = "";
  /** Ziehen (HL-12): das Viewmodel taucht von unten auf. */
  const ZIEHEN_TIEFE = 0.25;
  let ziehenSeit = -Infinity;
  // Dauer des laufenden Ziehens: die echte Ziehzeit der gezogenen Hand.
  let ziehenDauerMs: number = ZIEHEN_S.langwaffe * 1000;

  // Grabenspaten (HL-04): Stiel und Blatt an einem Drehpunkt unten links vor
  // der Kamera. Ausgeblendet, solange er nicht in der Hand ist (HL-12); bei
  // `schlag` schwingt er durchs Bild (`spatenSchwung`), das Gewehr taucht
  // dabei nach unten weg.
  spatenDreh.position.set(-0.12, -0.5, 0.55);
  spatenDreh.setEnabled(false);
  let schlagSeit = -Infinity;

  // Grabendolch (HL-12): kurze dunkle Klinge mit Griff am selben Drehpunkt
  // wie der Spaten. Er sticht nach vorn (`dolchStich`), statt zu schwingen.
  const DOLCH_X = -0.12;
  const DOLCH_Y = -0.5;
  const DOLCH_Z = 0.55;
  const DOLCH_STICH_WEG = 0.25;
  dolchDreh.position.set(DOLCH_X, DOLCH_Y, DOLCH_Z);
  dolchDreh.rotation.set(0.9, 0.25, 0.35);
  dolchDreh.setEnabled(false);
  let stichSeit = -Infinity;
  let ruckSeit = -Infinity;

  // Fäuste (HL-43): eine Faust unten rechts, sie stößt beim Schlag gerade
  // nach vorn (gleiche Kurve wie der Dolchstich).
  const FAUST_X = 0.16;
  const FAUST_Y = -0.52;
  const FAUST_Z = 0.5;
  const FAUST_STOSS_WEG = 0.3;
  faustDreh.position.set(FAUST_X, FAUST_Y, FAUST_Z);
  faustDreh.rotation.set(1.1, 0, -0.15);
  faustDreh.setEnabled(false);
  let faustSeit = -Infinity;

  // Treffer-Effekte (HL-03): Schuss (Blitz, Tracer, Mündungslicht, Stoß) und
  // Kopftreffer-Splitter — Babylon-Teil in `effekte-szene.ts`.
  const schussEffekt = erzeugeSchussEffekt(scene, GROUP_VIEWMODEL);
  const kopfSplitter = erzeugeKopfSplitter(scene);
  const trefferKoerper = erzeugeTrefferKoerperDebug(scene);

  // Bildschirm-Effekt: roter Flash bei Schaden, Abdunkeln im Tod.
  const screenFxMat = new StandardMaterial("screenFx", scene);
  screenFxMat.disableLighting = true;
  screenFxMat.emissiveColor = new Color3(0.7, 0, 0);
  screenFxMat.alpha = 0;
  const screenFx = MeshBuilder.CreatePlane(
    "screenFx",
    { size: 4, sideOrientation: 2 /* DOUBLESIDE */ },
    scene,
  );
  screenFx.material = screenFxMat;
  screenFx.parent = camera;
  screenFx.position.set(0, 0, 0.25);
  screenFx.isPickable = false;
  screenFx.renderingGroupId = GROUP_SCREENFX;

  const DAMAGE_FLASH_MS = 320;
  let prevHp = -1;
  let damageFlashUntil = 0;

  // Gegner-Visuals: pro Id einmal gebaut, wiederverwendet, beim Verschwinden
  // weggeräumt (nicht pro Frame neu gebaut).
  interface EnemyVisual {
    /**
     * Fußpunkt des Modells: trägt Blickrichtung, Taumeln und Zuck-Versatz.
     */
    kipp: TransformNode;
    /** Animiertes Modell (HL-07). */
    modell: ZombieInstanz;
    /** Blickrichtung (Drehung um y), zuletzt aus dem Körperbild. */
    blick: number;
    barBg: Mesh;
    barFill: Mesh;
    barFillMat: StandardMaterial;
    /** HL-40: Farbmarke „was er denkt“ (nur im Cheat-Menü). */
    kiMarke: Mesh;
    lastHitTick: number;
    flashUntil: number;
    /** Zeitpunkt des letzten `treffer` (Zucken). */
    zuckSeit: number;
    /** Waagerechte Richtung weg vom Schützen (Zucken und Umfallen). */
    richtung: Vec3 | null;
    /** Erster Frame mit `zustand: "tot"` (Umfallen), sonst null. */
    totSeit: number | null;
    /**
     * Gewürfelte Fallrichtung und -geschwindigkeit (Spieltest 10.12.): meist
     * weg vom Schützen, manchmal seitlich oder nach vorn. Beim Kill gesetzt.
     */
    fall: { richtung: Vec3; tempo: number } | null;
    /** HL-13: Wie er fällt (Kopftreffer sackt, zum Schützen hin aufs Gesicht). */
    sterben: SterbeArt;
    /** HL-34: Schon abgefallene Glieder (Stumpf gesetzt, Teil gefallen). */
    verloren: Set<string>;
    /** HL-34: Liegt schon ganz am Boden (Kriecher, Sturz fertig). */
    liegt: boolean;
  }
  const enemyVisuals = new Map<number, EnemyVisual>();
  // Zufall nur im Client (Darstellung), die Sim bleibt deterministisch.
  const wuerfleFall = (richtung: Vec3): { richtung: Vec3; tempo: number } => ({
    richtung: umfallRichtung(richtung, Math.random(), Math.random()),
    tempo: umfallTempo(Math.random()),
  });

  const enemyBarBgMat = new StandardMaterial("enemyBarBg", scene);
  // HL-40: je Zustand ein Material für die Farbmarke.
  let kiAnzeige = false;
  const kiMats = new Map<KiZustand, StandardMaterial>();
  for (const [zustand, hex] of Object.entries(KI_FARBE)) {
    const m = new StandardMaterial("kiMarke-" + zustand, scene);
    m.disableLighting = true;
    m.emissiveColor = Color3.FromHexString(hex);
    kiMats.set(zustand as KiZustand, m);
  }
  const veteranMat = new StandardMaterial("kiMarke-veteran", scene);
  veteranMat.disableLighting = true;
  veteranMat.emissiveColor = Color3.FromHexString(VETERAN_FARBE);
  enemyBarBgMat.disableLighting = true;
  enemyBarBgMat.emissiveColor = new Color3(0.05, 0.05, 0.05);

  // HL-07: Modelle laden im Hintergrund; bis dahin erscheinen keine Toten.
  const ladeanzeige = document.createElement("div");
  ladeanzeige.className = "ladeanzeige";
  ladeanzeige.style.cssText =
    "position:fixed;left:50%;bottom:12%;transform:translateX(-50%);" +
    "color:#d8cfb8;font:14px sans-serif;background:rgba(0,0,0,.55);" +
    "padding:6px 12px;border-radius:4px;pointer-events:none;z-index:5";
  document.body.appendChild(ladeanzeige);
  const zombies = ladeZombies(
    scene,
    // Relativ zur Seite: passt für `main` und jede PR-Vorschau (`pr-<n>/`).
    "",
    (geladen, gesamt) => {
      if (geladen < 0) {
        ladeanzeige.textContent = "Die Toten ließen sich nicht laden.";
        return;
      }
      ladeanzeige.textContent = `Die Toten erheben sich … ${geladen}/${gesamt}`;
      ladeanzeige.style.display = geladen >= gesamt ? "none" : "block";
    },
  );

  const makeEnemyVisual = (defId: string): EnemyVisual | null => {
    const modell = zombies.erzeuge(defId);
    if (!modell) return null;
    const kipp = new TransformNode("enemyKipp", scene);
    modell.wurzel.parent = kipp;

    // Nur der Hintergrund ist ein Billboard. Die Füllung hängt als Kind daran
    // und erbt dessen Ausrichtung — so laufen sie aus keinem Winkel auseinander.
    const barBg = MeshBuilder.CreatePlane(
      "enemyBarBg",
      { width: BAR_W, height: BAR_H },
      scene,
    );
    barBg.material = enemyBarBgMat;
    barBg.billboardMode = BILLBOARD_ALL;
    barBg.isPickable = false;

    const barFillMat = new StandardMaterial("enemyBarFill", scene);
    barFillMat.disableLighting = true;
    // Polygon-Offset: die Füllung gewinnt die Tiefenprüfung gegen den
    // Hintergrund unabhängig vom Blickwinkel (kein Z-Fighting).
    barFillMat.zOffset = -4;
    const barFill = MeshBuilder.CreatePlane(
      "enemyBarFill",
      { width: BAR_W, height: BAR_H },
      scene,
    );
    barFill.material = barFillMat;
    barFill.parent = barBg;
    barFill.isPickable = false;

    const kiMarke = MeshBuilder.CreatePlane(
      "kiMarke",
      { width: 0.18, height: 0.18 },
      scene,
    );
    kiMarke.parent = barBg;
    kiMarke.position.set(0, 0.2, 0);
    kiMarke.isPickable = false;
    kiMarke.setEnabled(false);

    return {
      kipp,
      modell,
      blick: 0,
      barBg,
      barFill,
      barFillMat,
      kiMarke,
      lastHitTick: -1,
      flashUntil: 0,
      verloren: new Set(),
      liegt: false,
      zuckSeit: -Infinity,
      richtung: null,
      fall: null,
      sterben: "sterben",
      totSeit: null,
    };
  };

  const disposeEnemyVisual = (v: EnemyVisual): void => {
    v.modell.dispose();
    v.kipp.dispose();
    v.barFill.dispose();
    v.barFillMat.dispose();
    v.kiMarke.dispose();
    v.barBg.dispose(true); // Kind (barFill) ist schon weg -> nicht rekursiv
  };

  const syncEnemies = (list: readonly EnemyView[], now: number): void => {
    const alive = new Set<number>();
    for (const e of list) {
      alive.add(e.id);
      let v = enemyVisuals.get(e.id);
      if (!v) {
        const neu = makeEnemyVisual(e.defId);
        if (!neu) continue; // Modelle laden noch
        v = neu;
        enemyVisuals.set(e.id, v);
      }

      // HL-03: Tote kippen um (meist weg vom Schützen, gewürfelt) und bleiben liegen, bis die
      // Sim sie nach `LEICHE_LIEGEZEIT_S` entfernt; Lebensbalken aus.
      const tot = e.zustand === "tot";
      const richtung = v.richtung ?? kippRichtung(null, camera.position, e.pos);
      if (tot && v.totSeit === null) {
        v.totSeit = now;
        v.richtung = richtung; // Zuckrichtung einfrieren
        v.fall ??= wuerfleFall(richtung);
      }
      // HL-33: Lebende stellt das Körperbild der Sim – Ort samt Zucken,
      // Drehung, Taumeln und jedes Gelenk. Die Trefferkörper entstehen aus
      // demselben Bild und liegen deshalb immer auf der Figur.
      const bild = e.bild;
      if (!tot && bild) {
        const versatz = bildVersatz(bild);
        // HL-48: Ein Veteran duckt sich (einfache Ausweichbewegung).
        v.kipp.position.set(
          e.pos.x + versatz.x,
          e.pos.y - e.duck,
          e.pos.z + versatz.z,
        );
        v.kipp.rotation.set(0, bild.dreh, bildRollen(bild));
        v.modell.stelle(bildStand(artVon(e.defId), bild));
        v.blick = bild.dreh;
        v.liegt =
          (bild.anim === "kriechen" || bild.anim === "kriechSchlag") &&
          bild.blende >= 1;
        // HL-34: Ein Glied ist ab – Stumpf am Körper, das Glied fällt.
        for (const g of e.verloren) {
          if (v.verloren.has(g)) continue;
          v.verloren.add(g);
          v.modell.verliere(g, now);
        }
      } else if (tot && e.kriecht && v.liegt) {
        // HL-34: Ein toter Kriecher liegt schon – er bleibt, wie er war. Stirbt
        // er noch im Sturz, fällt er wie jeder andere.
      } else {
        const zuck = zucken(now - v.zuckSeit);
        v.kipp.position.set(
          e.pos.x + richtung.x * zuck,
          e.pos.y,
          e.pos.z + richtung.z * zuck,
        );
        // Sterbe-Animation (HL-13): rücklings zeigt der Rücken in die
        // gewürfelte Fallrichtung, nach vorn und beim Zusammensacken das Gesicht.
        const kippNach = v.fall?.richtung ?? richtung;
        const blick = v.fall ? sterbeBlick(v.sterben, kippNach) : v.blick;
        v.kipp.rotation.set(0, blick, 0);
        const anim = animationFuer(e, v.sterben);
        v.modell.spiele(anim, tot ? (v.fall?.tempo ?? 1) : 1);
      }

      v.barBg.setEnabled(!tot);
      v.barFill.setEnabled(!tot);
      if (!tot) {
        v.barBg.position.set(e.pos.x, e.pos.y + BAR_HOEHE, e.pos.z);
        const ratio =
          e.maxHp > 0 ? Math.max(0, Math.min(1, e.hp / e.maxHp)) : 0;
        // Füllung im lokalen Raum des (billboardenden) Hintergrunds: um
        // `ratio` schmaler, linke Kante bleibt bündig -> „von links".
        v.barFill.scaling.set(ratio, 1, 1);
        v.barFill.position.set(-(BAR_W * (1 - ratio)) / 2, 0, 0);
        v.barFillMat.emissiveColor.set(1 - ratio, ratio, 0.15);
      }
      v.kiMarke.setEnabled(kiAnzeige && !tot);
      if (kiAnzeige && !tot) {
        v.kiMarke.material = e.veteran
          ? veteranMat
          : (kiMats.get(e.ki) ?? null);
      }

      if (e.letzterTreffer !== v.lastHitTick) {
        v.lastHitTick = e.letzterTreffer;
        if (e.letzterTreffer >= 0) {
          v.flashUntil = now + ENEMY_HIT_FLASH_MS;
        }
      }
      const glueht = v.modell.material.emissiveColor;
      if (now < v.flashUntil) {
        glueht.copyFrom(ENEMY_TREFFER_GLUEHEN);
      } else if (!tot && e.zustand === "angriff") {
        glueht.copyFrom(ENEMY_ANGRIFF_GLUEHEN);
      } else {
        glueht.copyFrom(v.modell.leuchten);
      }
    }

    for (const [id, v] of enemyVisuals) {
      if (!alive.has(id)) {
        disposeEnemyVisual(v);
        enemyVisuals.delete(id);
      }
    }
  };

  const flachMat = (name: string, r: number, g: number, b: number) => {
    const m = new StandardMaterial(name, scene);
    m.diffuseColor = new Color3(r, g, b);
    m.specularColor = new Color3(0, 0, 0);
    return m;
  };

  const groundMat = flachMat("ground", 0.46, 0.43, 0.37);
  const parapetMat = flachMat("parapet", 0.52, 0.49, 0.34);
  const grenzeMat = flachMat("grenze", 0.22, 0.22, 0.24); // hohe Betonsilhouette
  // Umland jenseits der Kartengrenze (AP5-03): Sumpf / zerbombtes Gelände —
  // stumpfer und kälter als der Sektorboden, damit „hier geht es nicht weiter"
  // ohne Wand lesbar ist.
  const umlandMat = flachMat("umland", 0.33, 0.36, 0.28);

  // HL-42: Die Texturen tragen bereits die erdigen Farben. Die Tönung
  // erhält den helleren Graben und das dunklere Vorfeld.
  texturiere(groundMat, "erde", [1, 0.98, 0.94]);
  texturiere(parapetMat, "erde", [1.12, 1.06, 0.94]);
  texturiere(umlandMat, "niemandsland", [0.76, 0.78, 0.72]);
  const zonenMat = new Map<ZonenId, StandardMaterial>();
  for (const id of Object.keys(ZONEN_TON) as ZonenId[]) {
    const [r, g, b] = ZONEN_TON[id];
    const mat = flachMat(`zone_${id}`, r, g, b);
    if (id === "frontlinie") texturiere(mat, "erde", [1.08, 1.03, 0.96]);
    else if (id === "niemandsland")
      texturiere(mat, "niemandsland", [0.84, 0.83, 0.78]);
    else texturiere(mat, "niemandsland", [0.7, 0.68, 0.68]);
    zonenMat.set(id, mat);
  }

  // HL-42: Texturen auf dem bisherigen Graben-Verbau; Beton bleibt der
  // kühle Kontrast zu Erde, Holz und Stoff.
  const OBERFLAECHE_TON: Record<
    Exclude<Oberflaeche, "erde">,
    [number, number, number]
  > = {
    holz: [0.3, 0.23, 0.15],
    sandsack: [0.46, 0.44, 0.34],
    wellblech: [0.27, 0.29, 0.31],
    laufrost: [0.22, 0.19, 0.14],
    beton: [0.32, 0.33, 0.35],
  };
  const oberflaecheMat = new Map<Oberflaeche, StandardMaterial>();
  for (const key of Object.keys(OBERFLAECHE_TON) as Exclude<
    Oberflaeche,
    "erde"
  >[]) {
    const [r, g, b] = OBERFLAECHE_TON[key];
    oberflaecheMat.set(key, flachMat(`mat_${key}`, r, g, b));
  }

  texturiere(oberflaecheMat.get("holz")!, "bretter", [1, 0.98, 0.92]);
  texturiere(oberflaecheMat.get("sandsack")!, "sandsack", [1.2, 1.17, 1.06]);
  texturiere(oberflaecheMat.get("wellblech")!, "wellblech", [0.92, 0.94, 0.96]);
  texturiere(oberflaecheMat.get("laufrost")!, "bretter", [0.95, 0.93, 0.86]);
  const balkenMat = flachMat("balken", 0.3, 0.23, 0.15);
  texturiere(balkenMat, "balken", [1.04, 1, 0.94]);
  const pflockMat = flachMat("draht_pflock", 0.3, 0.24, 0.17);
  texturiere(pflockMat, "pfahl", [0.96, 0.94, 0.9]);

  /** Zone einer Box; an der Kartengrenze zählt ihr innerer Rand (HL-50). */
  const zoneDer = (box: LevelBox) => {
    if (!meta) return null;
    const c = box.center;
    const innen = Math.sign(c.x) * Math.max(0, Math.abs(c.x) - box.size.x / 2);
    return zoneAt(meta, c) ?? zoneAt(meta, { ...c, x: innen });
  };
  const boxMaterial = (box: LevelBox): StandardMaterial => {
    if (istStrebe(box)) return balkenMat;
    if (box.oberflaeche && box.oberflaeche !== "erde") {
      const m = oberflaecheMat.get(box.oberflaeche);
      if (m) {
        return m;
      }
    }
    if (box.center.y + box.size.y / 2 > 2) {
      return grenzeMat; // hohe Betonsilhouette (Turmruine)
    }
    if (!meta) {
      return box.center.y > 0.25 ? parapetMat : groundMat;
    }
    const zone = zoneDer(box);
    if (zone) {
      return zonenMat.get(zone) ?? groundMat;
    }
    return umlandMat; // außerhalb aller Zonen = Umland (AP5-03)
  };

  const meshes: Mesh[] = [];
  // AP6-01d: der Sektor im Graben-Look bringt ~1 700 Boxen mit (Formdetail).
  // Ein Mesh je Box wäre ein Draw-Call je Box — deshalb wird die **statische**
  // Welt-Geometrie zusammengefasst, und zwar je **Material und Zonen-Band**:
  // nur je Material zu mergen ergäbe wenige riesige Meshes, die das Frustum-
  // Culling nie mehr verwerfen kann (im Graben sieht man ~20 m weit). Die
  // Bänder kommen aus `meta.zonen` (Feindseite … Frontlinie), ohne Meta bleibt
  // es ein Band. Zur Laufzeit schaltbare (`tag`) Boxen bleiben Einzel-Meshes —
  // sonst ließen sie sich nicht mehr einzeln ausblenden.
  const bandVon = (box: LevelBox): number => {
    if (!meta) {
      return 0;
    }
    const i = meta.zonen.findIndex(
      (z) => box.center.z >= z.bounds.minZ && box.center.z < z.bounds.maxZ,
    );
    return i < 0 ? meta.zonen.length : i;
  };
  const statisch = new Map<string, { mat: StandardMaterial; meshes: Mesh[] }>();
  const statischDazu = (mesh: Mesh, mat: StandardMaterial, box: LevelBox) => {
    mesh.material = mat;
    mesh.isPickable = false;
    mesh.renderingGroupId = GROUP_WORLD;
    // Einheitliches Vertex-Layout für alle zusammengefassten statischen Meshes.
    if (!mesh.isVerticesDataPresent(VertexBuffer.ColorKind))
      faerbeMesh(mesh, 1);
    const key = `${mat.name}#${bandVon(box)}`;
    const gruppe = statisch.get(key);
    if (gruppe) gruppe.meshes.push(mesh);
    else statisch.set(key, { mat, meshes: [mesh] });
  };
  /** Liegt ein Punkt in einem anderen Erdblock als `box`? (HL-50) */
  const erdBloecke = level.boxes.filter(
    (b) =>
      !b.unsichtbar &&
      !b.nurRender &&
      (b.oberflaeche === undefined || b.oberflaeche === "erde"),
  );
  const andereErde = (box: LevelBox): ((p: Vec3) => boolean) => {
    const nachbarn = erdBloecke.filter(
      (b) =>
        b !== box &&
        Math.abs(b.center.x - box.center.x) <
          (b.size.x + box.size.x) / 2 + 0.3 &&
        Math.abs(b.center.z - box.center.z) < (b.size.z + box.size.z) / 2 + 0.3,
    );
    return (p) =>
      nachbarn.some(
        (b) =>
          Math.abs(p.x - b.center.x) < b.size.x / 2 &&
          Math.abs(p.y - b.center.y) < b.size.y / 2 &&
          Math.abs(p.z - b.center.z) < b.size.z / 2,
      );
  };
  level.boxes.forEach((box, i) => {
    if (box.unsichtbar) {
      return; // Kartengrenze (AP5-03): Kollision ohne Mesh
    }
    // Die ehemals aufgemalten Laufrost-Stege werden durch echte Fugen
    // und Bohlen ersetzt. Die ursprünglichen Level-Kollider bleiben unverändert.
    if (box.oberflaeche === "laufrost" && box.nurRender) return;
    const mat = boxMaterial(box);
    const zone = zoneDer(box);
    const trichter = istTrichter(box, zone);
    let mesh: Mesh;
    if (box.oberflaeche === "sandsack" && box.nurRender) {
      mesh = baueSackStapel(`level_${i}`, box.size, scene, i);
    } else if (box.oberflaeche === "laufrost") {
      const schlamm = baueTexturBox(
        `schlamm_${i}`,
        { ...box.size, y: 0.02 },
        1.8,
        scene,
        "erde",
        box.center,
      );
      schlamm.position.set(box.center.x, box.center.y - 0.035, box.center.z);
      statischDazu(schlamm, groundMat, box);
      mesh = baueLaufrost(`rost_${i}`, box.size, box.center, scene);
    } else if (
      (!box.oberflaeche || box.oberflaeche === "erde") &&
      zone === "frontlinie" &&
      box.size.y >= 0.7 &&
      box.center.y + box.size.y / 2 > -1.6 &&
      box.center.y + box.size.y / 2 < 2 &&
      !box.tag
    ) {
      mesh = baueErdwand(
        `erdwand_${i}`,
        box.size,
        box.center,
        scene,
        1.8,
        andereErde(box),
      );
    } else if (trichter) {
      mesh = baueTrichter(`trichter_${i}`, box.size, scene);
      // Kurze, gebrochene Pfähle am Rand der vorhandenen Deckung. Sie
      // liegen innerhalb des alten Geländebausteins und haben keinen Kollider.
      for (const seite of [-1, 1]) {
        const p = MeshBuilder.CreateCylinder(
          `bruchpfahl_${i}_${seite}`,
          {
            diameterTop: 0.065,
            diameterBottom: 0.095,
            height: 0.32,
            tessellation: 6,
          },
          scene,
        );
        p.position.set(
          box.center.x + seite * box.size.x * 0.28,
          box.center.y + box.size.y * 0.37,
          box.center.z + seite * box.size.z * 0.14,
        );
        p.rotation.z = seite * 0.55;
        statischDazu(p, pflockMat, box);
      }
    } else {
      const holz = box.oberflaeche === "holz";
      const kachel = holz
        ? istStrebe(box)
          ? 0.8
          : 1.2
        : box.oberflaeche === "wellblech"
          ? 0.9
          : zone === "niemandsland" || mat === umlandMat
            ? 3.5
            : 2;
      mesh = baueTexturBox(
        `level_${i}`,
        box.size,
        kachel,
        scene,
        holz ? "bretter" : "erde",
        box.center,
      );
      if (holz && box.nurRender) {
        const ton = 0.76 + 0.24 * (0.5 + 0.5 * Math.sin(i * 2.39));
        faerbeMesh(mesh, ton);
        const uv = mesh.getVerticesData(VertexBuffer.UVKind)!;
        for (let k = 0; k < uv.length; k++)
          uv[k] = uv[k]! + Math.sin(i * 1.77 + (k % 2)) * 0.63;
        mesh.setVerticesData(VertexBuffer.UVKind, uv);
        if (istStrebe(box)) {
          mesh.rotation.x = Math.sin(i * 1.6) * 0.025;
          mesh.rotation.z = Math.cos(i * 2.2) * 0.035;
        }
      }
    }
    mesh.position.set(box.center.x, box.center.y, box.center.z);
    mesh.material = mat;
    mesh.isPickable = false;
    mesh.renderingGroupId = GROUP_WORLD;
    if (box.tag !== undefined) {
      // Zur Laufzeit schaltbare Box bleibt ein Einzel-Mesh.
      meshes.push(mesh);
      return;
    }
    statischDazu(mesh, mat, box);
  });
  for (const { mat, meshes: gruppe } of statisch.values()) {
    if (gruppe.length < 2) {
      meshes.push(...gruppe);
      continue;
    }
    const merged = Mesh.MergeMeshes(gruppe, true, true);
    if (!merged) {
      meshes.push(...gruppe); // Merge fehlgeschlagen: Einzel-Meshes behalten
      continue;
    }
    merged.material = mat;
    merged.renderingGroupId = GROUP_WORLD;
    meshes.push(merged);
  }

  // Landmark-Akzent: leuchtender Pfosten über dem Panzerwrack-Hulk, damit der
  // Fixpunkt fürs Auge aus jeder Zone lesbar bleibt (KONZEPT.md §3).
  let landmarkMesh: Mesh | null = null;
  let landmarkMat: StandardMaterial | null = null;
  if (meta) {
    landmarkMat = new StandardMaterial("landmark", scene);
    landmarkMat.emissiveColor = new Color3(0.9, 0.55, 0.2);
    landmarkMat.disableLighting = true;
    landmarkMesh = MeshBuilder.CreateBox(
      "landmark",
      { width: 1.2, height: 3, depth: 1.2 },
      scene,
    );
    landmarkMesh.position.set(
      meta.landmark.x,
      meta.landmark.y + 5.5,
      meta.landmark.z,
    );
    landmarkMesh.material = landmarkMat;
    landmarkMesh.isPickable = false;
    landmarkMesh.renderingGroupId = GROUP_WORLD;
  }

  // Munitionskiste (AP5-02, HL-02): eine Kiste am Linien-Depot im Laufgang.
  // Reine Markierung ohne Kollision; ob der
  // Spieler nah genug steht, entscheidet die Sim (`DEPOT_REICHWEITE`).
  const depotMeshes: Mesh[] = [];
  let depotMat: StandardMaterial | null = null;
  let depotDeckelMat: StandardMaterial | null = null;
  if (meta) {
    depotMat = new StandardMaterial("depot", scene);
    depotMat.diffuseColor = new Color3(0.42, 0.34, 0.18);
    depotMat.emissiveColor = new Color3(0.12, 0.09, 0.03);
    depotMat.specularColor = new Color3(0, 0, 0);
    texturiere(depotMat, "bretter", [1.12, 1.04, 0.91]);
    // Deckelstreifen emissiv, damit die Kiste im Grabenschatten lesbar bleibt.
    depotDeckelMat = new StandardMaterial("depotDeckel", scene);
    depotDeckelMat.disableLighting = true;
    depotDeckelMat.emissiveColor = new Color3(0.9, 0.72, 0.25);
    for (const ab of [meta.frontLinie]) {
      // Depot-Marker liegt 0,2 m über der Sohle — Kiste (0,5 hoch) steht auf.
      const kiste = MeshBuilder.CreateBox(
        `depot_${ab.id}`,
        { width: 0.7, height: 0.5, depth: 0.5 },
        scene,
      );
      kiste.position.set(ab.depot.x, ab.depot.y + 0.05, ab.depot.z);
      kiste.material = depotMat;
      kiste.isPickable = false;
      kiste.renderingGroupId = GROUP_WORLD;
      const streifen = MeshBuilder.CreateBox(
        `depotS_${ab.id}`,
        { width: 0.72, height: 0.06, depth: 0.14 },
        scene,
      );
      streifen.position.set(ab.depot.x, ab.depot.y + 0.33, ab.depot.z);
      streifen.material = depotDeckelMat;
      streifen.isPickable = false;
      streifen.renderingGroupId = GROUP_WORLD;
      depotMeshes.push(kiste, streifen);
    }
  }

  // Brüstung (HL-06): je Nische eine Reihe Sandsack-Blöcke auf der Krone, wo
  // die statische Krone ausgespart ist (`kroneAus`). Maße wie die statische
  // Krone (`sandsackKrone`): Oberkante `PARAPET_OBERKANTE`, 0,35 hoch, 0,45
  // tief, 0,1 m wandwärts versetzt — über der Erd-Brustwehr (0,58) liegen also
  // 0,12 m, die Sichtlinie bleibt frei. Ein Block = eine Lage Flicken.
  // Offen: zusätzlich der flache, dunkle Erdkegel an der Außenkante (das alte
  // Bresche-Trümmer-Mesh).
  interface SegmentVisual {
    id: string;
    /** West-Ende, Breite und Tiefe (z) der Block-Reihe. */
    x0: number;
    breite: number;
    z: number;
    bloecke: Mesh[];
    kegel: Mesh;
    /** Zuletzt gezeigter Stand — nur bei Änderung umschalten. */
    hp: number;
    offen: boolean;
  }
  const SACK_HOEHE = 0.35;
  const SACK_TIEFE = 0.45;
  const SACK_FUGE = 0.035;
  const segmentVisuals: SegmentVisual[] = [];
  let kegelMat: StandardMaterial | null = null;
  const sackMat = oberflaecheMat.get("sandsack") ?? parapetMat;
  if (meta) {
    kegelMat = flachMat("erdkegel", 0.2, 0.18, 0.16);
    texturiere(kegelMat, "erde", [0.82, 0.78, 0.74]);
    meta.nischen.forEach((n, ni) => {
      const innen = n.bruestungsLinie;
      const aussen = n.angriffsLinie;
      // Wandwärts = von der Innenkante Richtung Feld (die Brustwehr läuft
      // entlang x, die Nischen liegen nebeneinander).
      const wandwaerts = Math.sign(aussen.a.z - innen.a.z) || 1;
      // Erdkegel: flacher Schutthaufen, halb eingesunken, an der Außenkante.
      const kegel = MeshBuilder.CreateSphere(
        `erdkegel_${n.id}`,
        { diameterX: 2.4, diameterY: 0.55, diameterZ: 1.3, segments: 6 },
        scene,
      );
      kegel.position.set(
        (aussen.a.x + aussen.b.x) / 2,
        aussen.a.y,
        aussen.a.z - wandwaerts * 0.4,
      );
      kegel.material = kegelMat;
      kegel.isPickable = false;
      kegel.renderingGroupId = GROUP_WORLD;
      kegel.setEnabled(false);
      segmentVisuals[ni] = {
        id: n.id,
        x0: Math.min(innen.a.x, innen.b.x),
        breite: Math.abs(innen.b.x - innen.a.x),
        z: innen.a.z + wandwaerts * 0.1,
        bloecke: [],
        kegel,
        hp: NaN,
        offen: false,
      };
    });
  }

  /** Legt die Block-Reihe eines Segments (neu) an: `anzahl` gleich breite Blöcke. */
  const baueBloecke = (v: SegmentVisual, anzahl: number): void => {
    for (const m of v.bloecke) {
      m.dispose();
    }
    v.bloecke = [];
    const teilung = anzahl > 0 ? v.breite / anzahl : v.breite;
    for (let i = 0; i < anzahl; i += 1) {
      const m = baueSackStapel(
        `sandsack_${v.id}_${i}`,
        {
          x: Math.max(0.1, teilung - SACK_FUGE),
          y: SACK_HOEHE,
          z: SACK_TIEFE,
        },
        scene,
        v.x0 + i,
      );
      m.position.set(
        v.x0 + teilung * (i + 0.5),
        PARAPET_OBERKANTE - SACK_HOEHE / 2,
        v.z,
      );
      m.material = sackMat;
      m.isPickable = false;
      m.renderingGroupId = GROUP_WORLD;
      v.bloecke.push(m);
    }
    v.hp = NaN; // Sichtbarkeit neu setzen
  };

  // HL-45: reine Darstellung der von der Sim abgeworfenen Magazine.
  const magazine = erzeugeMagazine(scene, level.boxes);

  const syncBruestung = (bruestung: Readonly<SimState>["bruestung"]): void => {
    bruestung.forEach((sg, i) => {
      const v = segmentVisuals[i];
      if (!v) {
        return;
      }
      const anzahl = lagenAnzahl(sg.maxHp);
      if (v.bloecke.length !== anzahl) {
        baueBloecke(v, anzahl);
      }
      if (v.hp === sg.hp && v.offen === sg.offen) {
        return;
      }
      v.hp = sg.hp;
      v.offen = sg.offen;
      const sichtbar = sichtbareLagen(anzahl, sg.hp);
      v.bloecke.forEach((m, j) => m.setEnabled(sichtbar[j] === true));
      v.kegel.setEnabled(sg.offen);
    });
  };

  // Neu gewürfelter Abschnitt (HL-08): Requisiten als einfache Greybox-Meshes
  // ohne Kollider, dazu die Lichtstimmung. Neu gebaut nur, wenn die Sim eine
  // neue Wurf-Referenz liefert (beim Vorrücken).
  const holzMat = oberflaecheMat.get("holz") ?? parapetMat;
  const fassMat = oberflaecheMat.get("wellblech") ?? grenzeMat;
  const drahtMat = flachMat("drahtrolle", 0.2, 0.2, 0.21);
  texturiere(drahtMat, "metall", [0.83, 0.76, 0.69]);
  let requisitMeshes: Mesh[] = [];
  let letzterWurf: Readonly<SimState>["abschnitt"] | undefined = undefined;
  const syncAbschnitt = (wurf: Readonly<SimState>["abschnitt"]): void => {
    if (wurf === letzterWurf) {
      return;
    }
    letzterWurf = wurf;
    for (const m of requisitMeshes) {
      m.dispose();
    }
    requisitMeshes = [];
    if (wurf === null) {
      return;
    }
    wurf.requisiten.forEach((r, i) => {
      // Die Platz-Marker liegen 0,2 m über dem Boden (wie die Munitionskiste).
      const boden = r.pos.y - 0.2;
      let mesh: Mesh;
      let hoehe: number;
      switch (r.art) {
        case "kiste":
          hoehe = 0.8;
          mesh = MeshBuilder.CreateBox(`requisit_${i}`, { size: 0.8 }, scene);
          mesh.material = holzMat;
          break;
        case "fass":
          hoehe = 0.9;
          mesh = MeshBuilder.CreateCylinder(
            `requisit_${i}`,
            { diameter: 0.6, height: 0.9, tessellation: 12 },
            scene,
          );
          mesh.material = fassMat;
          break;
        case "sandsaecke":
          hoehe = 0.4;
          mesh = baueSackReihe(
            `requisit_${i}`,
            { x: 1.2, y: 0.4, z: 0.6 },
            scene,
          );
          mesh.material = sackMat;
          break;
        case "drahtrolle":
          hoehe = 0.9;
          mesh = MeshBuilder.CreateTorus(
            `requisit_${i}`,
            { diameter: 0.9, thickness: 0.06, tessellation: 16 },
            scene,
          );
          // Aufrecht stehende Rolle.
          mesh.rotation.x = Math.PI / 2;
          mesh.material = drahtMat;
          break;
      }
      mesh.position.set(r.pos.x, boden + hoehe / 2, r.pos.z);
      // Feste, nur optische Drehung je Platz — kein Zufall im Renderer.
      mesh.rotation.y = i * 1.3;
      mesh.isPickable = false;
      mesh.renderingGroupId = GROUP_WORLD;
      requisitMeshes.push(mesh);
    });
    const licht = atmosphaere(wurf.licht);
    sky.intensity = licht.himmel;
    sun.intensity = licht.mond;
    scene.fogEnd = licht.ende;
    scene.fogColor = new Color3(...licht.farbe);
    scene.clearColor = new Color4(...licht.farbe, 1);
  };

  // Fundstellen (HL-15): Leiche, Kiste, Tornister als Greybox-Meshes ohne
  // Kollider. Gefüllte glimmen leicht, die in Reichweite deutlich; geplünderte
  // bleiben dunkel liegen. Je Fundstelle ein eigenes Material (Glimmen).
  const fundVisuals = new Map<string, { mesh: Mesh; mat: StandardMaterial }>();
  const fundGlimmen = new Color3(0.16, 0.13, 0.05);
  const fundNah = new Color3(0.5, 0.42, 0.16);
  const fundLeer = new Color3(0, 0, 0);
  let fundNr = 0;
  const baueFundstelle = (
    f: Readonly<SimState>["fundstellen"][number],
  ): { mesh: Mesh; mat: StandardMaterial } => {
    const boden = f.pos.y - 0.2;
    let mesh: Mesh;
    let hoehe: number;
    let farbe: [number, number, number];
    switch (f.art) {
      case "leiche":
        hoehe = 0.3;
        mesh = MeshBuilder.CreateBox(
          `fund_${f.id}`,
          { width: 0.5, height: 0.3, depth: 1.7 },
          scene,
        );
        farbe = [0.3, 0.32, 0.26];
        break;
      case "kiste":
        hoehe = 0.5;
        mesh = MeshBuilder.CreateBox(
          `fund_${f.id}`,
          { width: 0.8, height: 0.5, depth: 0.5 },
          scene,
        );
        farbe = [0.42, 0.3, 0.18];
        break;
      case "tornister":
        hoehe = 0.4;
        mesh = MeshBuilder.CreateBox(
          `fund_${f.id}`,
          { width: 0.45, height: 0.4, depth: 0.25 },
          scene,
        );
        farbe = [0.36, 0.3, 0.2];
        break;
    }
    fundNr += 1;
    const mat = flachMat(`fund_${fundNr}`, farbe[0], farbe[1], farbe[2]);
    mesh.material = mat;
    mesh.position.set(f.pos.x, boden + hoehe / 2, f.pos.z);
    // Feste, nur optische Drehung aus der Position — kein Zufall im Renderer.
    mesh.rotation.y = (f.pos.x * 0.7 + f.pos.z * 0.3) % Math.PI;
    mesh.isPickable = false;
    mesh.renderingGroupId = GROUP_WORLD;
    return { mesh, mat };
  };
  const syncFundstellen = (state: Readonly<SimState>): void => {
    const da = new Set<string>();
    const nah = state.player.pluendern?.stelle ?? null;
    for (const f of state.fundstellen) {
      // Schlüssel mit Art und Ort: Jede neue Sim fängt wieder bei `f1-0` an.
      const schluessel = `${f.id}|${f.art}|${f.pos.x}|${f.pos.y}|${f.pos.z}`;
      da.add(schluessel);
      let v = fundVisuals.get(schluessel);
      if (!v) {
        v = baueFundstelle(f);
        fundVisuals.set(schluessel, v);
      }
      v.mat.emissiveColor = !f.gefuellt
        ? fundLeer
        : f.id === nah
          ? fundNah
          : fundGlimmen;
    }
    for (const [id, v] of fundVisuals) {
      if (!da.has(id)) {
        v.mesh.dispose();
        v.mat.dispose();
        fundVisuals.delete(id);
      }
    }
  };

  // --- Lesbarkeit: Linien-Schilder, Zonen-Tore, Instand-Marker, Nacht-Lichter -
  const leitMeshes: Mesh[] = [];
  const leitMats: StandardMaterial[] = [];
  const leitTexturen: DynamicTexture[] = [];
  const nachtLichter: PointLight[] = [];

  const emissivMat = (
    name: string,
    farbe: readonly [number, number, number],
  ): StandardMaterial => {
    const m = new StandardMaterial(name, scene);
    m.disableLighting = true;
    m.emissiveColor = new Color3(farbe[0], farbe[1], farbe[2]);
    leitMats.push(m);
    return m;
  };

  // Statische Petroleum-/Sturmlaterne + kleiner Punktstrahler an einem
  // Orientierungspunkt — keine dynamischen Lichter, keine Animation. AP6-01d
  // (Spieltest-Korrektur 2): statt eines 0,5-m-Würfels („Feuertonne") eine
  // **4-Box-Greybox-Laterne** — Fuß-Tank, emissiver Glaszylinder, Deckel,
  // Bügel; ~0,25 × 0,5 m, ohne Kollider. Ein echtes Laternen-Modell ist
  // Backlog. Genutzt für `meta.lichter` (Sektor).
  let glasMat: StandardMaterial | null = null;
  let blechMat: StandardMaterial | null = null;
  const baueNachtLicht = (pos: Vec3, i: number): void => {
    glasMat ??= emissivMat("laterne_glas", [1, 0.72, 0.34]);
    blechMat ??= emissivMat("laterne_blech", [0.16, 0.14, 0.12]);
    const teil = (
      name: string,
      dx: number,
      dy: number,
      dz: number,
      w: number,
      h: number,
      d: number,
      mat: StandardMaterial,
    ): void => {
      const m = MeshBuilder.CreateBox(
        `${name}_${i}`,
        { width: w, height: h, depth: d },
        scene,
      );
      m.position.set(pos.x + dx, pos.y + dy, pos.z + dz);
      m.material = mat;
      m.isPickable = false;
      m.renderingGroupId = GROUP_WORLD;
      leitMeshes.push(m);
    };
    teil("lat_tank", 0, 0.06, 0, 0.24, 0.12, 0.24, blechMat);
    teil("lat_glas", 0, 0.28, 0, 0.19, 0.32, 0.19, glasMat);
    teil("lat_deckel", 0, 0.47, 0, 0.26, 0.06, 0.26, blechMat);
    teil("lat_buegel", 0, 0.56, 0, 0.05, 0.14, 0.05, blechMat);
    const licht = new PointLight(
      `laterne_l_${i}`,
      new Vector3(pos.x, pos.y + 0.45, pos.z),
      scene,
    );
    licht.diffuse = farbe3(NACHT.laterneFarbe);
    // Warmer Akzent-Schein über dem globalen Ambient-Boden, kein Scheinwerfer
    // (kein Washout). Kein Schatten (design.md §13).
    licht.intensity = NACHT.laterneIntensitaet;
    licht.range = NACHT.laterneReichweite;
    licht.falloffType = PointLight.FALLOFF_GLTF;
    nachtLichter.push(licht);
  };

  if (meta) {
    // Leit-„Spines" (AP4-05) werden seit AP5-05 nicht mehr gezeichnet;
    // `meta.spineRouten` bleibt als Datenmodell (KONZEPT.md §10).

    // Linien-Schild (FRONT) auf dem Rücken hinter dem Graben, Y-Billboard. Auf
    // der mittleren Traverse stünde es dem Spieler im Weg (HL-50).
    for (const [ab, text, z] of [
      [meta.frontLinie, "FRONT", meta.frontLinie.bounds.minZ + 1.5] as const,
    ]) {
      const tex = new DynamicTexture(
        `schild_${ab.id}`,
        { width: 256, height: 96 },
        scene,
        false,
      );
      tex.hasAlpha = true;
      const ctx = tex.getContext();
      ctx.fillStyle = "#12140f";
      ctx.fillRect(0, 0, 256, 96);
      tex.drawText(text, null, 68, "bold 56px sans-serif", "#e8e4c8", "");
      const mat = new StandardMaterial(`schildMat_${ab.id}`, scene);
      mat.diffuseTexture = tex;
      mat.emissiveColor = new Color3(0.5, 0.48, 0.4);
      mat.specularColor = new Color3(0, 0, 0);
      leitMats.push(mat);
      leitTexturen.push(tex);
      const schild = MeshBuilder.CreatePlane(
        `schild_${ab.id}`,
        { width: 2.4, height: 0.9 },
        scene,
      );
      schild.position.set((ab.bounds.minX + ab.bounds.maxX) / 2, 0.9, z);
      schild.billboardMode = 2; // BILLBOARDMODE_Y
      schild.material = mat;
      schild.isPickable = false;
      schild.renderingGroupId = GROUP_WORLD;
      leitMeshes.push(schild);
    }

    // HL-02: die Zonen-Tore (Pylone am Rückzugs-Übergang ins Hinterland)
    // entfallen — der Grabenabschnitt hat kein Hinterland mehr.

    // Nacht-Lichter (AP6-01): statische Feuertonnen / Leuchtfeuer.
    meta.lichter.forEach(baueNachtLicht);
  }

  // --- Stellung (HL-14): Drahtverhau vor den Nischen, Leuchtrakete --------
  // Je Nische zwei Reihen Holzpflöcke mit Drahtrollen dazwischen und
  // Drahtsträngen von Pflock zu Pflock. Gebaut einmal aus den Daten, sichtbar
  // nur, wenn die Sim Drahtzonen meldet (Upgrade gekauft).
  const drahtMeshes: Mesh[] = [];
  const strangMat = flachMat("draht_strang", 0.34, 0.34, 0.36);
  texturiere(strangMat, "metall", [0.86, 0.8, 0.73]);
  if (meta) {
    const PFLOCK_ABSTAND = 1.5;
    const PFLOCK_HOEHE = 1.0;
    meta.nischen.forEach((n) => {
      const z = n.drahtZone;
      if (!z) {
        return;
      }
      const boden = n.angriffsLinie.a.y;
      const reihen = [z.minZ + 0.4, z.maxZ - 0.4];
      const anzahl = Math.max(
        2,
        Math.floor((z.maxX - z.minX) / PFLOCK_ABSTAND) + 1,
      );
      const schritt = (z.maxX - z.minX) / (anzahl - 1);
      const pfloecke: Mesh[] = [];
      const rollen: Mesh[] = [];
      const linien: Vector3[][] = [];
      reihen.forEach((rz, ri) => {
        const oben: Vector3[] = [];
        const mitte: Vector3[] = [];
        for (let i = 0; i < anzahl; i += 1) {
          // Feste, nur optische Schräglage je Pflock — kein Zufall im Renderer.
          const x = z.minX + i * schritt;
          const p = MeshBuilder.CreateCylinder(
            `draht_pflock_${n.id}_${ri}_${i}`,
            {
              diameterTop: 0.06,
              diameterBottom: 0.08,
              height: PFLOCK_HOEHE,
              tessellation: 6,
            },
            scene,
          );
          p.position.set(x, boden + PFLOCK_HOEHE / 2, rz);
          p.rotation.z = ((i % 3) - 1) * 0.08;
          pfloecke.push(p);
          oben.push(new Vector3(x, boden + PFLOCK_HOEHE * 0.9, rz));
          mitte.push(new Vector3(x, boden + PFLOCK_HOEHE * 0.5, rz));
        }
        linien.push(oben, mitte);
      });
      // Schräge Stränge zwischen den Reihen (das Kreuz im Verhau).
      for (let i = 0; i < anzahl - 1; i += 1) {
        const x0 = z.minX + i * schritt;
        const x1 = x0 + schritt;
        linien.push([
          new Vector3(x0, boden + PFLOCK_HOEHE * 0.9, reihen[0]!),
          new Vector3(x1, boden + 0.15, reihen[1]!),
        ]);
        linien.push([
          new Vector3(x1, boden + PFLOCK_HOEHE * 0.9, reihen[0]!),
          new Vector3(x0, boden + 0.15, reihen[1]!),
        ]);
      }
      // Windungen statt einzelner isolierter Ringe. Unregelmäßige
      // Radien und Höhen; separat gemergte, texturierte Metallröhren.
      const mz = (z.minZ + z.maxZ) / 2;
      const windungen = Math.max(2, Math.round((z.maxX - z.minX) / 0.52));
      const pfad: Vector3[] = [];
      for (let i = 0; i <= windungen * 12; i++) {
        const t = i / (windungen * 12);
        const a = t * windungen * Math.PI * 2;
        const r = 0.37 + 0.035 * Math.sin(i * 0.39);
        pfad.push(
          new Vector3(
            z.minX + (z.maxX - z.minX) * t,
            boden + 0.41 + r * Math.cos(a),
            mz + r * Math.sin(a),
          ),
        );
      }
      rollen.push(
        MeshBuilder.CreateTube(
          `draht_rolle_${n.id}`,
          { path: pfad, radius: 0.012, tessellation: 5 },
          scene,
        ),
      );
      for (let i = 3; i < pfad.length; i += 7) {
        const p = pfad[i]!;
        linien.push([
          p.add(new Vector3(-0.027, -0.032, -0.023)),
          p.add(new Vector3(0.027, 0.032, 0.023)),
        ]);
      }
      const holz = Mesh.MergeMeshes(pfloecke, true, true);
      const draht = Mesh.MergeMeshes(rollen, true, true);
      const straenge = baueDraht(`draht_straenge_${n.id}`, linien, scene);
      for (const [m, mat] of [
        [holz, pflockMat],
        [draht, strangMat],
        [straenge, strangMat],
      ] as const) {
        if (!m) continue;
        if (mat) m.material = mat;
        m.isPickable = false;
        m.renderingGroupId = GROUP_WORLD;
        m.setEnabled(false);
        drahtMeshes.push(m);
      }
    });
  }
  let drahtSichtbar = false;

  // Die Leuchtrakete: ein Punktlicht und ein heller Glutpunkt, die über dem
  // Vorfeld aufsteigen und langsam sinken (Bahn aus `leuchtBahn`). Kein
  // Schatten (Setzung: Leistung).
  const leuchtLicht = new PointLight("leuchtrakete", Vector3.Zero(), scene);
  leuchtLicht.diffuse = farbe3(NACHT.leuchtFarbe);
  leuchtLicht.specular = new Color3(0, 0, 0);
  leuchtLicht.range = NACHT.leuchtReichweite;
  leuchtLicht.intensity = 0;
  const glutMat = new StandardMaterial("leuchtrakete_glut", scene);
  glutMat.disableLighting = true;
  glutMat.emissiveColor = farbe3(NACHT.leuchtFarbe);
  const glut = MeshBuilder.CreateSphere(
    "leuchtrakete_glut",
    { diameter: 0.5, segments: 6 },
    scene,
  );
  glut.material = glutMat;
  glut.isPickable = false;
  glut.renderingGroupId = GROUP_WORLD;
  glut.setEnabled(false);

  // #138: Die Sperre im Graben – vorerst ein Holzgestell (Platzhalter) aus
  // Einheitswürfeln, auf die Box der Sim skaliert; dazu die Vorschau beim
  // Halten von B (grün = passt, rot = kein Platz).
  const sperreMat = flachMat("sperre", 0.36, 0.26, 0.16);
  const sperreKoerper = MeshBuilder.CreateBox("sperre", { size: 1 }, scene);
  sperreKoerper.material = sperreMat;
  sperreKoerper.isPickable = false;
  sperreKoerper.setEnabled(false);
  const vorschauMat = new StandardMaterial("sperre_vorschau", scene);
  vorschauMat.disableLighting = true;
  vorschauMat.alpha = 0.35;
  const sperreVorschau = MeshBuilder.CreateBox(
    "sperre_vorschau",
    { size: 1 },
    scene,
  );
  sperreVorschau.material = vorschauMat;
  sperreVorschau.isPickable = false;
  sperreVorschau.setEnabled(false);
  const stelleBox = (
    m: Mesh,
    b: {
      minX: number;
      maxX: number;
      minY: number;
      maxY: number;
      minZ: number;
      maxZ: number;
    },
    hoehe = 1,
  ): void => {
    const h = (b.maxY - b.minY) * hoehe;
    m.position.set(
      (b.minX + b.maxX) / 2,
      b.minY + h / 2,
      (b.minZ + b.maxZ) / 2,
    );
    m.scaling.set(b.maxX - b.minX, h, b.maxZ - b.minZ);
  };
  const syncSperre = (s: Readonly<SimState>["stellung"]["sperre"]): void => {
    sperreKoerper.setEnabled(s.steht !== null);
    if (s.steht) {
      // Je mehr Schaden, desto niedriger (bis auf ein Drittel).
      const rest = s.steht.maxHp > 0 ? s.steht.hp / s.steht.maxHp : 0;
      stelleBox(sperreKoerper, s.steht.box, 1 / 3 + (2 / 3) * rest);
    }
    sperreVorschau.setEnabled(s.vorschau !== null);
    if (s.vorschau) {
      stelleBox(
        sperreVorschau,
        s.vorschau.box,
        0.15 + 0.85 * s.vorschau.anteil,
      );
      vorschauMat.emissiveColor = s.vorschau.ok
        ? new Color3(0.3, 0.9, 0.35)
        : new Color3(0.95, 0.25, 0.2);
    }
  };

  // #137: Feldtelefon und Einschläge im Vorfeld.
  const artillerieBild = erzeugeArtillerie(scene, GROUP_WORLD);

  const syncStellung = (
    stellung: Readonly<SimState>["stellung"],
    now: number,
  ): void => {
    syncSperre(stellung.sperre);
    const draht = stellung.drahtZonen.length > 0;
    if (draht !== drahtSichtbar) {
      drahtSichtbar = draht;
      for (const m of drahtMeshes) {
        m.setEnabled(draht);
      }
    }
    const r = stellung.leuchtrakete;
    if (r === null) {
      leuchtLicht.intensity = 0;
      glut.setEnabled(false);
      return;
    }
    const bahn = leuchtBahn(r.rest, r.dauer);
    // Leichtes Flackern des Magnesiumsatzes (nur optisch, aus der Uhrzeit).
    const flackern =
      0.92 + 0.08 * Math.sin(now * 0.023) * Math.sin(now * 0.011);
    leuchtLicht.position.set(r.pos.x, r.pos.y + bahn.hoehe, r.pos.z);
    leuchtLicht.intensity = NACHT.leuchtIntensitaet * bahn.staerke * flackern;
    glut.position.copyFrom(leuchtLicht.position);
    glut.setEnabled(bahn.staerke > 0.01);
  };

  const resize = () => engine.resize();
  window.addEventListener("resize", resize);
  engine.runRenderLoop(() => scene.render());

  const verlauf = createVerlauf<PlayerSnapshot>();

  const sync: Renderer["sync"] = (state, alpha, ereignisse) => {
    verlauf.aufnehmen(toSnapshot(state), state.tick);
    const prev = verlauf.prev;
    const curr = verlauf.curr;
    if (prev === null || curr === null) {
      return;
    }

    const t = Math.max(0, Math.min(1, alpha));
    camera.position.set(
      lerp(prev.x, curr.x, t),
      lerp(prev.y, curr.y, t) + EYE_HEIGHT,
      lerp(prev.z, curr.z, t),
    );
    // HL-03: alle Ereignisse der in diesem Frame gelaufenen Ticks, in
    // Reihenfolge. Jeder `schuss` startet den Schuss-Effekt neu; ein
    // `treffer`/`kill` übernimmt die Richtung des Schusses davor.
    const now = performance.now();
    let schussRichtung: Vec3 | null = null;
    for (const e of ereignisse) {
      if (e.art === "schuss") {
        schussSeit = now;
        schussWaffe = e.waffe;
        schussEffekt.ausloesen(e, now);
        huelsen.schuss(e.waffe, now);
        schussRichtung = e.richtung;
        continue;
      }
      // HL-04: Spaten – jeder Schlag schwingt das Viewmodel, Wucht auf
      // einen überlebenden Gegner gibt einen kurzen Bildschirmruck. Der
      // Dolch (HL-12) sticht stattdessen nach vorn.
      if (e.art === "schlag") {
        if (e.waffe === grabendolch.id) {
          stichSeit = now;
        } else if (e.waffe === faeuste.id) {
          faustSeit = now;
        } else {
          schlagSeit = now;
        }
        continue;
      }
      // HL-12: Waffenwechsel – die gezogene Waffe taucht von unten auf.
      if (e.art === "ziehen") {
        ziehenSeit = now;
        ziehenDauerMs = ZIEHEN_S[e.hand] * 1000;
        continue;
      }
      if (e.art === "wucht") {
        ruckSeit = now;
        continue;
      }
      if (e.art !== "treffer" && e.art !== "kill") {
        continue;
      }
      const v = enemyVisuals.get(e.gegnerId);
      const richtung = kippRichtung(schussRichtung, camera.position, e.pos);
      if (v && v.totSeit === null) {
        v.richtung = richtung;
        if (e.art === "kill") {
          const fall = wuerfleFall(richtung);
          v.fall = fall;
          // Kippt er zum Schützen hin, fällt er aufs Gesicht.
          const zumSchuetzen =
            fall.richtung.x * richtung.x + fall.richtung.z * richtung.z < 0;
          v.sterben = sterbeArt(e.kopf, zumSchuetzen);
        }
      }
      if (e.art === "treffer") {
        if (v) {
          v.zuckSeit = now;
        }
        if (e.kopf) {
          kopfSplitter.ausloesen(e.pos, richtung, now);
        }
      }
    }

    // Babylon: rotation.x positiv blickt nach unten -> pitch invertieren.
    // Der Kamerastoß kommt additiv nach oben dazu (Sim-Pitch bleibt unberührt),
    // die Summe ist auf das Pitch-Limit der Sim geklemmt (kein Überschlag).
    const stoss = schussEffekt.stoss(now);
    richteKamera(
      camera,
      pitchMitStoss(
        lerp(prev.pitch, curr.pitch, t),
        // HL-46: Das Schwanken ist der Zielpunkt der Sim; der Schuss geht dorthin.
        stoss.pitch + state.player.schwanken.pitch,
        PITCH_LIMIT,
      ),
      lerpAngle(prev.yaw, curr.yaw, t) + stoss.yaw + state.player.schwanken.yaw,
      bildschirmRuck(now - ruckSeit),
    );

    // HL-12: Mit dem Nahkampf in der Hand steht dessen Waffe in Ruhehaltung
    // im Bild; die Def-Id kommt aus den belegten Händen.
    const nahHand = state.player.hand === "nahkampf";
    const nahId =
      state.player.haende.find((h) => h.hand === "nahkampf")?.defId ??
      grabenspaten.id;
    const zieh = ZIEHEN_TIEFE * ziehenVersatz(now - ziehenSeit, ziehenDauerMs);

    // Spatenschwung: von unten links schräg nach vorn durchs Bild.
    const schwung = spatenSchwung(now - schlagSeit);
    spatenDreh.setEnabled(
      schwung > 0 || (nahHand && nahId === grabenspaten.id),
    );
    spatenDreh.position.y = -0.5 + 0.3 * schwung - zieh;
    spatenDreh.rotation.set(0.9 - 1.6 * schwung, 0, 0.7 - 1.3 * schwung);

    // Dolchstich: gerade nach vorn.
    const stich = dolchStich(now - stichSeit);
    const haltung = handhaltung(
      state.player.hand,
      nahId,
      state.player.dolchLinks,
      stich,
      zieh,
      schwung,
    );
    dolchDreh.setEnabled(haltung.dolchSichtbar);
    dolchDreh.position.y = DOLCH_Y - haltung.dolchSenkung;
    dolchDreh.position.z = DOLCH_Z + DOLCH_STICH_WEG * stich;

    // Faustschlag (HL-43): nur mit den Fäusten in der Hand sichtbar.
    const faustStoss = dolchStich(now - faustSeit);
    faustDreh.setEnabled(nahHand && nahId === faeuste.id);
    faustDreh.position.y = FAUST_Y - zieh + 0.08 * faustStoss;
    faustDreh.position.z = FAUST_Z + FAUST_STOSS_WEG * faustStoss;

    // HL-11: Ohne Schusswaffe in der Hand kein Viewmodel (nur der Nahkampf).
    const waffe = state.player.weapon;
    // Der vorherige Viewmodel-Zustand ist noch sichtbar (auch wenn die
    // Sim im Abschluss-Tick die Waffe wechselt). Erst abwerfen, dann das
    // geladene Magazin bzw. den geschlossenen Verschluss zeichnen.
    magazine.sync(
      state.magazine,
      now,
      (id) => {
        camera.getViewMatrix(true);
        return modelle.magazinAuswurfPunkt(id);
      },
      camera.rotation.y,
      state.player.vel,
      camera.position,
    );
    modelle.zeige(
      waffe?.defId ?? null,
      haltung.schusswaffenSenkung,
      waffe?.defId === schussWaffe ? now - schussSeit : Infinity,
      waffe?.ladeFortschritt ?? 0,
      state.player.zielen,
    );
    // Das Viewmodel sitzt an der Kamera; erst deren aktuelle Matrix berechnen,
    // damit der Auswurf auch beim Drehen und Zielen am Verschluss startet.
    huelsen.aktualisieren(
      now,
      waffe?.defId ?? null,
      () => {
        camera.getViewMatrix(true);
        return modelle.auswurfPunkt(waffe?.defId);
      },
      camera.rotation.y,
      camera.position.y - EYE_HEIGHT,
      state.player.vel,
      camera.position,
    );
    camera.fov = zielSichtfeld(
      sichtfeldGrad,
      waffe?.defId,
      state.player.zielen,
      state.player.genau,
    );
    schussEffekt.aktualisieren(now);
    kopfSplitter.aktualisieren(now);

    syncEnemies(state.enemies, now);
    zombies.aktualisiere(now);
    trefferKoerper.aktualisieren(state.enemies);
    syncBruestung(state.bruestung);
    syncStellung(state.stellung, now);
    artillerieBild.sync(state.artillerie);
    syncAbschnitt(state.abschnitt);
    syncFundstellen(state);

    // Schadens-Flash / Tod-Abdunkeln.
    const hp = state.player.hp;
    if (prevHp >= 0 && hp < prevHp) {
      damageFlashUntil = now + DAMAGE_FLASH_MS;
    }
    prevHp = hp;
    if (state.player.tot) {
      screenFxMat.emissiveColor.set(0.02, 0.02, 0.03);
      screenFxMat.alpha = 0.62;
    } else {
      screenFxMat.emissiveColor.set(0.7, 0, 0);
      screenFxMat.alpha =
        Math.max(0, (damageFlashUntil - now) / DAMAGE_FLASH_MS) * 0.4;
    }
  };

  return {
    drawCalls: () => letzteDrawCalls,
    setTrefferKoerper: (an) => trefferKoerper.setAn(an),
    setKiAnzeige: (an) => {
      kiAnzeige = an;
    },
    setSichtfeld: (grad) => {
      sichtfeldGrad = grad;
      camera.fov = sichtfeldRad(grad);
    },
    sync,
    springen: (state) => {
      huelsen.zuruecksetzen();
      magazine.springen(state.magazine);
      verlauf.springen(toSnapshot(state), state.tick);
      sync(state, 1, []);
    },
    dispose: () => {
      window.removeEventListener("resize", resize);
      engine.stopRenderLoop();
      ladeanzeige.remove();
      nachDemBild.remove();
      messung.dispose();
      schussEffekt.dispose();
      artillerieBild.dispose();
      kopfSplitter.dispose();
      trefferKoerper.dispose();
      huelsen.dispose();
      magazine.dispose();
      modelle.dispose();
      screenFx.material?.dispose();
      screenFx.dispose();
      for (const v of enemyVisuals.values()) {
        disposeEnemyVisual(v);
      }
      enemyVisuals.clear();
      zombies.dispose(); // erst die Kopien, dann die Vorlagen
      enemyBarBgMat.dispose();
      landmarkMesh?.dispose();
      landmarkMat?.dispose();
      for (const m of depotMeshes) {
        m.dispose();
      }
      depotMat?.dispose(false, true);
      depotDeckelMat?.dispose();
      // Sandsack-Material gehört der Palette (`oberflaecheMat`, unten).
      for (const v of segmentVisuals) {
        for (const m of v.bloecke) {
          m.dispose();
        }
        v.kegel.dispose();
      }
      segmentVisuals.length = 0;
      kegelMat?.dispose(false, true);
      for (const m of requisitMeshes) {
        m.dispose();
      }
      requisitMeshes = [];
      drahtMat.dispose();
      for (const m of drahtMeshes) {
        m.dispose();
      }
      pflockMat.dispose(false, true);
      balkenMat.dispose(false, true);
      strangMat.dispose();
      leuchtLicht.dispose();
      glut.dispose();
      glutMat.dispose();
      for (const v of fundVisuals.values()) {
        v.mesh.dispose();
        v.mat.dispose();
      }
      fundVisuals.clear();
      for (const m of leitMeshes) {
        m.dispose();
      }
      for (const l of nachtLichter) {
        l.dispose();
      }
      for (const m of leitMats) {
        m.dispose();
      }
      for (const t of leitTexturen) {
        t.dispose();
      }
      for (const m of zonenMat.values()) {
        m.dispose(false, true);
      }
      for (const m of oberflaecheMat.values()) {
        m.dispose(false, true);
      }
      // Die Welt-Meshes teilen sich diese Materialien (erst recht seit dem
      // Merge je Material) — sie werden hier einmal aufgeräumt, nicht je Mesh.
      groundMat.dispose(false, true);
      parapetMat.dispose(false, true);
      grenzeMat.dispose();
      umlandMat.dispose(false, true);
      for (const mesh of meshes) {
        mesh.dispose();
      }
      scene.dispose();
      engine.dispose();
    },
  };
}
