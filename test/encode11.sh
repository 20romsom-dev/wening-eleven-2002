#!/bin/bash
set -e
cd /home/sandbox/we1
rm -f /downloads/look_v11_silent.mp4 /downloads/look_v11.mp4
ffmpeg -y -loglevel error -framerate 30 -start_number 0 -i /tmp/f8/f%05d.jpg -c:v libx264 -pix_fmt yuv420p -crf 20 -movflags +faststart /downloads/look_v11_silent.mp4
DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 /downloads/look_v11_silent.mp4)
echo "video $DUR s"
ffmpeg -y -loglevel error -f lavfi -i "anoisesrc=color=brown:amplitude=0.7:duration=$DUR" \
  -af "lowpass=f=1100,highpass=f=120,volume=0.30,afade=t=in:st=0:d=0.4,afade=t=out:st=$(echo "$DUR-0.8" | bc):d=0.8" \
  -ar 44100 -ac 1 /tmp/v11_audio.wav
ffmpeg -y -loglevel error -i /downloads/look_v11_silent.mp4 -i /tmp/v11_audio.wav -c:v copy -c:a aac -b:a 128k -shortest -movflags +faststart /downloads/look_v11.mp4
cp /tmp/f8/f00060.jpg /downloads/v11_frame60.jpg
ls -la /downloads/look_v11.mp4 /downloads/v11_frame60.jpg
