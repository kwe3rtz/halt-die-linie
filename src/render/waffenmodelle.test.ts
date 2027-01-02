import { erzeugeSchussEffekt } from "./effekte-szene";
import { it, expect } from "vitest";
import {
  Matrix,
  NullEngine,
  Scene,
  StandardMaterial,
  TransformNode,
  Vector3,
  VertexBuffer,
} from "@babylonjs/core";
import { baueWaffen, bewegung } from "./waffenmodelle";
import { enfeldMk3, karabinerM98, webbleyMk6 } from "../data/neue-waffen";
import {
  grabendolch,
  langgewehrM98,
  nahkampfwaffen,
  pistoleP08,
} from "../data/waffen";
import { erzeugeSpielerKamera } from "./kamera";
import { zielSichtfeld } from "./sichtfeld";
import { createCollisionWorld } from "../sim/collision";
import { abfall, createWeaponState, fire } from "../sim/weapon";
it("Kammer öffnet vor dem Rücklauf, schließt und ruht wieder", () => {
  expect(bewegung(0, 0).hub).toBe(0);
  expect(bewegung(240, 0).hub).toBeGreaterThan(0);
  expect(bewegung(240, 0).weg).toBe(0);
  expect(bewegung(490, 0).weg).toBeGreaterThan(0);
  expect(bewegung(1150, 0)).toEqual(bewegung(Infinity, 0));
  expect(bewegung(Infinity, 0.5).ladung).toBeCloseTo(1);
  expect(bewegung(Infinity, 1).ladung).toBe(0);
});
it("getrennte Modelle, nur die aktive Schusswaffe sichtbar, keine Kollisionsziele", () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const kamera = new TransformNode("kamera", scene);
  const m = baueWaffen(scene, kamera, 1);
  for (const gruppe of [
    m.gewehr,
    m.pistole,
    m.dolch,
    m.spaten,
    ...m.schlagwaffen.values(),
    m.faust,
  ]) {
    expect(gruppe.getChildMeshes().length).toBeGreaterThanOrEqual(5);
    expect(
      gruppe
        .getChildMeshes()
        .every((mesh) => !mesh.isPickable && mesh.renderingGroupId === 1),
    ).toBe(true);
  }
  m.zeige(langgewehrM98.id, 0, 490, 0);
  expect(m.gewehr.isEnabled()).toBe(true);
  expect(m.pistole.isEnabled()).toBe(false);
  m.zeige(pistoleP08.id, 0, Infinity, 0.5);
  expect(m.gewehr.isEnabled()).toBe(false);
  expect(m.pistole.isEnabled()).toBe(true);
  m.zeige(null, 0, Infinity, 0);
  expect(m.pistole.isEnabled()).toBe(false);
  m.dispose();
  expect(scene.meshes).toHaveLength(0);
  engine.dispose();
});
it("HL-72: jede Nahkampfwaffe hat ein eigenes Modell", () => {
  const engine = new NullEngine();
  const m = baueWaffen(new Scene(engine), new TransformNode("kamera", null), 1);
  const ids = [grabendolch.id, ...m.schlagwaffen.keys()].sort();
  expect(ids).toEqual(nahkampfwaffen.map((w) => w.id).sort());
  expect(new Set(m.schlagwaffen.values()).size).toBe(m.schlagwaffen.size);
  m.dispose();
  engine.dispose();
});
it("HL-72: Keule und geschärfter Spaten sind zusammenhängende Modelle am alten Drehpunkt", () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const kamera = new TransformNode("kamera", scene);
  const m = baueWaffen(scene, kamera, 1);
  const keule = m.schlagwaffen.get("grabenkeule")!;
  const spaten = m.schlagwaffen.get("scharfspaten")!;
  const teil = (modell: TransformNode, name: string) =>
    modell.getChildMeshes().find((mesh) => mesh.name === name)!;
  const punkte = (mesh: ReturnType<typeof teil>) => {
    const p = mesh.getVerticesData(VertexBuffer.PositionKind)!;
    return Array.from({ length: p.length / 3 }, (_, i) =>
      Vector3.FromArray(p, i * 3),
    );
  };
  const naegel = punkte(teil(keule, "Nagel"));
  // Die Details sitzen rings um den Kopf und nicht irgendwo in der Luft.
  for (const p of naegel) {
    expect(p.y).toBeGreaterThan(0.45);
    expect(p.y).toBeLessThan(0.55);
    expect(Math.hypot(p.x, p.z)).toBeLessThan(0.08);
    expect(Math.hypot(p.x, p.z)).toBeGreaterThan(0.035);
  }
  for (const achse of ["x", "z"] as const) {
    expect(Math.max(...naegel.map((p) => p[achse]))).toBeGreaterThan(0.06);
    expect(Math.min(...naegel.map((p) => p[achse]))).toBeLessThan(-0.06);
  }
  const blatt = teil(spaten, "Blatt");
  const schneide = teil(spaten, "Schneide");
  const schluessel = (p: Vector3) =>
    p
      .asArray()
      .map((n) => n.toFixed(5))
      .join(",");
  const blattEcken = new Set(punkte(blatt).map(schluessel));
  const gemeinsame = new Set(
    punkte(schneide)
      .map(schluessel)
      .filter((p) => blattEcken.has(p)),
  );
  // Die blanke Fase schließt direkt ans Stahlblatt an statt als zweite Platte davor zu liegen.
  expect(gemeinsame.size).toBeGreaterThan(20);
  expect(schneide.material).not.toBe(blatt.material);
  expect(
    (schneide.material as StandardMaterial).diffuseColor.toLuminance(),
  ).toBeGreaterThan(
    (blatt.material as StandardMaterial).diffuseColor.toLuminance(),
  );
  for (const [modell, laenge] of [
    [keule, 0.602],
    [spaten, 0.652],
  ] as const) {
    const teile = modell
      .getChildMeshes()
      .filter((mesh) => !mesh.name.startsWith("Spieler"));
    const p = teile.flatMap(punkte);
    expect(Math.min(...p.map((v) => v.y))).toBeCloseTo(0.005, 3);
    expect(Math.max(...p.map((v) => v.y))).toBeCloseTo(laenge, 3);
    expect(teile.every((mesh) => mesh.parent === modell)).toBe(true);
    // Bei einer Drehung des Waffen-Knotens bewegen sich alle Spitzen und Details mit.
    const tip = p.reduce((a, b) => (a.y > b.y ? a : b));
    modell.position.set(0.2, -0.3, 0.4);
    modell.rotation.x = Math.PI / 3;
    const welt = Vector3.TransformCoordinates(
      tip,
      modell.computeWorldMatrix(true),
    );
    expect(welt.z).toBeGreaterThan(0.9);
  }
  m.dispose();
  engine.dispose();
});

