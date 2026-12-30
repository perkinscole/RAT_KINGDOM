#!/bin/bash
# Double-click this on a Mac to start the game.
cd "$(dirname "$0")" || exit 1
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
if ! command -v node >/dev/null; then
  echo "Rat Kingdom needs Node.js. Install it from https://nodejs.org and double-click this again."
  read -r -p "Press Return to close."
  exit 1
fi
node server.js --open
