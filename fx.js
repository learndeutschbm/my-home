/* Better looks for the 3D: sky, PBR surfaces, reflections, instancing, bloom, light shafts and colour grading.
   level 2 = everything, 1 = lighter, 0 = plain drawing for slow phones. */
const makeFX = (Rr, Sc, cam) => {
  const gl = Rr.getContext(), gl2 = Rr.capabilities.isWebGL2, half = gl2 && (!!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float')), lin = (c) => new THREE.Color(c).convertSRGBToLinear();
  const FX = { level: 2, max: gl2 ? 2 : 0, look: 0, sunDir: new THREE.Vector3(-12, 24, 17).normalize() };
  let sd = 11; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647;

  /* ---------- PBR surfaces: colour, bumps and shine made from the same small pictures ---------- */
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const wrap = (c, src, srgb) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (src) t.repeat.copy(src.repeat); if (srgb) t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t; };
  const fromHeight = (H, w, h, k, rough) => {
    const n = canvas(w, h), r = canvas(w, h), a = n.getContext('2d').createImageData(w, h), b = r.getContext('2d').createImageData(w, h), at = (x, y) => H[((y + h) % h) * w + (x + w) % w];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = (at(x - 1, y) - at(x + 1, y)) * k, dy = (at(x, y + 1) - at(x, y - 1)) * k, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4, v = Math.max(20, Math.min(255, (rough[0] + (1 - at(x, y)) * rough[1]) * 255)); a.data[i] = (dx / l * .5 + .5) * 255; a.data[i + 1] = (-dy / l * .5 + .5) * 255; a.data[i + 2] = (1 / l * .5 + .5) * 255; b.data[i] = 0; b.data[i + 1] = v; b.data[i + 2] = 0; a.data[i + 3] = b.data[i + 3] = 255; }
    n.getContext('2d').putImageData(a, 0, 0); r.getContext('2d').putImageData(b, 0, 0); return [n, r];
  };
  const noise = (w, h, cells, oct, sx = 1) => { const H = new Float32Array(w * h); let amp = 1, sum = 0; for (let o = 0; o < oct; o++) { const cx = Math.max(1, Math.round(cells * sx)) << o, cy = cells << o, g = new Float32Array(cx * cy).map(rnd), s = (t) => t * t * (3 - 2 * t); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x / w * cx, v = y / h * cy, i = Math.floor(u), j = Math.floor(v), a = s(u - i), b = s(v - j), q = (m, n) => g[(n % cy) * cx + m % cx]; H[y * w + x] += amp * ((q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b); } sum += amp; amp *= .5; } return H.map((v) => v / sum); };
  FX.pbr = (M) => {
    /* surfaces that already have a picture */
    const map = { stone: [5, .55, .5], rubble: [6, .5, .5], pave: [2.4, .6, .35], marble: [1, .16, .5], tile: [1, .3, .5], wt: [.7, .1, .5], slat: [3, .42, .4], slath: [3, .42, .4], pv: [.8, .12, .4], block: [3, .7, .3] };
    for (const k in map) { const m = M[k]; if (!m || !m.map) continue; const c = m.map.image, w = c.width, h = c.height, p = c.getContext('2d').getImageData(0, 0, w, h).data, H = new Float32Array(w * h); for (let i = 0; i < H.length; i++) H[i] = (p[i * 4] * .3 + p[i * 4 + 1] * .59 + p[i * 4 + 2] * .11) / 255; const [n, r] = fromHeight(H, w, h, map[k][0], [map[k][1], map[k][2]]); m.normalMap = wrap(n, m.map); m.roughnessMap = wrap(r, m.map); m.roughness = 1; m.needsUpdate = true; }
    /* plain colours get a fine grain: size in metres, grid cells, octaves, stretch, bump, colour change, shine */
    const S = 256, sets = { plaster: [1.6, 40, 3, 1, .9, .05, .82, .2], earth: [5, 9, 6, 1, 2.6, .3, .85, .2], lawn: [3, 26, 4, 1, 4, .55, .8, .3], tar: [1.6, 70, 2, 1, 2.6, .28, .74, .3], grain: [1.4, 5, 5, 9, 1.6, .38, .35, .4], cloth: [.35, 60, 1, 1, 2.4, .14, .86, .2], metal: [1.2, 60, 1, .05, .5, .05, .28, .2], bark: [.8, 6, 4, 6, 6, .5, .85, .2] };
    const use = { white: 'plaster', cem: 'plaster', bed: 'plaster', conc: 'tar', road: 'tar', soil: 'earth', clay: 'earth', grass: 'lawn', wood: 'grain', mdoor: 'grain', dw: 'grain', koo: 'grain', sofa: 'cloth', coal: 'cloth', navy: 'cloth', quilt: 'cloth', steel: 'metal', brass: 'metal', trunk: 'bark', blue: 'plaster', orange: 'plaster' }, made = {};
    for (const k in use) { const m = M[k]; if (!m || m.map) continue; const id = use[k], [size, cells, oct, sx, bump, vary, r0, r1] = sets[id]; if (!made[id]) { const H = noise(S, S, cells, oct, sx), c = canvas(S, S), x = c.getContext('2d'), im = x.createImageData(S, S); for (let i = 0; i < H.length; i++) { const v = 255 * Math.min(1, 1 - vary * (1 - H[i]) * 1.2 + vary * .25); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; } x.putImageData(im, 0, 0); const t = wrap(c, null, true); t.repeat.set(1 / size, 1 / size); const [n, r] = fromHeight(H, S, S, bump, [r0, r1]); made[id] = [t, wrap(n, t), wrap(r, t)]; } [m.map, m.normalMap, m.roughnessMap] = made[id]; m.roughness = 1; m.needsUpdate = true; }
    if (M.white) M.white.normalScale.set(.35, .35);
    for (const [k, r, mt] of [['pane', .06, .55], ['glass', .04, .1], ['maroon', .32, .1], ['blk', .16, .1], ['win', .38, 0], ['char', .5, .1], ['water', .04, .2], ['mir', .03, .95], ['red', .22, .05], ['cp', .06, .6]]) if (M[k] && M[k].isMeshStandardMaterial) { M[k].roughness = r; M[k].metalness = mt; }
    for (const k of ['slat', 'slath']) if (M[k]) M[k].color.copy(lin('#d9c4b2')); FX.M = M; for (const k of ['led', 'glow', 'beam']) if (M[k]) M[k].userData.c = M[k].color.clone();
  };

  /* ---------- sky; it also marks open sky for the sun rays ---------- */
  const U = { zen: { value: lin('#4f93cf') }, hor: { value: lin('#cfe3ea') }, sun: { value: FX.sunDir }, night: { value: 0 }, glow: { value: 1 } };
  const skyM = new THREE.ShaderMaterial({ side: 1, depthWrite: false, depthTest: false, fog: false, blending: THREE.NoBlending, uniforms: U, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p;}',
    fragmentShader: `varying vec3 d;uniform vec3 zen,hor,sun;uniform float night,glow;
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 v=normalize(d);float u=max(v.y,0.);vec3 c=mix(hor,zen,pow(u,.55));float s=max(dot(v,sun),0.);
if(night<.5){vec2 q=v.xz/(v.y+.18)*1.5;float k=n2(q)*.5+n2(q*2.1+3.)*.27+n2(q*4.3+7.)*.15+n2(q*8.7)*.08;c=mix(c,vec3(1.15),smoothstep(.52,.82,k)*smoothstep(.02,.25,v.y)*.75);c+=vec3(1.,.85,.6)*(pow(s,350.)*9.+pow(s,14.)*.22)*glow;}
else{vec3 g=floor(v*130.);float r=h2(g.xy+g.z*17.);c+=vec3(.8,.9,1.)*step(.9975,r)*smoothstep(.05,.3,v.y)*.55*glow;c+=vec3(.75,.85,1.)*(smoothstep(.9993,.9996,s)*2.2+pow(s,90.)*.1)*glow;}
gl_FragColor=vec4(c,0.);
#include <encodings_fragment>
}` });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 20), skyM); sky.frustumCulled = false; sky.renderOrder = -10; Sc.add(sky); Sc.background = null; FX.sky = sky;

  /* ---------- reflections: the sky for everything, real surroundings for glass, car, water and floors ---------- */
  const pm = new THREE.PMREMGenerator(Rr), envs = {}, eS = new THREE.Scene(), eSky = new THREE.Mesh(sky.geometry, skyM), eG = new THREE.Mesh(new THREE.CircleGeometry(40, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: lin('#8a7a62') })); eG.position.y = -3; eSky.renderOrder = -10; eSky.frustumCulled = false; eS.add(eSky, eG);
  const probes = [{ mats: ['pane', 'glass', 'cp', 'maroon', 'water', 'pv', 'steel', 'marble', 'char'] }, { mats: ['wt', 'blk', 'mir', 'red', 'dw', 'mdoor'] }];
  FX.mood = (id, o) => {
    U.zen.value.copy(lin(o.zen)); U.hor.value.copy(lin(o.hor)); U.night.value = o.night ? 1 : 0; U.glow.value = o.glow; Sc.fog.color.copy(lin(o.hor)); FX.exp = o.exp; FX.nightK = o.night ? 1 : 0; FX.ir = !!o.ir;
    if (!envs[id]) { const t = Rr.getRenderTarget(); eG.material.color.copy(lin('#8a7a62')).multiplyScalar(o.night ? .02 : .7); envs[id] = pm.fromScene(eS, .02, .1, 100).texture; Rr.setRenderTarget(t); } Sc.environment = envs[id]; FX.envK = o.env; FX.id = id;
    const M = FX.M; if (M) { for (const k in M) if (M[k].isMeshStandardMaterial) M[k].envMapIntensity = o.env * (/^(leaf|leaf2|grass|soil|trunk)$/.test(k) ? .55 : /^(coal|sofa|navy|quilt|wood|dw|orange|blue)$/.test(k) ? .5 : 1); for (const k of ['led', 'glow', 'beam']) if (M[k]) M[k].color.copy(M[k].userData.c).multiplyScalar(!FX.level ? 1 : o.night ? (k === 'beam' ? 1.1 : 3.4) : 1); }
    FX.dirty = true;
  };
  FX.places = null; /* set by the page: two points, outside and living room */
  FX.probe = (hide) => {
    if (!FX.dirty) return; FX.dirty = false; const M = FX.M; if (FX.level < 2 || !FX.places) { for (const p of probes) for (const k of p.mats) if (M[k] && M[k].envMap) { M[k].envMap = null; M[k].needsUpdate = true; } return; }
    hide(true); const rt = Rr.getRenderTarget(); probes.forEach((p, i) => { if (!FX.places[i]) return; const q = new THREE.WebGLCubeRenderTarget(128, { format: THREE.RGBAFormat, type: half ? THREE.HalfFloatType : THREE.UnsignedByteType }), c = new THREE.CubeCamera(.15, 120, q); c.position.set(...FX.places[i]); for (const k of p.mats) if (M[k]) M[k].envMap = null; Sc.add(c); c.update(Rr, Sc); Sc.remove(c); const old = p.rt; p.rt = pm.fromCubemap(q.texture); q.dispose(); for (const k of p.mats) if (M[k] && M[k].isMeshStandardMaterial) { M[k].envMap = p.rt.texture; M[k].needsUpdate = true; } if (old) old.dispose(); }); Rr.setRenderTarget(rt); hide(false);
  };

  /* ---------- instancing: parts with the same shape and surface are drawn together ---------- */
  FX.instance = (groups, skip) => {
    let saved = 0; for (const g of groups) { const by = new Map(); for (const o of g.children) { if (!o.isMesh || o.isInstancedMesh || o.userData.keep || o.userData.car || skip.has(o) || Array.isArray(o.material) || !o.geometry.parameters || !/^(Box|Cylinder|Sphere|Icosahedron|Torus|Plane)/.test(o.geometry.type)) continue; const p = o.geometry.attributes.position; if (o.geometry.type === 'PlaneGeometry' && p.count > 4) continue; const k = [o.geometry.type, JSON.stringify(o.geometry.parameters), p.getX(0).toFixed(3), p.getY(0).toFixed(3), o.material.uuid, o.userData.ph, o.castShadow, o.receiveShadow, o.renderOrder].join('|'); by.has(k) ? by.get(k).push(o) : by.set(k, [o]); }
      for (const L of by.values()) if (L.length > 1) { const a = L[0], q = new THREE.InstancedMesh(a.geometry, a.material, L.length), bb = new THREE.Box3(); L.forEach((o, i) => { o.updateMatrix(); q.setMatrixAt(i, o.matrix); bb.union(new THREE.Box3().setFromObject(o)); }); q.castShadow = a.castShadow; q.receiveShadow = a.receiveShadow; q.renderOrder = a.renderOrder; q.frustumCulled = false; q.userData.ph = a.userData.ph; q.userData.bb = bb; for (const o of L) { g.remove(o); if (o !== a) o.geometry.dispose(); } g.add(q); saved += L.length - 1; } } return saved;
  };
  /* leaves: one small picture of a twig, drawn hundreds of times per tree */
  const leafT = (() => { const c = canvas(128, 128), g = c.getContext('2d'); for (let i = 0; i < 17; i++) { const a = i * 2.4, r = 8 + i * 2.7, x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r, v = 150 + rnd() * 100; g.save(); g.translate(x, y); g.rotate(a + .6); g.fillStyle = `rgb(${v * .82},${v},${v * .68})`; g.beginPath(); g.ellipse(0, 0, 19, 8.5, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(40,60,25,.45)'; g.beginPath(); g.moveTo(-17, 0); g.lineTo(17, 0); g.stroke(); g.restore(); } const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t; })();
  const leafM = new THREE.MeshStandardMaterial({ map: leafT, alphaTest: .45, side: 2, roughness: .75 }), leafG = new THREE.PlaneGeometry(1, 1), D = new THREE.Object3D(), Z = new THREE.Vector3(0, 0, 1), col = new THREE.Color(), tones = ['#4f8a3c', '#6fa448', '#3f7434', '#86b455'].map(lin);
  FX.leafM = leafM;
  FX.leaves = (blobs, size) => { const n = blobs.reduce((a, b) => a + b[4], 0), q = new THREE.InstancedMesh(leafG, leafM, n), v = new THREE.Vector3(); let i = 0; for (const [x, y, z, r, k] of blobs) for (let j = 0; j < k; j++) { const t = Math.acos(1 - 2 * (j + .5) / k), p = j * 2.39996 + rnd() * .5; v.set(Math.sin(t) * Math.cos(p), Math.cos(t), Math.sin(t) * Math.sin(p)); D.position.set(x, y, z).addScaledVector(v, r * (.82 + rnd() * .28)); v.x += (rnd() - .5) * .9; v.y += (rnd() - .2) * .9; v.z += (rnd() - .5) * .9; D.quaternion.setFromUnitVectors(Z, v.normalize()); D.rotateZ(rnd() * 6.3); D.scale.setScalar(size * (.75 + rnd() * .6)); D.updateMatrix(); q.setMatrixAt(i, D.matrix); q.setColorAt(i, col.copy(tones[(rnd() * 4) | 0]).multiplyScalar(.8 + rnd() * .35)); i++; } q.castShadow = true; q.receiveShadow = true; q.frustumCulled = false; return q; };
  const bladeG = (() => { const g = new THREE.BufferGeometry(), p = [], n = [], ix = []; for (let i = 0; i < 5; i++) { const a = i * 1.257, c = Math.cos(a), s = Math.sin(a), k = p.length / 3; p.push(-.018 * s, 0, .018 * c, .018 * s, 0, -.018 * c, c * .13, .8 + (i % 2) * .2, s * .13); n.push(0, 1, .2, 0, 1, .2, 0, 1, .2); ix.push(k, k + 1, k + 2); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ix); return g; })(), bladeM = new THREE.MeshStandardMaterial({ side: 2, roughness: .8 });
  FX.grass = (pts) => { const q = new THREE.InstancedMesh(bladeG, bladeM, pts.length); pts.forEach(([x, y, z], i) => { D.position.set(x, y, z); D.rotation.set(0, rnd() * 6.3, 0); const s = .11 + rnd() * .2; D.scale.set(1, s, 1); D.updateMatrix(); q.setMatrixAt(i, D.matrix); q.setColorAt(i, col.copy(tones[(rnd() * 4) | 0]).multiplyScalar(.7 + rnd() * .5)); }); q.receiveShadow = true; q.frustumCulled = false; q.userData.grass = 1; return q; };

  /* ---------- light you can see in the air ---------- */
  const vol = (c, k) => new THREE.ShaderMaterial({ transparent: true, premultipliedAlpha: true, depthWrite: false, blending: THREE.AdditiveBlending, side: 2, fog: false, uniforms: { c: { value: lin(c) }, k: { value: k } }, vertexShader: `attribute float f;varying float a;varying vec3 n,v;varying vec3 w;void main(){a=f;vec4 p=vec4(position,1.);vec3 m=normal;
#ifdef USE_INSTANCING
p=instanceMatrix*p;m=mat3(instanceMatrix)*m;
#endif
w=(modelMatrix*p).xyz;p=modelViewMatrix*p;n=normalize(normalMatrix*m);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}`, fragmentShader: `uniform vec3 c;uniform float k;varying float a;varying vec3 n,v,w;void main(){float s=abs(dot(normalize(n),normalize(v))),d=.85+.15*sin(w.x*9.+w.y*13.)*sin(w.z*11.-w.y*7.);
#ifdef SOFT
s=pow(s,2.2);
#else
s=.35+.65*s;
#endif
gl_FragColor=vec4(c*k*a*a*s*d,0.);
#include <encodings_fragment>
}` });
  const coneM = vol('#ffcf86', .55); coneM.defines = { SOFT: 1 }; const shaftM = vol('#ffe9c0', .16); FX.coneM = coneM; FX.shaftM = shaftM;
  const coneG = (() => { const g = new THREE.CylinderGeometry(.045, .42, 1.25, 20, 6, true).translate(0, -.625, 0), p = g.attributes.position, f = []; for (let i = 0; i < p.count; i++) f.push(1 + p.getY(i) / 1.25); g.setAttribute('f', new THREE.Float32BufferAttribute(f, 1)); return g; })();
  FX.cones = (L) => { const q = new THREE.InstancedMesh(coneG, coneM, L.length); L.forEach(([x, y, z, up], i) => { D.position.set(x, y, z); D.rotation.set(up ? Math.PI : 0, 0, 0); D.scale.setScalar(1); D.updateMatrix(); q.setMatrixAt(i, D.matrix); }); q.frustumCulled = false; q.renderOrder = 4; return q; };
  /* a sun shaft: window corners pushed along the light until they reach the floor */
  FX.shafts = (W, floor) => { const p = [], n = [], f = [], ix = [], d = FX.sunDir.clone().negate(); for (const q of W) { const a = q.map((c) => new THREE.Vector3(...c)), b = a.map((c) => c.clone().addScaledVector(d, Math.max(.01, (c.y - floor) / -d.y))), quad = (A, B, C, E, fa, fb) => { const k = p.length / 3, m = B.clone().sub(A).cross(E.clone().sub(A)).normalize(); [A, B, C, E].forEach((c, i) => { p.push(c.x, c.y, c.z); n.push(m.x, m.y, m.z); f.push(i < 2 ? fa : fb); }); ix.push(k, k + 1, k + 2, k, k + 2, k + 3); }; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(a[i], a[j], b[j], b[i], 1, .25); } for (const t of [.12, .37, .62, .88]) { const A = a[0].clone().lerp(a[1], t), B = a[3].clone().lerp(a[2], t), C = b[3].clone().lerp(b[2], t), E = b[0].clone().lerp(b[1], t); quad(A, B, C, E, .9, .3); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('f', new THREE.Float32BufferAttribute(f, 1)); g.setIndex(ix); const q = new THREE.Mesh(g, shaftM); q.renderOrder = 5; q.frustumCulled = false; return q; };

  /* ---------- after the picture is drawn: glow, sun rays, colours ---------- */
  const oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), qs = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; qs.add(quad); const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', pass = (fs, un) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: VS, fragmentShader: 'varying vec2 u;' + fs, uniforms: Object.fromEntries(Object.entries(un).map(([k, v]) => [k, { value: v }])) });
  const V2 = () => new THREE.Vector2(), bright = pass('uniform sampler2D t;uniform vec2 px;uniform float th;void main(){vec4 s=vec4(0.);for(int i=0;i<4;i++){vec2 o=vec2(i==0||i==2?-1.:1.,i<2?-1.:1.);vec4 q=texture2D(t,u+o*px);if(q.r>=0.&&q.g>=0.&&q.b>=0.)s+=min(q,vec4(12.));}s*=.25;float l=max(s.r,max(s.g,s.b));gl_FragColor=vec4(s.rgb*smoothstep(th,th*1.8,l),1.-s.a);}', { t: null, px: V2(), th: 1.2 });
  const blur = pass('uniform sampler2D t;uniform vec2 d;void main(){vec4 s=texture2D(t,u)*.227;s+=(texture2D(t,u+d*1.385)+texture2D(t,u-d*1.385))*.3162;s+=(texture2D(t,u+d*3.231)+texture2D(t,u-d*3.231))*.0703;gl_FragColor=s;}', { t: null, d: V2() });
  const rays = pass('uniform sampler2D t;uniform vec2 s;uniform float k;void main(){vec2 d=(u-s)/28.*.85,p=u;float a=0.,w=1.;for(int i=0;i<28;i++){p-=d;if(p.x>0.&&p.x<1.&&p.y>0.&&p.y<1.)a+=texture2D(t,p).a*w;w*=.955;}float r=length((u-s)*vec2(1.,1.3));gl_FragColor=vec4(vec3(1.,.86,.62)*a/28.*k*smoothstep(1.5,.0,r),1.);}', { t: null, s: V2(), k: 0 });
  const final = pass(`uniform sampler2D t,b0,b1,b2,g;uniform float ex,bl,sat,con,vig,time;uniform vec3 lift,gain;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec3 c=texture2D(t,u).rgb;if(!(c.r>=0.&&c.g>=0.&&c.b>=0.))c=vec3(0.);vec3 b=texture2D(b0,u).rgb*.5+texture2D(b1,u).rgb*.7+texture2D(b2,u).rgb*.8;c+=b*bl;c+=texture2D(g,u).rgb;c=aces(c*ex);c=pow(c,vec3(1./2.2));
c=mix(vec3(.5),c,con);float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,sat);c=c*mix(vec3(1.),gain,smoothstep(.2,.9,l))+lift*(1.-smoothstep(0.,.55,l));
vec2 q=u-.5;c*=1.-vig*smoothstep(.25,.95,dot(q,q)*2.);c+=(fract(sin(dot(u+time,vec2(12.9898,78.233)))*43758.5453)-.5)*.012;gl_FragColor=vec4(clamp(c,0.,1.),1.);}`, { t: null, b0: null, b1: null, b2: null, g: null, ex: 1, bl: .5, sat: 1, con: 1, vig: .2, time: 0, lift: new THREE.Vector3, gain: new THREE.Vector3(1, 1, 1) });
  /* natural, warm, cinema: saturation, contrast, edge darkening, shadow colour, highlight colour */
  FX.LOOKS = [['Natural', .97, 1.02, .16, [0, 0, .004], [1.01, 1, .985]], ['Warm', 1.1, 1.03, .2, [.012, .002, -.008], [1.06, 1.01, .91]], ['Cinema', 1.02, 1.12, .34, [-.012, .008, .026], [1.05, 1, .92]]];
  let R = null, key = ''; const opt = { type: half ? THREE.HalfFloatType : THREE.UnsignedByteType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, stencilBuffer: false }, small = (w, h) => new THREE.WebGLRenderTarget(Math.max(2, w | 0), Math.max(2, h | 0), { ...opt, depthBuffer: false });
  const targets = (w, h) => { const k = [w, h, FX.level].join(); if (k === key) return; key = k; if (R) for (const q of Object.values(R)) q.dispose(); /* with stencil the depth gets 24 bits; without it only 16, and thin layers flicker */ const deep = { ...opt, stencilBuffer: true }, main = FX.level > 1 ? new THREE.WebGLMultisampleRenderTarget(w, h, deep) : new THREE.WebGLRenderTarget(w, h, deep); if (main.samples) main.samples = 4; R = { main, a0: small(w / 4, h / 4), b0: small(w / 4, h / 4), a1: small(w / 8, h / 8), b1: small(w / 8, h / 8), a2: small(w / 20, h / 20), b2: small(w / 20, h / 20), g: small(w / 4, h / 4) }; };
  const run = (m, to) => { quad.material = m; Rr.setRenderTarget(to); Rr.render(qs, oc); }, soft = (from, tmp, to) => { blur.uniforms.t.value = from.texture; blur.uniforms.d.value.set(1 / to.width, 0); run(blur, tmp); blur.uniforms.t.value = tmp.texture; blur.uniforms.d.value.set(0, 1 / to.height); run(blur, to); }, size = V2(), sv = new THREE.Vector3, fw = new THREE.Vector3;
  FX.draw = () => {
    if (!FX.level) { Rr.render(Sc, cam); return; }
    Rr.getDrawingBufferSize(size); targets(size.x, size.y); const su = Rr.shadowMap.needsUpdate; Rr.setRenderTarget(R.main); Rr.render(Sc, cam);
    if (!FX.ok) { FX.ok = true; if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { Rr.setRenderTarget(null); FX.max = FX.level = 0; Rr.shadowMap.needsUpdate = su; Rr.render(Sc, cam); return; } }
    bright.uniforms.t.value = R.main.texture; bright.uniforms.px.value.set(1 / size.x, 1 / size.y); bright.uniforms.th.value = half ? (FX.nightK ? .85 : 1.7) : .92; run(bright, R.g); soft(R.g, R.a0, R.b0); soft(R.b0, R.a1, R.b1); soft(R.b1, R.a2, R.b2);
    /* sun rays only when looking towards the sun */
    cam.getWorldDirection(fw); const f = fw.dot(FX.sunDir), k = FX.level > 1 && !FX.nightK && !FX.ir ? Math.max(0, f - .1) * 1.1 : 0; if (k > 0) { sv.copy(cam.position).addScaledVector(FX.sunDir, 60).project(cam); rays.uniforms.t.value = R.b0.texture; rays.uniforms.s.value.set(Math.max(-1, Math.min(2, sv.x * .5 + .5)), Math.max(-1, Math.min(2, sv.y * .5 + .5))); rays.uniforms.k.value = k; run(rays, R.a0); }
    const n = final.uniforms, [, sat, con, vig, lift, gain] = FX.LOOKS[FX.look]; n.t.value = R.main.texture; n.b0.value = R.b0.texture; n.b1.value = R.b1.texture; n.b2.value = R.b2.texture; n.g.value = k > 0 ? R.a0.texture : black; n.ex.value = FX.exp; n.bl.value = FX.ir ? .15 : FX.nightK ? .55 : .3; n.sat.value = sat; n.con.value = con; n.vig.value = vig; n.lift.value.set(...lift); n.gain.value.set(...gain); n.time.value = (n.time.value + .137) % 1; run(final, null);
  };
  const black = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat); black.needsUpdate = true;
  FX.free = () => { if (R) for (const q of Object.values(R)) q.dispose(); R = null; key = ''; };
  return FX;
};