it("zielen (HL-39): Waffe in der Bildmitte, Korn und Kimme auf der Sichtlinie", () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const kamera = new TransformNode("kamera", scene);
  const m = baueWaffen(scene, kamera, 1);
  for (const [id, modell] of [
    [langgewehrM98.id, m.gewehr],
    [enfeldMk3.id, m.enfeld],
    [karabinerM98.id, m.karabiner],
    [pistoleP08.id, m.pistole],
    [webbleyMk6.id, m.revolver],
  ] as const) {
    m.zeige(id, 0, Infinity, 0, 0);
    expect(modell.position.x).toBeGreaterThan(0.1);
    m.zeige(id, 0, Infinity, 0, 1);
    expect(modell.position.x).toBeCloseTo(0, 6);
    expect(modell.rotation.y).toBeCloseTo(0, 6);
    const oben = (name: string) => {
      const teile = modell.getChildMeshes().filter((x) => x.name === name);
      expect(teile.length).toBeGreaterThan(0);
      return teile.map((t) => {
        t.computeWorldMatrix(true);
        const b = t.getBoundingInfo().boundingBox;
        return { y: b.maximumWorld.y, z: b.centerWorld.z, x: b.centerWorld.x };
      });
    };
    for (const k of oben("Korn")) {
      expect(Math.abs(k.y)).toBeLessThan(0.002);
      expect(Math.abs(k.x)).toBeLessThan(0.002);
    }
    // Nichts zwischen Auge und Korn ragt über die Sichtlinie (außer den
    // Backen der Kimme neben der Kerbe).
    const korn = oben("Korn")[0]!;
    for (const t of modell.getChildMeshes()) {
      if (t.name === "Kimme" || t.name === "Korn" || !t.isEnabled()) continue;
      t.computeWorldMatrix(true);
      const b = t.getBoundingInfo().boundingBox;
      const vorAuge = b.maximumWorld.z > 0.1 && b.minimumWorld.z < korn.z;
      const aufLinie = b.minimumWorld.x < 0.003 && b.maximumWorld.x > -0.003;
      if (vorAuge && aufLinie) {
        expect(b.maximumWorld.y, `${id} ${t.name}`).toBeLessThan(0.0005);
      }
    }
    // Die Kimme liegt vor der Kamera (nicht hinter der Nahebene 0,1 m) und
    // reicht bis knapp über die Sichtlinie; die Kerbe ist frei.
    for (const k of oben("Kimme")) {
      expect(k.z).toBeGreaterThan(0.12);
      expect(k.y).toBeGreaterThan(-0.002);
      expect(k.y).toBeLessThan(0.01);
      expect(Math.abs(k.x)).toBeGreaterThan(0.004);
    }
  }
  m.dispose();
  engine.dispose();
});

