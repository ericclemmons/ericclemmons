#!/bin/sh
# Compile the Blood simulation to game/pileup.wasm (committed, so only people changing sim/ need Blood), then pack the page.
set -e
cd "$(dirname "$0")"
export PATH="$HOME/.blood/bin:$PATH"
(cd sim && blood build pile.root -o ../game/pileup.wasm --emit cdylib --target wasm32-unknown-unknown)
node game/pack.mjs
