import { describe, expect, it, vi } from "vitest";
import { verbindePause } from "./pause";

// Nachgebildeter Pointer-Lock: `sperren` bestimmt der Test, `wechsel`
// spielt das `pointerlockchange` des Browsers nach.
function aufbau(
  sperren: () => Promise<void> | void = () => undefined,
  bildschirm?: { offen: boolean },
) {
  let gesperrt = false;
  let cb: (() => void) | null = null;
  let fehlerCb: (() => void) | null = null;
  const fehlerAbmelden = vi.fn();
  const loop = { pause: vi.fn(), resume: vi.fn() };
  const menue = { zeigen: vi.fn(), verbergen: vi.fn(), hinweis: vi.fn() };
  const abmelden = vi.fn();
  const sperrenSpy = vi.fn(sperren);
  const steuerung = verbindePause({
    istGesperrt: () => gesperrt,
    sperren: sperrenSpy,
    aufSperrwechsel: (f) => {
      cb = f;
      return abmelden;
    },
    aufSperrfehler: (f) => {
      fehlerCb = f;
      return fehlerAbmelden;
    },
    loop,
    menue,
    ...(bildschirm ? { bildschirmOffen: () => bildschirm.offen } : {}),
  });
  const wechsel = (neu: boolean): void => {
    gesperrt = neu;
    cb?.();
  };
  const sperrfehler = (): void => {
    fehlerCb?.();
  };
  return {
    loop,
    menue,
    steuerung,
    wechsel,
    abmelden,
    fehlerAbmelden,
    sperrenSpy,
    sperrfehler,
  };
}