it("HL-38: der Auswurfpunkt folgt dem sichtbaren Verschluss in Weltkoordinaten", () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const kamera = new TransformNode("kamera", scene);
  const m = baueWaffen(scene, kamera, 1);
  m.zeige(langgewehrM98.id, 0, 480, 0);
  const punkt = m.auswurfPunkt(langgewehrM98.id)!;
  expect(punkt.x).toBeGreaterThan(0);
  expect(punkt.z).toBeGreaterThan(0.5);
  kamera.position.set(3, 2, 1);
  kamera.rotation.y = Math.PI / 2;
  kamera.computeWorldMatrix(true);
  const gedreht = m.auswurfPunkt(langgewehrM98.id)!;
  expect(gedreht.x).toBeCloseTo(3 + punkt.z);
  expect(gedreht.y).toBeCloseTo(2 + punkt.y);
  expect(gedreht.z).toBeCloseTo(1 - punkt.x);
  m.zeige(pistoleP08.id, 0, 0, 0);
  expect(m.auswurfPunkt(langgewehrM98.id)).toBeNull();
  expect(m.auswurfPunkt(pistoleP08.id)).not.toBeNull();
  m.dispose();
  engine.dispose();
});

it("HL-45: Abwurf sitzt am vollständig gelösten Magazin bzw. leeren Streifen", () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const kamera = new TransformNode("kamera", scene);
  const m = baueWaffen(scene, kamera, 1);
  m.zeige(pistoleP08.id, 0, Infinity, 0.999);
  const magazin = scene.getMeshByName("Magazin")!;
  magazin.computeWorldMatrix(true);
  const unten = m.magazinAuswurfPunkt(pistoleP08.id)!;
  expect(magazin.position.y).toBeLessThan(-0.2);
  expect(unten.subtract(magazin.getAbsolutePosition()).length()).toBeLessThan(
    0.005,
  );
  expect(m.magazinAuswurfPunkt(langgewehrM98.id)).toBeNull();

  m.zeige(langgewehrM98.id, 0, Infinity, 0.999);
  const halter = scene.getMeshByName("Halter")!;
  halter.computeWorldMatrix(true);
  expect(halter.isEnabled()).toBe(true);
  expect(
    scene.meshes.filter((x) => x.name === "Patrone" && x.isEnabled()),
  ).toHaveLength(0);
  const oben = m.magazinAuswurfPunkt(langgewehrM98.id)!;
  expect(oben.subtract(halter.getAbsolutePosition()).length()).toBeLessThan(
    0.005,
  );
  expect(oben.y).toBeGreaterThan(m.gewehr.position.y);
  m.zeige(langgewehrM98.id, 0, Infinity, 0);
  expect(halter.isEnabled()).toBe(false);
  m.dispose();
  engine.dispose();
});

