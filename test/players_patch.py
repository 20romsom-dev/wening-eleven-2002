p = 'src/render3d.js'
s = open(p).read()

# 1. let the directional light shade the kit instead of washing it flat
s = s.replace("emissiveMap: shirtMap, emissiveIntensity: 0.30 }", "emissiveMap: shirtMap, emissiveIntensity: 0.13 }")
s = s.replace("emissiveMap: shortsMap, emissiveIntensity: 0.24 }", "emissiveMap: shortsMap, emissiveIntensity: 0.11 }")
s = s.replace("emissiveMap: socksMap, emissiveIntensity: 0.24 }", "emissiveMap: socksMap, emissiveIntensity: 0.11 }")

# 2. contact shadow: a soft dark disc at the feet, so every player sits on the grass
anchor = "    root.userData = { body, legs, arms, head, torso, shorts, hipY, hM, phase: Math.random() * 6.28, heading: p.facing };"
add = """    // contact shadow: the soft dark patch at the feet that makes a body sit on the grass
    const disc = new T.Mesh(new T.CircleGeometry(0.62, 18),
      new T.MeshBasicMaterial({ map: contactTexture(), transparent: true, opacity: 0.55, depthWrite: false }));
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.015;
    disc.renderOrder = 1;
    root.add(disc);

"""
if 'contactTexture()' not in s:
    s = s.replace(anchor, add + anchor)

# 3. a touch bigger on screen
s = s.replace("      const model = buildPlayerModel(p, m.teams[p.team]);",
              "      const model = buildPlayerModel(p, m.teams[p.team]);\n      model.scale.setScalar(1.10);")

# the radial gradient used by the contact shadow
if 'function contactTexture' not in s:
    helper = """  function contactTexture() {
    return makeTexture(64, 64, (x, w, h) => {
      const g = x.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(0,0,0,0.85)');
      g.addColorStop(0.55, 'rgba(0,0,0,0.38)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
    });
  }

  function crowdTexture(st) {"""
    s = s.replace("  function crowdTexture(st) {", helper, 1)

open(p, 'w').write(s)
print('patched', 'contactTexture' in s, 'scale.setScalar(1.10)' in s, 'emissiveIntensity: 0.13' in s)
