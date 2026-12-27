#!/bin/sh
# Builds the drawing engine (Rust to WebAssembly) into frontend/wrapper/pkg:  sh engine.sh
# Needs Rust with the wasm32-unknown-unknown target, wasm-bindgen-cli 0.2.129 and, for a smaller file, wasm-opt.
# Without the target: RUSTC_BOOTSTRAP=1 BUILD_STD="-Zbuild-std=std,panic_abort" sh engine.sh, with Rust's library source in the toolchain.
set -eu
cargo build ${BUILD_STD:-} --lib --package graphite-wasm-wrapper --target wasm32-unknown-unknown --release
wasm-bindgen --target web --out-name graphite_wasm_wrapper --out-dir frontend/wrapper/pkg --no-demangle --remove-name-section --remove-producers-section target/wasm32-unknown-unknown/release/graphite_wasm_wrapper.wasm
if command -v wasm-opt >/dev/null; then f=frontend/wrapper/pkg/graphite_wasm_wrapper_bg.wasm; wasm-opt $f -o $f.small -O1 --strip-debug --strip-producers --all-features && mv $f.small $f; fi