it("HL-61: alle Waffen bleiben im Dreiecksbudget und haben eigene facettierte Formen", () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const kamera = new TransformNode("kamera", scene);
  const m = baueWaffen(scene, kamera, 1);
  for (const [modell, namensliste, aufrufe] of [
    [m.gewehr, ["Schaftprofil", "Abzugsbügel"], 24],
    [
      m.enfeld,
      ["Enfeld-Schaftprofil", "Enfeld-Magazinkasten", "Enfeld-Nasenkappe"],
      24,
    ],
    [
      m.karabiner,
      ["Karabiner-Schaftprofil", "Karabiner-Handschutz", "Karabiner-Lauf"],
      24,
    ],
    [m.pistole, ["Rahmenprofil", "Abzugsbügel"], 16],
    [m.revolver, ["Rahmenprofil", "Trommel"], 16],
    [m.dolch, ["Klinge", "Holzgriff"], 8],
    [m.spaten, ["Blatt", "Stiel"], 7],
    [m.schlagwaffen.get("grabenkeule")!, ["Keulenkopf", "Keulenstiel"], 7],
    [m.schlagwaffen.get("scharfspaten")!, ["Schneide", "Blatt"], 7],
  ] as const) {
    const alles = modell.getChildMeshes();
    const arme = alles.filter((mesh) => mesh.name.startsWith("Spieler"));
    expect(arme.length).toBeLessThanOrEqual(4);
    expect(
      arme.reduce((n, mesh) => n + mesh.getTotalIndices() / 3, 0),
    ).toBeLessThanOrEqual(3000);
    const teile = alles.filter((mesh) => !mesh.name.startsWith("Spieler"));
    const dreiecke = teile.reduce(
      (n, mesh) => n + mesh.getTotalIndices() / 3,
      0,
    );
    expect(dreiecke, modell.name).toBeLessThanOrEqual(3000);
    expect(teile.length, modell.name).toBeLessThanOrEqual(aufrufe);
    for (const name of namensliste) {
      const teil = teile.find((mesh) => mesh.name === name);
      expect(teil, name).toBeDefined();
      expect(teil!.getTotalVertices(), name).toBeGreaterThan(24);
    }
    expect(teile.every((mesh) => mesh.getTotalIndices() > 0)).toBe(true);
  }
  m.dispose();
  engine.dispose();
});

it("HL-71b: alle fünf Schusswaffen mit eigenem Modell, eigener Bewegung und eigenen Händen", () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const m = baueWaffen(scene, new TransformNode("kamera", scene), 1);
  const paare = [
    [langgewehrM98.id, m.gewehr],
    [enfeldMk3.id, m.enfeld],
    [karabinerM98.id, m.karabiner],
    [pistoleP08.id, m.pistole],
    [webbleyMk6.id, m.revolver],
  ] as const;
  expect(new Set(paare.map(([, modell]) => modell)).size).toBe(5);
  for (const [id, modell] of paare) {
    m.zeige(id, 0, Infinity, 0);
    expect(modell.scaling.z).toBe(1);
    expect(
      modell
        .getChildMeshes()
        .filter((mesh) => mesh.name.startsWith("Spielerhand")),
    ).toHaveLength(2);
    for (const [andereId, andere] of paare) {
      expect(andere.isEnabled(), andereId).toBe(andereId === id);
      if (andereId !== id) expect(m.auswurfPunkt(andereId)).toBeNull();
    }
    expect(m.auswurfPunkt(id) !== null).toBe(id !== webbleyMk6.id);
    expect(m.magazinAuswurfPunkt(id) !== null).toBe(id !== webbleyMk6.id);
  }
  for (const [id, modell] of paare.slice(0, 3)) {
    m.zeige(id, 0, 480, 0);
    const kammer = modell
      .getChildTransformNodes()
      .find((n) => n.name === "Kammer" || n.name.endsWith("-Kammer"))!;
    expect(kammer.rotation.z).toBeGreaterThan(0);
    expect(kammer.position.z).toBeLessThan(-0.18);
  }
  m.dispose();
  expect(scene.meshes).toHaveLength(0);
  engine.dispose();
});

