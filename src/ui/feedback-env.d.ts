/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_FEEDBACK_URL?: string;
  /** HL-80: nur beim Bauen einer festen Version gesetzt, z. B. „v1“. */
  readonly VITE_SPEICHERBEREICH?: string;
  /** HL-80: Versionsnummer fürs Hauptmenü, z. B. „v1.0“. */
  readonly VITE_FESTE_VERSION?: string;
}
declare const __HDL_SPIELVERSION__: string;
