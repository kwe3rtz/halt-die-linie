import { describe, expect, it, vi } from "vitest";
import { verbindePause } from "./pause";

// Nachgebildeter Pointer-Lock: `sperren` bestimmt der Test, `wechsel`
// spielt das `pointerlockchange` des Browsers nach.
function aufbau(sperren: () => Promise<void> | void = () => undefined) {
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
});
