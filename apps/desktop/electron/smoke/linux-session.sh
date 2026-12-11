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
  exec "$@"
' _ "$keyring" "$@"
