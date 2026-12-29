#!/bin/sh
# Compile the Blood simulation to game/pileup.wasm and print the struct layouts it shares with the page (both committed, so only
# people changing sim/ need Blood), then pack the page.
set -e
cd "$(dirname "$0")"
export PATH="$HOME/.blood/bin:$PATH" BLOOD_TOOLCHAIN="${BLOOD_TOOLCHAIN:-0.0.26}"
(cd sim && blood build pile.root -o ../game/pileup.wasm --emit cdylib --target wasm32-unknown-unknown)
(cd gen && blood run gen.main) > game/src/wgsl/layout.wgsl
node game/layout.mjs
node game/pack.mjs
