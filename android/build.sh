#!/bin/sh
set -eu
cd "$(dirname "$0")"
sdk="${ANDROID_HOME:-$HOME/Android/Sdk}"
lib="$sdk/platforms/android-34/android.jar"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
javac --release 8 -g:none -cp "$lib" -d "$tmp" CeDeKeys.java
"$sdk/build-tools/34.0.0/d8" --release --min-api 26 --lib "$lib" --output "$tmp" "$tmp/CeDeKeys.class"
cp "$tmp/classes.dex" keys.dex
