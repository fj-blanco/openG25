#!/bin/sh
set -eu
cd "$(dirname "$0")"
"${ZIG:-zig}" cc -target wasm32-freestanding -O3 -g0 -Wl,--strip-all -fno-builtin -nostdlib -Wl,--no-entry -Wl,--export-memory -Wl,-z,stack-size=1048576 -o openg25/project.wasm openg25/project.c
