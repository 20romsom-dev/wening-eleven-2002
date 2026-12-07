p = 'src/render3d.js'
s = open(p).read()

old_modes = """  const CAM_MODES = [
    { id: 'BROADCAST', dist: 12.8, height: 7.9, side: 6.6, ahead: 5.4, zoom: 0.47, lookY: 2.2 },
    { id: 'HIGH WIDE', dist: 26, height: 20, side: 8, ahead: 9, zoom: 0.34 },
    { id: 'TOUCHLINE', dist: 18, height: 13, side: 30, ahead: 7, zoom: 0.20, sideView: true },
    { id: 'CLOSE', dist: 14, height: 9.5, side: 5, ahead: 6, zoom: 0.28 }
  ];"""
new_modes = """  const CAM_MODES = [
    // side-on from the halfway line: the camera sits beyond the touchline, looks across the
    // pitch and pans left and right with the ball. No overhead view.
    { id: 'SIDE', sideOn: true, height: 11.5, standOff: 15, pan: 0.90, zoom: 0.40 },
    { id: 'SIDE HIGH', sideOn: true, height: 17.5, standOff: 22, pan: 0.86, zoom: 0.34 },
    { id: 'SIDE CLOSE', sideOn: true, height: 8.0, standOff: 10, pan: 0.95, zoom: 0.52 },
    { id: 'BEHIND', dist: 12.8, height: 7.9, side: 6.6, ahead: 5.4, zoom: 0.47, lookY: 2.2 }
  ];"""
if old_modes not in s:
    raise SystemExit('CAM_MODES block not found')
s = s.replace(old_modes, new_modes)

old_pos = """    const dist = cfg.dist * zoom * (hold ? 1.28 : (1 + 0.35 * deep));
    const height = cfg.height * zoom * (hold ? 1.18 : (1 - 0.10 * deep));
    const desX = Math.max(-36, Math.min(36, cfg.sideView ? bx * 0.55 : bx - d * dist));
    const desZ = Math.max(-30, Math.min(30, cfg.sideView ? bz * 0.22 + cfg.side : bz * 0.45 + cfg.side));"""
new_pos = """    let dist, height, desX, desZ;
    if (cfg.sideOn) {
      // the camera lives on one touchline at the halfway line and slides along it with the ball
      height = cfg.height * (hold ? 1.06 : 1) * (1 + 0.05 * Math.min(1, sp / 30));
      const panX = bx * cfg.pan;
      desX = Math.max(-30, Math.min(30, panX));
      desZ = -(F.HW + cfg.standOff);
      dist = 0;
    } else {
      dist = cfg.dist * zoom * (hold ? 1.28 : (1 + 0.35 * deep));
      height = cfg.height * zoom * (hold ? 1.18 : (1 - 0.10 * deep));
      desX = Math.max(-36, Math.min(36, bx - d * dist));
      desZ = Math.max(-30, Math.min(30, bz * 0.45 + cfg.side));
    }"""
if old_pos not in s:
    raise SystemExit('position block not found')
s = s.replace(old_pos, new_pos)

# the look target: on the ball, with the pitch slightly above centre so the far stand shows
old_look = "    let lookY = Math.max(0.13, b.z) + (cfg.lookY || 0) * (m.state === 'goal' ? 0.4 : 1);"
new_look = "    let lookY = Math.max(0.13, b.z) + (cfg.lookY || 0) * (m.state === 'goal' ? 0.4 : 1) + (cfg.sideOn ? 1.6 : 0);"
s = s.replace(old_look, new_look)
open(p, 'w').write(s)
print('camera replaced')
