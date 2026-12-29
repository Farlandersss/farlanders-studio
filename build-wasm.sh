#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
rustup target add wasm32-unknown-unknown
# wasm-bindgen-cli must precisely match the locked Rust dependency.
wasm-bindgen --version | grep '0.2.131'
(cd wasm && cargo build --locked --target wasm32-unknown-unknown --release -p farlanders-wasm)
wasm-bindgen wasm/target/wasm32-unknown-unknown/release/farlanders_wasm.wasm --target web --out-dir web
