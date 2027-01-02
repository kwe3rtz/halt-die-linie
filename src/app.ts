// App: verdrahtet Input -> Loop -> Sim -> Renderer + HUD + Debug-Overlay
// + Audio (AP4-05) + Pause-Menü mit Einstellungen (#38) + Stopp- und
// Gefallen-Bildschirm (HL-08) + Unterstand und Spielstand (HL-09) + Upgrades
// kaufen und „⚠ empfohlen“ am Stopp (HL-10) + Umrüsten, Gewicht und
// Ausdauer-Balken (HL-11) + Hände-Zeile im HUD (HL-12). Kompass
// und Lagekarte sind geparkt (HL-01). Die Sektor-Daten sind die eine Quelle
// für Sim-Collider und Render-Meshes. Speicherpunkte und Buchungen stehen in
// `spielablauf.ts`; hier werden nur die Bildschirme gewechselt.
import { abschnitt, sektorGreybox } from "./data/sektor";
import type { Einstellungen } from "./data/einstellungen";
import { createInput } from "./input";
import { verbindeInventar } from "./input/inventar";
import { createInventar, inventarDaten } from "./ui/inventar";
import type { TastenText } from "./input/steuerung";
import { createLoop } from "./loop";
import { createRenderer } from "./render";
import { startEtappe } from "./etappe-start";
import {
  createSim,
  kampfwerte,
  simOptionen,
  type SimEreignis,
  type SimState,
} from "./sim";
import { holeSpeicher } from "./platform/speicher";
import { createLokalerSpeicher } from "./platform/spielstand";
import { ladeUmgebung, speichereUmgebung } from "./platform/ton-einstellungen";
import {
  ladeAufloesung,
  speichereAufloesung,
} from "./platform/grafik-einstellungen";
import { ladeLpZahl, speichereLpZahl } from "./platform/hud-einstellungen";
import {
  hatGespielt,
  ladeHinweise,
  speichereHinweise,
} from "./platform/hinweise";
import { starteSpielablauf } from "./spielablauf";
import { allesFreigeschaltet, mitCheatSold } from "./cheats";
import { createCheatPanel, istCheatTaste, type CheatPanel } from "./ui/cheats";
import { createDebugOverlay } from "./ui/debug";
import { createHud, haendeZeile, segmentVor } from "./ui/hud";
import { createEinsatzHinweise } from "./ui/einsatz-hinweise";
import { streuPixel } from "./ui/fadenkreuz";
import { zielSichtfeld } from "./render/sichtfeld";
import { createMenue } from "./ui/einstellungen";
import { createFeedback, feedbackKontext } from "./ui/feedback";
import { verbindePause, type PauseSteuerung } from "./ui/pause";
import {
  GEFALLEN_VERZOEGERUNG_MS,
  STOPP_VERZOEGERUNG_MS,
  stoppTexte,
} from "./ui/stopp";
import { createStoppBildschirm } from "./ui/stoppansicht";
import { createBerichtsammler } from "./ui/feldbericht";
import { createGefallenBildschirm, gefallenTexte } from "./ui/gefallen";
import { createUnterstand, unterstandTexte } from "./ui/unterstand";
import { unterstandOptik } from "./ui/unterstand-optik";
import { createAudio } from "./audio";
import { startSaat } from "./saat";
import { startwaffe } from "./startwaffe";
import { starteZugModus, type ZugApi } from "./zug/modus";

/** Die Segmente der Brüstung, West → Ost (für „hier stehst du“ im HUD). */
const LINIEN = sektorGreybox.meta.nischen.map((n) => n.bruestungsLinie);

