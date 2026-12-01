#!/usr/bin/env bash
# בונה את הטריילר מאפס: צילום סצנות מהמשחק, עריכה, מוזיקה, ואיחוד
set -euo pipefail
cd "$(dirname "$0")"
export NO_PROXY=127.0.0.1,localhost
node capture.js          # frames/<scene>/*.jpg  (אפשר לצלם סצנה אחת: node capture.js sparta)
node render.js video     # video.mp4, בלי סאונד
python3 music.py         # music.wav
ffmpeg -y -loglevel error -i video.mp4 -i music.wav -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart leonidas-trailer.mp4
echo "trailer/leonidas-trailer.mp4"
