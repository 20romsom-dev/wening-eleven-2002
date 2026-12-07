p = 'src/render3d.js'
s = open(p).read()

# proportions: longer legs, smaller head, broader shoulders, tighter waist
s = s.replace("const legLen = hM * 0.47, thighL = legLen * 0.52, shinL = legLen * 0.48;",
              "const legLen = hM * 0.50, thighL = legLen * 0.52, shinL = legLen * 0.48;")
s = s.replace("const torsoH = hM * 0.32, torsoW = 0.47 * wScale, torsoD = 0.27 * wScale;",
              "const torsoH = hM * 0.30, torsoW = 0.50 * wScale, torsoD = 0.26 * wScale;")
s = s.replace("const headR = hM * 0.094;", "const headR = hM * 0.077;")

# torso: broad chest, narrow waist
s = s.replace("const torso = new T.Mesh(new T.CylinderGeometry(torsoW * 0.50, torsoW * 0.42, torsoH, 14), matShirt);",
              "const torso = new T.Mesh(new T.CylinderGeometry(torsoW * 0.52, torsoW * 0.38, torsoH, 16), matShirt);")

# rounded limb ends so arms and legs are not tubes with flat caps
s = s.replace("""      const thigh = new T.Mesh(new T.CylinderGeometry(0.074 * wScale, 0.060 * wScale, thighL, 7), matSkin);
      thigh.position.y = -thighL / 2; thigh.castShadow = true;
      hip.add(thigh);""",
"""      const thigh = new T.Mesh(new T.CylinderGeometry(0.074 * wScale, 0.060 * wScale, thighL, 9), matSkin);
      thigh.position.y = -thighL / 2; thigh.castShadow = true;
      hip.add(thigh);
      const kneeCap = new T.Mesh(new T.SphereGeometry(0.060 * wScale, 8, 6), matSkin);
      kneeCap.position.y = -thighL; hip.add(kneeCap);""")

s = s.replace("""      const upper = new T.Mesh(new T.CylinderGeometry(0.048, 0.042, hM * 0.17, 6), matSkin);
      upper.position.y = -hM * 0.085; upper.castShadow = true;
      sh.add(upper);""",
"""      const upper = new T.Mesh(new T.CylinderGeometry(0.050, 0.043, hM * 0.17, 8), matSkin);
      upper.position.y = -hM * 0.085; upper.castShadow = true;
      sh.add(upper);
      const delt = new T.Mesh(new T.SphereGeometry(0.055, 8, 6), matShirt);
      delt.position.y = -0.005; delt.castShadow = true; sh.add(delt);""")

open(p, 'w').write(s)
print('proportions patched')