it("HL-71b: Webbley klappt beim Laden auf und führt je Ladeblock eine einzelne Patrone mit der linken Hand zu", () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const m = baueWaffen(scene, new TransformNode("kamera", scene), 1);
  const bruch = scene.getTransformNodeByName("Webbley-Kippgelenk")!;
  const links = scene.getTransformNodeByName("Spielergriff Webbley links")!;
  const patrone = scene.getMeshByName("Webbley-Ladepatrone")!;
  m.zeige(webbleyMk6.id, 0, Infinity, 0);
  const ruhe = links.position.clone();
  expect(bruch.rotation.x).toBe(0);
  expect(patrone.isEnabled()).toBe(false);
  for (let i = 0; i < 2; i++) {
    m.zeige(webbleyMk6.id, 0, Infinity, 0.36);
    expect(Math.abs(bruch.rotation.x)).toBeGreaterThan(0.3);
    expect(patrone.isEnabled()).toBe(true);
    expect(links.position.subtract(ruhe).length()).toBeGreaterThan(0.05);
    m.zeige(webbleyMk6.id, 0, Infinity, 0.8);
    expect(patrone.isEnabled()).toBe(false);
    m.zeige(webbleyMk6.id, 0, Infinity, 0);
    expect(bruch.rotation.x).toBe(0);
    expect(links.position.subtract(ruhe).length()).toBeLessThan(0.00001);
  }
  m.dispose();
  engine.dispose();
});

it("HL-61: Nachladeteile behalten ihre eigenen Drehpunkte und Bewegung", () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const m = baueWaffen(scene, new TransformNode("kamera", scene), 1);
  const kammer = scene.getTransformNodeByName("Kammer")!;
  const streifen = scene.getTransformNodeByName("Ladestreifen")!;
  const knie = scene.getTransformNodeByName("Kniegelenk")!;
  const magazin = scene.getMeshByName("Magazin")!;
  m.zeige(langgewehrM98.id, 0, Infinity, 0);
  const z = kammer.position.z;
  m.zeige(langgewehrM98.id, 0, 480, 0);
  expect(kammer.position.z).toBeLessThan(z);
  expect(kammer.rotation.z).toBeGreaterThan(0);
  m.zeige(langgewehrM98.id, 0, Infinity, 0.5);
  expect(streifen.isEnabled()).toBe(true);
  m.zeige(pistoleP08.id, 0, Infinity, 0);
  const y = magazin.position.y;
  m.zeige(pistoleP08.id, 0, Infinity, 0.5);
  expect(magazin.position.y).toBeLessThan(y);
  expect(knie.rotation.x).toBeGreaterThan(0);
  m.dispose();
  engine.dispose();
});