describe("pause — verbindePause", () => {
  it("Start ungesperrt: Loop pausiert, Menü sichtbar", () => {
    const { loop, menue } = aufbau();
    expect(loop.pause).toHaveBeenCalledTimes(1);
    expect(menue.zeigen).toHaveBeenCalledTimes(1);
    expect(loop.resume).not.toHaveBeenCalled();
  });

  it("Sperre kommt: Menü verborgen, Loop läuft weiter", () => {
    const { loop, menue, wechsel } = aufbau();
    wechsel(true);
    expect(menue.verbergen).toHaveBeenCalledTimes(1);
    expect(loop.resume).toHaveBeenCalledTimes(1);
  });

  it("Sperre weg (Esc): wieder pausiert, Menü sichtbar", () => {
    const { loop, menue, wechsel } = aufbau();
    wechsel(true);
    wechsel(false);
    expect(loop.pause).toHaveBeenCalledTimes(2);
    expect(menue.zeigen).toHaveBeenCalledTimes(2);
  });

  it("weiter() fordert die Sperre an", () => {
    const { steuerung, sperrenSpy } = aufbau();
    steuerung.weiter();
    expect(sperrenSpy).toHaveBeenCalledTimes(1);
  });

  it("sperren lehnt ab: Menü bleibt, kein resume, Hinweis", async () => {
    const { steuerung, loop, menue } = aufbau(() =>
      Promise.reject(new Error("zu früh nach Esc")),
    );
    steuerung.weiter();
    await Promise.resolve();
    await Promise.resolve();
    expect(menue.verbergen).not.toHaveBeenCalled();
    expect(loop.resume).not.toHaveBeenCalled();
    expect(menue.hinweis).toHaveBeenLastCalledWith(
      "Kurz warten, dann nochmal klicken",
    );
  });

  it("sperren wirft synchron: Menü bleibt, kein resume", () => {
    const { steuerung, loop, menue } = aufbau(() => {
      throw new Error("nicht erlaubt");
    });
    expect(() => steuerung.weiter()).not.toThrow();
    expect(menue.verbergen).not.toHaveBeenCalled();
    expect(loop.resume).not.toHaveBeenCalled();
  });

  it("pointerlockerror (z. B. abgelehnter Canvas-Klick): Hinweis, Menü bleibt", () => {
    const { loop, menue, sperrfehler } = aufbau();
    sperrfehler();
    expect(menue.hinweis).toHaveBeenLastCalledWith(
      "Kurz warten, dann nochmal klicken",
    );
    expect(menue.verbergen).not.toHaveBeenCalled();
    expect(loop.resume).not.toHaveBeenCalled();
  });

  it("dispose meldet Sperrwechsel und Sperrfehler ab", () => {
    const { steuerung, abmelden, fehlerAbmelden } = aufbau();
    steuerung.dispose();
    expect(abmelden).toHaveBeenCalledTimes(1);
    expect(fehlerAbmelden).toHaveBeenCalledTimes(1);
  });

  describe("mit Stopp-/Gefallen-Bildschirm (HL-08)", () => {
    it("bildschirm offen und kein Lock: Loop pausiert, Menü bleibt verborgen", () => {
      const bildschirm = { offen: false };
      const { loop, menue, wechsel, steuerung } = aufbau(
        () => undefined,
        bildschirm,
      );
      wechsel(true);
      menue.zeigen.mockClear();
      loop.pause.mockClear();
      bildschirm.offen = true;
      // main.ts: exitPointerLock() → pointerlockchange, dazu abgleichen().
      wechsel(false);
      steuerung.abgleichen();
      expect(loop.pause).toHaveBeenCalled();
      expect(menue.zeigen).not.toHaveBeenCalled();
      expect(menue.verbergen).toHaveBeenCalled();
    });

    it("Esc vor dem Öffnen: Menü offen, dann Bildschirm öffnet + abgleichen → Menü verborgen", () => {
      const bildschirm = { offen: false };
      const { loop, menue, wechsel, steuerung } = aufbau(
        () => undefined,
        bildschirm,
      );
      wechsel(true);
      wechsel(false); // Esc in der Verzögerung
      expect(menue.zeigen).toHaveBeenCalledTimes(2);
      menue.verbergen.mockClear();
      bildschirm.offen = true;
      steuerung.abgleichen();
      expect(menue.verbergen).toHaveBeenCalledTimes(1);
      expect(menue.zeigen).toHaveBeenCalledTimes(2);
      expect(loop.resume).toHaveBeenCalledTimes(1); // nur vom ersten Lock
    });

    it("Bildschirm zu, Lock abgelehnt → Menü mit Hinweis „Kurz warten, dann nochmal klicken“", async () => {
      const bildschirm = { offen: true };
      const { loop, menue, steuerung } = aufbau(
        () => Promise.reject(new Error("zu früh nach Esc")),
        bildschirm,
      );
      expect(menue.zeigen).not.toHaveBeenCalled();
      // „Vorrücken“: Bildschirm zu, dann weiter().
      bildschirm.offen = false;
      steuerung.weiter();
      await Promise.resolve();
      await Promise.resolve();
      expect(menue.zeigen).toHaveBeenCalledTimes(1);
      expect(menue.hinweis).toHaveBeenLastCalledWith(
        "Kurz warten, dann nochmal klicken",
      );
      expect(loop.resume).not.toHaveBeenCalled();
    });

    it("Lock kommt → Menü verborgen, Loop läuft", () => {
      const bildschirm = { offen: true };
      const { loop, menue, steuerung, wechsel } = aufbau(
        () => undefined,
        bildschirm,
      );
      bildschirm.offen = false;
      steuerung.weiter();
      wechsel(true);
      expect(menue.verbergen).toHaveBeenCalled();
      expect(menue.zeigen).not.toHaveBeenCalled();
      expect(loop.resume).toHaveBeenCalledTimes(1);
    });

    it("Lock abgelehnt, solange der Bildschirm offen ist: kein Menü darüber", () => {
      const bildschirm = { offen: true };
      const { menue, sperrfehler } = aufbau(() => undefined, bildschirm);
      sperrfehler();
      expect(menue.zeigen).not.toHaveBeenCalled();
      expect(menue.hinweis).not.toHaveBeenCalled();
    });
  });
});
