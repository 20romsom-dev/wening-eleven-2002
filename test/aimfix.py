p = 'src/sim.js'
s = open(p).read()

# --- pass pace: a pass should arrive at a playable speed, not a rocket ---
s = s.replace("        const speed = clamp(7.5 + pw * 17, 8, 25);",
              "        const speed = clamp(6.5 + pw * 12, 7, 19);")
s = s.replace("""        const reach = 8 + pw * 20;
        this.passInto(p, p.x + ux * reach, p.y + uy * reach, pw);""",
"""        const reach = 7 + pw * 21;
        this.passInto(p, p.x + ux * reach, p.y + uy * reach, pw);""")
s = s.replace("      const speed = clamp(dist * 1.42 * (0.55 + 0.55 * w), 6, 34);",
              "      const speed = clamp(4.5 + dist * 0.42 + w * 6, 6, 21);")

# --- shots: the aim picks the height, not the distance ---
old = s[s.index('    userShoot(power, ax, ay) {'):s.index('    userTackle() {')]
new = '''    userShoot(power, ax, ay, height) {
      const p = this.userPlayer();
      if (this.ball.owner !== p || p.kickCool > 0) return;
      const d = this.dir[p.team];
      const gx = d * (F.HL + 0.7);
      const dist = hyp(gx - p.x, p.y);
      const pw = clamp(power == null ? 0.7 : power, 0.25, 1);
      let ty;
      if (ay != null && Math.abs(ay) > 0.3) {
        // the stick picks the side of the goal, a powered shot picks the corner
        ty = Math.sign(ay) * (1.9 + pw * 1.4 + Math.random() * 0.5);
      } else {
        const spread = clamp(dist / 55, 0.06, 0.55);
        ty = clamp((Math.random() - 0.5) * 2 * spread * 3.6, -3.3, 3.3);
      }
      // height: 0 = along the ground, 1 = just under the bar. The stick's forward push and the
      // charge both feed it, so a light tap stays low and a full charge can be lifted.
      let h = height;
      if (h == null) h = clamp((ax != null ? ax : 0) * 0.55 + pw * 0.35, 0, 1);
      const targetZ = 0.25 + clamp(h, 0, 1) * 2.1;
      this.shoot(p, { x: gx, y: ty }, pw, targetZ);
    }

'''
s = s.replace(old, new)

# shoot(): aim the loft at the requested height at the moment the ball reaches the goal
old2 = """    shoot(p, aim, pw) {
      const b = this.ball;
      const dx = aim.x - p.x, dy = aim.y - p.y;
      const dist = hyp(dx, dy) || 1;
      const ang = Math.atan2(dy, dx);
      const w = clamp(pw == null ? 0.8 : pw, 0.25, 1);
      const power = clamp(17 + Math.min(dist, 30) * 0.30 + w * 12, 21, 36) * this.fac[p.team].pow;
      this.kick(p, Math.cos(ang) * power, Math.sin(ang) * power, clamp(dist * 0.06 + w * 1.0, 0.7, 3.2), {
        kind: 'shot', z: 0.4, cool: 0.45
      });"""
new2 = """    shoot(p, aim, pw, targetZ) {
      const b = this.ball;
      const dx = aim.x - p.x, dy = aim.y - p.y;
      const dist = hyp(dx, dy) || 1;
      const ang = Math.atan2(dy, dx);
      const w = clamp(pw == null ? 0.8 : pw, 0.25, 1);
      const power = clamp(17 + Math.min(dist, 30) * 0.30 + w * 12, 21, 36) * this.fac[p.team].pow;
      // loft so the ball is at the wanted height when it reaches the goal line
      let vz;
      if (targetZ == null) {
        vz = clamp(dist * 0.06 + w * 1.0, 0.7, 3.2);
      } else {
        const flight = Math.max(0.18, dist / Math.max(12, power));
        vz = (targetZ - 0.11) / flight + 0.5 * 9.8 * flight;
      }
      this.kick(p, Math.cos(ang) * power, Math.sin(ang) * power, clamp(vz, -1, 7.5), {
        kind: 'shot', z: 0.4, cool: 0.45
      });"""
if old2 not in s:
    raise SystemExit('shoot() body not found')
s = s.replace(old2, new2)
open(p, 'w').write(s)
print('sim patched')
