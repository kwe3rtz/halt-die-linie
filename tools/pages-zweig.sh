#!/usr/bin/env bash
# Ändert den Zweig `gh-pages`, auch wenn mehrere Läufe gleichzeitig schreiben.
#
#   tools/pages-zweig.sh hochladen <quelle> [pr-<n>]   ohne Ordner: Wurzel (main)
#   tools/pages-zweig.sh entfernen pr-<n>
#
# Jeder Versuch holt den neuesten Stand, legt nur die eigene Änderung darauf
# und pusht ohne --force. War ein anderer Lauf schneller, lehnt GitHub den Push
# ab; dann folgt nach einer zufälligen Pause der nächste Versuch. Fremde Ordner
# und ältere Dateien im eigenen Ordner bleiben dabei immer stehen.
#
# Aufruf im ausgecheckten Repo; Adresse und Anmeldung kommen von `origin`.
set -euo pipefail

ZWEIG=gh-pages
REF="refs/remotes/origin/$ZWEIG"
VERSUCHE="${PAGES_VERSUCHE:-12}"
PAUSE_MAX="${PAGES_PAUSE_MAX:-30}" # Sekunden; 0 = keine Pause (Tests)

abbruch() {
  echo "Fehler: $*" >&2
  exit 2
}

aktion="${1:-}"
case "$aktion" in
  hochladen)
    quelle="${2:-}"
    ordner="${3:-}"
    [ -n "$quelle" ] && [ -d "$quelle" ] || abbruch "Quellordner „$quelle“ fehlt."
    quelle="$(cd "$quelle" && pwd)"
    nachricht="Vorschau: ${ordner:-main}${GITHUB_SHA:+ $GITHUB_SHA}"
    ;;
  entfernen)
    ordner="${2:-}"
    [ -n "$ordner" ] || abbruch "Kein Ordner zum Entfernen angegeben."
    nachricht="Vorschau entfernt: $ordner"
    ;;
  *) abbruch "Aufruf: pages-zweig.sh hochladen <quelle> [pr-<n>] | entfernen pr-<n>" ;;
esac
[[ -z "$ordner" || "$ordner" =~ ^pr-[0-9]+$ ]] || abbruch "Ungültiger Ordner „$ordner“."

export GIT_TERMINAL_PROMPT=0
export GIT_AUTHOR_NAME="github-actions[bot]"
export GIT_AUTHOR_EMAIL="41898282+github-actions[bot]@users.noreply.github.com"
export GIT_COMMITTER_NAME="$GIT_AUTHOR_NAME"
export GIT_COMMITTER_EMAIL="$GIT_AUTHOR_EMAIL"

temp="$(mktemp -d)"
baum="$temp/baum"
aufraeumen() {
  git worktree remove --force "$baum" >/dev/null 2>&1 || true
  rm -rf "$temp"
}
trap aufraeumen EXIT

# Neuesten Stand holen. Gibt es den Zweig noch nicht, beginnt er leer.
stand_holen() {
  local code=0 basis
  git ls-remote --exit-code origin "refs/heads/$ZWEIG" >/dev/null || code=$?
  if [ "$code" -eq 0 ]; then
    git fetch --quiet --no-tags --depth=1 origin "+refs/heads/$ZWEIG:$REF" || return 1
    basis="$(git rev-parse "$REF")" || return 1
  elif [ "$code" -eq 2 ]; then # 2 = Zweig fehlt, alles andere = Verbindung
    basis="$(git commit-tree -m "Zweig $ZWEIG angelegt" \
      "$(git hash-object -t tree -w /dev/null)")" || return 1
  else
    return 1
  fi

  if [ -e "$baum" ]; then
    git -C "$baum" reset --quiet --hard "$basis" && git -C "$baum" clean -ffdxq
  else
    git worktree add --quiet --detach "$baum" "$basis"
  fi
}

# Hier hilft kein neuer Versuch (z. B. Platte voll), deshalb sofort abbrechen.
aendern() {
  if [ "$aktion" = hochladen ]; then
    mkdir -p "$baum/$ordner" &&
      cp -R "$quelle/." "$baum/$ordner/" &&
      touch "$baum/.nojekyll" || abbruch "Kopieren ist fehlgeschlagen."
  else
    rm -rf "${baum:?}/${ordner:?}" || abbruch "Löschen ist fehlgeschlagen."
  fi
  git -C "$baum" add --all --force || abbruch "git add ist fehlgeschlagen."
}

versuch() {
  stand_holen || return 1
  aendern
  if git -C "$baum" diff --cached --quiet; then
    echo "Nichts zu ändern (${ordner:-main})."
    return 0
  fi
  git -C "$baum" commit --quiet --no-verify -m "$nachricht" ||
    abbruch "git commit ist fehlgeschlagen."
  git -C "$baum" push --quiet origin "HEAD:refs/heads/$ZWEIG"
}

for ((i = 1; i <= VERSUCHE; i++)); do
  if versuch; then
    echo "Fertig: $nachricht (Versuch $i von $VERSUCHE)."
    exit 0
  fi
  [ "$i" -lt "$VERSUCHE" ] || break
  # Zufällig und wachsend, damit parallele Läufe nicht im Gleichtakt bleiben.
  grenze=$((5 * i < PAUSE_MAX ? 5 * i : PAUSE_MAX))
  pause=$((grenze > 0 ? 1 + RANDOM % grenze : 0))
  echo "Versuch $i von $VERSUCHE abgewiesen, neuer Versuch in $pause s."
  sleep "$pause"
done

echo "::error::$ZWEIG ließ sich nach $VERSUCHE Versuchen nicht ändern."
exit 1
