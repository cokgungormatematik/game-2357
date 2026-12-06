#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
WWW_DIR="$ROOT_DIR/android/app/src/main/assets/www"
RES_DIR="$ROOT_DIR/android/app/src/main/res/mipmap-xxxhdpi"

rm -rf "$WWW_DIR"
mkdir -p "$WWW_DIR/src" "$WWW_DIR/assets/icons" "$RES_DIR"

cp "$ROOT_DIR/index.html" "$WWW_DIR/"
cp "$ROOT_DIR/styles.css" "$WWW_DIR/"
cp "$ROOT_DIR/manifest.json" "$WWW_DIR/"
cp "$ROOT_DIR/sw.js" "$WWW_DIR/"
cp "$ROOT_DIR/src/"*.js "$WWW_DIR/src/"
cp "$ROOT_DIR/assets/icons/"*.png "$WWW_DIR/assets/icons/"
cp "$ROOT_DIR/assets/icons/icon-512.png" "$RES_DIR/ic_launcher.png"

echo "Synced web assets to $WWW_DIR and launcher icon to $RES_DIR/ic_launcher.png"
