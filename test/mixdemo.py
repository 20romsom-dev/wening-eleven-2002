import json, os, subprocess, statistics, wave, random

random.seed(11)
D = json.load(open('/tmp/clines.json'))
L = D['lines']
goal = D['goal']
LEN = D.get('len', 82)
PACK = '/downloads/pack/commentary'
NAMES = '/downloads/names/commentary'
EXTRA = '/tmp/xp/commentary'


def dur(path):
    with wave.open(path) as w:
        return w.getnframes() / w.getframerate()


def wavs(dirs, cue):
    out = []
    for d in dirs:
        if not os.path.isdir(d):
            continue
        for f in sorted(os.listdir(d)):
            if not f.endswith('.wav'):
                continue
            b = f[:-4]
            if b == cue or (b.startswith(cue + '_') and b.rsplit('_', 1)[-1].isdigit()):
                out.append(os.path.join(d, f))
    return out


PACKDIRS = [EXTRA, PACK]
carriers = wavs(PACKDIRS, 'carrier')

inputs = ['-f', 'lavfi', '-i', 'anoisesrc=color=brown:amplitude=0.7:duration=%s' % (LEN + 1)]
fl = ['[0:a]lowpass=f=1100,highpass=f=120,volume=0.24,afade=t=in:st=0:d=0.5,afade=t=out:st=%.1f:d=1.5' % (LEN - 1.5) + '[bed]']
mix = ['[bed]']
n = 1
used = []


def add(path, ms, gain=1.0):
    global n
    inputs.extend(['-i', path])
    fl.append('[%d:a]adelay=%d|%d,volume=%s[c%d]' % (n, ms, ms, gain, n))
    mix.append('[c%d]' % n)
    n += 1


for i, l in enumerate(L):
    cue = l['cue']
    if cue.startswith('poss_'):
        slug = cue[5:]
        nm = os.path.join(NAMES, 'name_' + slug + '.wav')
        if carriers and os.path.exists(nm):
            c = carriers[i % len(carriers)]
            add(c, int(l['start'] * 1000))
            add(nm, int((l['start'] + dur(c) - 0.06) * 1000))
            used.append(l)
            continue
        cue = 'name_' + slug
    tk = [os.path.join(NAMES, cue + '.wav')] if cue.startswith('name_') else wavs(PACKDIRS, cue)
    tk = [p for p in tk if os.path.exists(p)]
    if not tk:
        continue
    add(tk[i % len(tk)], int(l['start'] * 1000))
    used.append(l)

inputs.extend(['-f', 'lavfi', '-i', 'anoisesrc=color=pink:amplitude=0.9:duration=5.5'])
fl.append('[%d:a]bandpass=f=900:width_type=o:w=1.6,volume=0.42,afade=t=in:st=0:d=0.15,'
          'afade=t=out:st=3.4:d=2.0,adelay=%d|%d[roar]' % (n, int((goal - 0.2) * 1000), int((goal - 0.2) * 1000)))
mix.append('[roar]')
n += 1

fc = ';'.join(fl) + ';' + ''.join(mix) + 'amix=inputs=%d:normalize=0:dropout_transition=0,alimiter=limit=0.89[out]' % n
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error'] + inputs + ['-filter_complex', fc, '-map', '[out]',
                '-t', str(LEN), '-ar', '44100', '/tmp/dense2.wav'], check=True)
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', '/tmp/dense2.wav', '-c:a', 'libmp3lame',
                '-b:a', '160k', '/downloads/commentary_dense2.mp3'], check=True)

starts = [l['start'] for l in used]
gaps = [round(starts[i + 1] - starts[i], 2) for i in range(len(starts) - 1)]
print('lines placed', len(used), 'of', len(L))
print('mean gap %.2f median %.2f max %.2f' % (statistics.mean(gaps), statistics.median(gaps), max(gaps)))
print('poss lines', sum(1 for l in used if l['cue'].startswith('poss_')))
print('goal at', goal)
