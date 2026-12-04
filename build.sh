#!/bin/sh
# src/ocr.swift から plugin/bin/ocr（Apple シリコン・Intel 両用）を作る
set -e
cd "$(dirname "$0")"
TMP=$(mktemp -d)
for ARCH in arm64 x86_64; do
    swiftc -parse-as-library -O -target "$ARCH-apple-macos15.0" src/ocr.swift -o "$TMP/ocr-$ARCH"
done
mkdir -p plugin/bin
lipo -create "$TMP/ocr-arm64" "$TMP/ocr-x86_64" -output plugin/bin/ocr
codesign --force --sign - plugin/bin/ocr
rm -rf "$TMP"
lipo -info plugin/bin/ocr
