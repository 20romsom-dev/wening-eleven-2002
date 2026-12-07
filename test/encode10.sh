#!/bin/bash
set -e
cd /home/sandbox/we1
python3 test/durall.py
ffmpeg -y -loglevel error -framerate 30 -start_number 0 -i /tmp/f8/f%05d.jpg -c:v libx264 -pix_fmt yuv420p -crf 20 -movflags +faststart /downloads/look_v10_silent.mp4
ffprobe -v error -show_entries format=duration -of default=nw=1 /downloads/look_v10_silent.mp4
ls -la /downloads/look_v10_silent.mp4
