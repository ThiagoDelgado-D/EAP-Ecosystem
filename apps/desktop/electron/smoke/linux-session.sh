#!/usr/bin/env bash
set -euo pipefail

keyring=$1
shift
here=$(cd "$(dirname "$0")" && pwd)

bus_config=()
if [[ "$keyring" = none ]]; then
  bus_config=(--config-file="$here/session-without-activation.conf")
fi

exec dbus-run-session "${bus_config[@]}" -- bash -c '
  keyring=$1
  shift
  if [[ "$keyring" = unlocked ]]; then
    printf "smoke-test-keyring" | gnome-keyring-daemon --unlock --components=secrets >/dev/null
    gnome-keyring-daemon --start --components=secrets >/dev/null
  fi
  electron=$(readlink -f "$1")
  sandbox_electron_running() {
    for process in /proc/[0-9]*; do
      [[ $(readlink "$process/exe" 2>/dev/null) = "$electron" ]] || continue
      tr "\0" "\n" <"$process/environ" 2>/dev/null |
        grep -qx "SMOKE_SANDBOX=$SMOKE_SANDBOX" && return 0
    done
    return 1
  }
  status=0
  "$@" || status=$?
  while sandbox_electron_running; do sleep 0.5; done
  exit "$status"
' _ "$keyring" "$@"
