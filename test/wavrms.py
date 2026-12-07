import wave, audioop
for f in ['teamgoal_arg', 'teamgoal_ita']:
    p = '/downloads/pack/commentary/%s.wav' % f
    with wave.open(p) as w:
        rate = w.getframerate()
        data = w.readframes(w.getnframes())
    step = rate * 2  # 1 second
    out = []
    for i in range(0, len(data), step):
        chunk = data[i:i + step]
        out.append(round(audioop.rms(chunk, 2)))
    print(f, 'sec rms:', out)
