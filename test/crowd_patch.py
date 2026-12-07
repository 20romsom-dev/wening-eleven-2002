import re
p = 'src/render3d.js'
s = open(p).read()

start = s.index('  function crowdTexture(st) {')
end = s.index('\n  }\n', s.index('for (let i = 0; i < per; i += 14) {', start))
# find the true end of the function: the closing of makeTexture callback
seg = s[start:]
# locate the end by balancing braces from start
depth = 0
i = seg.index('{')
j = i
while True:
    c = seg[j]
    if c == '{':
        depth += 1
    elif c == '}':
        depth -= 1
        if depth == 0:
            break
    j += 1
old = seg[:j + 1]

new = """  function crowdTexture(st) {
    return makeTexture(1024, 384, (x, w, h) => {
      // a stand is dark structure with people sitting in rows: the rows have to read as
      // bands with shadow between them, and the people as small dense heads, not confetti
      const bg = x.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, st.night ? '#151a26' : '#241f19');
      bg.addColorStop(0.55, st.night ? '#0e131d' : '#1a1611');
      bg.addColorStop(1, st.night ? '#080b12' : '#120f0c');
      x.fillStyle = bg; x.fillRect(0, 0, w, h);

      const kit1 = st.crowd || '#2f5d3a', kit2 = st.crowd2 || '#8a3030', acc = st.accent || '#d9b13a';
      const skins = ['#d8b08a', '#b98a63', '#7d4f33', '#e6c2a0', '#5c3a24'];
      const muted = ['#2a3140', '#333a48', '#3d3a34', '#2b2f36', '#443c33', '#4a4a4a'];
      const rows = 26, per = 150;
      const rowH = h / rows, colW = w / per;
      for (let r = 0; r < rows; r++) {
        const y = (r + 0.58) * rowH;
        // which colour block this row falls in: stands are not uniform
        const band = Math.floor((r / rows) * 7) + Math.floor(Math.random() * 2);
        for (let i = 0; i < per; i++) {
          if (i % 19 === 0) continue;                       // aisle
          const px = (i + (r % 2 ? 0.5 : 0)) * colW + (Math.random() - 0.5) * 0.9;
          const py = y + (Math.random() - 0.5) * 1.1;
          const roll = Math.random();
          let col;
          if (roll < 0.62) col = muted[(Math.random() * muted.length) | 0];
          else if (roll < 0.80) col = (band % 3 === 0) ? kit1 : (band % 3 === 1 ? kit2 : acc);
          else if (roll < 0.94) col = '#cfd6dd';
          else col = acc;
          const bw = 2.6 + Math.random() * 0.9, bh = 5.4 + Math.random() * 2.2;
          x.globalAlpha = 0.52 + Math.random() * 0.26;
          x.fillStyle = col;
          x.fillRect(px - bw / 2, py - bh / 2, bw, bh);
          // head sits above the shoulders and catches the light
          x.globalAlpha = 0.62 + Math.random() * 0.26;
          x.fillStyle = skins[(Math.random() * skins.length) | 0];
          x.beginPath(); x.arc(px, py - bh * 0.72, bw * 0.34, 0, Math.PI * 2); x.fill();
          if (Math.random() < 0.03) {                       // a raised arm or a flag
            x.strokeStyle = col; x.lineWidth = 1.4;
            x.beginPath();
            x.moveTo(px, py - bh * 0.5); x.lineTo(px + (Math.random() - 0.5) * 3, py - bh * 1.9);
            x.stroke();
          }
        }
        // tier step: a hard shadow line between rows gives the stand its structure
        x.globalAlpha = 1;
        x.fillStyle = 'rgba(0,0,0,0.55)';
        x.fillRect(0, y + rowH * 0.40, w, Math.max(2, rowH * 0.34));
        x.fillStyle = 'rgba(255,255,255,0.05)';
        x.fillRect(0, y + rowH * 0.40, w, 1);
      }
      // aisles run down the stand
      for (let i = 0; i < per; i += 19) {
        x.fillStyle = 'rgba(0,0,0,0.45)';
        x.fillRect(i * colW - 1.5, 0, 4, h);
      }
      // a couple of banners hung over the rail
      for (let b = 0; b < 3; b++) {
        const bw2 = 60 + Math.random() * 90, bx2 = Math.random() * (w - bw2), by2 = h - 26 - Math.random() * 40;
        x.fillStyle = b % 2 ? kit2 : acc;
        x.globalAlpha = 0.75;
        x.fillRect(bx2, by2, bw2, 16);
        x.globalAlpha = 1;
      }
      // overall falloff: the top of the stand is further from the lights
      const shade = x.createLinearGradient(0, 0, 0, h);
      shade.addColorStop(0, 'rgba(0,0,0,0.42)');
      shade.addColorStop(0.45, 'rgba(0,0,0,0.10)');
      shade.addColorStop(1, 'rgba(0,0,0,0.30)');
      x.fillStyle = shade; x.fillRect(0, 0, w, h);
    });
  }"""

s = s[:start] + new + s[start + len(old):]
open(p, 'w').write(s)
print('crowd texture replaced', len(old), '->', len(new))
