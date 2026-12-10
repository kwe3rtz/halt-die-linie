# #38 Einstellungen-Menü – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ist die Maus nicht gefangen (Start, Esc, Fensterwechsel), liegt ein Pause-Menü über dem Spiel und der Loop steht. Dort stellt man Maus-Empfindlichkeit, Y-Achse umkehren, Lautstärke und Sichtfeld ein; die Werte bleiben im Browser gespeichert. „Weiter“ fängt die Maus und setzt das Spiel fort.

**Architecture:** Werte und Grenzen in `src/data/einstellungen.ts`; Laden/Speichern/Normalisieren und das DOM-Menü in `src/ui/einstellungen.ts`; die Pausen-Logik als kleiner, testbarer Baustein `src/ui/pause.ts`. Die Werte wirken außerhalb der Sim: Empfindlichkeit und Umkehr skalieren `look.dx/dy` im Input, Sichtfeld setzt der Renderer, Lautstärke der Audio-Bus. `src/sim` bleibt unberührt.

**Tech Stack:** TypeScript, Vitest (jsdom), Babylon.js, Web Audio.

**Spec:** Issue #38 (Wunsch von Maximilian, 10.12.2026). design.md hat keinen eigenen Abschnitt; der Unterstand als Menü-Bildschirm (§2) kommt später in HL-09 und bleibt davon getrennt.

## Global Constraints

- `src/sim/**` wird nicht verändert (goldene Regel, Golden-Anker).
- Standardwerte ändern das heutige Gefühl nicht: Empfindlichkeit 1,0 (= heutige 0,0022 rad/px in der Sim), Sichtfeld 66° vertikal (heutiges `camera.fov = 1.15` rad), Lautstärke 100 % (= heutiger Bus-Pegel).
- `localStorage` immer in try/catch; fehlende, kaputte oder unbekannte Werte → Standard bzw. auf den Bereich geklemmt.
- Taste T (stumm) bleibt.
- Spieltexte auf Deutsch.
- Vor jedem Commit: `npm run typecheck && npm run lint && npm run format:check && npm test && npm run build`.

## Review Focus

1. Chrome wirft beim erneuten `requestPointerLock` kurz nach Esc einen Fehler bzw. lehnt das Promise ab: Menü bleibt offen, kein Absturz, kein Loop-Lauf ohne Maus → Test in Task 1 (`pause.test.ts`).
2. Kaputter Speicher (`"abc"`, `{"empfindlichkeit": 99}`, Speicher wirft) → Standardwerte bzw. geklemmt → Test in Task 1.
3. Tasten, die während der Pause gedrückt waren, klemmen nach „Weiter“ nicht (Input-Reset beim Lock-Verlust besteht schon) → bestehender Test bleibt grün.
4. Schuss beim Klick auf „Weiter“: der Klick, der die Maus fängt, darf keinen Schuss auslösen → Test in Task 1.
5. Regler bei Tastatur-Bedienung (Pfeiltasten) ändern Werte genauso → native `<input type="range">` verwenden.

---

### Task 1: Einstellungen, Pause-Menü, Verdrahtung

**Files:**

- Create: `src/data/einstellungen.ts`, `src/ui/einstellungen.ts`, `src/ui/einstellungen.test.ts`, `src/ui/pause.ts`, `src/ui/pause.test.ts`
- Modify: `src/input/index.ts` (+ Test), `src/render/index.ts` (`setSichtfeld`), `src/audio/index.ts` (+ Test, `setLautstaerke`), `src/main.ts`, `src/style.css` falls nötig

**Interfaces – Produces:**

