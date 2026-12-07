/* STRIKER '98 - Skinned 3D Footballer, Procedural Hair/Beard/Eyes, Kit Patterns, LOD & FK Animations.
   Mesh: CC0 human rig (grab3d.com man-base-character, CC0 1.0) on its 24-joint skeleton.
   Features:
   - Clean kit hems (shorts/shirt/sleeves/socks/collar/captain armband + stripe/check/hoop patterns)
   - Per-player 3D hair styles (0 bald, 1 buzz, 2 short crop, 3 wavy/curly, 4 afro, 5 long, 6 ponytail, 7 dreads/braids)
   - Per-player 3D irises/eyes (6 eye colours), eyebrows & optional beard/goatee parented directly to Head bone!
   - Built-in coarse LOD1 skinned mesh (~750 tris vs 10,038 tris) for distant players -> huge FPS boost on mobile!
   - Full FK football pose library including `slide`, `header`, `jump`, `fall`, `celebrate`, `dejected`, `cardShow`, `gait`, `kick`, `pass`, `chip`, `receive`, `contain`, `dive`, `keeperHold`, `throw`. */
(function (g) {
  'use strict';
  const T = g.THREE;
  const D = g.WE_PLAYER;

  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };
  const AX = new T.Vector3(1, 0, 0), AY = new T.Vector3(0, 1, 0), AZ = new T.Vector3(0, 0, 1);

  function col(hex) { const c = new T.Color(hex || '#ffffff'); return [c.r, c.g, c.b]; }

  const EYE_HEX = ['#26170e', '#4b311c', '#6b5326', '#2e5d88', '#2f6e49', '#5a6875'];

  let base = null;

  function unpack(P) {
    const n = P.n;
    const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = P.pos[i * 3] / 1000; pos[i * 3 + 1] = P.pos[i * 3 + 1] / 1000; pos[i * 3 + 2] = P.pos[i * 3 + 2] / 1000;
      nrm[i * 3] = P.nrm[i * 3] / 127; nrm[i * 3 + 1] = P.nrm[i * 3 + 1] / 127; nrm[i * 3 + 2] = P.nrm[i * 3 + 2] / 127;
      uv[i * 2] = P.uv[i * 2] / 4096; uv[i * 2 + 1] = P.uv[i * 2 + 1] / 4096;
      let sum = 0;
      for (let k = 0; k < 4; k++) { si[i * 4 + k] = P.j[i * 4 + k]; const w = P.w[i * 4 + k] / 255; sw[i * 4 + k] = w; sum += w; }
      if (sum > 0) for (let k = 0; k < 4; k++) sw[i * 4 + k] /= sum; else sw[i * 4] = 1;
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new T.BufferAttribute(nrm, 3));
    geo.setAttribute('uv', new T.BufferAttribute(uv, 2));
    geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(si, 4));
    geo.setAttribute('skinWeight', new T.BufferAttribute(sw, 4));
    geo.setIndex(new T.BufferAttribute(new Uint16Array(P.idx), 1));
    geo.computeVertexNormals();
    if (!g.WE_NO_SMOOTH) smoothNormals(geo, 3);
    geo.computeBoundingSphere();
    return { geo, n, pos, si, sw };
  }

  function smoothNormals(geo, iters) {
    const nrm = geo.getAttribute('normal');
    const idx = geo.getIndex().array;
    const n = nrm.count;
    const adj = new Array(n);
    for (let i = 0; i < n; i++) adj[i] = [];
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t], b = idx[t + 1], c = idx[t + 2];
      adj[a].push(b, c); adj[b].push(a, c); adj[c].push(a, b);
    }
    let cur = new Float32Array(nrm.array);
    for (let it = 0; it < (iters || 3); it++) {
      const next = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        let x = cur[i * 3], y = cur[i * 3 + 1], z = cur[i * 3 + 2];
        const list = adj[i];
        for (let k = 0; k < list.length; k++) {
          const j = list[k];
          x += cur[j * 3]; y += cur[j * 3 + 1]; z += cur[j * 3 + 2];
        }
        const l = Math.sqrt(x * x + y * y + z * z) || 1;
        next[i * 3] = x / l; next[i * 3 + 1] = y / l; next[i * 3 + 2] = z / l;
      }
      cur = next;
    }
    for (let i = 0; i < n * 3; i++) nrm.array[i] = cur[i];
    nrm.needsUpdate = true;
  }

  // Build a fast ~700-tri vertex-clustered LOD1 mesh sharing the exact same 24-bone skeleton!
  function buildLod1Geometry(bodyPart, headPart, vA, vB, vMix, PAL) {
    const cell = 0.068;
    const map = new Map();
    const clusters = [];
    const addVert = (px, py, pz, sIdx, sWgt, rA, rB, rM) => {
      const key = Math.round(px / cell) + ',' + Math.round(py / cell) + ',' + Math.round(pz / cell);
      let ci = map.get(key);
      if (ci === undefined) {
        ci = clusters.length;
        map.set(key, ci);
        clusters.push({ sx: 0, sy: 0, sz: 0, cnt: 0, w: new Float32Array(24), rA, rB, rM });
      }
      const c = clusters[ci];
      c.sx += px; c.sy += py; c.sz += pz; c.cnt++;
      for (let k = 0; k < 4; k++) c.w[sIdx[k]] += sWgt[k];
      return ci;
    };

    const remapBody = new Uint16Array(bodyPart.n);
    for (let i = 0; i < bodyPart.n; i++) {
      remapBody[i] = addVert(
        bodyPart.pos[i * 3], bodyPart.pos[i * 3 + 1], bodyPart.pos[i * 3 + 2],
        [bodyPart.si[i * 4], bodyPart.si[i * 4 + 1], bodyPart.si[i * 4 + 2], bodyPart.si[i * 4 + 3]],
        [bodyPart.sw[i * 4], bodyPart.sw[i * 4 + 1], bodyPart.sw[i * 4 + 2], bodyPart.sw[i * 4 + 3]],
        vA[i], vB[i], vMix[i]
      );
    }
    const remapHead = new Uint16Array(headPart.n);
    for (let i = 0; i < headPart.n; i++) {
      const py = headPart.pos[i * 3 + 1], pz = headPart.pos[i * 3 + 2];
      const isCrown = py > 1.69 || (py > 1.61 && pz < -0.015);
      remapHead[i] = addVert(
        headPart.pos[i * 3], py, pz,
        [headPart.si[i * 4], headPart.si[i * 4 + 1], headPart.si[i * 4 + 2], headPart.si[i * 4 + 3]],
        [headPart.sw[i * 4], headPart.sw[i * 4 + 1], headPart.sw[i * 4 + 2], headPart.sw[i * 4 + 3]],
        isCrown ? PAL.HAIR : PAL.SKIN, isCrown ? PAL.HAIR : PAL.SKIN, 0
      );
    }

    const tris = [];
    const bIdx = bodyPart.geo.getIndex().array;
    for (let i = 0; i < bIdx.length; i += 3) {
      const a = remapBody[bIdx[i]], b = remapBody[bIdx[i + 1]], c = remapBody[bIdx[i + 2]];
      if (a !== b && b !== c && a !== c) tris.push(a, b, c);
    }
    const hIdx = headPart.geo.getIndex().array;
    for (let i = 0; i < hIdx.length; i += 3) {
      const a = remapHead[hIdx[i]], b = remapHead[hIdx[i + 1]], c = remapHead[hIdx[i + 2]];
      if (a !== b && b !== c && a !== c) tris.push(a, b, c);
    }

    const nc = clusters.length;
    const pos = new Float32Array(nc * 3);
    const si = new Uint16Array(nc * 4), sw = new Float32Array(nc * 4);
    const lA = new Uint8Array(nc), lB = new Uint8Array(nc), lM = new Float32Array(nc);
    for (let i = 0; i < nc; i++) {
      const c = clusters[i];
      pos[i * 3] = c.sx / c.cnt; pos[i * 3 + 1] = c.sy / c.cnt; pos[i * 3 + 2] = c.sz / c.cnt;
      lA[i] = c.rA; lB[i] = c.rB; lM[i] = c.rM;
      // Top 4 bone weights
      const pairs = [];
      for (let j = 0; j < 24; j++) if (c.w[j] > 0) pairs.push([j, c.w[j]]);
      pairs.sort((x, y) => y[1] - x[1]);
      let sum = 0;
      for (let k = 0; k < 4; k++) {
        if (k < pairs.length) { si[i * 4 + k] = pairs[k][0]; sw[i * 4 + k] = pairs[k][1]; sum += pairs[k][1]; }
      }
      if (sum > 0) for (let k = 0; k < 4; k++) sw[i * 4 + k] /= sum; else sw[i * 4] = 1;
    }

    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(si, 4));
    geo.setAttribute('skinWeight', new T.BufferAttribute(sw, 4));
    geo.setIndex(new T.BufferAttribute(new Uint16Array(tris), 1));
    geo.computeVertexNormals();
    smoothNormals(geo, 2);
    geo.computeBoundingSphere();
    return { geo, n: nc, lA, lB, lM };
  }

  function parse() {
    if (base) return base;
    const bi = {}; D.bones.forEach((b, i) => { bi[b[0]] = i; });

    const bones = D.bones.map((b) => {
      const bn = new T.Bone(); bn.name = b[0];
      bn.position.set(b[2], b[3], b[4]);
      bn.quaternion.set(b[5], b[6], b[7], b[8]);
      bn.scale.set(b[9], b[10], b[11]);
      return bn;
    });
    D.bones.forEach((b, i) => { if (b[1] >= 0) bones[b[1]].add(bones[i]); });
    const holder = new T.Group(); holder.add(bones[0]); holder.updateMatrixWorld(true);

    const nb = D.bones.length;
    const restLocal = [], restWorld = [], restPos = [], parent = [], order = [];
    for (let i = 0; i < nb; i++) {
      const b = D.bones[i];
      restLocal.push(new T.Quaternion().set(b[5], b[6], b[7], b[8]));
      const m = bones[i].matrixWorld;
      restWorld.push(new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(m)));
      restPos.push(new T.Vector3().setFromMatrixPosition(m));
      parent.push(b[1]);
    }
    const seen = new Uint8Array(nb);
    const visit = (i) => { if (seen[i]) return; seen[i] = 1; if (parent[i] >= 0) visit(parent[i]); order.push(i); };
    for (let i = 0; i < nb; i++) visit(i);
    const restDir = (name) => new T.Vector3(0, 1, 0).applyQuaternion(restWorld[bi[name]]).normalize();

    const bodyPart = unpack(D.body);
    const headPart = unpack(D.head);

    // Palette indices: 0 SKIN, 1 HAIR, 2 SHIRT, 3 SHORTS, 4 SOCK, 5 BOOT, 6 SHIRT2 (trim/collar/stripes), 7 ARMBAND
    const PAL = { SKIN: 0, HAIR: 1, SHIRT: 2, SHORTS: 3, SOCK: 4, BOOT: 5, SHIRT2: 6, ARMBAND: 7 };
    const nb2 = bodyPart.n;
    const vA = new Uint8Array(nb2), vB = new Uint8Array(nb2), vMix = new Float32Array(nb2);
    const wp = {}; D.bones.forEach((b, i) => { wp[b[0]] = restPos[i]; });
    const seg = (a, b, p) => {
      const ax = b.x - a.x, ay = b.y - a.y, az = b.z - a.z;
      const l2 = ax * ax + ay * ay + az * az || 1;
      return ((p.x - a.x) * ax + (p.y - a.y) * ay + (p.z - a.z) * az) / l2;
    };
    const waistY = wp.Hips.y + 0.055;
    const neckCollarY = (wp.neck ? wp.neck.y : 1.50) - 0.025;
    const o = [0, 0, 0];
    const band = (val, edge, half, A, B) => {
      const t = clamp01((val - (edge - half)) / (2 * half));
      o[0] = A; o[1] = B; o[2] = t;
    };
    const v = new T.Vector3();
    for (let i = 0; i < nb2; i++) {
      v.set(bodyPart.pos[i * 3], bodyPart.pos[i * 3 + 1], bodyPart.pos[i * 3 + 2]);
      let dm = 0, dw = -1;
      for (let k = 0; k < 4; k++) if (bodyPart.sw[i * 4 + k] > dw) { dw = bodyPart.sw[i * 4 + k]; dm = bodyPart.si[i * 4 + k]; }
      const bn = D.bones[dm][0];
      if (bn === 'LeftHand' || bn === 'RightHand' || bn === 'LeftForeArm' || bn === 'RightForeArm') {
        o[0] = PAL.SKIN; o[1] = PAL.SKIN; o[2] = 0;
      } else if (bn === 'LeftArm' || bn === 'RightArm') {
        const S = bn[0] === 'L' ? 'Left' : 'Right';
        const st = seg(wp[S + 'Shoulder'], wp[S + 'ForeArm'], v);
        if (bn === 'LeftArm' && st > 0.28 && st < 0.42) {
          o[0] = PAL.ARMBAND; o[1] = PAL.ARMBAND; o[2] = 0;
        } else if (st > 0.43 && st < 0.51) {
          band(st, 0.50, 0.03, PAL.SHIRT2, PAL.SKIN); // Sleeve cuff trim!
        } else {
          band(st, 0.50, 0.04, PAL.SHIRT, PAL.SKIN);
        }
      } else if (bn === 'LeftShoulder' || bn === 'RightShoulder') {
        o[0] = PAL.SHIRT; o[1] = PAL.SHIRT; o[2] = 0;
      } else if (bn === 'LeftUpLeg' || bn === 'RightUpLeg') {
        const S = bn[0] === 'L' ? 'Left' : 'Right';
        const lt = seg(wp[S + 'UpLeg'], wp[S + 'Leg'], v);
        // Clean shorts hem down to mid-thigh (fixes crotch/hip skin bleed!)
        band(lt, 0.58, 0.032, PAL.SHORTS, PAL.SKIN);
      } else if (bn === 'LeftLeg' || bn === 'RightLeg') {
        const S = bn[0] === 'L' ? 'Left' : 'Right';
        const t = seg(wp[S + 'Leg'], wp[S + 'Foot'], v);
        if (t < 0.16) band(t, 0.14, 0.035, PAL.SKIN, PAL.SOCK);
        else if (t < 0.24) band(t, 0.21, 0.025, PAL.SHIRT2, PAL.SOCK); // Sock turnover trim!
        else band(t, 0.89, 0.035, PAL.SOCK, PAL.BOOT);
      } else if (bn === 'LeftFoot' || bn === 'RightFoot' || bn === 'LeftToeBase' || bn === 'RightToeBase') {
        o[0] = PAL.BOOT; o[1] = PAL.BOOT; o[2] = 0;
      } else if (bn === 'Head' || bn === 'neck' || bn === 'head_end' || bn === 'headfront') {
        if (v.y < neckCollarY) { o[0] = PAL.SHIRT2; o[1] = PAL.SHIRT2; o[2] = 0; }
        else { o[0] = PAL.SKIN; o[1] = PAL.SKIN; o[2] = 0; }
      } else {
        if (v.y > neckCollarY - 0.035 && Math.abs(v.x) < 0.09) {
          o[0] = PAL.SHIRT2; o[1] = PAL.SHIRT2; o[2] = 0; // V-neck collar!
        } else {
          band(v.y, waistY, 0.022, PAL.SHORTS, PAL.SHIRT);
        }
      }
      vA[i] = o[0]; vB[i] = o[1]; vMix[i] = o[2];
    }

    const idxAttr = bodyPart.geo.getIndex();
    if (idxAttr) {
      const adj = new Array(nb2);
      for (let i = 0; i < nb2; i++) adj[i] = [];
      const ia = idxAttr.array;
      for (let i = 0; i < ia.length; i += 3) {
        const a = ia[i], c2 = ia[i + 1], d2 = ia[i + 2];
        adj[a].push(c2, d2); adj[c2].push(a, d2); adj[d2].push(a, c2);
      }
      for (let it = 0; it < 2; it++) {
        const next = Float32Array.from(vMix);
        for (let i = 0; i < nb2; i++) {
          let s = vMix[i], n = 1;
          for (const j of adj[i]) if (vA[j] === vA[i] && vB[j] === vB[i]) { s += vMix[j]; n++; }
          next[i] = s / n;
        }
        vMix.set(next);
      }
    }

    const hp = headPart.geo.getAttribute('position');
    const headY = wp.Head ? wp.Head.y : 1.6;
    for (let i = 0; i < hp.count; i++) {
      if (hp.getY(i) < headY - 0.03) { hp.setX(i, hp.getX(i) * 0.91); hp.setZ(i, hp.getZ(i) * 0.91); }
    }
    hp.needsUpdate = true;

    const lod1 = buildLod1Geometry(bodyPart, headPart, vA, vB, vMix, PAL);

    base = { bodyGeo: bodyPart.geo, headGeo: headPart.geo, bodyPos: bodyPart.pos, lod1, vA, vB, vMix, PAL, bi, nb,
      restLocal, restWorld, restPos, parent, order, restDir, wp };
    return base;
  }

  // Build 3D hair, eyes & beard attachments parented directly to the `Head` bone!
  // In Head bone local coordinates: (0,0,0) is skull base (~1.61m), crown is y=+0.15m, nose/eyes are z=+0.085m, y=+0.06m
  function buildHeadFeatures(cfg, headBone) {
    const hairColor = new T.Color(cfg.hair || '#1a1208');
    const skinColor = new T.Color(cfg.skin || '#d8a678');
    const eyeCol = new T.Color(EYE_HEX[(cfg.eye || 0) % EYE_HEX.length]);
    const hairStyle = cfg.hairStyle == null ? 2 : (cfg.hairStyle | 0);
    const parts = [];
    const addPart = (geo, colObj, m4) => {
      if (m4) geo.applyMatrix4(m4);
      const n = geo.attributes.position.count;
      const c = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { c[i * 3] = colObj.r; c[i * 3 + 1] = colObj.g; c[i * 3 + 2] = colObj.b; }
      geo.setAttribute('color', new T.BufferAttribute(c, 3));
      parts.push(geo);
    };
    const M = (tx, ty, tz, rx, ry, rz, sx, sy, sz) => {
      const m = new T.Matrix4();
      const q = new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0));
      m.compose(new T.Vector3(tx, ty, tz), q, new T.Vector3(sx || 1, sy || 1, sz || 1));
      return m;
    };

    const whiteC = new T.Color(0xf6f6f4), darkC = new T.Color(0x0b0b0e);
    for (const sx of [-1, 1]) {
      const ex = sx * 0.030, ey = 0.088, ez = 0.085;
      addPart(new T.SphereGeometry(0.011, 6, 5), whiteC, M(ex, ey, ez, 0, 0, 0, 1.0, 0.78, 0.55));
      addPart(new T.CircleGeometry(0.0062, 7), eyeCol, M(ex, ey, ez + 0.0068));
      addPart(new T.CircleGeometry(0.0030, 5), darkC, M(ex, ey, ez + 0.0074));
      addPart(new T.BoxGeometry(0.024, 0.005, 0.007), hairColor, M(ex, ey + 0.014, ez + 0.003, 0, 0, sx * -0.06));
    }

    if (hairStyle === 0) {
      // Bald: no dark cap; subtle skin-toned crown sheen
      addPart(new T.SphereGeometry(0.094, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.45), skinColor, M(0, 0.128, -0.015, -0.18, 0, 0, 0.96, 1.02, 1.04));
    } else if (hairStyle === 1) {
      addPart(new T.SphereGeometry(0.098, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), hairColor, M(0, 0.122, -0.015, -0.20, 0, 0, 0.98, 1.04, 1.08));
    } else if (hairStyle === 2) {
      addPart(new T.SphereGeometry(0.102, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), hairColor, M(0, 0.124, -0.014, -0.16, 0, 0, 0.99, 1.06, 1.10));
      addPart(new T.BoxGeometry(0.105, 0.022, 0.042), hairColor, M(0, 0.165, 0.066, 0.25, 0, 0));
    } else if (hairStyle === 3) {
      addPart(new T.SphereGeometry(0.106, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), hairColor, M(0, 0.126, -0.015, -0.14, 0, 0, 1.03, 1.08, 1.12));
      for (const sx of [-1, 1]) addPart(new T.SphereGeometry(0.034, 7, 5), hairColor, M(sx * 0.066, 0.135, 0.040, 0, 0, 0, 0.75, 1.22, 1.05));
    } else if (hairStyle === 4) {
      addPart(new T.SphereGeometry(0.124, 12, 10), hairColor, M(0, 0.144, -0.016, 0, 0, 0, 1.04, 1.02, 1.08));
    } else if (hairStyle === 5) {
      addPart(new T.SphereGeometry(0.104, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.60), hairColor, M(0, 0.126, -0.014));
      addPart(new T.CylinderGeometry(0.086, 0.102, 0.140, 9, 1, false, Math.PI * 0.55, Math.PI * 1.9), hairColor, M(0, 0.062, -0.036, 0.14, 0, 0));
    } else if (hairStyle === 6) {
      addPart(new T.SphereGeometry(0.100, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), hairColor, M(0, 0.124, -0.014, -0.18, 0, 0));
      addPart(new T.ConeGeometry(0.028, 0.132, 7), hairColor, M(0, 0.080, -0.126, -2.25, 0, 0));
    } else {
      addPart(new T.SphereGeometry(0.102, 9, 7, 0, Math.PI * 2, 0, Math.PI * 0.56), hairColor, M(0, 0.125, -0.014));
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * 0.62 + (i / 8) * Math.PI * 0.76;
        addPart(new T.CylinderGeometry(0.012, 0.008, 0.132, 5), hairColor, M(Math.sin(a) * 0.086, 0.064, Math.cos(a) * 0.090 - 0.014, 0.22, 0, Math.sin(a) * -0.22));
      }
    }

    if (cfg.beard) {
      addPart(new T.SphereGeometry(0.042, 7, 5), hairColor, M(0, 0.024, 0.064, 0, 0, 0, 1.10, 0.80, 0.84));
      addPart(new T.BoxGeometry(0.044, 0.010, 0.015), hairColor, M(0, 0.046, 0.086));
    }

    // Merge all head features into ONE mesh (1 draw call per player instead of 18!)
    let totV = 0, totI = 0;
    for (const g2 of parts) { totV += g2.attributes.position.count; totI += g2.index.count; }
    const pos = new Float32Array(totV * 3), nrm = new Float32Array(totV * 3), colA = new Float32Array(totV * 3), idx = new Uint16Array(totI);
    let vo = 0, io = 0;
    for (const g2 of parts) {
      pos.set(g2.attributes.position.array, vo * 3);
      nrm.set(g2.attributes.normal.array, vo * 3);
      colA.set(g2.attributes.color.array, vo * 3);
      const gi = g2.index.array;
      for (let k = 0; k < gi.length; k++) idx[io + k] = gi[k] + vo;
      vo += g2.attributes.position.count;
      io += gi.length;
    }
    const merged = new T.BufferGeometry();
    merged.setAttribute('position', new T.BufferAttribute(pos, 3));
    merged.setAttribute('normal', new T.BufferAttribute(nrm, 3));
    merged.setAttribute('color', new T.BufferAttribute(colA, 3));
    merged.setIndex(new T.BufferAttribute(idx, 1));
    if (!buildHeadFeatures.mat) buildHeadFeatures.mat = new T.MeshLambertMaterial({ vertexColors: true });
    const mesh = new T.Mesh(merged, buildHeadFeatures.mat);
    headBone.add(mesh);
    return mesh;
  }

  function make(cfg) {
    cfg = cfg || {};
    const B = parse();
    const bi = B.bi, nb = B.nb;

    const skinH = cfg.skin || '#d8a678';
    const hairH = cfg.hair || '#1a1208';
    const shirtH = cfg.shirt || '#e8e8e8';
    const shirt2H = cfg.shirt2 || shirtH;
    const shortsH = cfg.shorts || '#1b1b28';
    const socksH = cfg.socks || shirtH;
    const bootsH = cfg.boots || '#111111';
    const armbandH = cfg.captain ? '#ffd600' : shirtH;
    const pattern = cfg.pattern || ''; // 'stripes', 'checks', 'hoops', ''
    const h = cfg.height || 1.80;
    const bw = [0.94, 1.0, 1.07][cfg.build === undefined ? 1 : cfg.build] || 1;
    const hs = h / 1.80;

    const bones = D.bones.map((b) => {
      const bn = new T.Bone(); bn.name = b[0];
      bn.position.set(b[2], b[3], b[4]);
      bn.quaternion.set(b[5], b[6], b[7], b[8]);
      bn.scale.set(b[9], b[10], b[11]);
      return bn;
    });
    D.bones.forEach((b, i) => { if (b[1] >= 0) bones[b[1]].add(bones[i]); });
    const root = bones[0];

    const P = [col(skinH), col(hairH), col(shirtH), col(shortsH), col(socksH), col(bootsH), col(shirt2H), col(armbandH)];

    // ---- High-detail LOD0 body mesh ----
    const geo = new T.BufferGeometry();
    for (const at of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight']) geo.setAttribute(at, B.bodyGeo.getAttribute(at));
    geo.setIndex(B.bodyGeo.getIndex());
    geo.boundingSphere = B.bodyGeo.boundingSphere;
    const nb2 = D.body.n;
    const A = B.vA, Bk = B.vB, Mx = B.vMix;
    const cA = new Float32Array(nb2 * 3), cB = new Float32Array(nb2 * 3), mt = new Float32Array(nb2);
    const white = new Float32Array(nb2 * 3).fill(1);
    for (let i = 0; i < nb2; i++) {
      let idxA = A[i], idxB = Bk[i];
      if (pattern && (idxA === B.PAL.SHIRT || idxB === B.PAL.SHIRT)) {
        const px = B.bodyPos[i * 3], py = B.bodyPos[i * 3 + 1];
        let use2 = false;
        if (pattern === 'checks') use2 = (((Math.floor(px / 0.055) + Math.floor(py / 0.055)) & 1) === 1);
        else if (pattern === 'stripes') use2 = ((Math.floor(px / 0.048) & 1) === 1);
        else if (pattern === 'hoops') use2 = ((Math.floor(py / 0.065) & 1) === 1);
        if (use2) {
          if (idxA === B.PAL.SHIRT) idxA = B.PAL.SHIRT2;
          if (idxB === B.PAL.SHIRT) idxB = B.PAL.SHIRT2;
        }
      }
      const a = P[idxA], b = P[idxB];
      cA[i * 3] = a[0]; cA[i * 3 + 1] = a[1]; cA[i * 3 + 2] = a[2];
      cB[i * 3] = b[0]; cB[i * 3 + 1] = b[1]; cB[i * 3 + 2] = b[2];
      mt[i] = Mx[i];
    }
    geo.setAttribute('color', new T.BufferAttribute(white, 3));
    geo.setAttribute('kitA', new T.BufferAttribute(cA, 3));
    geo.setAttribute('kitB', new T.BufferAttribute(cB, 3));
    geo.setAttribute('kitT', new T.BufferAttribute(mt, 1));

    // ---- Coarse LOD1 unified body+head mesh (~750 tris vs 10,038 tris!) ----
    const lod1Geo = new T.BufferGeometry();
    for (const at of ['position', 'normal', 'skinIndex', 'skinWeight']) lod1Geo.setAttribute(at, B.lod1.geo.getAttribute(at));
    lod1Geo.setIndex(B.lod1.geo.getIndex());
    lod1Geo.boundingSphere = B.lod1.geo.boundingSphere;
    const nl = B.lod1.n;
    const lcA = new Float32Array(nl * 3), lcB = new Float32Array(nl * 3), lmt = new Float32Array(nl);
    const lWhite = new Float32Array(nl * 3).fill(1);
    for (let i = 0; i < nl; i++) {
      const a = P[B.lod1.lA[i]], b = P[B.lod1.lB[i]];
      lcA[i * 3] = a[0]; lcA[i * 3 + 1] = a[1]; lcA[i * 3 + 2] = a[2];
      lcB[i * 3] = b[0]; lcB[i * 3 + 1] = b[1]; lcB[i * 3 + 2] = b[2];
      lmt[i] = B.lod1.lM[i];
    }
    lod1Geo.setAttribute('color', new T.BufferAttribute(lWhite, 3));
    lod1Geo.setAttribute('kitA', new T.BufferAttribute(lcA, 3));
    lod1Geo.setAttribute('kitB', new T.BufferAttribute(lcB, 3));
    lod1Geo.setAttribute('kitT', new T.BufferAttribute(lmt, 1));

    if (!parse.tex) {
      parse.tex = new T.TextureLoader().load(g.WE_PLAYERTEX || '');
      parse.tex.flipY = false;
      if (T.SRGBColorSpace) parse.tex.colorSpace = T.SRGBColorSpace;
      parse.tex.anisotropy = 4;
    }
    if (!parse.kitMat) {
      const km = new T.MeshPhongMaterial({ vertexColors: true, shininess: 18, specular: new T.Color(0x22262e) });
      km.onBeforeCompile = (sh) => {
        sh.vertexShader = 'attribute vec3 kitA;\nattribute vec3 kitB;\nattribute float kitT;\n' +
          sh.vertexShader.replace('#include <color_vertex>',
            '#include <color_vertex>\n\tvColor.rgb = mix(kitA, kitB, smoothstep(0.32, 0.68, kitT));');
      };
      km.customProgramCacheKey = () => 'we-kit-phong';
      parse.kitMat = km;
    }
    const kitMat = parse.kitMat;
    const headMat = new T.MeshPhongMaterial({ map: parse.tex, color: new T.Color(cfg.headTint || '#ffffff'), shininess: 14, specular: new T.Color(0x26201c) });
    const mesh = new T.SkinnedMesh(geo, kitMat);
    const headMesh = new T.SkinnedMesh(B.headGeo, headMat);
    const lodMesh = new T.SkinnedMesh(lod1Geo, kitMat);
    lodMesh.visible = false;
    mesh.castShadow = headMesh.castShadow = lodMesh.castShadow = true;
    mesh.frustumCulled = headMesh.frustumCulled = lodMesh.frustumCulled = false;

    const headExtras = buildHeadFeatures(cfg, bones[bi.Head]);

    const group = new T.Group();
    group.add(mesh);
    group.add(headMesh);
    group.add(lodMesh);
    mesh.add(root);
    group.scale.set(bw, hs, bw);
    group.updateMatrixWorld(true);
    const skeleton = new T.Skeleton(bones);
    skeleton.calculateInverses();
    mesh.bind(skeleton, new T.Matrix4());
    headMesh.bind(skeleton, new T.Matrix4());
    lodMesh.bind(skeleton, new T.Matrix4());

    let numMesh = null;
    if (cfg.number) {
      const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
      const cx2 = cv.getContext('2d');
      cx2.clearRect(0, 0, 64, 64);
      cx2.strokeStyle = 'rgba(0,0,0,0.45)';
      cx2.lineWidth = 4;
      cx2.fillStyle = cfg.numberColor || '#ffffff';
      cx2.font = 'bold 42px Arial';
      cx2.textAlign = 'center'; cx2.textBaseline = 'middle';
      cx2.strokeText(String(cfg.number), 32, 34);
      cx2.fillText(String(cfg.number), 32, 34);
      const ntex = new T.CanvasTexture(cv);
      if (T.SRGBColorSpace) ntex.colorSpace = T.SRGBColorSpace;
      const pgeo = new T.PlaneGeometry(0.19, 0.19);
      pgeo.rotateY(Math.PI);
      const pn = B.restPos[B.bi.Spine02];
      pgeo.applyMatrix4(new T.Matrix4().makeTranslation(pn.x, pn.y + 0.03, pn.z - 0.148));
      const fi = [], fw = [];
      for (let i = 0; i < pgeo.attributes.position.count; i++) { fi.push(B.bi.Spine02, 0, 0, 0); fw.push(1, 0, 0, 0); }
      pgeo.setAttribute('skinIndex', new T.Uint16BufferAttribute(fi, 4));
      pgeo.setAttribute('skinWeight', new T.Float32BufferAttribute(fw, 4));
      numMesh = new T.SkinnedMesh(pgeo, new T.MeshBasicMaterial({ map: ntex, transparent: true, depthWrite: false }));
      numMesh.frustumCulled = false;
      numMesh.renderOrder = 2;
      group.add(numMesh);
      group.updateMatrixWorld(true);
      numMesh.bind(skeleton, new T.Matrix4());
    }

    function setLod(level) {
      const far = level >= 1;
      if (lodMesh.visible === far) return;
      lodMesh.visible = far;
      mesh.visible = !far;
      headMesh.visible = !far;
      headExtras.visible = !far;
      if (numMesh) numMesh.visible = !far;
    }

    // ---- pose state & FK solver ----
    const W = new Array(nb);
    for (let i = 0; i < nb; i++) W[i] = new T.Quaternion();
    const aims = {}, spins = {};
    const pers = {
      phase: Math.random() * 6.283,
      idlePh: Math.random() * 6.283,
      cad: 0.92 + Math.random() * 0.16,
      leg: 0.88 + Math.random() * 0.22,
      arm: 0.82 + Math.random() * 0.34,
      lean: 0.85 + Math.random() * 0.30,
      bob: 0.85 + Math.random() * 0.28,
      asym: (Math.random() - 0.5) * 0.14,
      posture: (Math.random() - 0.5) * 0.04
    };
    const st = { t: Math.random() * 6.28, phase: pers.phase, speed: 0, lean: 0, bob: 0, offX: 0, offZ: 0, tilt: 0 };

    function aim(name, x, y, z) {
      const j = bi[name]; if (j === undefined) return;
      aims[j] = new T.Vector3(x, y, z).normalize();
    }
    function spin(name, ax, ay, az, ang) {
      const j = bi[name]; if (j === undefined) return;
      spins[j] = [new T.Vector3(ax, ay, az).normalize(), ang];
    }
    function clearPose() { for (const k in aims) delete aims[k]; for (const k in spins) delete spins[k]; }

    const RD = {
      thighL: B.restDir('LeftUpLeg'), thighR: B.restDir('RightUpLeg'),
      shinL: B.restDir('LeftLeg'), shinR: B.restDir('RightLeg'),
      armL: B.restDir('LeftArm'), armR: B.restDir('RightArm'),
      foreL: B.restDir('LeftForeArm'), foreR: B.restDir('RightForeArm'),
      footL: B.restDir('LeftFoot'), footR: B.restDir('RightFoot'),
      toeL: B.restDir('LeftToeBase'), toeR: B.restDir('RightToeBase')
    };

    function limb(name, restDir, fwd, side, extra) {
      const d = restDir.clone();
      d.applyAxisAngle(AX, -fwd);
      d.applyAxisAngle(AZ, side);
      if (extra) d.applyAxisAngle(AY, extra);
      return d;
    }

    function poseStance(k) {
      const a = k.armDown === undefined ? 1 : k.armDown;
      const br = Math.sin(st.t * 1.65 + pers.idlePh);
      const sh = Math.sin(st.t * 0.45 + pers.idlePh * 1.7);
      const sw2 = Math.sin(st.t * 0.31 + pers.idlePh * 2.3);
      aim('LeftArm', lerp(RD.armL.x, 0.17 + 0.02 * sw2, a), -0.98, lerp(RD.armL.z, 0.03, a));
      aim('RightArm', lerp(RD.armR.x, -0.17 - 0.02 * sw2, a), -0.98, lerp(RD.armR.z, 0.03, a));
      aim('LeftForeArm', 0.11 + 0.02 * sh, -0.96, 0.22 + 0.02 * br);
      aim('RightForeArm', -0.11 - 0.02 * sh, -0.96, 0.22 + 0.02 * br);
      st.bob = 0.009 * br; st.offX = 0.014 * sh; st.lean = 0.04 + 0.015 * br + pers.posture;
      aim('LeftUpLeg', RD.thighL.x + 0.02, -0.99, RD.thighL.z + 0.02);
      aim('RightUpLeg', RD.thighR.x - 0.02, -0.99, RD.thighR.z - 0.02);
      aim('LeftLeg', RD.shinL.x + 0.02, -0.99, RD.shinL.z - 0.03);
      aim('RightLeg', RD.shinR.x - 0.02, -0.99, RD.shinR.z - 0.03);
    }

    function poseGait(k) {
      const sp = k.speed, amp = Math.min(1, sp / 8.0);
      const sprint = sp > 6.8 ? clamp01((sp - 6.8) / 2.6) : 0;
      const thighSwing = lerp(0.28, 0.78, amp);
      const stepLen = 2 * (0.94 * hs) * Math.sin(thighSwing) * pers.leg;
      const cycleLen = Math.max(0.72, 2.2 * stepLen);
      st.phase += k.dt * (sp / cycleLen) * pers.cad;
      const ph = st.phase * Math.PI * 2;
      const sw = Math.sin(ph), sw2 = Math.sin(ph + Math.PI);
      const legAmp = lerp(0.28, 0.78, amp) * pers.leg;
      const kneeAmp = lerp(0.22, 1.05, amp);
      const armAmp = lerp(0.20, 0.74, amp) * pers.arm;

      const thighL = sw * legAmp, thighR = sw2 * legAmp;
      const kneeL = Math.max(0, -sw) * kneeAmp + 0.08, kneeR = Math.max(0, -sw2) * kneeAmp + 0.08;
      const tl = limb('L', RD.thighL, thighL, 0.01); aim('LeftUpLeg', tl.x, tl.y, tl.z);
      const tr = limb('R', RD.thighR, thighR, -0.01); aim('RightUpLeg', tr.x, tr.y, tr.z);
      const sl = limb('L', RD.shinL, thighL - kneeL, 0.01); aim('LeftLeg', sl.x, sl.y, sl.z);
      const sr = limb('R', RD.shinR, thighR - kneeR, -0.01); aim('RightLeg', sr.x, sr.y, sr.z);

      const ftL = limb('L', RD.footL, -sw * lerp(0.14, 0.42, amp), 0.01);
      const ftR = limb('R', RD.footR, -sw2 * lerp(0.14, 0.42, amp), -0.01);
      aim('LeftFoot', ftL.x, ftL.y, ftL.z);
      aim('RightFoot', ftR.x, ftR.y, ftR.z);
      const toL = limb('L', RD.toeL, -sw * lerp(0.18, 0.55, amp), 0.01);
      const toR = limb('R', RD.toeR, -sw2 * lerp(0.18, 0.55, amp), -0.01);
      aim('LeftToeBase', toL.x, toL.y, toL.z);
      aim('RightToeBase', toR.x, toR.y, toR.z);

      const elbow = lerp(0.28, 1.18, amp);
      const al = limb('L', new T.Vector3(0.08, -0.99, 0.02), sw2 * armAmp * (1 + pers.asym), 0.03);
      const ar = limb('R', new T.Vector3(-0.08, -0.99, 0.02), sw * armAmp * (1 - pers.asym), -0.03);
      aim('LeftArm', al.x, al.y, al.z);
      aim('RightArm', ar.x, ar.y, ar.z);
      const fl = limb('L', new T.Vector3(0.05, -0.97, 0.24), sw2 * armAmp + elbow, 0.01);
      const fr = limb('R', new T.Vector3(-0.05, -0.97, 0.24), sw * armAmp + elbow, -0.01);
      aim('LeftForeArm', fl.x, fl.y, fl.z);
      aim('RightForeArm', fr.x, fr.y, fr.z);

      st.lean = (lerp(0.05, 0.18, amp) + sprint * 0.07) * pers.lean + pers.posture;
      st.bob = Math.abs(Math.sin(ph)) * lerp(0.005, 0.020, amp) * pers.bob;
      spin('Spine01', 1, 0, 0, st.lean * 0.5);
      spin('Spine02', 1, 0, 0, st.lean * 0.5);
      spin('Spine', 0, 1, 0, -sw * 0.06 * amp);
      spin('Head', 1, 0, 0, -st.lean * 0.85);
    }

    function poseKick(k) {
      const t = clamp01(k.t);
      const back = Math.sin(Math.min(1, t / 0.42) * Math.PI / 2);
      const thru = t > 0.42 ? smooth((t - 0.42) / 0.58) : 0;
      const thigh = -0.52 + back * 0.60 + thru * 0.95;
      const knee = 1.22 - back * 0.55 - thru * 1.02;
      const side = k.side || 'R';
      const S = side === 'R' ? 'Right' : 'Left', oS = side === 'R' ? 'Left' : 'Right';
      const rd = side === 'R' ? RD.thighR : RD.thighL, rs = side === 'R' ? RD.shinR : RD.shinL;
      const sgn = side === 'R' ? -1 : 1;
      const d1 = limb(S, rd, thigh, sgn * 0.06); aim(S + 'UpLeg', d1.x, d1.y, d1.z);
      const d2 = limb(S, rs, thigh - knee, sgn * 0.06); aim(S + 'Leg', d2.x, d2.y, d2.z);
      const op = side === 'R' ? RD.thighL : RD.thighR;
      const p1 = limb(oS, op, -0.12 + thru * 0.12, -sgn * 0.06); aim(oS + 'UpLeg', p1.x, p1.y, p1.z);
      const p2 = limb(oS, side === 'R' ? RD.shinL : RD.shinR, -0.30, -sgn * 0.06); aim(oS + 'Leg', p2.x, p2.y, p2.z);
      const footBend = -0.30 + thru * 0.90;
      const fk = limb(S, side === 'R' ? RD.footR : RD.footL, footBend, sgn * 0.05);
      aim(S + 'Foot', fk.x, fk.y, fk.z);
      const bal = 0.50 + back * 0.35;
      aim('LeftArm', 0.65 * bal + 0.12, -0.50, -0.32 * bal);
      aim('RightArm', -0.65 * bal - 0.12, -0.50, 0.32 * bal);
      aim('LeftForeArm', 0.48, -0.40, 0.58);
      aim('RightForeArm', -0.48, -0.40, 0.58);
      spin('Spine', 0, 1, 0, sgn * (0.24 + back * 0.26));
      spin('Spine01', 1, 0, 0, 0.12 + thru * 0.08);
      st.lean = 0.14; st.bob = -0.025;
    }

    function posePass(k) {
      const t = clamp01(k.t || 0);
      const back = Math.sin(Math.min(1, t / 0.38) * Math.PI / 2);
      const thru = t > 0.38 ? smooth((t - 0.38) / 0.62) : 0;
      const thigh = -0.26 + back * 0.32 + thru * 0.60;
      const knee = 0.72 - back * 0.30 - thru * 0.55;
      const side = k.side || 'R';
      const S = side === 'R' ? 'Right' : 'Left', oS = side === 'R' ? 'Left' : 'Right';
      const sgn = side === 'R' ? -1 : 1;
      const d1 = limb(S, side === 'R' ? RD.thighR : RD.thighL, thigh, sgn * 0.24); aim(S + 'UpLeg', d1.x, d1.y, d1.z);
      const d2 = limb(S, side === 'R' ? RD.shinR : RD.shinL, thigh - knee, sgn * 0.24); aim(S + 'Leg', d2.x, d2.y, d2.z);
      const p1 = limb(oS, side === 'R' ? RD.thighL : RD.thighR, -0.08, -sgn * 0.05); aim(oS + 'UpLeg', p1.x, p1.y, p1.z);
      const p2 = limb(oS, side === 'R' ? RD.shinL : RD.shinR, -0.25, -sgn * 0.05); aim(oS + 'Leg', p2.x, p2.y, p2.z);
      const fp = limb(S, side === 'R' ? RD.footR : RD.footL, 0.18 + thru * 0.45, sgn * 0.14);
      aim(S + 'Foot', fp.x, fp.y, fp.z);
      aim('LeftArm', 0.45, -0.72, 0.25);
      aim('RightArm', -0.45, -0.72, 0.25);
      aim('LeftForeArm', 0.32, -0.58, 0.55);
      aim('RightForeArm', -0.32, -0.58, 0.55);
      spin('Spine', 0, 1, 0, sgn * 0.20);
      spin('Spine01', 1, 0, 0, 0.10);
      st.lean = 0.12; st.bob = -0.015;
    }

    // Authentic low turf Sliding Tackle pose: hips drop to turf, lead leg shoots out straight, trailing leg tucked!
    function poseSlide(k) {
      const t = clamp01(k.t || 0);
      const u = smooth(Math.min(1, t / 0.25));
      const rec = t > 0.78 ? smooth((t - 0.78) / 0.22) : 0;
      const amt = u * (1 - rec * 0.65);
      st.tilt = 0.48 * amt;
      st.lean = -0.72 * amt;
      st.bob = -0.62 * amt;
      const l1 = limb('L', RD.thighL, 1.38 * amt, 0.08); aim('LeftUpLeg', l1.x, l1.y, l1.z);
      const l2 = limb('L', RD.shinL, 1.35 * amt, 0.08); aim('LeftLeg', l2.x, l2.y, l2.z);
      const r1 = limb('R', RD.thighR, 0.65 * amt, -0.28); aim('RightUpLeg', r1.x, r1.y, r1.z);
      const r2 = limb('R', RD.shinR, -0.55 * amt, -0.28); aim('RightLeg', r2.x, r2.y, r2.z);
      aim('LeftArm', 0.78, -0.35, -0.35);
      aim('RightArm', -0.75, -0.55, 0.15);
      aim('LeftForeArm', 0.65, -0.20, 0.20);
      aim('RightForeArm', -0.65, -0.75, 0.20);
      spin('Head', 1, 0, 0, 0.55 * amt);
    }

    function poseTackle(k) {
      const t = clamp01(k.t || 0);
      const ext = Math.sin(t * Math.PI);
      const l1 = limb('L', RD.thighL, 0.92 * ext, 0.12); aim('LeftUpLeg', l1.x, l1.y, l1.z);
      const l2 = limb('L', RD.shinL, 0.92 * ext - 0.22, 0.12); aim('LeftLeg', l2.x, l2.y, l2.z);
      const r1 = limb('R', RD.thighR, -0.38 - 0.25 * ext, -0.10); aim('RightUpLeg', r1.x, r1.y, r1.z);
      const r2 = limb('R', RD.shinR, -0.38 - 1.15 * ext, -0.10); aim('RightLeg', r2.x, r2.y, r2.z);
      aim('LeftArm', 0.75, -0.52, -0.20);
      aim('RightArm', -0.58, -0.60, 0.30);
      aim('LeftForeArm', 0.55, -0.42, 0.38);
      aim('RightForeArm', -0.42, -0.52, 0.52);
      spin('Spine01', 1, 0, 0, 0.32 * ext + 0.10);
      spin('Spine', 0, 1, 0, -0.25 * ext);
      st.lean = 0.28; st.bob = -0.12 * ext;
    }

    function poseDive(k) {
      const t = clamp01(k.t || 0);
      const u = smooth(Math.min(1, t / 0.72));
      const dir = k.dir || 1;
      const high = k.high === undefined ? 0.55 : k.high;
      st.tilt = dir * (0.12 + 0.95 * u);
      const reachY = lerp(0.55, 1.32, high);
      aim('LeftArm', 0.88 * dir, reachY, 0.28);
      aim('RightArm', 0.88 * dir, reachY - 0.10, 0.28);
      aim('LeftForeArm', 0.95 * dir, reachY + 0.28, 0.20);
      aim('RightForeArm', 0.95 * dir, reachY + 0.18, 0.20);
      const l1 = limb('L', RD.thighL, -0.12 - 0.22 * u, 0.22 * dir); aim('LeftUpLeg', l1.x, l1.y, l1.z);
      const r1 = limb('R', RD.thighR, -0.05 - 0.36 * u, 0.22 * dir); aim('RightUpLeg', r1.x, r1.y, r1.z);
      const l2 = limb('L', RD.shinL, -0.12 - 0.65 * u, 0.22 * dir); aim('LeftLeg', l2.x, l2.y, l2.z);
      const r2 = limb('R', RD.shinR, -0.05 - 0.95 * u, 0.22 * dir); aim('RightLeg', r2.x, r2.y, r2.z);
      st.offX = dir * 0.88 * u;
      st.bob = 0.38 * Math.sin(Math.min(1, t / 0.88) * Math.PI) - 0.32 * smooth(Math.max(0, (t - 0.55) / 0.45));
      st.lean = 0.05;
    }

    function poseKeeperHold() {
      aim('LeftArm', 0.45, -0.28, 0.44);
      aim('RightArm', -0.45, -0.28, 0.44);
      aim('LeftForeArm', 0.28, 0.12, 0.95);
      aim('RightForeArm', -0.28, 0.12, 0.95);
      const l1 = limb('L', RD.thighL, 0.06, 0.07); aim('LeftUpLeg', l1.x, l1.y, l1.z);
      const r1 = limb('R', RD.thighR, 0.02, -0.07); aim('RightUpLeg', r1.x, r1.y, r1.z);
      const l2 = limb('L', RD.shinL, -0.14, 0.07); aim('LeftLeg', l2.x, l2.y, l2.z);
      const r2 = limb('R', RD.shinR, -0.18, -0.07); aim('RightLeg', r2.x, r2.y, r2.z);
      spin('Spine01', 1, 0, 0, 0.12);
      st.lean = 0.10; st.bob = -0.03;
    }

    function poseThrow(k) {
      const t = clamp01(k.t || 0);
      const up = Math.sin(Math.min(1, t / 0.48) * Math.PI / 2);
      const fwd = t > 0.48 ? smooth((t - 0.48) / 0.52) : 0;
      aim('LeftArm', 0.42, 0.60 + 0.4 * up - 0.65 * fwd, -0.55 + 1.15 * fwd);
      aim('RightArm', -0.42, 0.60 + 0.4 * up - 0.65 * fwd, -0.55 + 1.15 * fwd);
      aim('LeftForeArm', 0.28, 0.88 - 0.55 * fwd, -0.30 + 0.95 * fwd);
      aim('RightForeArm', -0.28, 0.88 - 0.55 * fwd, -0.30 + 0.95 * fwd);
      const l1 = limb('L', RD.thighL, -0.10 - 0.25 * fwd, 0.06); aim('LeftUpLeg', l1.x, l1.y, l1.z);
      const r1 = limb('R', RD.thighR, 0.18 * fwd, -0.06); aim('RightUpLeg', r1.x, r1.y, r1.z);
      const l2 = limb('L', RD.shinL, -0.28 - 0.25 * fwd, 0.06); aim('LeftLeg', l2.x, l2.y, l2.z);
      const r2 = limb('R', RD.shinR, -0.18, -0.06); aim('RightLeg', r2.x, r2.y, r2.z);
      spin('Spine01', 1, 0, 0, -0.16 * up + 0.36 * fwd);
      st.lean = 0.05; st.bob = 0.0;
    }

    function poseCelebrate(k) {
      const t = clamp01(k.t || 0);
      const up = smooth(Math.min(1, t / 0.35));
      const pump = Math.sin(st.t * 10.5 + pers.phase) * 0.18;
      aim('LeftArm', 0.38, 0.88 + pump, 0.25);
      aim('RightArm', -0.38, 0.88 - pump, 0.25);
      aim('LeftForeArm', 0.22, 0.98, 0.08);
      aim('RightForeArm', -0.22, 0.98, 0.08);
      const l1 = limb('L', RD.thighL, 0.22 * Math.sin(st.t * 9), 0.06); aim('LeftUpLeg', l1.x, l1.y, l1.z);
      const r1 = limb('R', RD.thighR, -0.22 * Math.sin(st.t * 9), -0.06); aim('RightUpLeg', r1.x, r1.y, r1.z);
      const l2 = limb('L', RD.shinL, -0.32, 0.06); aim('LeftLeg', l2.x, l2.y, l2.z);
      const r2 = limb('R', RD.shinR, -0.32, -0.06); aim('RightLeg', r2.x, r2.y, r2.z);
      spin('Head', 1, 0, 0, -0.28 * up);
      spin('Spine01', 1, 0, 0, -0.12 * up);
      st.lean = -0.04; st.bob = Math.abs(Math.sin(st.t * 9.5)) * 0.09;
    }

    function poseHeader(k) {
      const t = clamp01(k.t || 0);
      const jump = Math.sin(Math.min(1, t / 0.65) * Math.PI);
      const nod = t > 0.38 ? smooth((t - 0.38) / 0.45) : 0;
      aim('LeftArm', 0.62, -0.25, -0.45);
      aim('RightArm', -0.62, -0.25, -0.45);
      aim('LeftForeArm', 0.48, -0.05, -0.50);
      aim('RightForeArm', -0.48, -0.05, -0.50);
      const l1 = limb('L', RD.thighL, 0.38 * jump, 0.06); aim('LeftUpLeg', l1.x, l1.y, l1.z);
      const r1 = limb('R', RD.thighR, 0.22 * jump, -0.06); aim('RightUpLeg', r1.x, r1.y, r1.z);
      const l2 = limb('L', RD.shinL, 0.38 * jump - 0.95 * jump, 0.06); aim('LeftLeg', l2.x, l2.y, l2.z);
      const r2 = limb('R', RD.shinR, 0.22 * jump - 0.78 * jump, -0.06); aim('RightLeg', r2.x, r2.y, r2.z);
      spin('Spine01', 1, 0, 0, -0.24 + 0.62 * nod);
      spin('neck', 1, 0, 0, 0.34 * nod);
      st.lean = -0.05; st.bob = 0.22 * jump;
    }

    function poseReceive(k) {
      const t = clamp01(k.t || 0);
      const high = k.high ? 1 : 0;
      const cush = Math.sin(t * Math.PI);
      if (high) {
        aim('LeftArm', 0.62, -0.28, -0.32);
        aim('RightArm', -0.62, -0.28, -0.32);
        aim('LeftForeArm', 0.50, -0.12, -0.45);
        aim('RightForeArm', -0.50, -0.12, -0.45);
        spin('Spine01', 1, 0, 0, -0.22 * cush);
      } else {
        aim('LeftArm', 0.50, -0.60, 0.25);
        aim('RightArm', -0.50, -0.60, 0.25);
        aim('LeftForeArm', 0.40, -0.45, 0.50);
        aim('RightForeArm', -0.40, -0.45, 0.50);
        const l1 = limb('L', RD.thighL, 0.38 * cush, 0.06); aim('LeftUpLeg', l1.x, l1.y, l1.z);
        const l2 = limb('L', RD.shinL, 0.38 * cush - 0.58 * cush, 0.06); aim('LeftLeg', l2.x, l2.y, l2.z);
        spin('Spine01', 1, 0, 0, 0.18 * cush);
      }
      const r1 = limb('R', RD.thighR, -0.05, -0.05); aim('RightUpLeg', r1.x, r1.y, r1.z);
      const r2 = limb('R', RD.shinR, -0.25, -0.05); aim('RightLeg', r2.x, r2.y, r2.z);
      st.lean = 0.10 + 0.10 * cush; st.bob = -0.03 * cush;
    }

    function poseContain() {
      const t = st.t;
      aim('LeftArm', 0.70, -0.50, 0.10);
      aim('RightArm', -0.70, -0.50, 0.10);
      aim('LeftForeArm', 0.62, -0.35, 0.35);
      aim('RightForeArm', -0.62, -0.35, 0.35);
      const l1 = limb('L', RD.thighL, 0.22, 0.18); aim('LeftUpLeg', l1.x, l1.y, l1.z);
      const r1 = limb('R', RD.thighR, -0.16, -0.18); aim('RightUpLeg', r1.x, r1.y, r1.z);
      const l2 = limb('L', RD.shinL, -0.26, 0.18); aim('LeftLeg', l2.x, l2.y, l2.z);
      const r2 = limb('R', RD.shinR, -0.60, -0.18); aim('RightLeg', r2.x, r2.y, r2.z);
      spin('Spine01', 1, 0, 0, 0.22);
      spin('Spine', 0, 1, 0, 0.25 * Math.sin(t * 2.2));
      st.lean = 0.20; st.bob = -0.07;
    }

    function poseFall(k) {
      const dir = k.dir || 1;
      const t = clamp01(k.t == null ? 0.5 : k.t);
      const getUp = t > 0.75 ? smooth((t - 0.75) / 0.25) : 0;
      const u = 1 - getUp * 0.75;
      st.tilt = dir * 1.32 * u;
      aim('LeftArm', 0.85, -0.20, -0.30);
      aim('RightArm', -0.85, -0.20, -0.30);
      aim('LeftForeArm', 0.80, -0.05, 0.20);
      aim('RightForeArm', -0.80, -0.05, 0.20);
      const l1 = limb('L', RD.thighL, 0.55 * u, 0.15); aim('LeftUpLeg', l1.x, l1.y, l1.z);
      const r1 = limb('R', RD.thighR, 0.35 * u, -0.15); aim('RightUpLeg', r1.x, r1.y, r1.z);
      const l2 = limb('L', RD.shinL, -0.25 * u, 0.15); aim('LeftLeg', l2.x, l2.y, l2.z);
      const r2 = limb('R', RD.shinR, -0.25 * u, -0.15); aim('RightLeg', r2.x, r2.y, r2.z);
      spin('Head', 1, 0, 0, 0.22 * u);
      st.lean = 0.1 * getUp; st.bob = -0.64 * u;
    }

    function poseChip(k) {
      const t = clamp01(k.t);
      const back = Math.sin(Math.min(1, t / 0.42) * Math.PI / 2);
      const thru = t > 0.42 ? smooth((t - 0.42) / 0.58) : 0;
      const side = k.side || 'R';
      const S = side === 'R' ? 'Right' : 'Left', oS = side === 'R' ? 'Left' : 'Right';
      const sgn = side === 'R' ? -1 : 1;
      const d1 = limb(S, side === 'R' ? RD.thighR : RD.thighL, -0.18 + back * 0.38 + thru * 0.62, sgn * 0.06);
      aim(S + 'UpLeg', d1.x, d1.y, d1.z);
      const d2 = limb(S, side === 'R' ? RD.shinR : RD.shinL, 0.52 + back * 0.25 - thru * 0.95, sgn * 0.06);
      aim(S + 'Leg', d2.x, d2.y, d2.z);
      const fk = limb(S, side === 'R' ? RD.footR : RD.footL, 0.55 + thru * 0.35, sgn * 0.05);
      aim(S + 'Foot', fk.x, fk.y, fk.z);
      const p1 = limb(oS, side === 'R' ? RD.thighL : RD.thighR, -0.06, -sgn * 0.05); aim(oS + 'UpLeg', p1.x, p1.y, p1.z);
      const p2 = limb(oS, side === 'R' ? RD.shinL : RD.shinR, -0.24, -sgn * 0.05); aim(oS + 'Leg', p2.x, p2.y, p2.z);
      aim('LeftArm', 0.58, -0.58, -0.32);
      aim('RightArm', -0.58, -0.58, -0.32);
      aim('LeftForeArm', 0.42, -0.45, 0.25);
      aim('RightForeArm', -0.42, -0.45, 0.25);
      spin('Spine', 0, 1, 0, sgn * 0.14);
      spin('Spine01', 1, 0, 0, -0.14 - back * 0.10);
      st.lean = -0.08; st.bob = -0.01;
    }

    function poseDejected(k) {
      const t = clamp01(k.t || 0);
      const drop = smooth(Math.min(1, t * 1.6));
      aim('LeftArm', 0.42, -0.70 + 0.10 * drop, 0.18);
      aim('RightArm', -0.42, -0.70 + 0.10 * drop, 0.18);
      aim('LeftForeArm', 0.28, -0.52, 0.62);
      aim('RightForeArm', -0.28, -0.52, 0.62);
      aim('LeftUpLeg', RD.thighL.x, -0.99, RD.thighL.z);
      aim('RightUpLeg', RD.thighR.x, -0.99, RD.thighR.z);
      aim('LeftLeg', RD.shinL.x, -0.99, RD.shinL.z);
      aim('RightLeg', RD.shinR.x, -0.99, RD.shinR.z);
      spin('Spine01', 1, 0, 0, 0.24 * drop);
      spin('Spine02', 1, 0, 0, 0.18 * drop);
      spin('Head', 1, 0, 0, 0.48 * drop);
      st.lean = 0.06 + 0.12 * drop; st.bob = -0.03 * drop;
    }

    function poseJump(k) {
      const t = clamp01(k.t || 0);
      const air = Math.sin(Math.min(1, t * 1.1) * Math.PI);
      const up = Math.sin(t * Math.PI);
      aim('LeftArm', 0.45, 0.55 * up - 0.40, -0.18);
      aim('RightArm', -0.45, 0.55 * up - 0.40, -0.18);
      aim('LeftForeArm', 0.32, 0.35 * up - 0.50, 0.15);
      aim('RightForeArm', -0.32, 0.35 * up - 0.50, 0.15);
      const l1 = limb('L', RD.thighL, 0.36 * air, 0.05); aim('LeftUpLeg', l1.x, l1.y, l1.z);
      const r1 = limb('R', RD.thighR, 0.26 * air, -0.05); aim('RightUpLeg', r1.x, r1.y, r1.z);
      const l2 = limb('L', RD.shinL, -0.52 * air, 0.05); aim('LeftLeg', l2.x, l2.y, l2.z);
      const r2 = limb('R', RD.shinR, -0.46 * air, -0.05); aim('RightLeg', r2.x, r2.y, r2.z);
      st.bob = 0.18 * air; st.lean = 0.05;
    }

    function poseCardShow() {
      // Referee holding Yellow/Red card high in right hand!
      aim('RightArm', -0.18, 0.96, 0.22);
      aim('RightForeArm', -0.10, 0.98, 0.12);
      aim('LeftArm', 0.22, -0.95, 0.10);
      aim('LeftForeArm', 0.18, -0.88, 0.28);
      aim('LeftUpLeg', RD.thighL.x, -0.99, RD.thighL.z);
      aim('RightUpLeg', RD.thighR.x, -0.99, RD.thighR.z);
      aim('LeftLeg', RD.shinL.x, -0.99, RD.shinL.z);
      aim('RightLeg', RD.shinR.x, -0.99, RD.shinR.z);
      st.lean = -0.04; st.bob = 0;
    }

    const POSES = {
      stance: poseStance, fall: poseFall, keeperHold: poseKeeperHold, gait: poseGait,
      kick: poseKick, pass: posePass, tackle: poseTackle, slide: poseSlide,
      dive: poseDive, throw: poseThrow, celebrate: poseCelebrate, header: poseHeader,
      receive: poseReceive, contain: poseContain, chip: poseChip, dejected: poseDejected,
      jump: poseJump, cardShow: poseCardShow
    };

    const _leanQ = new T.Quaternion(), _tiltQ = new T.Quaternion(), _restV = new T.Vector3(), _unitQ = new T.Quaternion(), _spinQ = new T.Quaternion(), _invQ = new T.Quaternion();
    const _lookQN = new T.Quaternion(), _lookQH = new T.Quaternion();

    function apply(dt, k) {
      clearPose();
      k.dt = dt;
      st.t += dt;
      st.lean = 0; st.bob = 0; st.offX = 0; st.offZ = 0; st.tilt = 0;
      const act = k.action && POSES[k.action];
      if (act) act(k);
      else if (k.speed > 0.28) poseGait(k);
      else poseStance(k);

      _leanQ.setFromAxisAngle(AX, st.lean);
      const hasTilt = Math.abs(st.tilt) > 1e-4;
      if (hasTilt) _tiltQ.setFromAxisAngle(AZ, st.tilt);
      const bobY = st.bob;

      for (let oi = 0; oi < B.order.length; oi++) {
        const j = B.order[oi], p = B.parent[j];
        const w = W[j];
        if (p >= 0) w.copy(W[p]).multiply(B.restLocal[j]);
        else w.copy(B.restLocal[j]);
        const a = aims[j];
        if (a) {
          if (hasTilt) a.applyQuaternion(_tiltQ);
          _restV.set(0, 1, 0).applyQuaternion(B.restWorld[j]);
          _unitQ.setFromUnitVectors(_restV, a);
          w.copy(_unitQ.multiply(B.restWorld[j]));
        }
        const s = spins[j];
        if (s) w.premultiply(_spinQ.setFromAxisAngle(s[0], s[1]));
        if (j === B.bi.Spine || j === B.bi.Spine01) w.premultiply(_leanQ);
        if (hasTilt) w.premultiply(_tiltQ);
        if (p >= 0) bones[j].quaternion.copy(_invQ.copy(W[p]).invert().multiply(w));
        else bones[j].quaternion.copy(w);
      }

      const look = clamp01(Math.abs(k.look || 0) / 1.2) * (k.look < 0 ? -1 : 1) * Math.min(Math.abs(k.look || 0), 1.0);
      if (look && B.bi.Head !== undefined) {
        _lookQN.setFromAxisAngle(AY, look * 0.34);
        _lookQH.setFromAxisAngle(AY, look * 0.66);
        if (B.bi.neck !== undefined) bones[B.bi.neck].quaternion.multiply(_lookQN);
        bones[B.bi.Head].quaternion.multiply(_lookQH);
      }
      const hip = bones[B.bi.Hips];
      hip.position.set(B.restPos[B.bi.Hips].x + st.offX, B.restPos[B.bi.Hips].y + bobY, B.restPos[B.bi.Hips].z + st.offZ);
      st.speed = k.speed || 0;
    }

    return {
      group, mesh, headMesh, lodMesh, numMesh, headExtras, bones, skeleton,
      apply, setLod, POSES, height: h, build: bw, state: st, cfg, RD, aim, spin, clearPose
    };
  }

  g.WE_PLAYER_BODY = { make, parse, AX, AY, AZ };
})(typeof window !== 'undefined' ? window : globalThis);
