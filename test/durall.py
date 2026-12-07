import wave, json, os

d = {}
for dd in ['/downloads/pack/commentary', '/tmp/xp/commentary', '/tmp/fix2', '/tmp/names2', '/downloads/names/commentary']:
    if not os.path.isdir(dd):
        continue
    for root, _, fs in os.walk(dd):
        for f in fs:
            if not f.endswith('.wav'):
                continue
            try:
                with wave.open(os.path.join(root, f)) as w:
                    s = w.getnframes() / w.getframerate()
            except Exception:
                s = 1.5
            d[f[:-4]] = s
names = sorted(k[5:] for k in d if k.startswith('name_'))
json.dump({'dur': d, 'names': names}, open('/tmp/durs.json', 'w'))
print('names', len(names), 'dur keys', len(d))
