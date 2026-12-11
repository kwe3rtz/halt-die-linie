// Einstiegspunkt: verdrahtet Input -> Loop -> Sim -> Renderer + HUD + Debug-Overlay
// + Audio (AP4-05) + Pause-Menü mit Einstellungen (#38) + Stopp- und
// Gefallen-Bildschirm (HL-08). Kompass und Lagekarte sind geparkt (HL-01).
// Die Sektor-Daten sind die eine Quelle für Sim-Collider und Render-Meshes.
import { abschnitt, sektorGreybox } from "./data/sektor";
import { createInput } from "./input";
import { createLoop } from "./loop";
import { createRenderer } from "./render";
import { startEtappe } from "./etappe-start";
import {
  createSim,
  rekordNach,
  type Sim,
  type SimEreignis,
  type SimState,
} from "./sim";
import { createDebugOverlay } from "./ui/debug";
import { createHud } from "./ui/hud";
import {
  createMenue,
  ladeEinstellungen,
  speichereEinstellungen,
} from "./ui/einstellungen";
import { verbindePause, type PauseSteuerung } from "./ui/pause";
import {
  GEFALLEN_VERZOEGERUNG_MS,
  STOPP_VERZOEGERUNG_MS,
  createStoppBildschirm,
  stoppTexte,
} from "./ui/stopp";
import { createGefallenBildschirm, gefallenTexte } from "./ui/gefallen";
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
  // Jeder Einsatz ist eine frische Sim (HL-08): nach dem Heimkehren oder dem
  // Tod beginnt der nächste ohne Neuladen, mit eigenem Seed.
  let einsatzNr = 0;
  const neueSim = (): Sim =>
    createSim(SEED + einsatzNr, sektorGreybox, {
      waves: true,
      etappe: startEtappe(params),
      weapon: startwaffe(params),
      abschnitt,
    });
  let aktuell = neueSim();
  // Tiefste je gehaltene Etappe; nur im Arbeitsspeicher (HL-09 speichert ihn).
  let rekord = 0;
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

  // Stopp- und Gefallen-Bildschirm (HL-08). Der Klick auf einen Knopf ist die
  // Nutzergeste, mit der `pause.weiter()` die Maus wieder fangen darf.
  const neuerEinsatz = (): void => {
    rekord = rekordNach(rekord, aktuell.heimkehren());
    einsatzNr += 1;
    aktuell = neueSim();
    beobachtePhase(aktuell.getState().einsatz.phase);
    // Neue Sim fängt bei Tick 0 an: ohne Sprung mischte der Renderer noch
    // vom alten Standort aus (Startbild mit altem Blick).
    renderer.springen(aktuell.getState());
    zeigeHud(aktuell.getState(), []);
  };
  const stopp = createStoppBildschirm(document.body, {
    onVorruecken: () => {
      aktuell.vorruecken();
      // Teleport ans Stummel-Südende im selben Tick: kein Mischen vom Stopp-Ort.
      renderer.springen(aktuell.getState());
      stopp.verbergen();
      pause?.weiter();
    },
    onHeimkehren: () => {
      neuerEinsatz();
      stopp.verbergen();
      pause?.weiter();
    },
  });
  const gefallen = createGefallenBildschirm(document.body, {
    onWeiter: () => {
      neuerEinsatz();
      gefallen.verbergen();
      pause?.weiter();
    },
  });

  // Phasenwechsel nach `stopp`/`gefallen` → Bildschirm nach kurzer
  // Verzögerung (Banner bzw. Tod-Overlay bleiben so lange sichtbar).
  let letztePhase: SimState["einsatz"]["phase"] = "etappe";
  let bildschirmTimer: ReturnType<typeof setTimeout> | undefined;
  const brichBildschirmTimerAb = (): void => {
    if (bildschirmTimer !== undefined) {
      clearTimeout(bildschirmTimer);
      bildschirmTimer = undefined;
    }
  };
  const oeffneBildschirm = (): void => {
    bildschirmTimer = undefined;
    const e = aktuell.getState().einsatz;
    if (e.phase === "stopp") {
      stopp.zeigen(stoppTexte(e, rekord));
    } else if (e.phase === "gefallen") {
      gefallen.zeigen(gefallenTexte(e, rekord));
    } else {
      return;
    }
    // Maus frei für die Knöpfe; das Pause-Menü bleibt verborgen.
    document.exitPointerLock();
    pause?.abgleichen();
  };
  function beobachtePhase(phase: SimState["einsatz"]["phase"]): void {
    if (phase === letztePhase) {
      return;
    }
    letztePhase = phase;
    brichBildschirmTimerAb();
    if (phase === "stopp" || phase === "gefallen") {
      bildschirmTimer = setTimeout(
        oeffneBildschirm,
        phase === "stopp" ? STOPP_VERZOEGERUNG_MS : GEFALLEN_VERZOEGERUNG_MS,
      );
    }
  }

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
      sold: state.einsatz.einsatzSold,
      einsatz: state.einsatz,
      ereignisse,
      depotInReichweite: state.player.depotInReichweite,
      bruestung: state.bruestung,
      flicken: state.player.flicken,
    });
  };

  // Der Loop sieht immer den laufenden Einsatz (Sim-Halter).
  const loop = createLoop({
    sim: {
      tick: (cmd, dt) => aktuell.tick(cmd, dt),
      getState: () => aktuell.getState(),
    },
    renderer,
    input,
    onFrame: (frame) => {
      const state = aktuell.getState();
      beobachtePhase(state.einsatz.phase);
      overlay.update({
        simTick: frame.simTick,
        fps: frame.fps,
        player: state.player,
        command: frame.command,
        lebendeGegner: state.enemies.filter((e) => e.zustand !== "tot").length,
      });
      zeigeHud(state, frame.ereignisse);
      audio.ereignisse(frame.ereignisse);
    },
  });

  // Startbild (#38): Der Loop startet pausiert, also einmal von Hand vom
  // Anfangszustand zeichnen – Kamera am Spawn, HUD mit echten Werten.
  renderer.sync(aktuell.getState(), 0, []);
  zeigeHud(aktuell.getState(), []);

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
    bildschirmOffen: () => stopp.offen() || gefallen.offen(),
  });

  window.addEventListener("beforeunload", () => {
    brichBildschirmTimerAb();
    pause?.dispose();
    stopp.dispose();
    gefallen.dispose();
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
