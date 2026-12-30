// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import { verbindeInventar } from "./inventar";
it("HL-78: Tab hält nur im Einsatz offen, Menü-Tab bleibt unberührt", () => {
  let imSpiel = false;
  const zeigen = vi.fn(),
    verbergen = vi.fn();
  const t = verbindeInventar(window, () => imSpiel, zeigen, verbergen);
  const taste = (type: string, repeat = false) => {
    const event = new KeyboardEvent(type, {
      code: "Tab",
      key: "Tab",
      repeat,
      cancelable: true,
    });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  };
  expect(taste("keydown")).toBe(false);
  expect(zeigen).not.toHaveBeenCalled();
  imSpiel = true;
  expect(taste("keydown")).toBe(true);
  expect(taste("keydown", true)).toBe(true);
  expect(zeigen).toHaveBeenCalledOnce();
  taste("keyup");
  expect(verbergen).toHaveBeenCalledOnce();
  taste("keydown");
  window.dispatchEvent(new Event("blur"));
  expect(verbergen).toHaveBeenCalledTimes(2);
  taste("keydown");
  imSpiel = false;
  document.dispatchEvent(new Event("pointerlockchange"));
  expect(verbergen).toHaveBeenCalledTimes(3);
  expect(taste("keydown")).toBe(false);
  t.dispose();
  imSpiel = true;
  expect(taste("keydown")).toBe(false);
});