// HL-57: Sichtprüfung der tatsächlichen Mesh-Vertices in Bildkoordinaten,
// mit derselben Perspektive und demselben Zoom wie im Spiel.
it.each([langgewehrM98, pistoleP08, enfeldMk3, karabinerM98, webbleyMk6])(
  "HL-57: $name Korn lesbar, Kerbe frei und Zielachse bei jedem Sichtfeld",
  (def) => {
    const engine = new NullEngine({
      renderWidth: 960,
      renderHeight: 540,
      textureSize: 512,
      deterministicLockstep: false,
      lockstepMaxSteps: 4,
    });
    const scene = new Scene(engine);
    const camera = erzeugeSpielerKamera(scene, 0);
    camera.minZ = 0.1;
    const modelle = baueWaffen(scene, camera, 1);
    try {
      const modell =
        def.id === pistoleP08.id
          ? modelle.pistole
          : def.id === webbleyMk6.id
            ? modelle.revolver
            : def.id === enfeldMk3.id
              ? modelle.enfeld
              : def.id === karabinerM98.id
                ? modelle.karabiner
                : modelle.gewehr;
      modelle.zeige(def.id, 0, Infinity, 0, 1);
      const korn = modell.getChildMeshes().find((m) => m.name === "Korn")!;
      const kimme = modell.getChildMeshes().filter((m) => m.name === "Kimme");
      const mat = korn.material as StandardMaterial;
      const hinten = kimme[0]!.material as StandardMaterial;
      // Keine Leuchtfarbe; genügend eigener Kontrast im dunklen Graben,
      // verglichen mit den bisher auffälligen Kimmenbacken.
      expect(mat.diffuseColor.toLuminance()).toBeGreaterThan(
        hinten.diffuseColor.toLuminance(),
      );
      expect(mat.emissiveColor.toLuminance()).toBeGreaterThan(
        hinten.emissiveColor.toLuminance() * 2,
      );
      expect(mat.emissiveColor.toLuminance()).toBeLessThan(0.35);
      const viewport = camera.viewport.toGlobal(960, 540);
      const vertices = (mesh: typeof korn) => {
        const p = mesh.getVerticesData(VertexBuffer.PositionKind)!;
        const world = mesh.computeWorldMatrix(true);
        return Array.from({ length: p.length / 3 }, (_, i) =>
          Vector3.TransformCoordinates(Vector3.FromArray(p, i * 3), world),
        );
      };
      const spitze = vertices(korn).filter((v) => Math.abs(v.y) < 0.00001);
      expect(spitze.length).toBeGreaterThan(1);
      for (const fov of [55, 66, 100]) {
        for (const genau of [0, 1]) {
          camera.fov = zielSichtfeld(fov, def.id, 1, genau);
          const transform = camera
            .getViewMatrix(true)
            .multiply(camera.getProjectionMatrix(true));
          const bild = (v: Vector3) =>
            Vector3.Project(v, Matrix.Identity(), transform, viewport);
          const oberkante = spitze.map(bild);
          expect(oberkante.every((v) => Math.abs(v.y - 270) < 0.01)).toBe(true);
          const links = Math.min(...oberkante.map((v) => v.x));
          const rechts = Math.max(...oberkante.map((v) => v.x));
          expect((links + rechts) / 2).toBeCloseTo(480, 4);
          if (fov === 66 && genau === 0) {
            // Schmal genug, um das Ziel dahinter zu sehen (Rückmeldung zu
            // Bündel 10), breit genug, um es zu finden.
            expect(rechts - links).toBeGreaterThan(2);
            expect(rechts - links).toBeLessThan(3);
          }
          // Selbst mit breiterem Korn muss die Lücke in der Kimme auf beiden
          // Seiten sichtbar bleiben. Die Backen ragen nur knapp über die Mitte.
          const backen = kimme.map((mesh) => vertices(mesh).map(bild));
          expect(Math.max(...backen[0]!.map((v) => v.x))).toBeLessThan(links);
          expect(Math.min(...backen[1]!.map((v) => v.x))).toBeGreaterThan(
            rechts,
          );
          expect(Math.min(...backen.flat().map((v) => v.y))).toBeGreaterThan(
            259,
          );
          for (const distanz of [10, 25, 50]) {
            const ziel = bild(new Vector3(0, 0, distanz));
            expect(ziel.x).toBeCloseTo(480, 4);
            expect(ziel.y).toBeCloseTo(270, 4);
          }
        }
      }
    } finally {
      modelle.dispose();
      engine.dispose();
    }
  },
);

