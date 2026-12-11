// Einstiegspunkt: verdrahtet Input -> Loop -> Sim -> Renderer + HUD + Debug-Overlay
// + Audio (AP4-05) + Pause-Menü mit Einstellungen (#38). Kompass und Lagekarte
// sind geparkt (HL-01).
// Die Sektor-Daten sind die eine Quelle für Sim-Collider und Render-Meshes.
import { abschnitt, sektorGreybox } from "./data/sektor";
import { createInput } from "./input";
import { createLoop } from "./loop";
import { createRenderer } from "./render";
import { startEtappe } from "./etappe-start";
import { createSim, type SimEreignis, type SimState } from "./sim";
import { createDebugOverlay } from "./ui/debug";
import { createHud } from "./ui/hud";
import {
  createMenue,
  ladeEinstellungen,
  speichereEinstellungen,
} from "./ui/einstellungen";
import { verbindePause, type PauseSteuerung } from "./ui/pause";
import type { Einstellungen } from "./data/einstellungen";
import { createAudio } from "./audio";
import { startwaffe } from "./startwaffe";

const SEED = 1;

/** `localStorage` kann schon beim Zugriff werfen (gesperrte Cookies). */
function holeSpeicher(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function starteSektor(el: HTMLCanvasElement): void {
  // Der Wave-Director spawnt die Gegner (Spawnpunkte aus dem Sektor).
  // Startwaffe: Langgewehr; die automatische Sturm-MP 18 nur über `?mp18`
  // (Testwaffe, AP6-06). `standardWaffe` bleibt Sim-Default → Golden-Anker
  // unberührt.
  const params = new URLSearchParams(window.location.search);
  const sim = createSim(SEED, sektorGreybox, {
    waves: true,
    etappe: startEtappe(params),
    weapon: startwaffe(params),
  });
  const renderer = createRenderer(el, sektorGreybox, sektorGreybox.meta);
  const input = createInput(el);
  const overlay = createDebugOverlay();
  const hud = createHud();
  const audio = createAudio();

  // Einstellungen (#38): laden, anwenden, bei jeder Änderung speichern.
  const speicher = holeSpeicher();
  const anwenden = (e: Einstellungen): void => {
    input.setBlick(e.empfindlichkeit, e.yUmkehren);
    audio.setLautstaerke(e.lautstaerke);
    renderer.setSichtfeld(e.sichtfeldGrad);
  };
  const einstellungen = ladeEinstellungen(speicher);
  anwenden(einstellungen);
  let pause: PauseSteuerung | null = null;
  const menue = createMenue(document.body, einstellungen, {
    onAendern: (e) => {
      anwenden(e);
      speichereEinstellungen(speicher, e);
    },
    onWeiter: () => pause?.weiter(),
  });

  // Peilziel fürs Audio-Panning: die Munitionskiste im Laufgang (HL-02).
  const kistePos = abschnitt.munitionskiste;

  let prevState: SimState | undefined;

  const zeigeHud = (
    state: Readonly<SimState>,
    ereignisse: readonly SimEreignis[],
  ): void => {
    hud.update({
      hp: state.player.hp,
      maxHp: state.player.maxHp,
      tot: state.player.tot,
      respawnRest: state.player.respawnRest,
      weapon: state.player.weapon,
      wave: state.wave,
      nachschub: state.nachschub,
      einsatz: state.einsatz,
      ereignisse,
      depotInReichweite: state.player.depotInReichweite,
    });
  };

  const loop = createLoop({
    sim,
    renderer,
    input,
    onFrame: (frame) => {
      const state = sim.getState();
      overlay.update({
        simTick: frame.simTick,
        fps: frame.fps,
        player: state.player,
        command: frame.command,
        lebendeGegner: state.enemies.filter((e) => e.zustand !== "tot").length,
      });
      zeigeHud(state, frame.ereignisse);
      audio.ereignisse(frame.ereignisse);
      audio.beobachte(
        prevState,
        state,
        { x: state.player.pos.x, z: state.player.pos.z },
        state.player.yaw,
        { x: kistePos.x, z: kistePos.z },
      );
      prevState = state;
    },
  });

  // Startbild (#38): Der Loop startet pausiert, also einmal von Hand vom
  // Anfangszustand zeichnen – Kamera am Spawn, HUD mit echten Werten.
  renderer.sync(sim.getState(), 0, []);
  zeigeHud(sim.getState(), []);

  loop.start();

  // Pause = kein Pointer-Lock (Esc). Ein Klick auf den Canvas fängt die Maus
  // weiterhin direkt (Input-Layer), das Menü folgt dem Lock-Wechsel.
  pause = verbindePause({
    istGesperrt: () => document.pointerLockElement === el,
    sperren: () => el.requestPointerLock(),
    aufSperrwechsel: (cb) => {
      document.addEventListener("pointerlockchange", cb);
      return () => document.removeEventListener("pointerlockchange", cb);
    },
    // Auch der abgelehnte Mausfang per Canvas-Klick meldet sich hier.
    aufSperrfehler: (cb) => {
      document.addEventListener("pointerlockerror", cb);
      return () => document.removeEventListener("pointerlockerror", cb);
    },
    loop,
    menue,
  });

  window.addEventListener("beforeunload", () => {
    pause?.dispose();
    menue.dispose();
    loop.stop();
    input.dispose();
    renderer.dispose();
    overlay.dispose();
    hud.dispose();
    audio.dispose();
  });
}

const canvas = document.getElementById("gameCanvas");

if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error("Canvas element not found.");
}

starteSektor(canvas);
