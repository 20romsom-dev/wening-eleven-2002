import re
p = 'src/sim.js'
s = open(p).read()

old = s[s.index('    userPass(power, ax, ay) {'):s.index('    userThrough(power, ax, ay) {')]

new = '''    userPass(power, ax, ay) {
      const p = this.userPlayer();
      if (this.ball.owner !== p || p.kickCool > 0) return;
      const pw = clamp(power == null ? 0.6 : power, 0.3, 1);
      if (ax != null) {
        const l = hyp(ax, ay) || 1;
        const ux = ax / l, uy = ay / l;
        // the stick decides the direction. A teammate standing inside the cone gets the ball
        // played to his feet; otherwise the ball goes into the space the stick points at.
        let best = null, bestScore = 1e9;
        for (const q of this.players) {
          if (q.team !== p.team || q === p || q.isGK || q.off) continue;
          const dx = q.x - p.x, dy = q.y - p.y;
          const dist = hyp(dx, dy);
          if (dist < 2 || dist > 34) continue;
          const dot = (dx * ux + dy * uy) / dist;
          if (dot < 0.88) continue;                       // about a 28 degree cone
          const score = dist * (1.7 - dot) + Math.abs(q.y - p.y) * 0.05;
          if (score < bestScore) { bestScore = score; best = q; }
        }
        const speed = clamp(7.5 + pw * 17, 8, 25);
        if (best) {
          // lead him a little so the ball meets his run instead of his back
          const lead = 0.18;
          const tx = best.x + best.vx * lead, ty = best.y + best.vy * lead;
          const dx = tx - p.x, dy = ty - p.y, d2 = hyp(dx, dy) || 1;
          // a small correction toward the man, so a cone pass still lands on him
          const mixX = ux * 0.35 + (dx / d2) * 0.65, mixY = uy * 0.35 + (dy / d2) * 0.65;
          const ml = hyp(mixX, mixY) || 1;
          this.kick(p, (mixX / ml) * speed, (mixY / ml) * speed, 0, {
            kind: 'pass', z: F.ballR, lastPasser: p, passTarget: best,
            offside: this.noOffside ? null : this.offsideCheck(p, best)
          });
          return;
        }
        const reach = 8 + pw * 20;
        this.passInto(p, p.x + ux * reach, p.y + uy * reach, pw);
        return;
      }
      const mate = this.bestPass(p, false);
      if (mate) this.pass(p, mate, 0.09, false, pw);
      else {
        const alt = this.players[p.team * 11 + ((p.idx + 1) % 11)];
        if (alt) this.pass(p, alt, 0.2, false, pw);
      }
    }

'''
s = s.replace(old, new)
open(p, 'w').write(s)
print('userPass rewritten', len(old), '->', len(new))
