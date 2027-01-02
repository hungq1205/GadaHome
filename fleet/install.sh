#!/bin/sh
# Installs the Gada worker on Ubuntu and starts it:  curl -fsSL __COORDINATOR__/install.sh | sh -s -- <code>
# It puts files in ~/.gada-worker and adds a service for this user. To update a joined machine, run it again without a code.
set -eu
main() {
  code=""; if [ $# -ge 1 ]; then code=$1; shift; fi
  [ -n "$code" ] || [ -f "$HOME/.gada-worker/config.json" ] || { echo "Give the code from the Machines page"; exit 1; }
  node=$(command -v node || true)
  if [ -z "$node" ] || ! "$node" -e 'const [a,b]=process.versions.node.split(".").map(Number); process.exit(a>22||(a===22&&b>=18)?0:1)'; then
    echo "Node 22.18 or newer is needed. Install Node 24 from https://nodejs.org and run this again."; exit 1
  fi
  dir="$HOME/.gada-worker"; app="$dir/app"
  mkdir -p "$app"; chmod 700 "$dir"
  for f in __FILES__; do curl -fsS "__COORDINATOR__/files/$f" -o "$app/$f.new"; mv "$app/$f.new" "$app/$f"; done
  if [ -n "$code" ]; then "$node" "$app/cli.ts" join "__COORDINATOR__" "$code" --dir "$dir" "$@"; fi

  # only the files, for a test or a computer that starts it another way
  if [ "${GADA_NO_SERVICE:-}" = 1 ]; then echo "Start it with: $node $app/cli.ts run --dir $dir"; return; fi
  uid=$(id -u)
  export XDG_RUNTIME_DIR="${XDG_RUNTIME_DIR:-/run/user/$uid}"
  # so that it runs without anyone signed in
  loginctl enable-linger "$(id -un)" 2>/dev/null || sudo -n loginctl enable-linger "$(id -un)" 2>/dev/null || echo "It will run while you are signed in. For always: sudo loginctl enable-linger $(id -un)"
  i=0; while [ ! -S "$XDG_RUNTIME_DIR/bus" ] && [ $i -lt 10 ]; do sleep 1; i=$((i+1)); done
  if systemctl --user daemon-reload 2>/dev/null; then
    mkdir -p "$HOME/.config/systemd/user"
    cat > "$HOME/.config/systemd/user/gada-worker.service" <<UNIT
[Unit]
Description=Gada worker
[Service]
ExecStart="$node" "$app/cli.ts" run --dir "$dir"
Restart=on-failure
RestartSec=10
[Install]
WantedBy=default.target
UNIT
    systemctl --user daemon-reload
    systemctl --user enable gada-worker
    systemctl --user restart gada-worker
    echo "The worker is running. See it with: journalctl --user -u gada-worker -f"
  else
    echo "No user services here. Start it with: $node $app/cli.ts run"
  fi
}
# read whole before it runs, so a download cut short does nothing
main "$@"
