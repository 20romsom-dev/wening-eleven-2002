/* STRIKER '98 - Modern Broadcast HUD, Radar, Power Bar, Set-Piece Aim Guide & Touch Controls (2D Canvas Overlay). */
(function (g) {
  'use strict';
  const F = g.WE.F;
  const TAU = Math.PI * 2;
  const SKIN = ['#f2cab0', '#e8b98c', '#dda877', '#c68642', '#a05a2c', '#7b4423', '#583018'];
  const HAIR = ['#121214', '#2c1b10', '#5b3a1a', '#8f6532', '#dec05f', '#d8dce2', '#8c3318'];

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function shade(hex, f) {
    const h = String(hex || '#888888').replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16) || 0;
    const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
    const g2 = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
    const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
    return 'rgb(' + r + ',' + g2 + ',' + b + ')';
  }

  function drawHUD(ctx, m, W, H, ui) {
    const s = Math.max(0.54, H / 720);
    const ta = m.teams[0], tb = m.teams[1];
    const kits = m.kits || [ta, tb];
    const font = (w, px) => w + ' ' + Math.round(px) + 'px Arial, Helvetica, sans-serif';
    const isReplay = !!(g.WE_RENDER3D && g.WE_RENDER3D.isReplay);

    function flagBadge(x, y, w, h, tm, kt) {
      ctx.save();
      roundRect(ctx, x, y, w, h, 3 * s);
      ctx.clip();
      ctx.fillStyle = (kt && kt.shirt) || tm.shirt;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = (kt && kt.shirt2) || tm.shirt2 || '#ffffff';
      ctx.fillRect(x, y + h * 0.36, w, h * 0.24);
      ctx.fillStyle = (kt && kt.shorts) || tm.shorts;
      ctx.fillRect(x, y + h * 0.60, w, h * 0.40);
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1.2 * s;
      roundRect(ctx, x, y, w, h, 3 * s);
      ctx.stroke();
    }

    function glassPanel(x, y, w, h, accent) {
      roundRect(ctx, x, y, w, h, 8 * s);
      const gr = ctx.createLinearGradient(x, y, x + w, y + h);
      gr.addColorStop(0, 'rgba(12,18,32,0.88)');
      gr.addColorStop(1, 'rgba(8,12,24,0.94)');
      ctx.fillStyle = gr;
      ctx.fill();
      ctx.strokeStyle = accent || 'rgba(0,230,160,0.45)';
      ctx.lineWidth = 1.6 * s;
      ctx.stroke();
    }

    ctx.save();
    ctx.textBaseline = 'middle';

    // ---- 1. Modern Broadcast Scorebug (EA FC / eFootball Style with Team Accent Bars & Neon Clock) ----
    const sbX = 16 * s, sbY = 12 * s, sbW = 372 * s, sbH = 44 * s;
    glassPanel(sbX, sbY, sbW, sbH, 'rgba(255,255,255,0.22)');
    // Team color side bars
    ctx.fillStyle = (kits[0] && kits[0].shirt) || ta.shirt;
    roundRect(ctx, sbX + 2 * s, sbY + 4 * s, 5 * s, sbH - 8 * s, 2.5 * s); ctx.fill();
    flagBadge(sbX + 12 * s, sbY + 10 * s, 26 * s, 24 * s, ta, kits[0]);
    ctx.fillStyle = '#ffffff'; ctx.font = font('800', 16 * s); ctx.textAlign = 'left';
    ctx.fillText(ta.abbr, sbX + 44 * s, sbY + sbH / 2 + 1 * s);

    // Centre neon-emerald score pill
    const scX = sbX + 92 * s, scW = 78 * s;
    roundRect(ctx, scX, sbY + 5 * s, scW, sbH - 10 * s, 6 * s);
    const scGr = ctx.createLinearGradient(scX, sbY, scX, sbY + sbH);
    scGr.addColorStop(0, '#00e699'); scGr.addColorStop(1, '#00b377');
    ctx.fillStyle = scGr; ctx.fill();
    ctx.fillStyle = '#06121c'; ctx.font = font('900', 21 * s); ctx.textAlign = 'center';
    ctx.fillText(m.score[0] + ' - ' + m.score[1], scX + scW / 2, sbY + sbH / 2 + 1 * s);

    ctx.fillStyle = '#ffffff'; ctx.font = font('800', 16 * s); ctx.textAlign = 'left';
    ctx.fillText(tb.abbr, scX + scW + 8 * s, sbY + sbH / 2 + 1 * s);
    flagBadge(scX + scW + 52 * s, sbY + 10 * s, 26 * s, 24 * s, tb, kits[1]);
    ctx.fillStyle = (kits[1] && kits[1].shirt) || tb.shirt;
    roundRect(ctx, scX + scW + 82 * s, sbY + 4 * s, 5 * s, sbH - 8 * s, 2.5 * s); ctx.fill();

    // Divider + Period & Match Clock
    const clkX = scX + scW + 94 * s;
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(clkX, sbY + 7 * s, 1.5 * s, sbH - 14 * s);
    const pLbl = m.state === 'shootout' ? 'PEN' : m.extraTime ? (m.half === 3 ? 'ET1' : 'ET2') : (m.half === 1 ? '1H' : '2H');
    ctx.fillStyle = '#00e699'; ctx.font = font('bold', 11 * s); ctx.textAlign = 'left';
    ctx.fillText(pLbl, clkX + 8 * s, sbY + 14 * s);
    ctx.fillStyle = '#ffffff'; ctx.font = font('bold', 16 * s);
    ctx.fillText(m.matchClockText().slice(0, 5), clkX + 8 * s, sbY + 31 * s);

    // Stoppage Time Badge (+2', +3'...)
    if (m.stoppageAnnounced > 0 && m.state === 'play') {
      const stX = sbX + sbW + 6 * s;
      glassPanel(stX, sbY + 6 * s, 44 * s, 32 * s, '#00e699');
      ctx.fillStyle = '#00e699'; ctx.font = font('900', 15 * s); ctx.textAlign = 'center';
      ctx.fillText('+' + m.stoppageAnnounced + "'", stX + 22 * s, sbY + 22 * s);
    }

    // Tactic Pill (DEFEND / BALANCED / ATTACK — tappable in match!)
    const tacLbl = (g.WE.TACTICS && g.WE.TACTICS[m.tactic]) || 'BALANCED';
    const tacCol = m.tactic === 2 ? '#ef5350' : m.tactic === 0 ? '#42a5f5' : '#66bb6a';
    glassPanel(sbX, sbY + sbH + 6 * s, 112 * s, 24 * s, tacCol);
    ctx.fillStyle = tacCol; ctx.font = font('bold', 11 * s); ctx.textAlign = 'center';
    ctx.fillText('TAC: ' + tacLbl, sbX + 56 * s, sbY + sbH + 18 * s);

    // Instant Replay Overlay Banner!
    if (isReplay) {
      const rpW = 276 * s, rpH = 38 * s, rpX = W - rpW - 84 * s, rpY = 14 * s;
      glassPanel(rpX, rpY, rpW, rpH, '#ff4081');
      ctx.fillStyle = '#ff4081';
      ctx.beginPath(); ctx.arc(rpX + 20 * s, rpY + rpH / 2, 6 * s, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.font = font('900', 15 * s); ctx.textAlign = 'left';
      ctx.fillText('INSTANT REPLAY  (TAP SKIP)', rpX + 34 * s, rpY + rpH / 2 + 1 * s);
      ctx.restore();
      return;
    }

    // ---- 1b. Clear On-Field Indicators: Active Controlled Player (Neon Cyan Arrow) & Ball Carrier (Gold Ring + Tag) ----
    if (g.WE_RENDER3D && g.WE_RENDER3D.project) {
      const up0 = m.userPlayer();
      if (up0 && !up0.off) {
        const ptH = g.WE_RENDER3D.project(up0.x, 2.25, -up0.y);
        if (ptH && ptH.visible) {
          ctx.fillStyle = '#00e699';
          ctx.strokeStyle = '#06121c';
          ctx.lineWidth = 2 * s;
          ctx.beginPath();
          ctx.moveTo(ptH.x, ptH.y + 8 * s);
          ctx.lineTo(ptH.x - 8 * s, ptH.y - 6 * s);
          ctx.lineTo(ptH.x + 8 * s, ptH.y - 6 * s);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
        }
      }
      const own = m.ball && m.ball.owner;
      if (own && !own.off) {
        const ptF = g.WE_RENDER3D.project(own.x, 0.08, -own.y);
        const ptTop = g.WE_RENDER3D.project(own.x, 2.45, -own.y);
        if (ptF && ptF.visible) {
          ctx.strokeStyle = own.team === m.userTeam ? '#00e699' : '#ffd54f';
          ctx.lineWidth = 3 * s;
          ctx.beginPath();
          ctx.ellipse(ptF.x, ptF.y, 18 * s, 9 * s, 0, 0, TAU);
          ctx.stroke();
        }
        if (ptTop && ptTop.visible) {
          const tag = own.name.toUpperCase();
          ctx.font = font('800', 11 * s);
          const tw = ctx.measureText(tag).width + 12 * s;
          roundRect(ctx, ptTop.x - tw / 2, ptTop.y - 16 * s, tw, 18 * s, 4 * s);
          ctx.fillStyle = own.team === m.userTeam ? 'rgba(0,180,120,0.88)' : 'rgba(20,24,36,0.86)';
          ctx.fill();
          ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
          ctx.fillText(tag, ptTop.x, ptTop.y - 7 * s);
        }
      }
    }

    // Penalty Shootout Scoreboard Strip
    if (m.state === 'shootout' && m.pso) {
      const pw = 320 * s, ph = 54 * s, px = (W - pw) / 2, py = 66 * s;
      glassPanel(px, py, pw, ph, '#ffd54f');
      for (let t2 = 0; t2 < 2; t2++) {
        const yRow = py + (t2 === 0 ? 16 : 38) * s;
        ctx.fillStyle = '#ffffff'; ctx.font = font('bold', 13 * s); ctx.textAlign = 'left';
        ctx.fillText(m.teams[t2].abbr, px + 14 * s, yRow);
        for (let k = 0; k < 5; k++) {
          const v = m.pso.log[t2][k];
          ctx.beginPath(); ctx.arc(px + 82 * s + k * 28 * s, yRow, 7 * s, 0, TAU);
          ctx.fillStyle = v === 1 ? '#4caf50' : v === 0 ? '#ef5350' : 'rgba(255,255,255,0.20)';
          ctx.fill();
        }
        ctx.fillStyle = '#ffd54f'; ctx.textAlign = 'right';
        ctx.fillText(String(m.psoScore[t2]), px + pw - 16 * s, yRow);
      }
    }

    // ---- 2. Player Nameplates (with Stamina Bar, Shirt Number & Yellow Card Icon!) ----
    function namePlate(x, p, tm, kt, right) {
      const pw = 236 * s, ph = 46 * s, py = H - ph - 12 * s;
      glassPanel(x, py, pw, ph);
      const tagW = 40 * s;
      const tagX = right ? x + pw - tagW - 5 * s : x + 5 * s;
      ctx.fillStyle = p.isGK ? '#d98a16' : 'rgba(38,84,164,0.95)';
      roundRect(ctx, tagX, py + 5 * s, tagW, 26 * s, 4 * s); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.font = font('bold', 13 * s); ctx.textAlign = 'center';
      ctx.fillText(p.role, tagX + tagW / 2, py + 18 * s);

      // Stamina bar along bottom of nameplate
      const stW = pw - 12 * s;
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(x + 6 * s, py + ph - 8 * s, stW, 4 * s);
      const stam = Math.max(0, Math.min(1, p.stam || 1));
      ctx.fillStyle = stam > 0.72 ? '#66bb6a' : stam > 0.63 ? '#ffca28' : '#ef5350';
      ctx.fillRect(x + 6 * s, py + ph - 8 * s, stW * stam, 4 * s);

      // Yellow card indicator
      if (p.yellow > 0) {
        const yx = right ? x + 10 * s : x + pw - 18 * s;
        ctx.fillStyle = '#ffea00';
        ctx.fillRect(yx, py + 8 * s, 9 * s, 13 * s);
      }

      ctx.textAlign = right ? 'right' : 'left';
      ctx.fillStyle = '#ffffff';
      const nameX = right ? tagX - 8 * s : tagX + tagW + 8 * s;
      const avail = pw - tagW - 36 * s;
      let fs = 16 * s;
      const label = p.number + ' ' + p.name.toUpperCase();
      ctx.font = font('bold', fs);
      while (fs > 10 * s && ctx.measureText(label).width > avail) { fs -= 1 * s; ctx.font = font('bold', fs); }
      ctx.fillText(label, nameX, py + 18 * s);
    }

    const up = m.userPlayer();
    const rw = 248 * s, rh = 114 * s;
    const rx = (W - rw) / 2, ry = H - rh - 12 * s;
    if (up && W > 520) namePlate(Math.max(12 * s, rx - 248 * s), up, m.teams[m.userTeam], kits[m.userTeam], false);
    let opp = null, od = 1e9;
    for (const q of m.players) {
      if (q.team === m.userTeam || q.off) continue;
      const d2 = Math.hypot(q.x - m.ball.x, q.y - m.ball.y);
      if (d2 < od) { od = d2; opp = q; }
    }
    if (opp && W > 680) namePlate(Math.min(W - 248 * s, rx + rw + 12 * s), opp, m.teams[1 - m.userTeam], kits[1 - m.userTeam], true);

    // ---- 3. Tactical Pitch Radar (Bottom-Centre) ----
    ctx.save();
    roundRect(ctx, rx, ry, rw, rh, 5 * s);
    ctx.clip();
    const gr = ctx.createLinearGradient(0, ry, 0, ry + rh);
    gr.addColorStop(0, 'rgba(18,78,40,0.92)');
    gr.addColorStop(1, 'rgba(12,56,28,0.92)');
    ctx.fillStyle = gr; ctx.fillRect(rx, ry, rw, rh);
    for (let i = 0; i < 8; i += 2) {
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      ctx.fillRect(rx + i * rw / 8, ry, rw / 8, rh);
    }
    ctx.strokeStyle = 'rgba(215,255,225,0.85)'; ctx.lineWidth = 1.5 * s;
    ctx.strokeRect(rx + 1, ry + 1, rw - 2, rh - 2);
    ctx.beginPath(); ctx.moveTo(rx + rw / 2, ry); ctx.lineTo(rx + rw / 2, ry + rh); ctx.stroke();
    ctx.beginPath(); ctx.arc(rx + rw / 2, ry + rh / 2, rh * 0.16, 0, TAU); ctx.stroke();
    for (const sd of [-1, 1]) {
      const gx = sd > 0 ? rx + rw : rx;
      ctx.strokeRect(sd > 0 ? gx - rw * 0.157 : gx, ry + rh * 0.20, rw * 0.157, rh * 0.60);
    }
    for (const q of m.players) {
      if (q.off) continue;
      const px = rx + (q.x / (F.HL * 2) + 0.5) * rw;
      const py = ry + (q.y / (F.HW * 2) + 0.5) * rh;
      const r = (q.isGK ? 3.3 : 4.0) * s;
      ctx.beginPath(); ctx.arc(px, py, r, 0, TAU);
      ctx.fillStyle = kits[q.team].shirt; ctx.fill();
      ctx.lineWidth = 1.2 * s; ctx.strokeStyle = 'rgba(0,0,0,0.65)'; ctx.stroke();
      if (up && q === up) {
        ctx.beginPath(); ctx.arc(px, py, r + 2.5 * s, 0, TAU);
        ctx.lineWidth = 1.6 * s; ctx.strokeStyle = '#ffd54f'; ctx.stroke();
      }
    }
    const bx2 = rx + (m.ball.x / (F.HL * 2) + 0.5) * rw;
    const by2 = ry + (m.ball.y / (F.HW * 2) + 0.5) * rh;
    ctx.beginPath(); ctx.arc(bx2, by2, 3.6 * s, 0, TAU);
    ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.lineWidth = 1.4 * s; ctx.strokeStyle = '#000000'; ctx.stroke();
    ctx.restore();

    // ---- 4. 3D Overhead Player Marker + Live Charge Power Gauge + Set-Piece Aim Guide! ----
    if (up && g.WE_RENDER3D && g.WE_RENDER3D.ready && g.WE_RENDER3D.project) {
      const pr = g.WE_RENDER3D.project(up.x, 2.25 + (up.z || 0), -up.y);
      if (pr && pr.visible) {
        ctx.save();
        ctx.fillStyle = '#29b6f6';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5 * s;
        ctx.beginPath();
        ctx.moveTo(pr.x, pr.y + 10 * s);
        ctx.lineTo(pr.x - 8 * s, pr.y - 4 * s);
        ctx.lineTo(pr.x + 8 * s, pr.y - 4 * s);
        ctx.closePath(); ctx.fill(); ctx.stroke();

        // Charge Power Bar directly above controlled player!
        if (ui && ui.chargeRatio > 0.01) {
          const bw = 54 * s, bh = 8 * s, bx = pr.x - bw / 2, by = pr.y - 20 * s;
          ctx.fillStyle = 'rgba(0,0,0,0.78)';
          roundRect(ctx, bx - 1, by - 1, bw + 2, bh + 2, 3 * s); ctx.fill();
          const cr = Math.min(1, ui.chargeRatio);
          const col = cr < 0.55 ? '#66bb6a' : cr < 0.85 ? '#ffca28' : '#ef5350';
          ctx.fillStyle = col;
          roundRect(ctx, bx, by, bw * cr, bh, 2 * s); ctx.fill();
        }
        ctx.restore();
      }

      // Set-piece directional aim line on the grass during Goal Kick / Free Kick / Corner / Throw-In!
      if (m.state === 'restart' && m.restartInfo && m.restartInfo.team === m.userTeam && m.restartInfo.taker) {
        const tk = m.restartInfo.taker;
        const ang = tk.facing || 0;
        const p0 = g.WE_RENDER3D.project(m.ball.x, 0.25, -m.ball.y);
        const p1 = g.WE_RENDER3D.project(m.ball.x + Math.cos(ang) * 11, 0.25, -(m.ball.y + Math.sin(ang) * 11));
        if (p0 && p1 && p0.visible && p1.visible) {
          ctx.save();
          ctx.strokeStyle = 'rgba(255,213,79,0.88)';
          ctx.lineWidth = 3 * s;
          ctx.setLineDash([8 * s, 6 * s]);
          ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
      }
    }

    // ---- 5. Touch Controls (Floating Stick + 5 Context-Sensitive FIFA/WE Buttons) ----
    if (ui) drawControls(ctx, ui, W, H, s);

    // ---- 6. Broadcast Event Banner & Set-Piece Prompt ----
    if (m.state === 'restart' && m.restartInfo && m.restartInfo.team === m.userTeam) {
      ctx.save();
      const hint = m.restartInfo.kind === 'goalkick' ? 'AIM STICK + PASS (SHORT) OR LOB (LONG)'
        : m.restartInfo.kind === 'penalty' ? 'AIM STICK + SHOOT TO PLACE PENALTY'
        : m.restartInfo.kind === 'freekick' ? 'AIM STICK + SHOOT (OVER WALL) OR PASS / LOB'
        : 'AIM STICK + TAP PASS / LOB';
      glassPanel(W / 2 - 210 * s, 68 * s, 420 * s, 30 * s, '#ffd54f');
      ctx.fillStyle = '#ffd54f'; ctx.font = font('bold', 13 * s); ctx.textAlign = 'center';
      ctx.fillText(hint, W / 2, 83 * s);
      ctx.restore();
    }

    if (m.msgTimer > 0 && m.msg) {
      const a = Math.min(1, m.msgTimer * 1.2);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.textAlign = 'center';
      const big = m.msg.indexOf('GOAL') >= 0;
      ctx.font = font('900', (big ? 54 : 26) * s);
      ctx.lineWidth = (big ? 8 : 4.5) * s;
      ctx.strokeStyle = 'rgba(5,10,22,0.88)';
      ctx.strokeText(m.msg, W / 2, H * 0.20);
      ctx.fillStyle = big ? '#ffd54f' : '#f0f6ff';
      ctx.fillText(m.msg, W / 2, H * 0.20);
      ctx.restore();
    }

    if (m.goalFlash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.48, m.goalFlash * 0.48);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawControls(ctx, ui, W, H, s) {
    const dp = ui.dpad;
    const cx = dp.active ? dp.ox : dp.x, cy = dp.active ? dp.oy : dp.y;
    ctx.save();
    ctx.globalAlpha = dp.active ? 0.36 : 0.20;
    ctx.fillStyle = '#091122';
    ctx.beginPath(); ctx.arc(cx, cy, dp.r, 0, TAU); ctx.fill();
    ctx.globalAlpha = dp.active ? 0.72 : 0.36;
    ctx.strokeStyle = 'rgba(160,210,255,0.85)'; ctx.lineWidth = 2.2 * s; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * dp.r * 0.78, cy + Math.sin(a) * dp.r * 0.78, dp.r * (i % 2 ? 0.03 : 0.05), 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = dp.active ? 0.92 : 0.42;
    const gr = ctx.createRadialGradient(cx + (ui.dirx || 0) * dp.r * 0.62, cy + (ui.diry || 0) * dp.r * 0.62, 2, cx + (ui.dirx || 0) * dp.r * 0.62, cy + (ui.diry || 0) * dp.r * 0.62, dp.r * 0.28);
    gr.addColorStop(0, '#9be0ff');
    gr.addColorStop(1, '#1e88e5');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(cx + (ui.dirx || 0) * dp.r * 0.62, cy + (ui.diry || 0) * dp.r * 0.62, dp.r * 0.27, 0, TAU);
    ctx.fill();
    ctx.restore();

    for (const b of ui.buttons) {
      const active = b.pressed > 0 || b.held;
      ctx.save();
      ctx.globalAlpha = active ? 0.96 : 0.72;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r * (active ? 0.95 : 1.0), 0, TAU);
      ctx.fillStyle = b.color; ctx.fill();
      ctx.lineWidth = (active ? 3.2 : 2.0) * s;
      ctx.strokeStyle = active ? '#ffd54f' : 'rgba(255,255,255,0.82)';
      ctx.stroke();

      ctx.globalAlpha = 1;
      const sub = (ui.attacking === false && b.sub2) ? b.sub2 : b.sub;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '900 ' + Math.round(b.r * 0.34) + 'px Arial, sans-serif';
      ctx.fillText(sub || b.label, b.x, b.y - b.r * 0.06);
      ctx.font = 'bold ' + Math.round(b.r * 0.24) + 'px Arial, sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.fillText(b.label, b.x, b.y + b.r * 0.42);
      ctx.restore();
    }
  }

  // Minimal 2D fallback only if WebGL is unavailable on a headless non-GL environment
  function drawMatch(ctx, m, W, H, ui) {
    ctx.fillStyle = '#1d5e2a';
    ctx.fillRect(0, 0, W, H);
    drawHUD(ctx, m, W, H, ui);
  }

  g.WE_RENDER = { drawMatch, drawHUD, roundRect, shade, SKIN, HAIR };
})(typeof window !== 'undefined' ? window : globalThis);
