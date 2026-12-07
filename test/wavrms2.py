import wave, audioop
for f in ['teamgoal_arg', 'teamgoal_ita']:
    p = '/downloads/pack/commentary/%s.wav' % f
    with wave.open(p) as w:
        rate = w.getframerate()
        data = w.readframes(w.getnframes())
    step = int(rate * 0.1) * 2
    vals = [audioop.rms(data[i:i + step], 2) for i in range(0, min(len(data), rate * 2 * 6), step)]
    print(f, ' '.join(str(v) for v in vals))
