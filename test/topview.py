p = 'src/render3d.js'
s = open(p).read()

s = s.replace("    { id: 'BEHIND', dist: 12.8, height: 7.9, side: 6.6, ahead: 5.4, zoom: 0.47, lookY: 2.2 }",
              "    { id: 'BEHIND', dist: 12.8, height: 7.9, side: 6.6, ahead: 5.4, zoom: 0.47, lookY: 2.2 },\n    { id: 'TOP', top: true, height: 78 }")

s = s.replace("""    let dist, height, desX, desZ;
    if (cfg.sideOn) {""",
"""    let dist, height, desX, desZ;
    if (cfg.top) {
      height = cfg.height; desX = bx; desZ = bz; dist = 0;
    } else if (cfg.sideOn) {""")

open(p, 'w').write(s)
print('top view added')
