// Сцена «Кто там?»: огромный червь за перилами террасы. Добавляется поверх готовой модели, саму модель и её свет не меняет.
window.Worm = M3 => {
  const T3 = THREE, t = M3.test(), { scene, cam, me } = t, PI = Math.PI, V = (x, y, z) => new T3.Vector3(x, y, z), TY = .62;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, small = innerWidth < 700;
  const G = new T3.Group(); G.visible = false; scene.add(G);
  const mix = (a, b, k) => a + (b - a) * k, cl = x => Math.min(1, Math.max(0, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  const U = { time: { value: 0 }, sun: { value: V(.68, .10, -.73).normalize() }, home: { value: V(12, 3, 1) }, dust: { value: 0 } };
  const GL = `uniform float time, dust; uniform vec3 sun, home;
    float h3(vec3 p){ p = fract(p*.3183099+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
    float ns(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
    float fb(vec3 p){ return ns(p)*.5+ns(p*2.1)*.27+ns(p*4.3)*.15+ns(p*8.7)*.08; }
    const vec3 HZ = vec3(.80,.40,.20);
    vec3 lit(vec3 c, vec3 n, vec3 w, float ao){ vec3 v = normalize(cameraPosition-w), sky = mix(vec3(.17,.11,.09), vec3(.42,.33,.36), n.y*.5+.5);
      float d = max(dot(n,sun),0.), wrap = max((dot(n,sun)+.5)/1.5,0.), rim = pow(1.-max(dot(n,v),0.),3.)*max(dot(-v,sun)+.35,0.); vec3 q = home-w; float hl = max(dot(n,normalize(q)),0.)*260./(260.+dot(q,q));
      return c*(sky*ao+vec3(1.9,.86,.34)*(d*.75+wrap*.28)*mix(.5,1.,ao)+vec3(1.25,.85,.55)*hl*.62*ao)+vec3(1.,.50,.20)*rim*.55*ao; }
    vec3 far(vec3 c, vec3 w){ float d = distance(cameraPosition,w), k = 1.-exp(-d/210.); k = max(k, dust*.75*smoothstep(9.,-14.,w.y+fb(w*.13+vec3(time*.2,0.,0.))*9.-4.)*smoothstep(14.,30.,d)); return mix(c, HZ*.62, k); }`;
  const mat = (vs, fs, x = {}) => new T3.ShaderMaterial({ uniforms: { ...U, ...(x.u || {}) }, vertexShader: vs, fragmentShader: GL + fs.replace('OUT', 'gl_FragColor = linearToOutputTexel(gl_FragColor);'), toneMapped: false, ...(x.o || {}) });

  // ---------- тело ----------
  const curve = new T3.CatmullRomCurve3([[46, -110, -68], [46, -64, -67], [45, -24, -62], [41.5, 5, -54], [35, 18.5, -44], [28.5, 17.5, -34], [22.6, 10.6, -25.5]].map(p => V(...p)), false, 'centripetal'); curve.arcLengthDivisions = 400;
  const L = curve.getLength(), R0 = 5.1, N = small ? 150 : 210, M = small ? 36 : 56, LEN = 104, side = V(.8, 0, -.6).cross(V(0, 1, 0)).normalize();
  const pos = new Float32Array((N + 1) * (M + 1) * 3), nor = new Float32Array(pos.length), uv = new Float32Array((N + 1) * (M + 1) * 2), idx = [];
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const k = i * (M + 1) + j; uv[k * 2] = LEN * i / N; uv[k * 2 + 1] = j / M; if (i < N && j < M) idx.push(k, k + 1, k + M + 1, k + 1, k + M + 2, k + M + 1); }
  const geo = new T3.BufferGeometry(); geo.setAttribute('position', new T3.BufferAttribute(pos, 3)); geo.setAttribute('normal', new T3.BufferAttribute(nor, 3)); geo.setAttribute('uv', new T3.BufferAttribute(uv, 2)); geo.setIndex(idx);
  const PER = 2.7, skin = mat('varying vec3 w, n; varying vec2 q; void main(){ q = uv; n = normal; w = position; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }', `varying vec3 w, n; varying vec2 q;
    void main(){ float a = q.y*6.28318, s = q.x/${PER}; vec3 c3 = vec3(cos(a)*3.2, sin(a)*3.2, q.x*.55);
      float wob = (ns(c3*.9)-.5)*.30, f = fract(s+wob), g = smoothstep(.0,.16,f)*smoothstep(1.,.80,f), fold = .5+.5*sin((q.x+wob*3.)*9.2), pl = abs(fract(q.y*14.+floor(s+wob)*.5+(ns(c3*1.7)-.5)*.35)-.5)*2., crack = smoothstep(.0,.13,pl), r = fb(c3*1.6), r2 = fb(c3*6.);
      vec3 N0 = normalize(n), t1 = normalize(cross(N0, vec3(.31,.9,.29))), t2 = cross(N0,t1); float e = .05; vec3 nn = normalize(N0 + t1*(fb(c3*5.+vec3(e*9.,0.,0.))-r2)*1.5 + t2*(fb(c3*5.+vec3(0.,e*9.,0.))-r2)*1.5);
      vec3 c = mix(vec3(.19,.105,.06), vec3(.47,.30,.18), smoothstep(.25,.75,r)); c = mix(c, vec3(.62,.44,.28), smoothstep(.40,.85,r2)*.22); c *= mix(.42,1.,g)*mix(.62,1.,crack)*(.88+.12*fold);
      c = mix(c, vec3(.74,.52,.33), smoothstep(.35,.95,N0.y+(r2-.5)*.3)*.42*g);
      c = lit(c, nn, w, mix(.35,1.,g)*mix(.75,1.,crack)); gl_FragColor = vec4(far(c, w), 1.); OUT }`);
  const body = new T3.Mesh(geo, skin); body.frustumCulled = false; G.add(body);

  // ---------- пасть: воронка внутри и три ряда зубов ----------
  const head = new T3.Group(), P = [], D = 9; head.matrixAutoUpdate = false; G.add(head);
  for (let i = 0; i <= 22; i++) { const k = i / 22; P.push(new T3.Vector2(R0 * (k < .06 ? mix(1.0, .93, k / .06) : .93 * (1 - .80 * ((k - .06) / .94) ** 1.5)), -D * k + (k < .06 ? .25 * Math.sin(k / .06 * PI) : 0))); }
  P.push(new T3.Vector2(0, -D));
  const maw = mat('varying vec3 w, n, l; void main(){ l = position; vec4 p = modelMatrix*vec4(position,1.); w = p.xyz; n = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*p; }', `varying vec3 w, n, l;
    void main(){ float k = clamp(-l.y/${D.toFixed(1)},0.,1.), a = atan(l.z,l.x), rg = .5+.5*sin(l.y*7.+ns(vec3(cos(a)*3.,sin(a)*3.,l.y))*3.), r = fb(vec3(cos(a)*4.,sin(a)*4.,l.y*1.4)); vec3 N0 = normalize(n)*(gl_FrontFacing?1.:-1.);
      vec3 c = mix(vec3(.58,.24,.16), vec3(.24,.05,.045), smoothstep(0.,.45,k))*(.65+.35*rg)*(.7+.6*r); c = lit(c, N0, w, mix(.9,.02,smoothstep(.0,.5,k))); c *= mix(1.,.12,smoothstep(.05,.7,k)); c += vec3(1.,.28,.05)*pow(k,3.)*.05*(.8+.2*sin(time*2.));
      gl_FragColor = vec4(mix(c, far(c, w), .35), 1.); OUT }`, { o: { side: T3.DoubleSide } });
  head.add(new T3.Mesh(new T3.LatheGeometry(P, 64), maw));
  const tooth = new T3.ConeGeometry(.16, 1, 7, 5); { const a = tooth.attributes.position; tooth.translate(0, .5, 0); for (let i = 0; i < a.count; i++) a.setX(i, a.getX(i) + a.getY(i) ** 2 * .28); tooth.computeVertexNormals(); }
  const bone = mat('attribute vec3 position2; varying vec3 w, n; varying float k; void main(){ k = position.y; mat4 m = modelMatrix*instanceMatrix; vec4 p = m*vec4(position,1.); w = p.xyz; n = normalize(mat3(m)*normal); gl_Position = projectionMatrix*viewMatrix*p; }'.replace('attribute vec3 position2; ', ''), 'varying vec3 w, n; varying float k; void main(){ vec3 c = mix(vec3(.42,.25,.14), vec3(.95,.84,.66), smoothstep(0.,.7,k)); c = lit(c, normalize(n), w, mix(.45,1.,k)); gl_FragColor = vec4(far(c, w), 1.); OUT }');
  const rows = [[34, .4, .93, 1.9, 1], [30, 1.7, .90, 1.7, .9], [24, 3.2, .80, 1.5, .8]], cnt = rows.reduce((a, r) => a + r[0], 0), teeth = new T3.InstancedMesh(tooth, bone, cnt); teeth.frustumCulled = false; { let n = 0; const o = new T3.Object3D(); rows.forEach(([c, dp, rr, h, sc], ri) => { for (let i = 0; i < c; i++) { const a = (i + ri * .5) / c * 2 * PI, x = Math.cos(a), z = Math.sin(a), j = .8 + .4 * Math.abs(Math.sin(i * 12.9 + ri)); o.position.set(x * R0 * rr, -dp, z * R0 * rr); const y = V(-x * .82, .57, -z * .82).normalize(), bx = V(0, 1, 0).addScaledVector(y, -y.y).normalize(); o.quaternion.setFromRotationMatrix(new T3.Matrix4().makeBasis(bx, y, bx.clone().cross(y))); o.scale.set(sc * 1.25, h * j, sc * 1.25); o.updateMatrix(); teeth.setMatrixAt(n++, o.matrix); } }); } head.add(teeth);
  // гирлянда: зацепилась за шею, пока вылезал
  const GN = 26, wire = new T3.BufferGeometry(); wire.setAttribute('position', new T3.BufferAttribute(new Float32Array(GN * 8 * 3), 3)); const wl = new T3.Line(wire, new T3.LineBasicMaterial({ color: 0x0c0a09, toneMapped: false })); wl.frustumCulled = false; G.add(wl);
  const bulbs = new T3.InstancedMesh(new T3.SphereGeometry(.17, 12, 10), new T3.MeshBasicMaterial({ color: new T3.Color(3.2, 2.1, 1.05), toneMapped: false }), GN); bulbs.frustumCulled = false; G.add(bulbs);

  // ---------- дымка, пыль, песок ----------
  const haze = new T3.Mesh(new T3.SphereGeometry(320, 40, 24), mat('varying vec3 w; void main(){ w = position; gl_Position = projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); }', 'varying vec3 w; void main(){ vec3 d = normalize(w); float n = fb(d*7.+vec3(time*.03,0.,time*.02)), k = dust*(.50*smoothstep(.20,-.06,d.y+(n-.5)*.16)+.10); gl_FragColor = vec4(HZ*mix(.55,.95,max(dot(d,sun),0.)), k); OUT }', { o: { side: T3.BackSide, transparent: true, depthWrite: false } })); haze.frustumCulled = false; haze.renderOrder = -2; G.add(haze);
  let sd = 5; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647;
  const pts = (n, f, vs, fs) => { const g = new T3.BufferGeometry(), p = new Float32Array(n * 3), r = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p.set(f(i), i * 3); r.set([rnd(), rnd(), rnd()], i * 3); } g.setAttribute('position', new T3.BufferAttribute(p, 3)); g.setAttribute('r', new T3.BufferAttribute(r, 3)); const m = new T3.Points(g, mat('attribute vec3 r; varying float o; uniform float time, dust, ph, rise; ' + vs, 'varying float o; ' + fs, { u: pu, o: { transparent: true, depthWrite: false } })); m.frustumCulled = false; G.add(m); return m; };
  const pu = { ph: { value: 700 }, rise: { value: 0 } }, puffF = 'void main(){ vec2 p = gl_PointCoord-.5; float d = length(p)*2., n = fb(vec3(p*4., o*7.)); gl_FragColor = vec4(HZ*(.42+.38*n), smoothstep(1.,.1,d+(n-.5)*.7)*o); OUT }';
  // клубы у земли, где он вылез
  pts(small ? 34 : 60, i => { const a = i * 2.4, q = 4 + rnd() * 9; return [43 + Math.cos(a) * q, 0, -56 + Math.sin(a) * q]; }, 'void main(){ float k = fract(r.x+time*(.035+.03*r.y)); vec3 p = position+vec3((r.z-.5)*18.*k-6.*k, mix(-20., 13.+9.*r.y, sqrt(k)), 6.*k); o = rise*.62*sin(k*3.1416); vec4 m = viewMatrix*vec4(p,1.); gl_Position = projectionMatrix*m; gl_PointSize = min(ph*(9.+11.*k)/-m.z, 420.); }', puffF);
  // песчинки у камеры
  pts(small ? 260 : 520, () => [rnd() * 16, rnd() * 7, rnd() * 16], 'void main(){ vec3 p = position+vec3(-time*(2.2+2.*r.x), sin(time*(1.+r.y)+r.z*6.)*.25-time*.25, time*(1.1+r.z)); p = mod(p-cameraPosition+vec3(8.,3.5,8.), vec3(16.,7.,16.))+cameraPosition-vec3(8.,3.5,8.); vec4 m = viewMatrix*vec4(p,1.); o = dust*.5*smoothstep(.6,2.,-m.z)*smoothstep(11.,5.,-m.z)*(p.x>10.2||p.z<-.2?1.:0.); gl_Position = projectionMatrix*m; gl_PointSize = clamp(ph*(.008+.012*r.y)/-m.z, 1., 9.); }', 'void main(){ float d = length(gl_PointCoord-.5)*2.; gl_FragColor = vec4(vec3(.92,.62,.38), smoothstep(1.,.3,d)*o); OUT }');
  // наносы на плитке: сетка с высотой, всё ниже пола скрыто самим полом
  const S = { k: { value: 0 } }, hz = (x, z) => { const e = Math.max(ss(1.5, 0, z + 1.6), ss(1.25, 0, 13.57 - x), ss(.9, 0, 4.27 - z) * .8, ss(.6, 0, x - 10.43) * .55), n = Math.sin(x * 2.3 + z * 1.1) * .5 + Math.sin(x * 1.1 - z * 2.7 + 1) * .35 + Math.sin(x * 5.1 + z * 3.9) * .15; return e * .25 + n * .05 - .055 + Math.sin((x * .6 + z) * 34 + n * 5) * .0022; };
  const sg = new T3.PlaneGeometry(3.12, 5.85, 110, 200); sg.rotateX(-PI / 2); sg.translate(12.0, 0, 1.34); { const a = sg.attributes.position; for (let i = 0; i < a.count; i++) a.setY(i, hz(a.getX(i), a.getZ(i))); sg.computeVertexNormals(); }
  const sand = new T3.Mesh(sg, mat(`uniform float k; varying vec3 w, n; varying float h; void main(){ n = normal; h = position.y; w = vec3(position.x, ${TY}+mix(-.12, position.y, k), position.z); gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }`, 'varying vec3 w, n; varying float h; void main(){ if (w.y < ' + (TY + .003) + ') discard; float g = h3(floor(w*420.)), r = fb(w*9.); vec3 c = mix(vec3(.50,.32,.19), vec3(.66,.45,.28), r)*(.86+.28*g); vec3 N0 = normalize(vec3(n.x*1.6,n.y,n.z*1.6)); float d = max(dot(N0,normalize(sun+vec3(0.,.25,0.))),0.); c *= vec3(.36,.29,.27)+vec3(.95,.55,.30)*d*.75; gl_FragColor = vec4(c, 1.); OUT }', { u: S })); G.add(sand);

  // ---------- табличка у кашпо ----------
  const cvs = document.createElement('canvas'); cvs.width = 1024; cvs.height = 640; const tx = new T3.CanvasTexture(cvs); tx.encoding = T3.sRGBEncoding; tx.anisotropy = 8;
  const paint = () => { const g = cvs.getContext('2d'); g.fillStyle = '#c99a62'; g.fillRect(0, 0, 1024, 640); for (let i = 0; i < 260; i++) { g.strokeStyle = `rgba(90,50,20,${.03 + (i * 7 % 10) / 110})`; g.lineWidth = 1 + i % 4; const y = i * 97 % 640; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(300, y + 14, 700, y - 14, 1024, y + 5); g.stroke(); } g.fillStyle = 'rgba(60,30,10,.7)'; g.fillRect(0, 210, 1024, 5); g.fillRect(0, 425, 1024, 5); g.fillStyle = '#2a1510'; g.textAlign = 'center'; g.textBaseline = 'middle'; const f = '"Geologica","Golos Text",system-ui,sans-serif'; g.font = '600 104px ' + f; g.fillText('Сосед на этаже', 512, 108); g.fillText('один', 512, 318); g.font = '600 66px ' + f; g.fillText('Про червя', 512, 488); g.fillText('не договаривались', 512, 572); tx.needsUpdate = true; };
  paint(); document.fonts && Promise.all([document.fonts.load('600 104px Geologica'), document.fonts.ready]).then(() => { paint(); kick(); }, () => { });
  const sign = new T3.Group(), wood = mat('varying vec3 w, n; varying vec2 q; void main(){ q = uv; vec4 p = modelMatrix*vec4(position,1.); w = p.xyz; n = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*p; }', 'uniform sampler2D map; uniform float tex; varying vec3 w, n; varying vec2 q; void main(){ vec3 c = tex > .5 ? texture2D(map, q).rgb : vec3(.33,.19,.09); c *= vec3(.62,.50,.44)+vec3(.35,.2,.1)*max(n.y,0.); gl_FragColor = vec4(c, 1.); OUT }', { u: { map: { value: tx }, tex: { value: 1 } } }), wood2 = wood.clone(); wood2.uniforms.tex.value = 0;
  sign.add(new T3.Mesh(new T3.BoxGeometry(.96, .6, .025), [wood2, wood2, wood2, wood2, wood, wood2])); { const p = new T3.Mesh(new T3.BoxGeometry(.05, 1.0, .03), wood2); p.position.set(0, -.44, -.03); sign.add(p); } sign.position.set(12.05, TY + .84, -.70); sign.rotation.set(-.07, -.2, -.035, 'YXZ'); G.add(sign);

  // ---------- движение ----------
  const c = V(), tg = V(), up = V(), q = V(), m4 = new T3.Matrix4(), at = (s, time, o) => { const u = cl(s / L); curve.getPointAt(u, o); const k = ss(.45, 1, u); o.addScaledVector(side, (Math.sin(time * .55 - s * .035) * 1.5 + Math.sin(time * .23) * .8) * k); o.y += Math.sin(time * .42 - s * .05) * 1.1 * k; return o; };
  const frame = (s, time) => { const e = .6; if (s + e > L) { at(L - 2 * e, time, q); at(L, time, tg); tg.sub(q).normalize(); at(L, time, c).addScaledVector(tg, s - L); } else { at(s - e, time, q); at(s + e, time, tg); tg.sub(q).normalize(); at(s, time, c); } up.copy(side).cross(tg).normalize(); };
  const S0 = 58, prof = d => { const f = ((d / PER) % 1 + 1) % 1, g = ss(0, .2, f) * ss(1, .74, f); return R0 * (1 + .09 * Math.exp(-(((d - 4) / 3.6) ** 2)) + d * .0022) * (.925 + .075 * g); };
  const pose = (g, time) => { // g: 0 — под землёй, 1 — навис над террасой
    const hs = mix(S0, L, g), open = .80 + .13 * Math.sin(time * .9) + .07 * Math.sin(time * 2.3);
    for (let i = 0; i <= N; i++) { const d = LEN * i / N; frame(hs - d, time); const r = prof(d) * mix(open, 1, ss(0, 6, d)), dr = (prof(d + .1) - prof(d - .1)) / .2; const sx = V(0, 0, 0).crossVectors(tg, up); for (let j = 0; j <= M; j++) { const a = j / M * 2 * PI, x = Math.cos(a), y = Math.sin(a), k = (i * (M + 1) + j) * 3, nx = sx.x * x + up.x * y, ny = sx.y * x + up.y * y, nz = sx.z * x + up.z * y; pos[k] = c.x + nx * r; pos[k + 1] = c.y + ny * r; pos[k + 2] = c.z + nz * r; nor[k] = nx + tg.x * dr; nor[k + 1] = ny + tg.y * dr; nor[k + 2] = nz + tg.z * dr; } }
    geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true;
    frame(hs, time); const sx = V(0, 0, 0).crossVectors(tg, up), k = open * prof(0) / R0; head.matrix.makeBasis(sx.multiplyScalar(k), tg.clone(), up.clone().multiplyScalar(k)).setPosition(c); head.matrixWorldNeedsUpdate = true;
    const w = wire.attributes.position.array, gp = kk => { const a = kk * 2 * PI * 2 + .6, d = 8 + kk * 9, dip = Math.abs(Math.sin(kk * PI * 7)); frame(hs - d, time); const r = prof(d) + .18 + dip * .06, s2 = V(0, 0, 0).crossVectors(tg, up); return c.clone().addScaledVector(s2, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).addScaledVector(tg, -dip * .9); };
    for (let i = 0; i < GN * 8; i++) { const p = gp(i / (GN * 8 - 1)); w.set([p.x, p.y, p.z], i * 3); if (i % 8 == 4) { m4.makeTranslation(p.x, p.y - .15, p.z); bulbs.setMatrixAt(i / 8 | 0, m4); } } wire.attributes.position.needsUpdate = bulbs.instanceMatrix.needsUpdate = true;
  };

  const kick = () => M3.hold('z', 0), h = new T3.Vector2(); let on = false, k = 0, t0 = 0, last = 0, run = 0, look = 0, done = null;
  const stage = t.R.domElement; stage.addEventListener('pointerdown', () => look = 0); stage.addEventListener('keydown', () => look = 0);
  const tick = now => { run = requestAnimationFrame(tick); const dt = Math.min(.1, (now - last) / 1000); if (now - last < 30 && k >= 1 && on) return; last = now; if (document.hidden) return;
    k = cl(k + (on ? dt / 6.5 : -dt / 2.4)); U.time.value += dt; const g = on ? ss(.18, 1, k) : ss(.05, 1, k), sh = calm ? 0 : on ? ss(0, .12, k) * ss(1, .72, k) : ss(1, .8, k) * k;
    U.dust.value = ss(0, .45, k); S.k.value = ss(.1, .8, k); pu.rise.value = ss(.05, .3, k) * mix(1, .45, ss(.75, 1, k)); t.R.getDrawingBufferSize(h); pu.ph.value = h.y / 2 / Math.tan(cam.fov * PI / 360);
    pose(g, calm ? 2 : U.time.value); const a = sh * .022, T0 = U.time.value * 38; scene.position.set(Math.sin(T0) * a, Math.sin(T0 * 1.31 + 1) * a, Math.sin(T0 * .83 + 2) * a);
    if (look > 0) { look -= dt; const e = Math.min(1, dt * 1.6); me.yaw += Math.atan2(Math.sin(AIM[0] - me.yaw), Math.cos(AIM[0] - me.yaw)) * e; me.pitch += (AIM[1] - me.pitch) * e; }
    kick(); if (k >= 1 && done) { done(); done = null; } if (calm && k >= 1 && on) { cancelAnimationFrame(run); run = 0; } if (!on && k <= 0) { cancelAnimationFrame(run); run = 0; G.visible = false; scene.position.set(0, 0, 0); if (done) { done(); done = null; } kick(); } };
  const AIM = [-.43, .075];
  return { AIM, get on() { return on; }, set(v) { on = v; if (v) { G.visible = true; look = 5; if (calm) k = .999; } if (done) done(); const p = new Promise(ok => done = ok); if (!run) { last = performance.now(); run = requestAnimationFrame(tick); } return p; }, test: { G, U, pose, get k() { return k; }, set k(v) { k = v; }, curve, L } };
};