export async function starteApp(el: HTMLCanvasElement): Promise<void> {
  // Der Wave-Director spawnt die Gegner (Spawnpunkte aus dem Sektor).
  // Startwaffe: die Langwaffe aus der Ausrüstung; die automatische Sturm-MP 18
  // über `?mp18` (Testwaffe, AP6-06) geht vor. `standardWaffe` bleibt
  // Sim-Default → Golden-Anker unberührt.
  const params = new URLSearchParams(window.location.search);
  const zugModus = params.get("zug") === "1";
  let zug: ZugApi | null = null;
  // HL-20 (nur zum Testen): gilt für jede Sim, auch für neu gebaute; muss vor
  // `starteSpielablauf` stehen, weil `neueSim` dort schon läuft.
  let unverwundbar = false;
  const ersteSaat = startSaat(params);
  let einsatzSaat = ersteSaat;
  let trefferKoerper = false;
  let kiAnzeige = false;
  // Jeder Einsatz ist eine frische Sim (HL-08) mit eigenem Seed; der Ablauf
  // baut sie beim Betreten des Unterstands (vorbereiteter nächster Einsatz).
  const speicher = holeSpeicher();
  const ablauf = await starteSpielablauf({
    speicher: createLokalerSpeicher(speicher),
    // Upgrades (HL-10) und Ausrüstung (HL-11: Tempo, Ausdauer, Helm) wirken
    // über `simOptionen`; `?mp18` geht weiter vor. Ohne Langwaffe ist
    // `o.weapon` `null`: nur der Spaten.
    neueSim: (nr, f) => {
      const o = simOptionen(kampfwerte(f, f.ausruestung));
      einsatzSaat = ersteSaat + nr;
      const sim = createSim(einsatzSaat, sektorGreybox, {
        waves: true,
        // HL-39: Schüsse streuen, Zielen nach der Einstellung.
        streuung: true,
        schwanken: true,
        zielModus: f.einstellungen.zielen,
        etappe: startEtappe(params),
        ...o,
        weapon: startwaffe(params, o.weapon),
        abschnitt,
      });
      sim._setUnverwundbar(unverwundbar);
      return sim;
    },
    // HL-16: Umrüsten am Stopp mit denselben Werten; `?mp18` geht weiter vor.
    umruestOptionen: (f) => {
      const o = simOptionen(kampfwerte(f, f.ausruestung));
      return { ...o, weapon: startwaffe(params, o.weapon) };
    },
  });
  const renderer = createRenderer(el, sektorGreybox, sektorGreybox.meta);
  const input = createInput(el);
  const overlay = createDebugOverlay();
  const hud = createHud();
  const lpZahl = ladeLpZahl(speicher);
  hud.lpZahlZeigen(lpZahl);
  const audio = createAudio();
  const aufloesung = ladeAufloesung(speicher);
  renderer.setAufloesung(aufloesung);

  // Einstellungen (#38): aus dem Spielstand, bei jeder Änderung anwenden und
  // speichern (eigener Speicheranlass, HL-09).
  const anwenden = (e: Einstellungen): void => {
    hud.einstellen(e);
    const stil = document.documentElement.style;
    stil.setProperty("--akzent", e.akzent);
    stil.setProperty("--skalierung", String(e.skalierung / 100));
    const rgb = parseInt(e.akzent.slice(1), 16);
    const helligkeit =
      0.299 * (rgb >> 16) + 0.587 * ((rgb >> 8) & 255) + 0.114 * (rgb & 255);
    stil.setProperty("--kontrast", helligkeit > 140 ? "#10120f" : "#ffffff");
    input.setBlick(e.empfindlichkeit, e.yUmkehren);
    audio.setLautstaerke(e.lautstaerke);
    renderer.setSichtfeld(e.sichtfeldGrad);
    ablauf.sim().setZielModus(e.zielen);
  };
  const einstellungen = ablauf.fortschritt().einstellungen;
  anwenden(einstellungen);
  const umgebungsLautstaerke = ladeUmgebung(
    speicher,
    einstellungen.lautstaerke,
  );
  audio.setUmgebungsLautstaerke(umgebungsLautstaerke);
  // Bei alten Spielständen den bisherigen Wert einmal getrennt übernehmen.
  speichereUmgebung(speicher, umgebungsLautstaerke);
  // HL-63: Hinweise beim ersten Einsatz. Gleich merken, was gilt: Sonst hielte
  // das nächste Laden den ersten Einsatz für einen alten Spielstand.
  const erledigteHinweise = ladeHinweise(
    speicher,
    hatGespielt(ablauf.fortschritt()) ||
      ablauf.hinweise().some((h) => h.art === "abbruch" || h.art === "defekt"),
  );
  speichereHinweise(speicher, erledigteHinweise);
  const einsatzHinweise = createEinsatzHinweise({
    erledigt: erledigteHinweise,
    merken: (e) => speichereHinweise(speicher, e),
  });
  let pause: PauseSteuerung | null = null;
  let cheats: CheatPanel | null = null;
  // #141: gemeinsames Formular liest nur den aktuellen Zustand, nie den
  // Spielstand. Die Ziel-URL ist erst nach Freigabe konfiguriert.
  const feedback = createFeedback(document.body, {
    ziel: import.meta.env.VITE_FEEDBACK_URL,
    speicher,
    kontext: () =>
      feedbackKontext(
        ablauf.sim().getState(),
        einsatzSaat,
        __HDL_SPIELVERSION__,
        window,
      ),
  });
  const feedbackOption = feedback ? { feedback } : {};
  const menue = createMenue(
    document.body,
    einstellungen,
    {
      ...feedbackOption,
      version: import.meta.env.VITE_FESTE_VERSION,
      grafik: {
        start: aufloesung,
        onAendern(wert) {
          renderer.setAufloesung(wert);
          speichereAufloesung(speicher, wert);
        },
      },
      onVerlassen: () => {
        if (!ablauf.einsatzVerlassen()) return;
        brichBildschirmTimerAb();
        stopp.verbergen();
        gefallen.verbergen();
        audio.umgebung(null);
        zeigeUnterstand();
        frischeCheats();
        pause?.abgleichen();
      },
      onHinweiseErneut: () => einsatzHinweise.zuruecksetzen(),
      lpZahl: {
        start: lpZahl,
        onAendern(sichtbar) {
          hud.lpZahlZeigen(sichtbar);
          speichereLpZahl(speicher, sichtbar);
        },
      },
      onAendern: (e) => {
        anwenden(e);
        ablauf.einstellungenAendern(e);
      },
      // Aus dem Unterstand geöffnet („Zurück“): nur schließen, die Maus bleibt
      // frei. Im Einsatz ist es das Pause-Menü: weiterspielen.
      onWeiter: () => {
        if (ablauf.ort() === "unterstand") {
          menue.verbergen();
        } else {
          pause?.weiter();
        }
      },
    },
    {
      start: umgebungsLautstaerke,
      onAendern(wert) {
        audio.setUmgebungsLautstaerke(wert);
        speichereUmgebung(speicher, wert);
      },
    },
  );

  // Stopp- und Gefallen-Bildschirm (HL-08). Der Klick auf einen Knopf ist die
  // Nutzergeste, mit der `pause.weiter()` die Maus wieder fangen darf.
  const zurueckInDenUnterstand = (): void => {
    ablauf.zurueckInDenUnterstand();
    // Nur weiter, wenn der Ablauf wirklich im Unterstand angekommen ist.
    if (ablauf.ort() !== "unterstand") {
      return;
    }
    stopp.verbergen();
    gefallen.verbergen();
    zeigeUnterstand();
    frischeCheats();
    // Kein `pause.weiter()`: Im Unterstand bleibt die Maus frei.
    pause?.abgleichen();
  };
  const stopp = createStoppBildschirm(document.body, {
    ...feedbackOption,
    onVorruecken: () => {
      ablauf.sim().vorruecken();
      // Teleport ans Stummel-Südende im selben Tick: kein Mischen vom Stopp-Ort.
      renderer.springen(ablauf.sim().getState());
      stopp.verbergen();
      pause?.weiter();
    },
    onHeimkehren: zurueckInDenUnterstand,
    // HL-16: Fund aus dem Brotbeutel anlegen; die Sim rüstet sofort um.
    onAnlegen: (index) => {
      ablauf.ruesteAmStoppUm(index);
      zeigeStopp();
    },
  });
  const gefallen = createGefallenBildschirm(document.body, {
    ...feedbackOption,
    onWeiter: zurueckInDenUnterstand,
  });
  const unterstand = createUnterstand(document.body, {
    onInDenGraben: () => {
      ablauf.inDenGraben();
      frischeCheats();
      unterstand.verbergen();
      pause?.weiter();
      if (zugModus) {
        menue.verbergen();
        loop.pause();
        zug?.bereit();
      }
    },
    onEinstellungen: () => {
      menue.zeigen("Zurück");
    },
    // Der Ablauf bucht, speichert und baut den vorbereiteten Einsatz neu;
    // `zeigeUnterstand` gibt die Knöpfe frei und springt zur neuen Sim.
    onKaufen: (id) => {
      ablauf.kaufe(id);
      zeigeUnterstand();
    },
    // Wie Kaufen (HL-11): speichern, vorbereiteten Einsatz neu bauen.
    onUmruesten: (p, id) => {
      ablauf.ruesteUm(p, id);
      zeigeUnterstand();
    },
    onPerk: (aktion, id) => {
      ablauf.perk(aktion, id);
      zeigeUnterstand();
    },
    onLager: (aktion, index) => {
      if (aktion === "anlegen") {
        ablauf.legeFundAn(index);
      } else if (aktion === "instand") {
        ablauf.setzeInstand(index);
      } else {
        ablauf.verkaufe(index);
      }
      zeigeUnterstand();
    },
  });

  // Phasenwechsel nach `stopp`/`gefallen` → Bildschirm nach kurzer
  // Verzögerung (Banner bzw. Tod-Overlay bleiben so lange sichtbar).
  // HL-20: offenes Cheat-Panel folgt Ort und Phase (`cheats` entsteht später).
  const frischeCheats = (): void => {
    if (cheats?.offen()) {
      cheats.zeigen();
    }
  };
  let letztePhase: SimState["einsatz"]["phase"] = "etappe";
  let bildschirmTimer: ReturnType<typeof setTimeout> | undefined;
  const brichBildschirmTimerAb = (): void => {
    if (bildschirmTimer !== undefined) {
      clearTimeout(bildschirmTimer);
      bildschirmTimer = undefined;
    }
  };
  // HL-88: sammelt je Etappe, was passiert, für den Feldbericht.
  const bericht = createBerichtsammler();
  const zeigeStopp = (): void => {
    const f = ablauf.fortschritt();
    stopp.zeigen(
      stoppTexte(
        ablauf.sim().getState().einsatz,
        f.rekord,
        kampfwerte(f, f.ausruestung),
        bericht.stand(),
      ),
    );
  };
  const oeffneBildschirm = (): void => {
    bildschirmTimer = undefined;
    const e = ablauf.sim().getState().einsatz;
    const f = ablauf.fortschritt();
    const rekord = f.rekord;
    if (e.phase === "stopp") {
      zeigeStopp();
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
    frischeCheats();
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
    hinweis: readonly TastenText[] | null = null,
  ): void => {
    hud.update({
      hinweis,
      hp: state.player.hp,
      maxHp: state.player.maxHp,
      tot: state.player.tot,
      respawnRest: state.player.respawnRest,
      // Schusswaffe in der Hand; `null` mit Nahkampf in der Hand (HL-12).
      weapon: state.player.weapon,
      haende: haendeZeile(state.player),
      ausdauer: state.player.ausdauer,
      schleicht: state.player.schleicht,
      zielen: state.player.zielen,
      // HL-44: Das Fadenkreuz zeigt den Streukreis des nächsten Schusses.
      streuPx: streuPixel(
        state.player.streuung,
        // Dasselbe Sichtfeld wie der Renderer (beim Zielen enger).
        (zielSichtfeld(
          ablauf.fortschritt().einstellungen.sichtfeldGrad,
          state.player.weapon?.defId,
          state.player.zielen,
          state.player.genau,
        ) *
          180) /
          Math.PI,
        window.innerHeight,
      ),
      sperre: {
        verfuegbar: state.stellung.sperre.verfuegbar,
        steht: state.stellung.sperre.steht,
        bau: state.stellung.sperre.vorschau
          ? {
              anteil: state.stellung.sperre.vorschau.anteil,
              ok: state.stellung.sperre.vorschau.ok,
            }
          : null,
      },
      artillerie: state.artillerie,
      leuchtraketen: {
        uebrig: state.stellung.raketen,
        jeEtappe: state.stellung.raketenJeEtappe,
        brennt: state.stellung.leuchtrakete !== null,
      },
      wave: state.wave,
      sold: state.einsatz.einsatzSold,
      einsatz: state.einsatz,
      ereignisse,
      depotInReichweite: state.player.depotInReichweite,
      munitionskiste: state.player.munitionskiste,
      magazinInReichweite: state.player.magazinInReichweite,
      bruestung: state.bruestung,
      standort: segmentVor(LINIEN, state.player.pos.x),
      flicken: state.player.flicken,
      pluendern: state.player.pluendern,
      brotbeutel: state.einsatz.brotbeutel.length,
    });
  };

  // Unterstand: Tafel mit Sold, Rekord, Hinweisen; dahinter der vorbereitete
  // nächste Einsatz. Die neue Sim fängt bei Tick 0 an: ohne Sprung mischte der
  // Renderer noch vom alten Standort aus (Startbild mit altem Blick).
  function zeigeUnterstand(): void {
    const fortschritt = ablauf.fortschritt();
    const hinweise = ablauf.hinweise();
    unterstand.zeigen({
      ...unterstandTexte(fortschritt, hinweise),
      optik: unterstandOptik(fortschritt, hinweise),
    });
    const state = ablauf.sim().getState();
    renderer.springen(state);
    beobachtePhase(state.einsatz.phase);
    zeigeHud(state, []);
  }

  // HL-20: Cheat-Menü mit der Taste Ü (nur zum Testen). Sold und Freischalten wirken nur
  // im Unterstand (`ablauf.cheat`), danach neu zeichnen.
  cheats = createCheatPanel(
    document.body,
    {
      sold: () => {
        if (ablauf.cheat(mitCheatSold)) {
          zeigeUnterstand();
        }
      },
      freischalten: () => {
        if (ablauf.cheat(allesFreigeschaltet)) {
          zeigeUnterstand();
        }
      },
      munition: () => ablauf.sim()._fuelleMunition(),
      unverwundbar: (an) => {
        unverwundbar = an;
        ablauf.sim()._setUnverwundbar(an);
      },
      etappeBeenden: () => ablauf.sim()._brichWelle(),
      lastprobe: () => ablauf.sim()._lastprobe(),
      veteran: () => ablauf.sim()._veteran(),
      einsatzSold: () => ablauf.sim()._gibEinsatzSold(150),
      trefferKoerper: (an) => {
        trefferKoerper = an;
        renderer.setTrefferKoerper(an);
      },
      kiAnzeige: (an) => {
        kiAnzeige = an;
        renderer.setKiAnzeige(an);
      },
    },
    () => ({
      ort: ablauf.ort(),
      phase: ablauf.sim().getState().einsatz.phase,
      unverwundbar,
      trefferKoerper,
      kiAnzeige,
    }),
    () => document.pointerLockElement === el,
  );
  // Ü im Einsatz: Maus frei, das Pause-Menü folgt wie bei Esc.
  const onCheatTaste = (e: KeyboardEvent): void => {
    if (istCheatTaste(e) && ablauf.ort() === "einsatz") {
      document.exitPointerLock();
    }
  };
  window.addEventListener("keydown", onCheatTaste);

  // HL-78: Die Sim läuft weiter. Inventar liest nur, bei freier Maus
  // (Menü, Stopp, Unterstand) wird Tab nicht abgefangen.
  const inventar = createInventar(document.body);
  const inventarAktiv = (state?: Readonly<SimState>) => {
    const bedienbar = zugModus || document.pointerLockElement === el;
    if (!bedienbar || ablauf.ort() !== "einsatz") return false;
    const s = state ?? ablauf.sim().getState();
    return (
      !s.player.tot &&
      (s.einsatz.phase === "etappe" || s.einsatz.phase === "uebergang")
    );
  };
  const inventarMoment = (state: Readonly<SimState>) =>
    inventarDaten(state, ablauf.fortschritt(), ablauf.sim().getMunition());
  const inventarTaste = verbindeInventar(
    window,
    inventarAktiv,
    () => inventar.zeigen(inventarMoment(ablauf.sim().getState())),
    () => inventar.verbergen(),
  );

  // Der Loop sieht immer den Einsatz des Ablaufs (Sim-Halter).
  const loop = createLoop({
    sim: {
      tick: (cmd, dt) => ablauf.sim().tick(cmd, dt),
      getState: () => ablauf.sim().getState(),
    },
    renderer,
    input,
    onFrame: (frame) => {
      // Zuerst der Ablauf: speichert am Stopp, bucht den Tod.
      ablauf.beobachte();
      bericht.aufnehmen(frame.ereignisse);
      const state = ablauf.sim().getState();
      beobachtePhase(state.einsatz.phase);
      if (inventar.offen()) {
        if (inventarAktiv(state)) inventar.update(inventarMoment(state));
        else inventarTaste.schliessen();
      }
      overlay.update({
        simTick: frame.simTick,
        fps: frame.fps,
        player: state.player,
        command: frame.command,
        lebendeGegner: state.enemies.filter((e) => e.zustand !== "tot").length,
        drawCalls: renderer.drawCalls(),
      });
      zeigeHud(
        state,
        frame.ereignisse,
        einsatzHinweise.update(state, frame.ereignisse, frame.simTick),
      );
      audio.ereignisse(frame.ereignisse, state.player);
      audio.umgebung(
        document.pointerLockElement === el &&
          ablauf.ort() === "einsatz" &&
          (state.einsatz.phase === "etappe" ||
            state.einsatz.phase === "uebergang")
          ? state
          : null,
      );
    },
  });

  // Bis „Spielen“ bleibt der vorbereitete Einsatz bei Tick 0.
  let imHauptmenue = true;
  renderer.springen(ablauf.sim().getState());
  loop.start();

  // Pause = kein Pointer-Lock (Esc). Ein Klick auf den Canvas fängt die Maus
  // weiterhin direkt (Input-Layer), das Menü folgt dem Lock-Wechsel. Über
  // einem Bildschirm (Stopp, Gefallen, Unterstand) öffnet Esc kein Menü.
  pause = verbindePause({
    istGesperrt: () =>
      (zugModus && ablauf.ort() === "einsatz") ||
      document.pointerLockElement === el,
    sperren: () => el.requestPointerLock(),
    aufSperrwechsel: (cb) => {
      const wechsel = () => {
        if (document.pointerLockElement !== el) audio.umgebung(null);
        cb();
      };
      document.addEventListener("pointerlockchange", wechsel);
      return () => document.removeEventListener("pointerlockchange", wechsel);
    },
    // Auch der abgelehnte Mausfang per Canvas-Klick meldet sich hier.
    aufSperrfehler: (cb) => {
      document.addEventListener("pointerlockerror", cb);
      return () => document.removeEventListener("pointerlockerror", cb);
    },
    // Zug-Modus: Ein gefangener Mauszeiger darf die Zeit nicht wieder starten.
    loop: zugModus ? { ...loop, resume: () => undefined } : loop,
    menue,
    bildschirmOffen: () =>
      imHauptmenue || stopp.offen() || gefallen.offen() || unterstand.offen(),
  });
  menue.hauptmenue(() => {
    imHauptmenue = false;
    zeigeUnterstand();
  });

  if (zugModus) {
    zug = starteZugModus({
      tick: (cmd, dt) => ablauf.sim().tick(cmd, dt),
      getState: () => ablauf.sim().getState(),
      bereit: () => {
        menue.verbergen();
        loop.pause();
        const state = ablauf.sim().getState();
        renderer.sync(state, 1, []);
        zeigeHud(state, []);
      },
      nachTicks: (state, ereignisse) => {
        ablauf.beobachte();
        beobachtePhase(state.einsatz.phase);
        renderer.sync(state, 1, ereignisse);
        zeigeHud(state, ereignisse);
        audio.ereignisse(ereignisse, state.player);
      },
    });
  }

  // Nur aufräumen: Gespeichert ist an den Speicherpunkten, der zuletzt
  // gesicherte laufende Einsatz ist die Abbruch-Grundlage (§4).
  window.addEventListener("beforeunload", () => {
    brichBildschirmTimerAb();
    window.removeEventListener("keydown", onCheatTaste);
    cheats?.dispose();
    pause?.dispose();
    stopp.dispose();
    gefallen.dispose();
    unterstand.dispose();
    menue.dispose();
    feedback?.dispose();
    loop.stop();
    inventarTaste.dispose();
    inventar.dispose();
    input.dispose();
    renderer.dispose();
    overlay.dispose();
    hud.dispose();
    audio.dispose();
  });
}