```ts
// src/data/einstellungen.ts
export interface Einstellungen {
  empfindlichkeit: number; // Faktor auf die Maus-Bewegung
  yUmkehren: boolean;
  lautstaerke: number; // 0..1
  sichtfeldGrad: number; // vertikal
}
export const STANDARD_EINSTELLUNGEN: Einstellungen; // 1.0 · false · 1.0 · 66
export const GRENZEN: {
  empfindlichkeit: { min: 0.2; max: 3; schritt: 0.05 };
  lautstaerke: { min: 0; max: 1; schritt: 0.05 };
  sichtfeldGrad: { min: 55; max: 100; schritt: 1 };
};
export const SPEICHER_SCHLUESSEL = "hdl-einstellungen-v1";

// src/ui/einstellungen.ts
export function normalisiere(roh: unknown): Einstellungen; // fehlend → Standard, Zahl außerhalb → geklemmt, falscher Typ → Standard
export function ladeEinstellungen(speicher: Pick<Storage, "getItem"> | null): Einstellungen; // wirft nie
export function speichereEinstellungen(speicher: Pick<Storage, "setItem"> | null, e: Einstellungen): void; // wirft nie
export interface Menue {
  zeigen(): void;
  verbergen(): void;
  sichtbar(): boolean;
  dispose(): void;
}
export function createMenue(
  parent: HTMLElement,
  start: Einstellungen,
  aufrufe: { onAendern(e: Einstellungen): void; onWeiter(): void },
): Menue;
// Inhalt: Überschrift „Pause“, Regler „Maus-Empfindlichkeit“ (Wert als Zahl daneben, z. B. „1,00“),
// Kästchen „Maus-Y-Achse umkehren“, Regler „Lautstärke“ (in %), Regler „Sichtfeld“ (in °),
// Knopf „Weiter“, darunter klein „Esc: Pause · T: Ton an/aus“. Beim ersten Öffnen steht „Spielen“ statt „Weiter“.

// src/ui/pause.ts
export interface PauseSteuerung { dispose(): void }
export function verbindePause(t: {
  istGesperrt(): boolean;
  sperren(): Promise<void> | void;        // requestPointerLock
  aufSperrwechsel(cb: () => void): () => void; // pointerlockchange, liefert Abmelden
  loop: { pause(): void; resume(): void };
  menue: Pick<Menue, "zeigen" | "verbergen">;
}): PauseSteuerung;
// Nicht gesperrt → loop.pause + menue.zeigen. Gesperrt → menue.verbergen + loop.resume.
// onWeiter ruft sperren(); Ablehnung/Fehler → Menü bleibt, Loop bleibt pausiert.

// src/input/index.ts
InputApi.setBlick(faktor: number, yUmkehren: boolean): void; // poll liefert dx*faktor, dy*faktor*(umkehren ? -1 : 1)
// Ein Klick, der den Pointer-Lock erst anfordert (nicht gesperrt), zählt nicht als Feuer – heutiges Verhalten prüfen und per Test festhalten.

// src/render/index.ts
Renderer.setSichtfeld(grad: number): void; // camera.fov = grad · π / 180

// src/audio/index.ts
Audio.setLautstaerke(wert: number): void; // Bus-Gain = BUS_GAIN · wert (auch vor dem ersten Ton gemerkt)
```

`main.ts`: Einstellungen laden, auf Input/Renderer/Audio anwenden, Menü bauen (`onAendern` → anwenden + speichern), `verbindePause` mit dem Canvas verdrahten. Das Klicken auf den Canvas zum Fangen der Maus bleibt zusätzlich möglich.

- [ ] **Step 1: Failing tests:**
  - `einstellungen.test.ts`: `normalisiere(undefined)` = Standard; `{ empfindlichkeit: 99 }` → 3; `{ lautstaerke: "laut" }` → 1,0; `ladeEinstellungen` mit kaputtem JSON und mit werfendem Speicher → Standard; `speichereEinstellungen` mit werfendem Speicher wirft nicht; Menü: Regler ändern → `onAendern` mit neuem Wert; Kästchen → `yUmkehren: true`; „Spielen“ beim ersten Zeigen, danach „Weiter“; Knopf → `onWeiter`.
  - `pause.test.ts`: Start ungesperrt → pausiert + Menü sichtbar; Sperre kommt → verborgen + resume; Sperre weg → wieder pausiert; `sperren` lehnt ab → Menü bleibt, kein resume (Review Focus 1).
  - Input: `setBlick(2, true)` → `dx` doppelt, `dy` doppelt und negiert; Klick ohne Lock löst kein `fire` aus (Review Focus 4).
  - Audio: `setLautstaerke(0.5)` → Bus-Gain 0,4.
- [ ] **Step 2:** FAIL bestätigen.
- [ ] **Step 3:** Umsetzen und in `main.ts` verdrahten. Menü-Stil passend zum HUD (dunkel, halbtransparent, Systemschrift), zentriert, `pointer-events: auto` nur auf dem Menü.
- [ ] **Step 4:** Volle Prüfung + Build grün.
- [ ] **Step 5:** Commit `feat(#38): Pause-Menü mit Maus-Empfindlichkeit, Y-Achse, Lautstärke und Sichtfeld`.
