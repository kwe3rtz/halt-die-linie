// HL-24: Alle Maße sind lokale Bildmaße an der Kamera. Bewegliche Teile
// hängen an eigenen Drehpunkten, die übrigen bleiben am jeweiligen Modell.
import {
  Color3,
  MeshBuilder,
  StandardMaterial,
  TransformNode,
  Vector3,
  type Scene,
  type Node,
  type Mesh,
} from "@babylonjs/core";
import { enfeldMk3, karabinerM98 } from "../data/neue-waffen";
import { bauart, langgewehrM98 } from "../data/waffen";
import { viewmodelMass } from "./effekte";
import { weich } from "./sichtfeld";
import {
  gewehrForm,
  pistoleForm,
  dolchForm,
  spatenForm,
  kammerForm,
  knieForm,
  magazinForm,
  waffenOberflaeche,
  enfeldTeile,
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
/** HL-71, Platzhalter: der Karabiner ist das Gewehrmodell, kürzer. */
const KARABINER_LAENGE = 0.82;
const kornOben = (k: { y: number; h: number }) => k.y + k.h / 2;

function rampe(t: number, a: number, b: number) {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
}
// HL-38: Die Hülse verlässt den Verschluss am Ende des Rücklaufs.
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
    pistole = knoten("P08"),
    revolver = knoten("Webbley"),
    dolch = knoten("Dolch"),
    spaten = knoten("Spaten"),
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
  gewehrForm(szene, gewehr, farben, KORN_GEWEHR);
  const kammer = knoten("Kammer", gewehr);
  kammer.position.set(0, 0.01, -0.16);
  kammerForm(szene, kammer, farben);
  const streifen = knoten("Ladestreifen", gewehr);
  block("Halter", streifen, stahl, [0, 0, -0.101], [0.038, 0.102, 0.008]);
  const patronen = knoten("Streifenpatronen", streifen);
  for (let i = 0; i < 5; i++)
    rund(
      "Patrone",
      patronen,
      messing,
      [0, i * 0.018 - 0.036, -0.074],
      0.016,
      0.055,
    ).rotation.x = Math.PI / 2;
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
  // HL-71: Platzhalter für die neuen Waffen; Enfeld und Karabiner teilen sich
  // Verschluss, Ladestreifen und Bewegung mit dem M98.
  const enfeld = enfeldTeile(szene, gewehr, farben);
  const revolverHeft = knoten("Revolvergriff", revolver);
  revolverHeft.position.set(0, -0.022, -0.098);
  revolverHeft.rotation.x = 0.42;
  const trommel = knoten("Trommelachse", revolver);
  trommel.position.set(0, -0.002, 0);
  revolverForm(szene, revolver, revolverHeft, trommel, farben, KORN_REVOLVER);
  const hahn = knoten("Hahnachse", revolver);
  hahn.position.set(0, 0.012, -0.112);
  hahnForm(szene, hahn, farben);
  dolchForm(szene, dolch, farben);
  spatenForm(szene, spaten, farben);
  // Faust (HL-43): Ärmel von unten, darauf die geballte Hand mit Knöcheln.
  rund("Ärmel", faust, tuch, [0, 0.08, 0], 0.11, 0.2, 0.095);
  rund("Handgelenk", faust, haut, [0, 0.2, 0], 0.07, 0.05, 0.068);
  block("Hand", faust, haut, [0, 0.27, 0], [0.095, 0.1, 0.075]);
  block("Knöchel", faust, haut, [0, 0.325, 0.01], [0.1, 0.025, 0.07]);
  block("Daumen", faust, haut, [0.045, 0.27, 0.03], [0.025, 0.07, 0.03]);
  const modelle = [gewehr, pistole, revolver, ersatz];
  const modellFuer = (id: string) => {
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
  ) {
    const aktiv = id ? modellFuer(id) : null;
    for (const m of modelle)
      if (m.isEnabled(false) !== (m === aktiv)) m.setEnabled(m === aktiv);
    if (!aktiv || !id) return;
    for (const m of enfeld) m.setEnabled(id === enfeldMk3.id);
    gewehr.scaling.z = id === karabinerM98.id ? KARABINER_LAENGE : 1;
    const { x, z } = viewmodelMass(id);
    const { hub, weg, ladung } = bewegung(alter, laden);
    // HL-39: Beim Zielen wandert die Waffe in die Bildmitte, das Korn auf
    // die Sichtlinie.
    const a = weich(zielen);
    // Beim Lösen des Magazins die P08 etwas anheben, damit dessen
    // Austrittsstelle nicht unter dem unteren Bildschirmrand liegt.
    const anheben = aktiv === pistole ? 0.12 * rampe(laden, 0.2, 0.85) : 0;
    const huefte = -0.15 - 0.055 * ladung + anheben;
    const visier =
      aktiv === pistole
        ? -kornOben(KORN_PISTOLE)
        : aktiv === gewehr
          ? -kornOben(KORN_GEWEHR)
          : aktiv === revolver
            ? -kornOben(KORN_REVOLVER)
            : -viewmodelMass(id).hoehe / 2;
    aktiv.position.set(
      x * (1 - a),
      huefte + (visier - huefte) * a - senkung,
      z,
    );
    aktiv.rotation.z = ladung * 0.36;
    aktiv.rotation.y = aktiv === ersatz ? 0 : -0.12 * (1 - a);
    kammer.rotation.z = hub * 1.12;
    kammer.position.z = -0.16 - 0.108 * weg;
    // HL-45: Patronen hineindrücken, danach den leeren Streifen lösen.
    // Das alte P08-Magazin verlässt den Griff am Ende des Nachladeblocks.
    streifen.setEnabled(laden > 0.32);
    patronen.setEnabled(laden < 0.72);
    streifen.position.y =
      0.185 - 0.195 * rampe(laden, 0.32, 0.71) + 0.12 * rampe(laden, 0.72, 1);
    magazin.position.y = -0.1 - 0.12 * rampe(laden, 0.1, 1);
    knie.rotation.x =
      0.72 * Math.max(ladung, rampe(alter, 0, 55) - rampe(alter, 55, 145));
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
    pistole,
    revolver,
    dolch,
    spaten,
    faust,
    zeige,
    /** Austritt am bewegten Viewmodel, in Weltkoordinaten. */
    auswurfPunkt(id: string | undefined) {
      // Der Revolver behält seine Hülsen in der Trommel.
      const art = bauart(id);
      const modell =
        art === "gewehr" ? gewehr : art === "pistole" ? pistole : null;
      if (!modell?.isEnabled()) return null;
      const lokal =
        art === "gewehr"
          ? new Vector3(0.032, 0.038, -0.105)
          : new Vector3(0.029, 0.045, 0.018);
      return Vector3.TransformCoordinates(
        lokal,
        modell.computeWorldMatrix(true),
      );
    },
    /** Position am Ende der Ladebewegung, bevor das neue Magazin erscheint. */
    magazinAuswurfPunkt(id: string) {
      if (bauart(id) === "pistole" && pistole.isEnabled())
        return Vector3.TransformCoordinates(
          new Vector3(0, -0.22, 0),
          heft.computeWorldMatrix(true),
        );
      if (bauart(id) === "gewehr" && gewehr.isEnabled())
        return Vector3.TransformCoordinates(
          new Vector3(0, 0.11, -0.101),
          gewehr.computeWorldMatrix(true),
        );
      return null;
    },
    dispose() {
      for (const m of [...modelle, dolch, spaten, faust]) m.dispose();
      for (const mat of [
        stahl,
        holz,
        griff,
        dunkel,
        kante,
        korn,
        messing,
        haut,
        tuch,
      ])
        mat.dispose(false, true);
    },
  };
}