it.each([langgewehrM98, pistoleP08, enfeldMk3, karabinerM98, webbleyMk6])(
  "HL-57: $name trifft Testwand auf 10, 25 und 50 m ohne zusätzlichen Visier-Versatz",
  (def) => {
    // Reiner Test des vorhandenen Spiel-Schusses ohne Schwanken/Streuung.
    // Das Korn zeigt die nominale Zielachse, der vorgesehene Abfall bleibt.
    for (const distanz of [10, 25, 50]) {
      const welt = createCollisionWorld({
        boxes: [
          {
            center: { x: 0, y: 0, z: distanz + 0.5 },
            size: { x: 4, y: 4, z: 1 },
          },
        ],
        spawnPoints: [],
      });
      const treffer = fire(
        createWeaponState(def),
        welt,
        { x: 0, y: 0, z: 0 },
        { x: 0, y: 0, z: 1 },
        def,
        { gedrueckt: true, flanke: true },
      ).treffer;
      expect(treffer).toBeDefined();
      expect(treffer!.punkt.x).toBeCloseTo(0, 5);
      expect(treffer!.punkt.z).toBeCloseTo(distanz, 5);
      expect(treffer!.punkt.y).toBeCloseTo(-abfall(def, distanz), 5);
    }
  },
);

it("HL-94: M97 pumpt mit Auswurf, lädt genau eine Patrone und richtet das Korn aus", () => {
  const scene = new Scene(new NullEngine());
  const m = baueWaffen(scene, new TransformNode("Kamera", scene), 1);
  const id = "grabenflinte-m97";
  m.zeige(id, 0, Infinity, 0, 1);
  const wurzel = scene.getTransformNodeByName("M97")!;
  expect(wurzel.isEnabled()).toBe(true);
  const pump = scene.getTransformNodeByName("M97-Pumpgriff")!;
  const patrone = scene.getTransformNodeByName("M97-Patrone")!;
  expect(patrone.isEnabled()).toBe(false);
  expect(pump.position.z).toBeCloseTo(0);
  expect(m.auswurfPunkt(id)).not.toBeNull();
  const korn = wurzel.getChildMeshes().find((x) => x.name === "Korn")!;
  korn.computeWorldMatrix(true);
  expect(korn.getBoundingInfo().boundingBox.maximumWorld.y).toBeCloseTo(0, 5);
  m.zeige(id, 0, 370, 0);
  expect(pump.position.z).toBeLessThan(-0.06);
  m.zeige(id, 0, 950, 0.5);
  expect(pump.position.z).toBeCloseTo(0);
  expect(patrone.isEnabled()).toBe(true);
  expect(m.magazinAuswurfPunkt(id)).not.toBeNull();
  m.zeige(id, 0, 1000, 0);
  expect(patrone.isEnabled()).toBe(false);
  m.dispose();
  scene.dispose();
});

it("M97: neun Schrote nutzen einen Blitz und einen gemeinsamen Satz Leuchtspuren", () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const effekt = erzeugeSchussEffekt(scene, 1);
  const schrote = Array.from({ length: 9 }, (_, i) => ({
    x: i / 10,
    y: 0,
    z: 10,
  }));
  effekt.ausloesen(
    {
      art: "schuss",
      waffe: "grabenflinte-m97",
      pos: Vector3.Zero(),
      richtung: Vector3.Forward(),
      nach: schrote[0]!,
      schrote,
    },
    0,
  );
  expect(scene.getMeshByName("tracer")?.getTotalVertices()).toBe(18);
  expect(scene.getMeshByName("muzzleFlash")?.isVisible).toBe(true);
  effekt.aktualisieren(500);
  expect(scene.getMeshByName("tracer")).toBeNull();
  effekt.dispose();
  engine.dispose();
});
