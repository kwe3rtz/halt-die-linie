// HL-63: die eine Quelle für alles, was das Spiel über seine Tasten sagt –
// Übersicht „Steuerung“ und Hinweise beim ersten Einsatz. Die Tastennamen
// kommen aus der echten Belegung (`defaultBindings`), nie von Hand.
import { SPERRE_AB_ETAPPE } from "../data/sperre";
import { INVENTAR_TASTE } from "./inventar";
import { defaultBindings, TON_TASTE, type InputAction } from "./index";

/** Tasten mit eigenem Namen; Y und Z liegen auf deutschen Tastaturen vertauscht. */
const NAMEN: Readonly<Record<string, string>> = {
  ShiftLeft: "Umschalt links",
  ShiftRight: "Umschalt rechts",
  ControlLeft: "Strg links",
  ControlRight: "Strg rechts",
  Space: "Leertaste",
  Escape: "Esc",
  KeyY: "Z",
  KeyZ: "Y",
};

/** `KeyboardEvent.code` → Aufdruck auf einer deutschen Tastatur. */
export function tastenName(code: string): string {
  return NAMEN[code] ?? code.replace(/^(Key|Digit)/, "");
}

const taste = (...aktionen: InputAction[]): string =>
  aktionen.map((a) => tastenName(defaultBindings[a])).join(" ");

/** Eine Taste (oder Maustaste) und was sie tut. */
export interface TastenText {
  taste: string;
  text: string;
}

export interface SteuerungsZeile extends TastenText {
  /** Die Aktionen, die die Zeile erklärt; leer bei Maus, Esc und Ton. */
  aktionen: readonly InputAction[];
}

export interface SteuerungsGruppe {
  titel: string;
  zeilen: readonly SteuerungsZeile[];
}

/** Belegt, aber ohne Wirkung in der Sim: nicht zeigen. */
export const OHNE_WIRKUNG: readonly InputAction[] = ["ability"];

const zeile = (
  aktionen: InputAction[],
  text: string,
  zusatz = "",
): SteuerungsZeile => ({ taste: taste(...aktionen) + zusatz, text, aktionen });
const fest = (name: string, text: string): SteuerungsZeile => ({
  taste: name,
  text,
  aktionen: [],
});

export const STEUERUNG: readonly SteuerungsGruppe[] = [
  {
    titel: "Bewegen",
    zeilen: [
      zeile(["moveForward", "moveLeft", "moveBack", "moveRight"], "Laufen"),
      fest("Maus", "Umsehen"),
      zeile(["sprint"], "Sprinten"),
      zeile(["schleichen"], "Schleichen, fast lautlos", " halten"),
      zeile(["jump"], "Springen"),
    ],
  },
  {
    titel: "Waffen",
    zeilen: [
      fest("Linksklick", "Schießen oder schlagen"),
      fest("Rechtsklick", "Zielen oder schlagen"),
      zeile(["reload"], "Nachladen"),
      zeile(["waffe1", "waffe2", "waffe3"], "Lang-, Neben-, Nahwaffe"),
      fest("Mausrad", "Waffe wechseln"),
      zeile(["luftAnhalten"], "Zielen: ruhig und näher heran"),
    ],
  },
  {
    titel: "Graben",
    zeilen: [
      zeile(["interact"], "Munition holen, Feldtelefon"),
      zeile(["interact"], "Brüstung flicken, plündern", " halten"),
      zeile(
        ["sperre"],
        `Sperre bauen (ab Etappe ${SPERRE_AB_ETAPPE})`,
        " halten",
      ),
      zeile(["leuchtrakete"], "Leuchtrakete (Upgrade)"),
    ],
  },
  {
    titel: "Sonstiges",
    zeilen: [
      fest(tastenName("Escape"), "Pause, im Menü zurück"),
      fest(tastenName(INVENTAR_TASTE) + " halten", "Inventar ansehen"),
      fest(tastenName(TON_TASTE), "Ton an/aus"),
    ],
  },
];

/** Die Hinweise beim ersten Einsatz, in ihrer Reihenfolge. */
export const EINSATZ_HINWEISE = {
  bewegen: [
    {
      taste: taste("moveForward", "moveLeft", "moveBack", "moveRight"),
      text: "Laufen",
    },
    { taste: "Maus", text: "Umsehen" },
  ],
  schiessen: [
    { taste: "Rechtsklick", text: "Zielen" },
    { taste: "Linksklick", text: "Schießen" },
  ],
  nachladen: [{ taste: taste("reload"), text: "Nachladen" }],
  nahkampf: [
    { taste: taste("waffe3"), text: "Nahkampfwaffe" },
    { taste: "Linksklick", text: "Schlagen" },
  ],
  flicken: [
    {
      taste: `${taste("interact")} halten`,
      text: "Beschädigte Brüstung flicken, direkt an der Wand",
    },
  ],
} as const satisfies Record<string, readonly TastenText[]>;

export type HinweisId = keyof typeof EINSATZ_HINWEISE;
export const HINWEIS_IDS = Object.keys(EINSATZ_HINWEISE) as HinweisId[];
