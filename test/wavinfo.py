import wave
for f in ['teamgoal_arg', 'teamgoal_bra', 'teamgoal_ita', 'teamgoal_ger', 'goal_02', 'attack_01']:
    p = '/downloads/pack/commentary/%s.wav' % f
    with wave.open(p) as w:
        print('%-16s rate %d ch %d frames %d dur %.2f width %d' % (
            f, w.getframerate(), w.getnchannels(), w.getnframes(),
            w.getnframes() / w.getframerate(), w.getsampwidth()))
