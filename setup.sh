#!/usr/bin/env bash
# Installs everything needed to render (Linux). Models and icons go to .cache/
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p .cache
if command -v apt-get >/dev/null; then
  sudo apt-get update -qq && sudo apt-get install -y -qq ffmpeg libegl1 libgl1 libgles2 >/dev/null
fi
pip install -q -r requirements.txt
B=https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0
[ -s .cache/kokoro-v1.0.onnx ] || curl -fsSL --retry 4 -o .cache/kokoro-v1.0.onnx $B/kokoro-v1.0.onnx
[ -s .cache/voices-v1.0.bin ] || curl -fsSL --retry 4 -o .cache/voices-v1.0.bin $B/voices-v1.0.bin
if [ ! -s .cache/noto.json ]; then
  T=$(mktemp -d)
  curl -fsSL --retry 4 https://registry.npmjs.org/@iconify-json/noto/-/noto-1.2.10.tgz | tar -xz -C "$T"
  mv "$T/package/icons.json" .cache/noto.json
fi
echo ready
