import os, subprocess, zipfile, re

z = zipfile.ZipFile('/downloads/names2_pack-1dfd7036.zip')
z.extractall('/tmp/names2')
wavs = []
for root, _, files in os.walk('/tmp/names2'):
    for f in files:
        if f.endswith('.wav'):
            wavs.append(os.path.join(root, f))
print('new name wavs', len(wavs))
for p in wavs:
    base = os.path.basename(p)[:-4]
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', p,
                    '-c:a', 'libvorbis', '-q:a', '4', '-ar', '44100', '-ac', '1',
                    'dist/audio/%s.ogg' % base], check=True)

files = sorted(os.listdir('dist/audio'))
groups = {}
for f in files:
    if not f.endswith('.ogg'):
        continue
    b = f[:-4]
    m = re.match(r'^(.*)_(\d+)$', b)
    if m:
        groups.setdefault(m.group(1), set()).add(int(m.group(2)))
    else:
        groups.setdefault(b, set()).add(1)
spec = ','.join('%s:%d' % (k, max(v)) for k, v in sorted(groups.items()))

p = 'src/audio.js'
s = open(p).read()
s = re.sub(r"const PACK_SPEC = '[^']*';", "const PACK_SPEC = '" + spec + "';", s, count=1)
open(p, 'w').write(s)
print('ogg files', len([f for f in files if f.endswith('.ogg')]), 'spec groups', len(groups))

# refresh the demo duration/name table
import wave, json
d = {}
for dd in ['/downloads/pack/commentary', '/tmp/xp/commentary', '/tmp/fix2', '/tmp/names2']:
    if not os.path.isdir(dd):
        continue
    for root, _, fs in os.walk(dd):
        for f in fs:
            if not f.endswith('.wav'):
                continue
            try:
                with wave.open(os.path.join(root, f)) as w:
                    s2 = w.getnframes() / w.getframerate()
            except Exception:
                s2 = 1.5
            d[f[:-4]] = s2
names = sorted(k[5:] for k in d if k.startswith('name_'))
json.dump({'dur': d, 'names': names}, open('/tmp/durs.json', 'w'))
print('names known', len(names))
