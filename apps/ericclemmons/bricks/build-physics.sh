#!/bin/sh
# Compile brick.blood to src/lib/bricks/bricks.wasm. The result is committed, so only people changing the physics need Blood.
set -e
cd "$(dirname "$0")"
export PATH="$HOME/.blood/bin:$PATH" BLOOD_TOOLCHAIN="${BLOOD_TOOLCHAIN:-0.0.26}"
blood build brick.root -o ../src/lib/bricks/bricks.wasm --emit cdylib --target wasm32-unknown-unknown
