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
import { pistoleP08, langgewehrM98 } from "../data/waffen";
import { viewmodelMass } from "./effekte";
import { weich } from "./sichtfeld";

/**
 * Oberkante des Korns im Modell (HL-39): Beim Zielen liegt sie genau auf der
 * Sichtlinie der Kamera, die Kimme knapp darüber.
 */
const KORN_GEWEHR = { y: 0.035, h: 0.026 };
// P08: Korn höher, damit die Sichtlinie über den Gelenkbolzen geht und auf
// der Kerbe der Kimme am Kniegelenk liegt (Oberkante 0,058).
const KORN_PISTOLE = { y: 0.045, h: 0.026 };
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
  const holz = material("Nussbaum", "#895034", 0.08);
  const griff = material("Griffschalen", "#533425", 0.05);
  const stahl = material("Brünierung", "#414950", 0.32);
  const kante = material("Blankstahl", "#919899", 0.48);
  const dunkel = material("Eisen", "#242628", 0.12);
  const messing = material("Messing", "#B28946", 0.38);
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
  function lauf(p: Node, ort: Punkt, d: number, l: number) {
    const m = rund("Lauf", p, stahl, ort, d, l);
    m.rotation.x = Math.PI / 2;
  }
  const gewehr = knoten("M98"),
    pistole = knoten("P08"),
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
  // Gewehr: der Hinterschaft läuft unter die Kamera aus.
  block(
    "Hinterschaft",
    gewehr,
    holz,
    [0, -0.077, -0.46],
    [0.082, 0.114, 0.35],
  ).rotation.x = -0.19;
  block("Schaft", gewehr, holz, [0, -0.032, -0.165], [0.072, 0.072, 0.32]);
  block("Vorderschaft", gewehr, holz, [0, -0.022, 0.149], [0.054, 0.05, 0.33]);
  lauf(gewehr, [0, 0.009, 0.207], 0.033, 0.47);
  for (const z of [0.075, 0.27]) {
    block("Laufring", gewehr, stahl, [0, -0.01, z], [0.06, 0.076, 0.018]);
  }
  block(
    "Korn",
    gewehr,
    dunkel,
    [0, KORN_GEWEHR.y, 0.416],
    [0.008, KORN_GEWEHR.h, 0.014],
  );
  block("Visierbasis", gewehr, stahl, [0, 0.027, 0.014], [0.043, 0.021, 0.09]);
  for (const x of [-0.015, 0.015])
    block("Kimme", gewehr, kante, [x, 0.045, -0.022], [0.012, 0.016, 0.012]);
  const kammer = knoten("Kammer", gewehr);
  kammer.position.set(0, 0.01, -0.16);
  rund("Verschluss", kammer, kante, [0, 0, 0], 0.044, 0.21).rotation.x =
    Math.PI / 2;
  rund(
    "Kammerstängel",
    kammer,
    stahl,
    [0.051, 0, -0.069],
    0.014,
    0.077,
  ).rotation.z = Math.PI / 2;
  teil(
    MeshBuilder.CreateSphere("Knauf", { diameter: 0.038, segments: 6 }, scene),
    kammer,
    stahl,
    [0.092, 0, -0.069],
  );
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
  // P08 mit schrägen Griffschalen, schmalem Lauf und Kniegelenk.
  block("Rahmen", pistole, stahl, [0, 0, -0.027], [0.058, 0.064, 0.175]);
  lauf(pistole, [0, 0.012, 0.098], 0.034, 0.14);
  block(
    "Korn",
    pistole,
    dunkel,
    [0, KORN_PISTOLE.y, 0.152],
    [0.007, KORN_PISTOLE.h, 0.012],
  );
  const heft = knoten("Griff", pistole);
  heft.position.set(0, -0.02, -0.078);
  heft.rotation.x = 0.39;
  block("Griffstück", heft, griff, [0, -0.075, 0], [0.062, 0.153, 0.068]);
  for (const x of [-0.032, 0.032])
    block("Griffschale", heft, holz, [x, -0.074, 0], [0.007, 0.126, 0.055]);
  const magazin = block(
    "Magazin",
    heft,
    dunkel,
    [0, -0.1, 0],
    [0.055, 0.128, 0.059],
  );
  block("Magazinboden", magazin, stahl, [0, -0.064, 0], [0.073, 0.017, 0.078]);
  block(
    "Abzugsbügel",
    pistole,
    stahl,
    [0, -0.067, -0.007],
    [0.019, 0.009, 0.079],
  );
  block("Bügelsteg", pistole, stahl, [0, -0.047, 0.03], [0.019, 0.045, 0.009]);
  const knie = knoten("Kniegelenk", pistole);
  knie.position.set(0, 0.032, 0.018);
  block("Gelenk", knie, stahl, [0, 0, -0.061], [0.041, 0.024, 0.122]);
  rund("Gelenkbolzen", knie, dunkel, [0, 0, -0.081], 0.039, 0.079).rotation.z =
    Math.PI / 2;
  // Kimme mit Kerbe (HL-39): zwei Backen, Oberkante auf der Sichtlinie.
  for (const x of [-0.01, 0.01])
    block("Kimme", knie, kante, [x, 0.02, -0.113], [0.009, 0.012, 0.01]);
  // Der Dolch bekommt eine facettierte Spitze und zwei helle Schneiden.
  rund("Knauf", dolch, stahl, [0, 0.235, 0], 0.051, 0.022);
  rund("Holzgriff", dolch, holz, [0, 0.31, 0], 0.043, 0.135, 0.038);
  for (const y of [0.26, 0.35])
    rund("Griffring", dolch, griff, [0, y, 0], 0.045, 0.012);
  block("Parierstange", dolch, stahl, [0, 0.38, 0], [0.121, 0.018, 0.032]);
  const klinge = rund("Klinge", dolch, kante, [0, 0.49, 0], 0.054, 0.21, 0.03);
  klinge.scaling.z = 0.24;
  rund("Spitze", dolch, kante, [0, 0.62, 0], 0.03, 0.05, 0).scaling.z = 0.24;
  block("Mittelgrat", dolch, stahl, [0, 0.487, 0], [0.009, 0.193, 0.014]);
  rund("Stiel", spaten, holz, [0, 0.185, 0], 0.049, 0.37, 0.036);
  rund("Zwinge", spaten, stahl, [0, 0.355, 0], 0.057, 0.115, 0.041);
  block("Blatt", spaten, stahl, [0, 0.484, 0], [0.185, 0.184, 0.016]);
  rund(
    "Schneide",
    spaten,
    kante,
    [0, 0.602, 0],
    0.185,
    0.052,
    0.118,
  ).scaling.z = 0.086;
  block("Rippe", spaten, dunkel, [0, 0.453, -0.011], [0.026, 0.146, 0.019]);
  for (const x of [-0.067, 0.067])
    rund("Niet", spaten, kante, [x, 0.427, -0.01], 0.014, 0.01).rotation.x =
      Math.PI / 2;
  // Faust (HL-43): Ärmel von unten, darauf die geballte Hand mit Knöcheln.
  rund("Ärmel", faust, tuch, [0, 0.08, 0], 0.11, 0.2, 0.095);
  rund("Handgelenk", faust, haut, [0, 0.2, 0], 0.07, 0.05, 0.068);
  block("Hand", faust, haut, [0, 0.27, 0], [0.095, 0.1, 0.075]);
  block("Knöchel", faust, haut, [0, 0.325, 0.01], [0.1, 0.025, 0.07]);
  block("Daumen", faust, haut, [0.045, 0.27, 0.03], [0.025, 0.07, 0.03]);
  const modelle = [gewehr, pistole, ersatz];
  function zeige(
    id: string | null,
    senkung: number,
    alter: number,
    laden: number,
    zielen = 0,
  ) {
    const aktiv = !id
      ? null
      : id === pistoleP08.id
        ? pistole
        : id === langgewehrM98.id
          ? gewehr
          : ersatz;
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
    const anheben = aktiv === pistole ? 0.12 * rampe(laden, 0.2, 0.85) : 0;
    const huefte = -0.15 - 0.055 * ladung + anheben;
    const visier =
      aktiv === pistole
        ? -kornOben(KORN_PISTOLE)
        : aktiv === gewehr
          ? -kornOben(KORN_GEWEHR)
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
  }
  zeige(null, 0, Infinity, 0);
  return {
    gewehr,
    pistole,
    dolch,
    spaten,
    faust,
    zeige,
    /** Austritt am bewegten Viewmodel, in Weltkoordinaten. */
    auswurfPunkt(id: string | undefined) {
      const modell =
        id === langgewehrM98.id
          ? gewehr
          : id === pistoleP08.id
            ? pistole
            : null;
      if (!modell?.isEnabled()) return null;
      const lokal =
        id === langgewehrM98.id
          ? new Vector3(0.032, 0.038, -0.105)
          : new Vector3(0.029, 0.045, 0.018);
      return Vector3.TransformCoordinates(
        lokal,
        modell.computeWorldMatrix(true),
      );
    },
    /** Position am Ende der Ladebewegung, bevor das neue Magazin erscheint. */
    magazinAuswurfPunkt(id: string) {
      if (id === pistoleP08.id && pistole.isEnabled())
        return Vector3.TransformCoordinates(
          new Vector3(0, -0.22, 0),
          heft.computeWorldMatrix(true),
        );
      if (id === langgewehrM98.id && gewehr.isEnabled())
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
        messing,
        haut,
        tuch,
      ])
        mat.dispose();
    },
  };
}
