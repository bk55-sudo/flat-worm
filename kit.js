// Набор форм и подготовка сетки к запечённому свету. Единицы — метры.
const Kit = T3 => {
  const build = (pos, uv, idx, nor) => { const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2)); g.setIndex(idx); if (nor) g.setAttribute('normal', new T3.Float32BufferAttribute(nor, 3)); else g.computeVertexNormals(); return g; };
  // грани должны смотреть наружу: проверяем по объёму, плоские листы кладём лицом вверх
  const out_ = (g, closed) => { const P = g.attributes.position, I = g.index, c = [0, 0, 0], at = i => [P.getX(i) - c[0], P.getY(i) - c[1], P.getZ(i) - c[2]]; for (let i = 0; i < P.count; i++) { c[0] += P.getX(i) / P.count; c[1] += P.getY(i) / P.count; c[2] += P.getZ(i) / P.count; } let vol = 0, up = 0; for (let t = 0; t < I.count; t += 3) { const a = at(I.getX(t)), b = at(I.getX(t + 1)), d = at(I.getX(t + 2)); vol += a[0] * (b[1] * d[2] - b[2] * d[1]) + a[1] * (b[2] * d[0] - b[0] * d[2]) + a[2] * (b[0] * d[1] - b[1] * d[0]); up += (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]); } if (closed ? vol < 0 : up < 0) { for (let t = 0; t < I.count; t += 3) { const q = I.getX(t + 1); I.setX(t + 1, I.getX(t + 2)); I.setX(t + 2, q); } g.computeVertexNormals(); } return g; };
  // скруглённый ящик; puff — насколько грани «надуты», как у подушек
  const rb = (sx, sy, sz, r = .02, puff = 0, seg = .12, n = 2) => {
    const h = [sx / 2, sy / 2, sz / 2]; r = Math.min(r, ...h); const pf = Array.isArray(puff) ? puff : [puff, puff, puff], pos = [], uv = [], idx = [], nor = [];
    const line = a => { const I = h[a] - r, o = []; for (let k = n; k > 0; k--) o.push(-(I + r * Math.tan(k / n * Math.PI / 4))); const m = Math.max(1, Math.round(2 * I / seg)); for (let i = 0; i <= m; i++) o.push(-I + 2 * I * i / m); for (let k = 1; k <= n; k++) o.push(I + r * Math.tan(k / n * Math.PI / 4)); return o; };
    for (let a = 0; a < 3; a++) for (const s of [1, -1]) {
      const u = (a + 1) % 3, v = (a + 2) % 3, U = line(u), V = line(v), b = pos.length / 3;
      for (const x of U) for (const y of V) {
        const p = []; p[a] = s * h[a]; p[u] = x; p[v] = y; const q = p.map((c, i) => Math.max(r - h[i], Math.min(h[i] - r, c))), d = p.map((c, i) => c - q[i]), l = Math.hypot(...d) || 1, N = r ? d.map(c => c / l) : [0, 1, 2].map(i => i == a ? s : 0), o = q.map((c, i) => c + r * N[i]);
        const fu = 1 - (x / h[u]) ** 2, fv = 1 - (y / h[v]) ** 2; o[a] += s * pf[a] * fu ** .7 * fv ** .7 || 0; pos.push(...o); nor.push(...N); uv.push(...(a == 2 ? [x, y] : [y, x]));
      }
      for (let i = 0; i < U.length - 1; i++) for (let j = 0; j < V.length - 1; j++) { const A = b + i * V.length + j, B = A + V.length; s > 0 ? idx.push(A, B, B + 1, A, B + 1, A + 1) : idx.push(A, B + 1, B, A, A + 1, B + 1); }
    }
    return build(pos, uv, idx, pf.some(Boolean) ? null : nor);
  };
  // поверхность по формуле f(u,v) → [x,y,z]; su/sv — размер в метрах для текстуры; cu/cv — замкнута
  const surf = (nu, nv, f, su = 1, sv = 1, cu, cv) => {
    const pos = [], uv = [], idx = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { pos.push(...f(i / nu, j / nv)); uv.push(i / nu * su, j / nv * sv); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, b, b + 1, a, b + 1, a + 1); }
    const g = out_(build(pos, uv, idx), cu || cv), N = g.attributes.normal, mix = (a, b) => { const v = [N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)], l = Math.hypot(...v) || 1; [a, b].forEach(k => N.setXYZ(k, v[0] / l, v[1] / l, v[2] / l)); };
    if (cu) for (let j = 0; j <= nv; j++) mix(j, nu * (nv + 1) + j); if (cv) for (let i = 0; i <= nu; i++) mix(i * (nv + 1), i * (nv + 1) + nv); return g;
  };
  const tube = (pts, r, rs = 6, seg) => new T3.TubeGeometry(new T3.CatmullRomCurve3(pts.map(p => new T3.Vector3(...p))), seg || Math.max(6, pts.length * 4), r, rs);
  const lathe = (p, n = 24) => { const g = new T3.LatheGeometry(p.map(q => new T3.Vector2(...q)), n); return out_(g, 1); };

  // Режем крупные грани по сетке, чтобы свет лежал плавно, и склеиваем одинаковые вершины
  const R4 = x => Math.round(x * 1e4) / 1e4;
  const tess = (geo, mat, step, world, cuts, mask) => {
    const P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, I = geo.index, nm = new T3.Matrix3().getNormalMatrix(mat), v = new T3.Vector3(), V = [];
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(mat); const a = [R4(v.x), R4(v.y), R4(v.z)]; v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); V.push([...a, v.x, v.y, v.z, U ? U.getX(i) : 0, U ? U.getY(i) : 0]); }
    const out = [], idx = [], tab = new Map(), put = p => {
      const k = Math.round(p[0] * 2e3) * 73856093 ^ Math.round(p[1] * 2e3) * 19349663 ^ Math.round(p[2] * 2e3) * 83492791; let l = tab.get(k); if (!l) tab.set(k, l = []);
      for (const i of l) { const q = out[i]; if (Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]) + Math.abs(q[2] - p[2]) < 4e-4 && q[3] * p[3] + q[4] * p[4] + q[5] * p[5] > .98 && (world || Math.abs(q[6] - p[6]) + Math.abs(q[7] - p[7]) < 1e-3)) return i; }
      l.push(out.length); out.push(p); return out.length - 1;
    };
    const n = I ? I.count : P.count;
    for (let t = 0; t < n; t += 3) {
      if (mask && !mask[t / 3]) continue;
      let polys = [[0, 1, 2].map(k => V[I ? I.getX(t + k) : t + k])];
      for (let a = 0; a < 3; a++) {
        const c = polys[0] ? polys.flat().map(p => p[a]) : [0], lo = Math.min(...c), hi = Math.max(...c), fx = cuts ? cuts[a].filter(g => g > lo + .003 && g < hi - .003) : [], L = [...fx];
        if (hi - lo > step * 1.25) for (let g = (Math.ceil((lo + .003) / step - .137) + .137) * step; g < hi - .003; g += step) if (!fx.some(q => Math.abs(q - g) < .02)) L.push(g);
        for (const g of L) {
          const nx = []; for (const q of polys) {
            let A = [], B = []; for (let i = 0; i < q.length; i++) { const x = q[i], y = q[(i + 1) % q.length], dx = x[a] - g, dy = y[a] - g; if (dx <= 0) A.push(x); if (dx >= 0) B.push(x); if (dx * dy < 0) { const k = dx / (dx - dy), m = x.map((c, j) => c + (y[j] - c) * k); A.push(m); B.push(m); } }
            if (A.length > 2) nx.push(A); if (B.length > 2) nx.push(B);
          } polys = nx;
        }
      }
      for (const q of polys) { const k = q.map(put); for (let i = 1; i < k.length - 1; i++) if (k[0] != k[i] && k[i] != k[i + 1] && k[0] != k[i + 1]) idx.push(k[0], k[i], k[i + 1]); }
    }
    if (world) for (const p of out) { const x = Math.abs(p[3]), y = Math.abs(p[4]), z = Math.abs(p[5]); [p[6], p[7]] = y > x && y > z ? [p[0], -p[2]] : x > z ? [-p[2], p[1]] : [p[0], p[1]]; if (world == 2) [p[6], p[7]] = [p[7], p[6]]; }
    return { v: out, idx };
  };
  // подушка: два полотна, сшитых по краю; уголки торчат, у швов лёгкие складки
  const pil = (sx, sy, t, full = .42, n = 22, k = 0, pinch = .07) => { const pos = [], uv = [], idx = []; for (const s of [1, -1]) { const b = pos.length / 3; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const e = x => Math.sin(x * Math.PI / 2), u = e(i / n * 2 - 1), v = e(j / n * 2 - 1), h = Math.max(0, (1 - u * u) * (1 - v * v)), w = .010 * Math.sin((u * 5 + v * 3) * 1.7 + k) * h + .012 * Math.sin((u - v) * 7 + k * 2) * h * (1 - h), x = u * sx / 2 * (1 - pinch * (1 - v * v)), y = v * sy / 2 * (1 - pinch * (1 - u * u)); pos.push(x, y, s * (t / 2 * h ** full + w * (t / .14))); uv.push(x, y); } for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = b + i * (n + 1) + j, c = a + n + 1; s > 0 ? idx.push(a, c, c + 1, a, c + 1, a + 1) : idx.push(a, c + 1, c, a, a + 1, c + 1); } } return build(pos, uv, idx); };
  return { rb, surf, tube, lathe, tess, pil };
};
