#!/usr/bin/env bash
# Asentaa videoeditorin tarvitseman suomenkielisen puheentunnistuksen. Voi ajaa uudelleen turvallisesti.
set -euo pipefail
KOTI="${SISALTO_MALLIT:-$HOME/.cache/sisaltotiimi}"
NIMI=sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8
command -v ffmpeg >/dev/null || { echo "ffmpeg puuttuu: asenna se ensin (apt-get install -y ffmpeg / brew install ffmpeg)"; exit 1; }
python3 -c 'import sherpa_onnx, numpy' 2>/dev/null || python3 -m pip install -q sherpa-onnx numpy
if [ ! -f "$KOTI/$NIMI/valmis" ]; then
  mkdir -p "$KOTI"
  curl -fL --retry 3 -sS -o "$KOTI/malli.tar.bz2" \
    "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/$NIMI.tar.bz2"
  tar xjf "$KOTI/malli.tar.bz2" -C "$KOTI"
  rm "$KOTI/malli.tar.bz2"
  touch "$KOTI/$NIMI/valmis"
fi
echo "Editori valmis."
