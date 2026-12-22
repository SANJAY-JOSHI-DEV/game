#!/bin/sh
# Copies + minifies the exact three.js files the game uses. usage: vendor-three.sh <node_modules/three>
T=$1; D=$(dirname "$0")/../vendor/three; mkdir -p "$D"
for f in three.core.js three.module.js; do npx --yes esbuild "$T/build/$f" --minify --format=esm --legal-comments=inline --outfile="$D/$f" --allow-overwrite --log-level=error; done
