p = 'src/render3d.js'
s = open(p).read()
pairs = [
    ("new T.CylinderGeometry(0.062 * wScale, 0.052 * wScale, thighL, 7)",
     "new T.CylinderGeometry(0.074 * wScale, 0.060 * wScale, thighL, 7)"),
    ("new T.CylinderGeometry(0.05 * wScale, 0.042 * wScale, shinL * 0.5, 7)",
     "new T.CylinderGeometry(0.058 * wScale, 0.047 * wScale, shinL * 0.5, 7)"),
    ("new T.CylinderGeometry(0.052 * wScale, 0.046 * wScale, shinL * 0.56, 7)",
     "new T.CylinderGeometry(0.060 * wScale, 0.052 * wScale, shinL * 0.56, 7)"),
    ("new T.CylinderGeometry(torsoW * 0.50, torsoW * 0.47, hM * 0.155, 12)",
     "new T.CylinderGeometry(torsoW * 0.52, torsoW * 0.47, hM * 0.175, 12)"),
    ("new T.BoxGeometry(0.2 * wScale, 0.075, 0.11 * wScale)",
     "new T.BoxGeometry(0.22 * wScale, 0.08, 0.12 * wScale)"),
]
for a, b in pairs:
    if a not in s:
        print('MISS', a[:50])
    s = s.replace(a, b)
open(p, 'w').write(s)
print('done')
