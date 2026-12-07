import os, subprocess, zipfile, wave, json

z = zipfile.ZipFile('/downloads/fix2-1c1aee74.zip')
z.extractall('/tmp/fix2')
new = []
for root, _, files in os.walk('/tmp/fix2'):
    for f in files:
        if f.endswith('.wav'):
            new.append(os.path.join(root, f))
print('new files', [os.path.basename(p) for p in new])

for p in new:
    base = os.path.basename(p)[:-4]
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', p,
                    '-c:a', 'libvorbis', '-q:a', '4', '-ar', '44100', '-ac', '1',
                    'dist/audio/%s.ogg' % base], check=True)
    with wave.open(p) as w:
        print('%-20s %.2f s' % (base, w.getnframes() / w.getframerate()))

long_ones = []
for f in sorted(os.listdir('/downloads/pack/commentary')):
    if not f.endswith('.wav'):
        continue
    p = os.path.join('/downloads/pack/commentary', f)
    if os.path.basename(p) in [os.path.basename(x) for x in new]:
        continue
    with wave.open(p) as w:
        s = w.getnframes() / w.getframerate()
    if s > 5.0:
        long_ones.append((f, round(s, 2)))
print('still over 5 s:', long_ones)

# duration table for the offline demo: re-recorded files win
d = {}
for dd in ['/downloads/pack/commentary', '/tmp/xp/commentary', '/tmp/fix2']:
    if not os.path.isdir(dd):
        continue
    for f in os.listdir(dd):
        if not f.endswith('.wav'):
            continue
        base = f[:-4]
        try:
            with wave.open(os.path.join(dd, f)) as w:
                s = w.getnframes() / w.getframerate()
        except Exception:
            s = 1.5
        d[base] = s
json.dump({'dur': d, 'names': sorted(f[5:-4] for f in os.listdir('/downloads/names/commentary') if f.startswith('name_') and f.endswith('.wav'))}, open('/tmp/durs.json', 'w'))
print('durs', len(d))
