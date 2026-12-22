import { execFile, execFileSync } from "node:child_process";
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { promisify } from "node:util";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const SKRIPT = resolve("tools/pages-zweig.sh");
const starte = promisify(execFile);

// Git-Einstellungen des Rechners (Signieren, Hooks) sollen nicht mitspielen.
const env = {
  ...process.env,
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_SYSTEM: "/dev/null",
  GIT_AUTHOR_NAME: "Test",
  GIT_AUTHOR_EMAIL: "test@example.com",
  GIT_COMMITTER_NAME: "Test",
  GIT_COMMITTER_EMAIL: "test@example.com",
  GITHUB_SHA: "",
  PAGES_PAUSE_MAX: "0",
};

let wurzel: string;
let server: string;

const git = (...args: string[]) =>
  execFileSync("git", args, { env, encoding: "utf8", stdio: "pipe" }).trim();

function schreibe(ordner: string, dateien: Record<string, string>): string {
  for (const [pfad, inhalt] of Object.entries(dateien)) {
    const ziel = join(ordner, pfad);
    mkdirSync(dirname(ziel), { recursive: true });
    writeFileSync(ziel, inhalt);
  }
  return ordner;
}

/** Eigener Klon je Lauf, wie auf getrennten GitHub-Runnern. */
function klon(name: string): string {
  const ordner = join(wurzel, name);
  git("clone", "-q", server, ordner);
  return ordner;
}

const skript = (cwd: string, args: string[], extra = {}) =>
  starte("bash", [SKRIPT, ...args], { cwd, env: { ...env, ...extra } });

const dateien = () =>
  git("-C", server, "ls-tree", "-r", "--name-only", "gh-pages").split("\n");
const inhalt = (pfad: string) => git("-C", server, "show", `gh-pages:${pfad}`);
const anzahlCommits = () =>
  Number(git("-C", server, "rev-list", "--count", "gh-pages"));

function haken(name: string, text: string): void {
  const pfad = join(server, "hooks", name);
  writeFileSync(pfad, `#!/bin/sh\n${text}\n`);
  chmodSync(pfad, 0o755);
}

describe.skipIf(process.platform === "win32")("pages-zweig.sh", () => {
  beforeEach(() => {
    wurzel = mkdtempSync(join(tmpdir(), "pages-zweig-"));
    server = join(wurzel, "server.git");
    git("init", "-q", "--bare", "-b", "main", server);
    const start = join(wurzel, "start");
    git("init", "-q", "-b", "main", start);
    schreibe(start, { "README.md": "Quellcode" });
    git("-C", start, "add", "-A");
    git("-C", start, "commit", "-qm", "Start");
    git("-C", start, "push", "-q", server, "main");
    git("-C", start, "checkout", "-q", "--orphan", "gh-pages");
    git("-C", start, "rm", "-rqf", ".");
    schreibe(start, {
      ".nojekyll": "",
      "index.html": "main alt",
      "assets/alt.js": "alt",
      "pr-1/index.html": "eins",
      "pr-2/index.html": "zwei",
    });
    git("-C", start, "add", "-A");
    git("-C", start, "commit", "-qm", "Seite");
    git("-C", start, "push", "-q", server, "gh-pages");
  });

  afterEach(() => rmSync(wurzel, { recursive: true, force: true }));

  it("ersetzt main und lässt PR-Ordner und ältere Dateien stehen", async () => {
    const dist = schreibe(join(wurzel, "dist"), {
      "index.html": "main neu",
      "assets/neu.js": "neu",
    });
    await skript(klon("a"), ["hochladen", dist, ""]);
    expect(inhalt("index.html")).toBe("main neu");
    expect(dateien()).toEqual([
      ".nojekyll",
      "assets/alt.js",
      "assets/neu.js",
      "index.html",
      "pr-1/index.html",
      "pr-2/index.html",
    ]);
  });

  it("macht ohne Änderung keinen Commit", async () => {
    const dist = schreibe(join(wurzel, "dist"), { "index.html": "eins" });
    await skript(klon("a"), ["hochladen", dist, "pr-1"]);
    await skript(klon("b"), ["entfernen", "pr-99"]);
    expect(anzahlCommits()).toBe(1);
  });

  it("legt gh-pages an, wenn der Zweig fehlt", async () => {
    git("-C", server, "update-ref", "-d", "refs/heads/gh-pages");
    const repo = klon("a");
    await skript(repo, ["entfernen", "pr-1"]);
    const dist = schreibe(join(wurzel, "dist"), { "index.html": "neu" });
    await skript(repo, ["hochladen", dist, "pr-5"]);
    expect(dateien()).toEqual([".nojekyll", "pr-5/index.html"]);
  });

  it("bringt gleichzeitige Läufe alle durch", async () => {
    const laeufe = [11, 12, 13, 14, 15].map((n) => {
      const dist = schreibe(join(wurzel, `dist-${n}`), {
        "index.html": `Stand ${n}`,
      });
      return { repo: klon(`k${n}`), args: ["hochladen", dist, `pr-${n}`] };
    });
    laeufe.push({ repo: klon("weg"), args: ["entfernen", "pr-1"] });
    // Der Server nimmt sich Zeit, damit sich die Läufe sicher überholen.
    haken("pre-receive", "sleep 0.2");

    const ausgaben = await Promise.all(
      laeufe.map((l) => skript(l.repo, l.args, { PAGES_PAUSE_MAX: "1" })),
    );

    expect(ausgaben.some((a) => a.stdout.includes("abgewiesen"))).toBe(true);
    for (const n of [11, 12, 13, 14, 15])
      expect(inhalt(`pr-${n}/index.html`)).toBe(`Stand ${n}`);
    expect(dateien()).not.toContain("pr-1/index.html");
    expect(inhalt("pr-2/index.html")).toBe("zwei");
    expect(inhalt("index.html")).toBe("main alt");
    expect(anzahlCommits()).toBe(7);
  }, 60_000);

  it("gibt nach der letzten Abweisung mit Fehler auf", async () => {
    haken("pre-receive", "echo x >> versuche; exit 1");
    const dist = schreibe(join(wurzel, "dist"), { "index.html": "neu" });
    await expect(
      skript(klon("a"), ["hochladen", dist, "pr-5"], { PAGES_VERSUCHE: "3" }),
    ).rejects.toMatchObject({
      code: 1,
      stdout: expect.stringContaining("nach 3 Versuchen") as string,
    });
    expect(anzahlCommits()).toBe(1);
  });

  it.each([
    ["entfernen", ""],
    ["entfernen", "."],
    ["entfernen", "pr-1/../pr-2"],
    ["hochladen", "gibt-es-nicht", "pr-1"],
  ])("lehnt falsche Angaben ab: %s %s", async (...args) => {
    await expect(skript(klon("a"), args)).rejects.toMatchObject({ code: 2 });
    expect(anzahlCommits()).toBe(1);
  });
});
