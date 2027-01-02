// HL-24: Alle Maße sind lokale Bildmaße an der Kamera. Bewegliche Teile
// hängen an eigenen Drehpunkten, die übrigen bleiben am jeweiligen Modell.
import {
  Color3,
  MeshBuilder,
  StandardMaterial,
  Texture,
  TransformNode,
  Vector3,
  type Scene,
  type Node,
  type Mesh,
} from "@babylonjs/core";
import { grabenflinteM97, enfeldMk3, karabinerM98 } from "../data/neue-waffen";
import {
  bauart,
  grabenkeule,
  grabenspaten,
  langgewehrM98,
  scharfspaten,
} from "../data/waffen";
import { viewmodelMass } from "./effekte";
import { weich } from "./sichtfeld";
import { baueSpielerarm, type Wippen } from "./spielerarme";
import {
  flintenForm,
  gewehrForm,
  pistoleForm,
  dolchForm,
  spatenForm,
  keulenForm,
  scharfspatenForm,
  kammerForm,
  knieForm,
  magazinForm,
  waffenOberflaeche,
  kurzgewehrForm,
  revolverForm,
  hahnForm,
} from "./waffenformen";

/**
 * Oberkante des Korns im Modell (HL-39): Beim Zielen liegt sie genau auf der
 * Sichtlinie der Kamera, die Kimme knapp darüber.
 */
const KORN_GEWEHR = { y: 0.039, h: 0.034 };
// P08: Korn höher, damit die Sichtlinie über den Gelenkbolzen geht und auf
// der Kerbe der Kimme am Kniegelenk liegt (Oberkante 0,066).
const KORN_PISTOLE = { y: 0.049, h: 0.034 };
// HL-71: Webbley, Visierung über der Trommelbrücke.
const KORN_REVOLVER = { y: 0.041, h: 0.026 };
const kornOben = (k: { y: number; h: number }) => k.y + k.h / 2;

function rampe(t: number, a: number, b: number) {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
}
// HL-38: Die Hülse verlässt den Verschluss am Ende des Rücklaufs.
export const AUSWURF_M97_MS = 370;
export const AUSWURF_M98_MS = 480;
export function bewegung(ms: number, laden: number) {
  const ladung = rampe(laden, 0, 0.32) - rampe(laden, 0.72, 1);
  const hub = rampe(ms, 110, 260) - rampe(ms, 800, 1020);
  const weg = rampe(ms, 260, AUSWURF_M98_MS) - rampe(ms, 560, 800);
  return {
    hub: Math.max(hub, ladung),
    weg: Math.max(weg, rampe(laden, 0.14, 0.38) - rampe(laden, 0.72, 0.92)),
    ladung,
  };
}

