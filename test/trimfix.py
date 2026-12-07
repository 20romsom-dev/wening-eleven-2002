import wave, os, subprocess, json, re

CUT = {'teamgoal_arg': 2.85, 'teamgoal_ita': 2.00}
os.makedirs('/tmp/trim', exist_ok=True)

for name, cut in CUT.items():
    src = '/downloads/pack/commentary/%s.wav' % name
    with wave.open(src) as w:
        rate, ch, width = w.getframerate(), w.getnchannels(), w.getsampwidth()
        data = w.readframes(w.getnframes())
    n = int(cut * rate) * ch * width
    body = data[:n]
    out = '/tmp/trim/%s.wav' % name
    with wave.open(out, 'wb') as w:
        w.setnchannels(ch); w.setsampwidth(width); w.setframerate(rate)
        w.writeframes(body)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', out,
                    '-af', 'afade=t=out:st=%.2f:d=0.05' % (cut - 0.08),
                    '-c:a', 'libvorbis', '-q:a', '4', '-ar', '44100', '-ac', '1',
                    'dist/audio/%s.ogg' % name], check=True)
    print('trimmed', name, '->', cut, 's')

# refresh the duration table used by the offline demo
d = {}
for dd in ['/downloads/pack/commentary', '/tmp/xp/commentary']:
    for f in os.listdir(dd):
        if not f.endswith('.wav'):
            continue
        base = f[:-4]
        m = re.match(r'^(.*)_(\d+)$', base)
        key = m.group(1) if m else base
        try:
            with wave.open(os.path.join(dd, f)) as w:
                s = w.getnframes() / w.getframerate()
        except Exception:
            s = 1.5
        d.setdefault(key, []).append(s)
for k, v in CUT.items():
    d[k] = [v]
names = [f[5:-4] for f in os.listdir('/downloads/names/commentary') if f.startswith('name_') and f.endswith('.wav')]
json.dump({'dur': {k: sum(v) / len(v) for k, v in d.items()}, 'names': sorted(names)}, open('/tmp/durs.json', 'w'))
print('durs refreshed', len(d), 'names', len(names))
