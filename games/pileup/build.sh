#!/bin/sh
# Compile the Blood simulation and sound effects to game/pileup.wasm and game/sounds.wasm, and print the struct layouts it shares with the page (both committed, so only
# people changing sim/ or snd/ need Blood), then pack the page.
set -e
cd "$(dirname "$0")"
export PATH="$HOME/.blood/bin:$PATH" BLOOD_TOOLCHAIN="${BLOOD_TOOLCHAIN:-0.0.26}"
(cd sim && blood build pile.root -o ../game/pileup.wasm --emit cdylib --target wasm32-unknown-unknown)
(cd snd && blood build sounds.root -o ../game/sounds.wasm --emit cdylib --target wasm32-unknown-unknown)
(cd gen && blood run gen.main) > game/src/wgsl/layout.wgsl
node game/layout.mjs
node game/pack.mjs