export function baueWaffen(scene: Scene, kamera: Node, gruppe: number) {
  function knoten(name: string, parent: Node = kamera) {
    const teil = new TransformNode(name, scene);
    teil.parent = parent;
    return teil;
  }
  function material(name: string, farbe: string, glanz: number) {
    const m = new StandardMaterial(name, scene);
    m.diffuseColor = Color3.FromHexString(farbe);
    m.specularColor = new Color3(glanz, glanz, glanz);
    m.emissiveColor = m.diffuseColor.scale(0.13);
    return m;
  }
  const holz = material("Nussbaum", "#805033", 0.08);
  const griff = material("Griffschalen", "#533425", 0.05);
  const stahl = material("Brünierung", "#454544", 0.24);
  const kante = material("Blankstahl", "#888680", 0.35);
  const dunkel = material("Eisen", "#242628", 0.12);
  // HL-57: die freiliegende Kornklinge bleibt auch bei Nacht als matter
  // Stahl sichtbar. Kein Leuchtpunkt und kein zusätzliches Mesh.
  const korn = material("Kornstahl", "#A39E92", 0.12);
  korn.emissiveColor = korn.diffuseColor.scale(0.32);
  const messing = material("Messing", "#B28946", 0.38);
  holz.diffuseTexture = waffenOberflaeche(scene, "holz");
  stahl.diffuseTexture = waffenOberflaeche(scene, "stahl");
  // HL-43: Fäuste – Haut und feldgrauer Ärmel, einfache Formen.
  const haut = material("Haut", "#C89A7A", 0.04);
  const tuch = material("Feldgrau", "#5E6250", 0.02);
  // HL-67: grober Wollstoff. Das Bild ist im Mittel 0,785 hell, die Farbe
  // gleicht das aus.
  const gewebe = new Texture("assets/texturen/tuch.webp", scene);
  gewebe.uScale = 1;
  gewebe.vScale = 2;
  gewebe.anisotropicFilteringLevel = 4;
  tuch.diffuseTexture = gewebe;
  tuch.diffuseColor.scaleInPlace(1 / 0.785);
  tuch.emissiveColor.scaleInPlace(1 / 0.785);
  type Punkt = [number, number, number];
  function teil(m: Mesh, p: Node, mat: StandardMaterial, ort: Punkt) {
    m.parent = p;
    m.position.set(...ort);
    m.material = mat;
    m.isPickable = false;
    m.renderingGroupId = gruppe;
    return m;
  }
  function block(
    name: string,
    p: Node,
    mat: StandardMaterial,
    ort: Punkt,
    [width, height, depth]: Punkt,
  ) {
    return teil(
      MeshBuilder.CreateBox(name, { width, height, depth }, scene),
      p,
      mat,
      ort,
    );
  }
  function rund(
    name: string,
    p: Node,
    mat: StandardMaterial,
    ort: Punkt,
    d: number,
    h: number,
    oben = d,
  ) {
    return teil(
      MeshBuilder.CreateCylinder(
        name,
        { height: h, diameterTop: oben, diameterBottom: d, tessellation: 10 },
        scene,
      ),
      p,
      mat,
      ort,
    );
  }
  const gewehr = knoten("M98"),
    enfeld = knoten("Enfeld"),
    karabiner = knoten("Karabiner"),
    pistole = knoten("P08"),
    revolver = knoten("Webbley"),
    dolch = knoten("Dolch"),
    spaten = knoten("Spaten"),
    keule = knoten("Grabenkeule"),
    scharf = knoten("Geschärfter Spaten"),
    faust = knoten("Faust");
  const ersatz = knoten("Übrige Langwaffen");
  const mass = viewmodelMass(langgewehrM98.id);
  block(
    "Langwaffe",
    ersatz,
    stahl,
    [0, 0, 0],
    [mass.breite, mass.hoehe, mass.tiefe],
  );
  const szene = { scene, gruppe };
  const farben = { holz, griff, stahl, kante, dunkel, messing, korn };
  const flinte = knoten("M97");
  const pumpgriff = knoten("M97-Pumpgriff", flinte);
  flintenForm(szene, flinte, pumpgriff, farben, kornOben(KORN_GEWEHR));
  const patrone = knoten("M97-Patrone", flinte);
  const pappe = material("Patronenpappe", "#993B25", 0.08);
  rund("M97-Hülse", patrone, pappe, [0, 0, 0.005], 0.032, 0.063).rotation.x =
    Math.PI / 2;
  rund("M97-Boden", patrone, messing, [0, 0, -0.03], 0.035, 0.014).rotation.x =
    Math.PI / 2;
  patrone.setEnabled(false);
  gewehrForm(szene, gewehr, farben, KORN_GEWEHR);
  kurzgewehrForm(szene, enfeld, farben, KORN_GEWEHR, "enfeld");
  kurzgewehrForm(szene, karabiner, farben, KORN_GEWEHR, "karabiner");
  function repetierteile(p: TransformNode, name: string) {
    const prefix = p === gewehr ? "" : name + "-";
    const kammer = knoten(prefix + "Kammer", p);
    kammer.position.set(0, 0.01, -0.16);
    kammerForm(szene, kammer, farben);
    const streifen = knoten(prefix + "Ladestreifen", p);
    block(
      prefix + "Halter",
      streifen,
      stahl,
      [0, 0, -0.101],
      [0.038, 0.102, 0.008],
    );
    const patronen = knoten(prefix + "Streifenpatronen", streifen);
    for (let i = 0; i < 5; i++)
      rund(
        prefix + "Patrone",
        patronen,
        messing,
        [0, i * 0.018 - 0.036, -0.074],
        0.016,
        0.055,
      ).rotation.x = Math.PI / 2;
    return { kammer, streifen, patronen };
  }
  const repetierer = new Map([
    [gewehr, repetierteile(gewehr, "M98")],
    [enfeld, repetierteile(enfeld, "Enfeld")],
    [karabiner, repetierteile(karabiner, "Karabiner")],
  ]);
  const heft = knoten("Griff", pistole);
  heft.position.set(0, -0.02, -0.078);
  heft.rotation.x = 0.39;
  pistoleForm(szene, pistole, heft, farben, KORN_PISTOLE);
  const magazin = magazinForm(szene, heft, farben);
  const knie = knoten("Kniegelenk", pistole);
  knie.position.set(0, 0.032, 0.018);
  knieForm(szene, knie, farben);
  // Kimme mit Kerbe (HL-39): zwei Backen, Oberkante auf der Sichtlinie.
  for (const x of [-0.01, 0.01])
    block("Kimme", knie, kante, [x, 0.024, -0.113], [0.005, 0.02, 0.01]);
  // HL-71b: der Webbley kippt mit Trommel und Lauf nach vorn.
  const revolverHeft = knoten("Revolvergriff", revolver);
  revolverHeft.position.set(0, -0.022, -0.098);
  revolverHeft.rotation.x = 0.42;
  const kippgelenk = knoten("Webbley-Kippgelenk", revolver);
  kippgelenk.setPivotPoint(new Vector3(0, -0.036, 0.039));
  const trommel = knoten("Trommelachse", kippgelenk);
  trommel.position.set(0, -0.002, 0);
  revolverForm(
    szene,
    revolver,
    revolverHeft,
    kippgelenk,
    trommel,
    farben,
    KORN_REVOLVER,
  );
  const ladepatrone = rund(
    "Webbley-Ladepatrone",
    revolver,
    messing,
    [0, 0, 0],
    0.012,
    0.034,
  );
  ladepatrone.rotation.x = Math.PI / 2;
  ladepatrone.setEnabled(false);
  const hahn = knoten("Hahnachse", revolver);
  hahn.position.set(0, 0.002, -0.112);
  hahnForm(szene, hahn, farben);
  dolchForm(szene, dolch, farben);
  spatenForm(szene, spaten, farben);
  // HL-72: eigene Nahkampfmodelle, gemeinsame Drehknoten wie beim Spaten.
  keulenForm(szene, keule, farben);
  scharfspatenForm(szene, scharf, farben);
  /** Alles, was geschwungen wird (gleiche Bewegung), je Waffen-Id. */
  const schlagwaffen: ReadonlyMap<string, TransformNode> = new Map([
    [grabenspaten.id, spaten],
    [grabenkeule.id, keule],
    [scharfspaten.id, scharf],
  ]);
  // Faust (HL-43): Ärmel von unten, darauf die geballte Hand mit Knöcheln.
  rund("Ärmel", faust, tuch, [0, 0.08, 0], 0.11, 0.2, 0.095);
  rund("Handgelenk", faust, haut, [0, 0.2, 0], 0.07, 0.05, 0.068);
  // Abgerundete, facettierte Faust mit einzeln sichtbaren Knöcheln.
  const faustForm = (name: string, ort: Punkt, mass: Punkt) => {
    const m = teil(
      MeshBuilder.CreateSphere(name, { diameter: 1, segments: 5 }, scene),
      faust,
      haut,
      ort,
    );
    m.scaling.set(...mass);
  };
  faustForm("Hand", [0, 0.27, 0], [0.095, 0.095, 0.075]);
  for (let i = 0; i < 4; i++)
    faustForm(
      "Knöchel",
      [-0.033 + 0.022 * i, 0.308 - 0.003 * i, 0.016],
      [0.028, 0.035, 0.047],
    );
  faustForm("Daumen", [0.041, 0.267, 0.03], [0.032, 0.065, 0.039]);
  // HL-54: Zwei echte Griffe je Schusswaffe, Nahkampf mit Hand am Stiel.
  // Die Ärmel verbinden das Handgelenk mit einem Punkt unterhalb der Kamera.
  const arm = (p: TransformNode, name: string, seite: -1 | 1, weite = 1) =>
    baueSpielerarm(scene, p, name, seite, haut, tuch, gruppe, weite);
  const gewehrArme = new Map(
    [gewehr, enfeld, karabiner, flinte].map((p) => [
      p,
      {
        rechts: arm(p, p.name + " rechts", 1),
        links: arm(p, p.name + " links", -1, 0.9),
      },
    ]),
  );
  const pistoleRechts = arm(pistole, "P08 rechts", 1, 0.78);
  const pistoleLinks = arm(pistole, "P08 links", -1, 0.78);
  const revolverRechts = arm(revolver, "Webbley rechts", 1, 0.78);
  const revolverLinks = arm(revolver, "Webbley links", -1, 0.78);
  const ersatzRechts = arm(ersatz, "Langwaffe rechts", 1, 0.7);
  const ersatzLinks = arm(ersatz, "Langwaffe links", -1, 0.7);
  arm(dolch, "Dolch", -1, 0.7).pose([0, 0.31, 0], [0, 0, 0], [-0.13, -0.17, 0]);
  arm(spaten, "Spaten", -1, 0.65).pose(
    [0, 0.19, 0],
    [0, 0, 0],
    [-0.15, -0.17, 0],
  );
  const modelle = [
    gewehr,
    enfeld,
    karabiner,
    flinte,
    pistole,
    revolver,
    ersatz,
  ];
  const modellFuer = (id: string) => {
    if (id === grabenflinteM97.id) return flinte;
    if (id === enfeldMk3.id) return enfeld;
    if (id === karabinerM98.id) return karabiner;
    switch (bauart(id)) {
      case "gewehr":
        return gewehr;
      case "pistole":
        return pistole;
      case "revolver":
        return revolver;
      default:
        return ersatz;
    }
  };
  function zeige(
    id: string | null,
    senkung: number,
    alter: number,
    laden: number,
    zielen = 0,
    wippen: Wippen = { x: 0, y: 0, roll: 0 },
  ) {
    const aktiv = id ? modellFuer(id) : null;
    for (const m of modelle)
      if (m.isEnabled(false) !== (m === aktiv)) m.setEnabled(m === aktiv);
    if (!aktiv || !id) return;
    const { x, z } = viewmodelMass(id);
    const { hub, weg, ladung } = bewegung(alter, laden);
    // HL-39: Beim Zielen wandert die Waffe in die Bildmitte, das Korn auf
    // die Sichtlinie.
    const a = weich(zielen);
    // Beim Lösen des Magazins die P08 etwas anheben, damit dessen
    // Austrittsstelle nicht unter dem unteren Bildschirmrand liegt.
    const anheben =
      aktiv === pistole
        ? 0.12 * rampe(laden, 0.2, 0.85)
        : aktiv === revolver
          ? 0.085 * ladung
          : 0;
    const huefte = -0.15 - 0.055 * ladung + anheben;
    const visier =
      aktiv === pistole
        ? -kornOben(KORN_PISTOLE)
        : aktiv === flinte || repetierer.has(aktiv)
          ? -kornOben(KORN_GEWEHR)
          : aktiv === revolver
            ? -kornOben(KORN_REVOLVER)
            : -viewmodelMass(id).hoehe / 2;
    aktiv.position.set(
      x * (1 - a) + wippen.x,
      huefte + (visier - huefte) * a - senkung + wippen.y,
      z,
    );
    aktiv.rotation.z = ladung * 0.36 + wippen.roll;
    aktiv.rotation.y = aktiv === ersatz ? 0 : -0.12 * (1 - a);
    const teile = repetierer.get(aktiv);
    if (teile) {
      const { kammer, streifen, patronen } = teile;
      kammer.rotation.z = hub * 1.12;
      kammer.position.z = -0.16 - 0.108 * weg;
      // Patronen hineindrücken, danach den leeren Streifen lösen.
      streifen.setEnabled(laden > 0.32);
      patronen.setEnabled(laden < 0.72);
      streifen.position.y =
        0.185 - 0.195 * rampe(laden, 0.32, 0.71) + 0.12 * rampe(laden, 0.72, 1);
    }
    magazin.position.y = -0.1 - 0.12 * rampe(laden, 0.1, 1);
    knie.rotation.x =
      0.72 * Math.max(ladung, rampe(alter, 0, 55) - rampe(alter, 55, 145));
    // Die vorhandenen Verschluss-/Magazin-Fortschritte geben den Takt vor.
    if (teile) {
      const { kammer, streifen } = teile;
      const arme = gewehrArme.get(aktiv)!;
      const greift = Math.max(hub, weg);
      const streifenGriff =
        laden > 0
          ? rampe(laden, 0.08, 0.32) * (1 - rampe(laden, 0.72, 0.98))
          : 0;
      const griffX =
        0.091 * Math.cos(kammer.rotation.z) +
        0.025 * Math.sin(kammer.rotation.z);
      const griffY =
        0.01 +
        0.091 * Math.sin(kammer.rotation.z) -
        0.025 * Math.cos(kammer.rotation.z);
      const griffZ = kammer.position.z - 0.069;
      const mix = (a: number, b: number, t: number) => a + (b - a) * t;
      arme.rechts.pose(
        [
          mix(mix(0, griffX, greift), 0.037, streifenGriff),
          mix(
            mix(-0.066, griffY, greift),
            streifen.position.y + 0.014,
            streifenGriff,
          ),
          mix(mix(-0.31, griffZ, greift), -0.085, streifenGriff),
        ],
        [0.15, 0, greift * 0.6],
        [0.19, -0.25, -0.77],
      );
      arme.links.pose(
        [0, -0.041, aktiv === karabiner ? 0.115 : 0.15],
        [Math.PI / 2, 0, 0],
        [-0.23, -0.23, -0.72],
      );
    } else if (aktiv === flinte) {
      const arme = gewehrArme.get(flinte)!;
      const pump = rampe(alter, 160, AUSWURF_M97_MS) - rampe(alter, 410, 660);
      pumpgriff.position.z = -0.085 * pump;
      const kick = rampe(alter, 0, 45) - rampe(alter, 45, 190);
      flinte.position.z -= 0.067 * kick;
      flinte.rotation.x = -0.07 * kick;
      flinte.rotation.z += 0.58 * ladung;
      flinte.position.y += 0.105 * ladung;
      const druck = rampe(laden, 0.21, 0.76);
      patrone.setEnabled(laden > 0.1 && laden < 0.78);
      patrone.position.set(
        -0.084 * (1 - druck),
        -0.133 + 0.095 * druck,
        -0.16 + 0.098 * druck,
      );
      arme.rechts.pose([0, -0.066, -0.31], [0.15, 0, 0], [0.19, -0.25, -0.77]);
      const griffZ = 0.164 + pumpgriff.position.z;
      arme.links.pose(
        [
          ladung * (patrone.position.x - 0.024),
          -0.048 + ladung * (patrone.position.y + 0.017),
          griffZ + ladung * (patrone.position.z - 0.026 - griffZ),
        ],
        [Math.PI / 2, 0, -0.6 * ladung],
        [-0.23, -0.23, -0.72],
      );
    } else if (aktiv === pistole) {
      pistoleRechts.pose(
        [0, -0.098, -0.113],
        [0.39, 0, 0],
        [0.2, -0.28, -0.45],
      );
      const wechseln = rampe(laden, 0.04, 0.3) * (1 - rampe(laden, 0.85, 1));
      pistoleLinks.pose(
        [
          -0.025 - 0.048 * wechseln,
          -0.12 + wechseln * (magazin.position.y + 0.025),
          -0.11 - 0.025 * wechseln,
        ],
        [0.22, 0, -0.35 - 0.3 * wechseln],
        [-0.19, -0.28, -0.45],
      );
    } else if (aktiv === revolver) {
      // Pro Sim-Ladeblock bewegt die linke Hand genau eine Patrone;
      // die rechte bleibt am Griff. Bei Abbruch ist Fortschritt 0.
      const oeffnen = rampe(laden, 0, 0.18) - rampe(laden, 0.84, 1);
      const greifen = rampe(laden, 0.08, 0.3) - rampe(laden, 0.75, 1);
      const einsetzen = rampe(laden, 0.32, 0.64);
      kippgelenk.rotation.x = 0.84 * oeffnen;
      const handX = -0.025 - greifen * (0.075 - 0.078 * einsetzen);
      const handY = -0.12 + greifen * (0.035 + 0.13 * einsetzen);
      const handZ = -0.11 + greifen * (0.035 + 0.045 * einsetzen);
      revolverRechts.pose(
        [0, -0.098, -0.126],
        [0.42, 0, 0],
        [0.2, -0.28, -0.45],
      );
      revolverLinks.pose(
        [handX, handY, handZ],
        [0.22 + oeffnen * 0.55, 0, -0.35],
        [-0.19, -0.28, -0.45],
      );
      ladepatrone.setEnabled(laden > 0.17 && laden < 0.65);
      ladepatrone.position.set(handX + 0.024, handY + 0.032, handZ + 0.035);
      ladepatrone.rotation.x = Math.PI / 2 + 0.84 * oeffnen;
    } else {
      ersatzRechts.pose([0, -0.035, -0.12], [0, 0, 0], [0.19, -0.25, -0.77]);
      ersatzLinks.pose(
        [0, -0.028, 0.1],
        [Math.PI / 2, 0, 0],
        [-0.23, -0.23, -0.72],
      );
    }
    // HL-71: Der Hahn schlägt beim Schuss vor und spannt sich mit dem Abzug;
    // die Trommel dreht je Schuss und je geladener Patrone eine Kammer weiter.
    hahn.rotation.x = -0.6 * (rampe(alter, 60, 260) - rampe(alter, 300, 420));
    trommel.rotation.z =
      (Math.PI / 3) *
      Math.max(rampe(alter, 60, 260) % 1, rampe(laden, 0.6, 1) % 1);
  }
  zeige(null, 0, Infinity, 0);
  return {
    gewehr,
    enfeld,
    karabiner,
    pistole,
    revolver,
    dolch,
    spaten,
    schlagwaffen,
    faust,
    zeige,
    /** Austritt am bewegten Viewmodel, in Weltkoordinaten. */
    auswurfPunkt(id: string | undefined) {
      // Der Revolver behält seine Hülsen in der Trommel.
      const art = bauart(id);
      const modell =
        (id === grabenflinteM97.id || art === "gewehr" || art === "pistole") &&
        id
          ? modellFuer(id)
          : null;
      if (!modell?.isEnabled()) return null;
      const lokal =
        art === "gewehr" || modell === flinte
          ? new Vector3(0.032, 0.038, -0.105)
          : new Vector3(0.029, 0.045, 0.018);
      return Vector3.TransformCoordinates(
        lokal,
        modell.computeWorldMatrix(true),
      );
    },
    /** Position am Ende der Ladebewegung, bevor das neue Magazin erscheint. */
    magazinAuswurfPunkt(id: string) {
      if (id === grabenflinteM97.id && flinte.isEnabled())
        return patrone.computeWorldMatrix(true).getTranslation();
      if (bauart(id) === "pistole" && pistole.isEnabled())
        return Vector3.TransformCoordinates(
          new Vector3(0, -0.22, 0),
          heft.computeWorldMatrix(true),
        );
      const modell = modellFuer(id);
      if (bauart(id) === "gewehr" && modell.isEnabled())
        return Vector3.TransformCoordinates(
          new Vector3(0, 0.11, -0.101),
          modell.computeWorldMatrix(true),
        );
      return null;
    },
    dispose() {
      for (const m of [...modelle, dolch, ...schlagwaffen.values(), faust])
        m.dispose();
      for (const mat of [
        stahl,
        holz,
        griff,
        dunkel,
        kante,
        korn,
        messing,
        pappe,
        haut,
        tuch,
      ])
        mat.dispose(false, true);
    },
  };
}
