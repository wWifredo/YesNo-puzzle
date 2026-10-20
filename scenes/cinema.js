// 放映厅场景：环球影城那样的露天影院。镜头在 VIP 高台上几位观众身后，越过一层层看台向远处的大银幕眺望。
// 进场动画：落地窗的红丝绒窗帘拉开，看台上的观众欢呼；等场景加载好，镜头抬头看一架飞机从头顶掠过，再落回银幕，银幕上方放烟花，最后银幕亮起。
// 和 index.html 一样用 vendor/three 里的全局 THREE（0.147）；场景有自己的画布和渲染循环，进场时全息工作台暂停渲染。
(() => {
'use strict';
if (!window.THREE || !THREE.EffectComposer) return;
const T = THREE;

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), rand = (a, b) => a + Math.random() * (b - a);
const ez = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const sm = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

// 进场时间线（秒）。CUR 用窗帘自己的时钟；TL 从加载完成、飞机出场开始算
const CUR = { open: [.8, 3.8], wait: 4.2 };
const TL = { plane: [1.2, 17.8], tilt: [4, 8.6], fireworks: [7.6, 14.5], screenOn: 12.2, ui: 13.2 };
const SCREEN = { z: -125, y: 24, w: 56, h: 31.5 };
const REST = { pos: new T.Vector3(.4, 11.5, 2.4), tgt: new T.Vector3(0, 17, SCREEN.z) };
const SKY_TGT = new T.Vector3(0, 95, -40);
const lookUp = t => ez(sm(1.8, 3.6, t) * (1 - sm(TL.tilt[0], TL.tilt[1], t)));   // 0 看银幕，1 仰望夜空

let built = null;

function build() {
  const canvas = document.createElement('canvas');
  canvas.id = 'cinemaGl'; canvas.setAttribute('aria-label', '放映厅：露天影院的 VIP 高台，远处是大银幕');
  document.body.appendChild(canvas);
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const PR = Math.min(devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(PR); renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15; renderer.outputEncoding = T.sRGBEncoding;
  const scene = new T.Scene(); scene.fog = new T.FogExp2(0x0a0d1c, .0042);
  const camera = new T.PerspectiveCamera(52, innerWidth / innerHeight, .3, 2000);
  const composer = new T.EffectComposer(renderer); composer.setPixelRatio(PR); composer.setSize(innerWidth, innerHeight);
  composer.addPass(new T.RenderPass(scene, camera));
  const bloom = new T.UnrealBloomPass(new T.Vector2(innerWidth, innerHeight), .8, .25, .86); composer.addPass(bloom);

  const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.8)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
  const ADD = { transparent: true, blending: T.AdditiveBlending, depthWrite: false };
  const std = (color, rough = .8, metal = 0) => new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  const glow = (color, op = 1) => new T.MeshBasicMaterial({ color, transparent: op < 1, opacity: op, toneMapped: false });
  const box = (w, h, d, mat, x, y, z, parent = scene) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); parent.add(m); return m; };

  /* —— 夜空：地平线泛着城市灯光，往上渐渐变深；星星和月亮 —— */
  const sky = new T.Mesh(new T.SphereGeometry(1500, 32, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 vP; void main(){ float h = normalize(vP).y;
      vec3 c = mix(vec3(.16,.11,.2), vec3(.05,.06,.14), smoothstep(0., .12, h)); c = mix(c, vec3(.012,.016,.045), smoothstep(.1, .7, h));
      c += vec3(.25,.12,.08) * exp(-abs(h) * 22.) * .5; gl_FragColor = vec4(c, 1.); }` }));
  scene.add(sky);
  { const n = 2600, p = [], col = [];
    for (let i = 0; i < n; i++) { const v = new T.Vector3(rand(-1, 1), rand(.03, 1), rand(-1, 1)).normalize().multiplyScalar(1400); p.push(v.x, v.y, v.z); const b = Math.pow(Math.random(), 3) * .9 + .1, w = Math.random(); col.push(b * (.8 + .2 * w), b * .85, b * (.9 + .1 * (1 - w))); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    scene.add(new T.Points(g, new T.PointsMaterial({ size: 3.2, sizeAttenuation: false, map: dot, vertexColors: true, fog: false, ...ADD }))); }
  const moon = new T.Sprite(new T.SpriteMaterial({ map: dot, color: 0xfff1d6, fog: false, ...ADD })); moon.position.set(-520, 560, -900); moon.scale.setScalar(38); scene.add(moon);
  const moonHalo = new T.Sprite(new T.SpriteMaterial({ map: dot, color: 0x6070a0, opacity: .12, fog: false, ...ADD })); moonHalo.position.copy(moon.position); moonHalo.scale.setScalar(200); scene.add(moonHalo);

  /* —— 灯光：月光、银幕的光、高台上的暖灯、烟花的闪光 —— */
  scene.add(new T.HemisphereLight(0x3a4a7a, 0x0a0806, .55));
  const moonLight = new T.DirectionalLight(0x8090c0, .35); moonLight.position.set(-.5, .6, -.9); scene.add(moonLight);
  const screenLight = new T.PointLight(0xbfd4ff, 0, 260, 1.2); screenLight.position.set(0, SCREEN.y, SCREEN.z + 20); scene.add(screenLight);
  const flash = new T.PointLight(0xffffff, 0, 420, 1.1); scene.add(flash);

  /* —— 远处：城市天际线和亮着的窗 —— */
  { const mat = std(0x070912, 1), wins = [], wc = [];
    for (let x = -700; x < 700;) { const w = rand(14, 44), h = rand(18, 90) * (1 - Math.abs(x) / 1400), z = rand(-560, -440);
      box(w, h, rand(14, 30), mat, x + w / 2, h / 2, z);
      for (let k = 0; k < h * w / 70; k++) if (Math.random() < .55) { wins.push(x + rand(1, w - 1), rand(2, h - 1), z + 16); const warm = Math.random() < .7; wc.push(warm ? 1 : .6, warm ? .78 : .8, warm ? .45 : 1); }
      x += w + rand(0, 8); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(wins, 3)); g.setAttribute('color', new T.Float32BufferAttribute(wc, 3));
    scene.add(new T.Points(g, new T.PointsMaterial({ size: 1.6, map: dot, vertexColors: true, ...ADD, opacity: .8 }))); }

  /* —— 地面：草坪，通往银幕的小路灯 —— */
  const ground = new T.Mesh(new T.PlaneGeometry(3000, 3000), std(0x0b130c, 1)); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  { const p = []; for (let z = -60; z > SCREEN.z + 8; z -= 4) for (const x of [-34, -30, 30, 34]) p.push(x + rand(-.3, .3), .4, z);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    scene.add(new T.Points(g, new T.PointsMaterial({ size: .9, map: dot, color: 0xffb070, ...ADD }))); }

  /* —— 大银幕：钢架、两侧音响塔、塔顶探照灯 —— */
  const scrCanvas = document.createElement('canvas'); scrCanvas.width = 1024; scrCanvas.height = 576;
  const scrTex = new T.CanvasTexture(scrCanvas); scrTex.encoding = T.sRGBEncoding;
  const screenMat = new T.MeshBasicMaterial({ map: scrTex, color: 0x000000, toneMapped: false });
  const screen = new T.Mesh(new T.PlaneGeometry(SCREEN.w, SCREEN.h), screenMat); screen.position.set(0, SCREEN.y, SCREEN.z); scene.add(screen);
  const frameM = std(0x12141a, .6, .5);
  box(SCREEN.w + 3, SCREEN.h + 3, 1.2, frameM, 0, SCREEN.y, SCREEN.z - 2.5);   // 离银幕留出距离，远处深度精度低时不会盖住画面
  [-1, 1].forEach(s => { box(1.4, SCREEN.y - SCREEN.h / 2 + 1, 1.4, frameM, s * SCREEN.w * .35, (SCREEN.y - SCREEN.h / 2) / 2, SCREEN.z - 1.5);
    const tx = s * (SCREEN.w / 2 + 9); box(8, 46, 8, frameM, tx, 23, SCREEN.z + 2);
    for (let i = 0; i < 6; i++) box(6, .25, .3, glow(0xff9a4a, .7), tx, 6 + i * 6.5, SCREEN.z + 6.2); });
  // 探照灯：开场时扫向夜空
  const BEAM_VS = 'varying float vY; void main(){ vY = uv.y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }';
  const searchlights = [-1, 1, -.5, .5].map((s, i) => { const u = { uA: { value: 0 } };
    const m = new T.Mesh(new T.CylinderGeometry(6, .6, 260, 24, 1, true), new T.ShaderMaterial({ ...ADD, side: T.DoubleSide, uniforms: u, vertexShader: BEAM_VS,
      fragmentShader: 'uniform float uA; varying float vY; void main(){ float a = pow(1. - vY, 1.6) * .06 * uA; gl_FragColor = vec4(vec3(.75,.85,1.)*a, a); }' }));
    m.geometry.translate(0, 130, 0); const pivot = new T.Group(); pivot.position.set(s * (SCREEN.w / 2 + 9), 46, SCREEN.z + 2); pivot.add(m); scene.add(pivot);
    return { pivot, u, ph: i * 1.7, s }; });

  const crowd = []; let heads;
  /* —— 看台：从高台往银幕一层层往下，坐着零散的观众，台阶边有地灯 —— */
  { const rows = 16, seatG = new T.BoxGeometry(.6, .9, .6), headG = new T.SphereGeometry(.16, 8, 6);
    const seats = new T.InstancedMesh(seatG, std(0x1c1012, .9), rows * 70); heads = new T.InstancedMesh(headG, std(0x0d0c10, 1), rows * 70);
    const tierM = std(0x14161c, .95), q = new T.Object3D(), aisle = []; let si = 0, hi = 0;
    for (let r = 0; r < rows; r++) { const z = -9 - r * 2.4, top = 7.4 - r * .46; box(64, top, 2.4, tierM, 0, top / 2, z);
      for (let x = -29; x <= 29; x += .85) { if (Math.abs(x) < 1.4 || Math.abs(Math.abs(x) - 17) < 1) continue;   // 三条过道
        q.position.set(x, top + .45, z + .3); q.updateMatrix(); seats.setMatrixAt(si++, q.matrix);
        if (Math.random() < .3) { q.position.set(x + rand(-.05, .05), top + 1.15, z + .45); q.updateMatrix(); heads.setMatrixAt(hi++, q.matrix); crowd.push([q.position.x, q.position.y, q.position.z, Math.random() * 6]); } }
      for (const x of [-17, 0, 17]) aisle.push(x - .9, top + .08, z + 1.15, x + .9, top + .08, z + 1.15); }
    seats.count = si; heads.count = hi; scene.add(seats); scene.add(heads);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(aisle, 3));
    scene.add(new T.Points(g, new T.PointsMaterial({ size: .35, map: dot, color: 0x7fd4ff, ...ADD }))); }

  /* —— VIP 高台：木地板、玻璃栏杆和灯带、头顶的串灯、沙发椅、小桌和提灯 —— */
  const DECK = 9;
  box(24, .5, 14, std(0x2b1c14, .7), 0, DECK - .25, 1.5);
  box(24, DECK - .5, .6, std(0x101218, .9), 0, (DECK - .5) / 2, -5.4);
  box(23.6, 1.1, .06, new T.MeshStandardMaterial({ color: 0x9fc0d8, transparent: true, opacity: .12, roughness: .1, metalness: .2, depthWrite: false }), 0, DECK + .55, -5.3);
  box(23.6, .08, .18, std(0x8a8f99, .3, .9), 0, DECK + 1.12, -5.3);
  box(23.6, .04, .04, glow(0xffc27a), 0, DECK + .06, -5.15);
  { const bulbs = [], posts = [[-11.6, -5.2], [11.6, -5.2], [-11.6, 7.8], [11.6, 7.8]], postM = std(0x1a1a1e, .5, .6);
    posts.forEach(([x, z]) => box(.14, 4.2, .14, postM, x, DECK + 2.1, z));
    const strand = (a, b, n, sag) => { for (let i = 0; i <= n; i++) { const k = i / n; bulbs.push(new T.Vector3(lerp(a[0], b[0], k), DECK + 4.1 - Math.sin(k * Math.PI) * sag, lerp(a[1], b[1], k))); } };
    strand(posts[0], posts[2], 14, .8); strand(posts[1], posts[3], 14, .8); strand(posts[2], posts[3], 26, 1.1);
    const im = new T.InstancedMesh(new T.SphereGeometry(.045, 8, 6), glow(0xd9a060), bulbs.length), q = new T.Object3D();
    bulbs.forEach((v, i) => { q.position.copy(v); q.updateMatrix(); im.setMatrixAt(i, q.matrix); }); scene.add(im); }
  const leather = std(0x3a2620, .55), people = [];
  const skin = std(0xc69478, .7), hairM = std(0x15100e, .9);
  const cloth = [0x1f2a44, 0x5a2430, 0x6b5c48, 0x2d3d30];
  function chair(x, z) { const g = new T.Group(); g.position.set(x, DECK, z); scene.add(g);
    box(1.2, .45, 1.1, leather, 0, .32, 0, g); const back = box(1.2, .62, .22, leather, 0, .72, .5, g); back.rotation.x = -.22;
    box(.16, .32, 1.1, leather, -.62, .6, 0, g); box(.16, .32, 1.1, leather, .62, .6, 0, g); return g; }
  function person(g, i) { const p = new T.Group(); p.position.y = .55; g.add(p); const shirt = std(cloth[i % 4], .85);
    const torso = new T.Mesh(new T.CapsuleGeometry(.2, .4, 4, 12), shirt); torso.scale.set(1.25, 1, .8); torso.position.set(0, .4, .2); torso.rotation.x = -.18; p.add(torso);
    const head = new T.Group(); head.position.set(0, .86, .28); p.add(head);
    head.add(new T.Mesh(new T.SphereGeometry(.12, 16, 12), skin));
    const hair = new T.Mesh(new T.SphereGeometry(.128, 16, 12), hairM); hair.position.set(0, .02, .03); hair.scale.set(1, i % 2 ? 1.05 : 1.15, 1); head.add(hair);
    if (i % 2) { const tail = new T.Mesh(new T.CapsuleGeometry(.04, .16, 4, 8), hairM); tail.position.set(0, -.08, .14); tail.rotation.x = .5; head.add(tail); }
    const arms = [-1, 1].map(s => { const a = new T.Group(); a.position.set(s * .26, .62, .2); p.add(a); const m = new T.Mesh(new T.CapsuleGeometry(.065, .4, 4, 8), shirt); m.position.y = -.24; a.add(m); a.rotation.z = s * .2; return a; });
    people.push({ head, arms, i, ph: Math.random() * 6 }); }
  [-3.9, -1.3, 1.3, 3.9].forEach((x, i) => person(chair(x, -2.6), i));
  [-6.5, 6.5].forEach(x => chair(x, -2.6)); [-3.9, -1.3, 1.3, 3.9].forEach(x => chair(x, 1.4));
  // 小桌：饮料、爆米花和一盏提灯
  const lamps = [];
  [[-2.6, -2.4], [2.6, -2.4], [-5.2, -2.4]].forEach(([x, z]) => { box(.5, .55, .5, std(0x231710, .6), x, DECK + .28, z);
    const pop = new T.Mesh(new T.CylinderGeometry(.11, .08, .22, 12), std(0xb8322a, .6)); pop.position.set(x - .1, DECK + .66, z); scene.add(pop);
    const corn = new T.Mesh(new T.SphereGeometry(.11, 10, 8), std(0xf3dca0, .9)); corn.scale.y = .5; corn.position.set(x - .1, DECK + .78, z); scene.add(corn);
    const cup = new T.Mesh(new T.CylinderGeometry(.05, .04, .18, 10), new T.MeshStandardMaterial({ color: 0xcfe6ff, transparent: true, opacity: .35, roughness: .1 })); cup.position.set(x + .13, DECK + .64, z + .05); scene.add(cup);
    const lamp = new T.Mesh(new T.SphereGeometry(.055, 10, 8), glow(0xffb45c)); lamp.position.set(x + .05, DECK + .66, z - .14); scene.add(lamp);
    const l = new T.PointLight(0xffa04a, .9, 4.5, 2); l.position.copy(lamp.position); scene.add(l); lamps.push(l); });

  // 欢呼时看台上的观众跳起来
  const hq = new T.Object3D();
  function bounce(level, wall) { if (level < .01 && !heads.userData.moved) return; heads.userData.moved = level >= .01;
    crowd.forEach(([x, y, z, ph], i) => { hq.position.set(x, y + Math.max(0, Math.sin(wall * 7 + ph * 3)) * .22 * level, z); hq.updateMatrix(); heads.setMatrixAt(i, hq.matrix); }); heads.instanceMatrix.needsUpdate = true; }

  /* —— 落地窗：高台正面的玻璃窗和红丝绒窗帘，上沿是带金边的帘头 —— */
  const WIN = { z: -5.7, top: DECK + 5.6, w: 24 }, curH = WIN.top - DECK - .1;
  box(WIN.w + .6, .45, .5, std(0x1a1a1e, .5, .6), 0, WIN.top + .2, WIN.z);
  [-12, -6, 6, 12].forEach(x => box(.12, WIN.top - DECK, .12, std(0x1a1a1e, .5, .6), x, (DECK + WIN.top) / 2, WIN.z));
  box(WIN.w, WIN.top - DECK, .03, new T.MeshStandardMaterial({ color: 0xb0c8e0, transparent: true, opacity: .05, roughness: .05, metalness: .8, depthWrite: false }), 0, (DECK + WIN.top) / 2, WIN.z - .1);
  const velvet = new T.MeshStandardMaterial({ color: 0x6a0f1c, roughness: .82, side: T.DoubleSide });
  box(WIN.w + .6, .5, .25, velvet, 0, WIN.top - .2, WIN.z + .75); box(WIN.w + .6, .06, .27, std(0xc8a050, .35, .9), 0, WIN.top - .45, WIN.z + .75);
  const curtains = [-1, 1].map(side => { const g = new T.PlaneGeometry(WIN.w / 2, curH, 72, 1), m = new T.Mesh(g, velvet); m.position.set(0, DECK + curH / 2, WIN.z + .55); scene.add(m);
    const p = g.attributes.position; return { side, m, u: Array.from({ length: p.count }, (_, i) => p.getX(i) / (WIN.w / 2) + .5) }; });
  // k：0 合上，1 拉开。帘子往两边收，褶子越收越深
  function setCurtains(k, wall) { curtains.forEach(c => { const p = c.m.geometry.attributes.position, w = WIN.w / 2 * (1 - .84 * k);
    for (let i = 0; i < p.count; i++) { const f = c.side < 0 ? c.u[i] : 1 - c.u[i];   // 0 在外侧边，1 在中间那条缝
      p.setX(i, c.side * (WIN.w / 2 - f * w)); p.setZ(i, Math.sin(f * 24 + (k > 0 && k < 1 ? wall * 3 : 0)) * (.06 + .24 * k)); }
    p.needsUpdate = true; c.m.geometry.computeVertexNormals(); }); }
  setCurtains(0, 0);

  /* —— 放映光束：从身后的放映室投向银幕，银幕亮了才有 —— */
  const beamU = { uA: { value: 0 }, uT: { value: 0 } };
  { const src = new T.Vector3(0, 16, 16), hw = SCREEN.w / 2, hh = SCREEN.h / 2, c = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([x, y]) => new T.Vector3(x, SCREEN.y + y, SCREEN.z + .5));
    const pos = [], uv = []; for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4]; pos.push(src.x, src.y, src.z, a.x, a.y, a.z, b.x, b.y, b.z); uv.push(0, 0, 0, 1, 1, 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    scene.add(new T.Mesh(g, new T.ShaderMaterial({ ...ADD, side: T.DoubleSide, uniforms: beamU, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform float uA, uT; varying vec2 vU; void main(){ float s = .6 + .4*sin(vU.x*40. + uT*.3)*sin(vU.x*13. - uT*.2); float a = smoothstep(0., .15, vU.y) * (1. - vU.y*.6) * .012 * s * uA; gl_FragColor = vec4(vec3(.8,.88,1.)*a, a); }' }))); }

  /* —— 飞机：机身、后掠翼、尾翼、引擎；航行灯红左绿右，尾部白色频闪，上下红色信标 —— */
  const plane = new T.Group(); scene.add(plane);
  { const body = std(0x2c3038, .55, .4), dark = std(0x16181d, .6, .5);
    const fus = new T.Mesh(new T.CylinderGeometry(1.9, 1.9, 34, 20), body); fus.rotation.x = Math.PI / 2; plane.add(fus);
    const nose = new T.Mesh(new T.SphereGeometry(1.9, 20, 12), body); nose.scale.z = 2.2; nose.position.z = -17; plane.add(nose);
    const tailcone = new T.Mesh(new T.ConeGeometry(1.9, 7, 20), body); tailcone.rotation.x = Math.PI / 2; tailcone.position.set(0, .5, 20.5); plane.add(tailcone);
    const wingShape = new T.Shape([[0, 0], [17, 7.5], [17.5, 9.5], [0, 7]].map(([x, y]) => new T.Vector2(x, y)));
    [-1, 1].forEach(s => { const w = new T.Mesh(new T.ExtrudeGeometry(wingShape, { depth: .35, bevelEnabled: false }), body); w.rotation.x = Math.PI / 2; w.scale.x = s; w.position.set(s * 1.4, -.8, -4); plane.add(w);
      const eng = new T.Mesh(new T.CylinderGeometry(1, .85, 4.4, 14), dark); eng.rotation.x = Math.PI / 2; eng.position.set(s * 6.5, -2, -2.8); plane.add(eng);
      const st = new T.Mesh(new T.ExtrudeGeometry(new T.Shape([[0, 0], [5, 3.2], [5.3, 4.2], [0, 3]].map(([x, y]) => new T.Vector2(x, y))), { depth: .2, bevelEnabled: false }), body);
      st.rotation.x = Math.PI / 2; st.scale.x = s; st.position.set(s * .8, .9, 17); plane.add(st); });
    const fin = new T.Mesh(new T.ExtrudeGeometry(new T.Shape([[0, 0], [6.5, 0], [8.5, 7.5], [6.6, 7.5]].map(([x, y]) => new T.Vector2(x, y))), { depth: .25, bevelEnabled: false }), body);
    fin.rotation.y = -Math.PI / 2; fin.position.set(-.12, 1.4, 16); plane.add(fin); }
  const navLight = (color, x, y, z, s) => { const sp = new T.Sprite(new T.SpriteMaterial({ map: dot, color, ...ADD, fog: false })); sp.position.set(x, y, z); sp.scale.setScalar(s); plane.add(sp); return sp; };
  const nav = { red: navLight(0xff2a2a, -19, -.5, 5.2, 3), green: navLight(0x2aff6a, 19, -.5, 5.2, 3), strobe: navLight(0xffffff, 0, 2, 23, 6),
    beaconT: navLight(0xff3020, 0, 2.1, 2, 3), beaconB: navLight(0xff3020, 0, -2.1, 2, 3), land: [navLight(0xfff4dc, -3, -1.6, -6, 5), navLight(0xfff4dc, 3, -1.6, -6, 5)] };
  plane.visible = false;

  /* —— 烟花：每颗弹先拖着火星升空，到顶炸开；几种花型：牡丹、圆环、垂柳、双色 —— */
  const FW_MAX = 9000, fw = { n: 0, pos: new Float32Array(FW_MAX * 3), vel: new Float32Array(FW_MAX * 3), base: new Float32Array(FW_MAX * 3), col: new Float32Array(FW_MAX * 3),
    life: new Float32Array(FW_MAX), age: new Float32Array(FW_MAX), drag: new Float32Array(FW_MAX), grav: new Float32Array(FW_MAX), flick: new Uint8Array(FW_MAX) };
  const fwGeo = new T.BufferGeometry(); fwGeo.setAttribute('position', new T.BufferAttribute(fw.pos, 3)); fwGeo.setAttribute('color', new T.BufferAttribute(fw.col, 3));
  const fwPts = new T.Points(fwGeo, new T.PointsMaterial({ size: 2.6, map: dot, vertexColors: true, fog: false, ...ADD, toneMapped: false })); fwPts.frustumCulled = false; scene.add(fwPts);
  function spark(p, v, c, life, drag, grav, flick = 0) { if (fw.n >= FW_MAX) return; const i = fw.n++, j = i * 3;
    fw.pos[j] = p.x; fw.pos[j + 1] = p.y; fw.pos[j + 2] = p.z; fw.vel[j] = v.x; fw.vel[j + 1] = v.y; fw.vel[j + 2] = v.z; fw.base[j] = c.r; fw.base[j + 1] = c.g; fw.base[j + 2] = c.b;
    fw.life[i] = life; fw.age[i] = 0; fw.drag[i] = drag; fw.grav[i] = grav; fw.flick[i] = flick; }
  const PAL = [0xff3b4a, 0xffc040, 0x40c8ff, 0xff4fd2, 0x5dff7a, 0xffffff, 0xff8a2a, 0xa070ff].map(c => new T.Color(c).multiplyScalar(2.2));
  const GOLD = new T.Color(0xffb84a).multiplyScalar(2), TRAIL = new T.Color(0xffa040).multiplyScalar(1.4);
  const shells = [], tmp = new T.Vector3(), tv = new T.Vector3();
  const randDir = v => { do v.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)); while (v.lengthSq() > 1 || v.lengthSq() < .01); return v.normalize(); };
  function launch(x, z, apex, type, c1, c2) { shells.push({ p: new T.Vector3(x, 2, z), v: new T.Vector3(rand(-2, 2), Math.sqrt(2 * 9.8 * apex), rand(-1, 1)), type, c1, c2 }); sfx.whistle(); }
  function burst(s) { const p = s.p, n = { peony: 320, ring: 160, willow: 260, duo: 380 }[s.type];
    if (s.type === 'ring') { const a = randDir(new T.Vector3()), b = new T.Vector3().crossVectors(a, new T.Vector3(0, 1, 0)).normalize(), c = new T.Vector3().crossVectors(a, b);
      for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2; tv.copy(b).multiplyScalar(Math.cos(t) * 24).addScaledVector(c, Math.sin(t) * 24); spark(p, tv, s.c1, rand(1.6, 2.1), .965, .3); } }
    else for (let i = 0; i < n; i++) { const willow = s.type === 'willow', inner = s.type === 'duo' && i % 3 === 0;
      randDir(tv).multiplyScalar((willow ? 15 : 23) * (inner ? .5 : rand(.88, 1.04)));
      spark(p, tv, willow ? GOLD : inner ? s.c2 : s.c1, willow ? rand(3, 4) : rand(1.7, 2.4), willow ? .955 : .968, willow ? .7 : .35, willow || Math.random() < .15 ? 1 : 0); }
    flash.position.copy(p); flash.color.copy(s.type === 'willow' ? GOLD : s.c1).multiplyScalar(.45); flash.intensity = 3.2;
    sfx.bang(p.distanceTo(camera.position) / 343); }
  let fwPlan = [];
  function planFireworks(t0) { fwPlan = [];
    const types = ['peony', 'ring', 'peony', 'willow', 'duo', 'peony', 'ring', 'duo', 'willow', 'peony'];
    types.forEach((type, i) => fwPlan.push({ t: t0 + i * .55 + rand(0, .25), x: rand(-46, 46), z: SCREEN.z + rand(-10, 25), apex: rand(30, 46), type }));
    for (let i = 0; i < 6; i++) fwPlan.push({ t: t0 + 6 + i * .12, x: (i - 2.5) * 16, z: SCREEN.z + rand(0, 15), apex: rand(38, 48), type: i % 2 ? 'willow' : 'duo' });   // 收尾齐放
    fwPlan.sort((a, b) => a.t - b.t); }
  function updateFireworks(dt, t) {
    while (fwPlan.length && fwPlan[0].t <= t) { const f = fwPlan.shift(); launch(f.x, f.z, f.apex, f.type, PAL[Math.floor(Math.random() * PAL.length)], PAL[Math.floor(Math.random() * PAL.length)]); }
    for (let i = shells.length - 1; i >= 0; i--) { const s = shells[i]; s.v.y -= 9.8 * dt; s.p.addScaledVector(s.v, dt);
      if (Math.random() < .9) spark(s.p, tmp.set(rand(-1.5, 1.5), rand(-3, -1), rand(-1.5, 1.5)), TRAIL, rand(.3, .6), .95, .2);
      if (s.v.y <= 2) { burst(s); shells.splice(i, 1); } }
    for (let i = 0; i < fw.n; i++) { fw.age[i] += dt;
      if (fw.age[i] >= fw.life[i]) { const last = --fw.n; if (i !== last) { for (let k = 0; k < 3; k++) { fw.pos[i * 3 + k] = fw.pos[last * 3 + k]; fw.vel[i * 3 + k] = fw.vel[last * 3 + k]; fw.base[i * 3 + k] = fw.base[last * 3 + k]; }
          fw.life[i] = fw.life[last]; fw.age[i] = fw.age[last]; fw.drag[i] = fw.drag[last]; fw.grav[i] = fw.grav[last]; fw.flick[i] = fw.flick[last]; } i--; continue; }
      const j = i * 3, d = Math.pow(fw.drag[i], dt * 60); fw.vel[j] *= d; fw.vel[j + 1] = fw.vel[j + 1] * d - 9.8 * fw.grav[i] * dt; fw.vel[j + 2] *= d;
      fw.pos[j] += fw.vel[j] * dt; fw.pos[j + 1] += fw.vel[j + 1] * dt; fw.pos[j + 2] += fw.vel[j + 2] * dt;
      let f = Math.pow(1 - fw.age[i] / fw.life[i], 1.6); if (fw.flick[i] && fw.age[i] > fw.life[i] * .5 && Math.random() < .5) f *= .15;
      fw.col[j] = fw.base[j] * f; fw.col[j + 1] = fw.base[j + 1] * f; fw.col[j + 2] = fw.base[j + 2] * f; }
    fwGeo.setDrawRange(0, fw.n); fwGeo.attributes.position.needsUpdate = true; fwGeo.attributes.color.needsUpdate = true;
    flash.intensity *= Math.exp(-dt * 5); }

  /* —— 声音：飞机由远及近的轰鸣（过头顶后变闷），烟花升空的哨声和隔一会儿才传到的爆炸声 —— */
  const sfx = { ctx: null, out: null, nb: null,
    init(ctx) { this.ctx = ctx; if (!ctx) return; this.out = ctx.createGain(); this.out.gain.value = .9; this.out.connect(ctx.destination);
      const b = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), d = b.getChannelData(0); let last = 0;
      for (let i = 0; i < d.length; i++) { last = (last + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; } this.nb = b; },   // 褐噪声，比白噪声更像轰鸣
    white() { if (this.wb) return this.wb; const c = this.ctx, b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return this.wb = b; },
    // 人群：几层带通白噪声，各自被慢速起伏调制，像很多人的嗓音混在一起；level 0–1
    crowd(level) { const c = this.ctx; if (!c) return;
      if (!this.cg) { this.cg = c.createGain(); this.cg.gain.value = 0; this.cg.connect(this.out);
        [[450, 1.4, .7], [900, 1.8, 1.1], [1700, 2.4, 1.6], [2900, 3, .45]].forEach(([f, q, lf]) => { const n = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
          n.buffer = this.white(); n.loop = true; bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; g.gain.value = .5; lfo.frequency.value = lf; lg.gain.value = .35;
          lfo.connect(lg); lg.connect(g.gain); n.connect(bp); bp.connect(g); g.connect(this.cg); n.start(); lfo.start(); this.crowdSrc = (this.crowdSrc || []).concat(n, lfo); }); }
      this.cg.gain.setTargetAtTime(level * .55, c.currentTime, .25); },
    stopCrowd() { if (!this.cg) return; this.crowdSrc.forEach(n => n.stop()); this.cg.disconnect(); this.cg = null; this.crowdSrc = []; },
    clap() { const c = this.ctx; if (!c) return; const t = c.currentTime + Math.random() * .05, n = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
      n.buffer = this.white(); bp.type = 'bandpass'; bp.frequency.value = rand(900, 2200); bp.Q.value = 1.2; g.gain.setValueAtTime(rand(.03, .09), t); g.gain.exponentialRampToValueAtTime(.0001, t + .07);
      n.connect(bp); bp.connect(g); g.connect(this.out); n.start(t, Math.random()); n.stop(t + .08); },
    woo() { const c = this.ctx; if (!c) return; const t = c.currentTime, o = c.createOscillator(), v = c.createOscillator(), vg = c.createGain(), g = c.createGain(), f0 = rand(380, 700);   // 远处有人“喔——”地喊
      o.type = 'triangle'; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * 1.5, t + .35); o.frequency.linearRampToValueAtTime(f0 * 1.2, t + 1);
      v.frequency.value = 6; vg.gain.value = 12; v.connect(vg); vg.connect(o.frequency);
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.025, t + .12); g.gain.exponentialRampToValueAtTime(.0001, t + 1.1);
      o.connect(lp); lp.connect(g); g.connect(this.out); o.start(t); v.start(t); o.stop(t + 1.2); v.stop(t + 1.2); },
    swish() { const c = this.ctx; if (!c) return; const t = c.currentTime, n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();   // 拉窗帘的沙沙声
      n.buffer = this.white(); n.loop = true; f.type = 'bandpass'; f.Q.value = .8; f.frequency.setValueAtTime(600, t); f.frequency.linearRampToValueAtTime(2400, t + 2.6);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.05, t + .5); g.gain.exponentialRampToValueAtTime(.0001, t + 3); n.connect(f); f.connect(g); g.connect(this.out); n.start(t); n.stop(t + 3.1); },
    noise(t, dur) { const n = this.ctx.createBufferSource(); n.buffer = this.nb; n.loop = true; n.start(t); n.stop(t + dur); return n; },
    plane() { const c = this.ctx; if (!c) return; const t = c.currentTime, mid = t + 2.6, end = t + 10;   // 大约 2.6 秒后到头顶
      const n = this.noise(t, end - t), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(1600, mid); f.frequency.exponentialRampToValueAtTime(260, end);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.9, mid); g.gain.exponentialRampToValueAtTime(.0001, end); n.connect(f); f.connect(g); g.connect(this.out);
      const o = c.createOscillator(), og = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(190, t); o.frequency.linearRampToValueAtTime(150, mid + .4); o.frequency.linearRampToValueAtTime(120, end);   // 涡扇的嗡声，过头顶后音调下沉
      const of = c.createBiquadFilter(); of.type = 'lowpass'; of.frequency.value = 600; og.gain.setValueAtTime(.0001, t); og.gain.exponentialRampToValueAtTime(.05, mid); og.gain.exponentialRampToValueAtTime(.0001, end);
      o.connect(of); of.connect(og); og.connect(this.out); o.start(t); o.stop(end); },
    whistle() { const c = this.ctx; if (!c) return; const t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(rand(900, 1300), t); o.frequency.exponentialRampToValueAtTime(rand(2200, 3200), t + 1.4);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.012, t + .2); g.gain.exponentialRampToValueAtTime(.0001, t + 1.5); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + 1.6); },
    bang(delay) { const c = this.ctx; if (!c) return; const t = c.currentTime + delay, n = this.noise(t, 2), f = c.createBiquadFilter(), g = c.createGain();
      f.type = 'lowpass'; f.frequency.setValueAtTime(1400, t); f.frequency.exponentialRampToValueAtTime(120, t + 1.6);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(rand(.6, 1), t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + 1.8); n.connect(f); f.connect(g); g.connect(this.out);
      if (Math.random() < .5) for (let k = 0; k < 14; k++) { const tt = t + .5 + Math.random() * 1.2, cn = this.noise(tt, .05), cg = c.createGain(), hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2500;   // 噼啪声
        cg.gain.setValueAtTime(.08, tt); cg.gain.exponentialRampToValueAtTime(.0001, tt + .04); cn.connect(hp); hp.connect(cg); cg.connect(this.out); } } };

  /* —— 银幕画面：开场的片头卡；选了视频后换成视频画面 —— */
  function drawCard() { const g = scrCanvas.getContext('2d'), W = 1024, H = 576, bg = g.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, W * .7);
    bg.addColorStop(0, '#1b2a44'); bg.addColorStop(1, '#05070d'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.textAlign = 'center'; g.fillStyle = '#e9f4ff'; g.font = '600 92px Rajdhani, "Noto Sans SC", sans-serif'; g.fillText('AI JARVIS', W / 2, H / 2 - 10);
    g.font = '300 40px "Noto Sans SC", sans-serif'; g.fillStyle = '#9fc4e8'; g.fillText('露 天 放 映 厅', W / 2, H / 2 + 60);
    g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(W / 2 - 160, H / 2 + 100, 320, 2); scrTex.needsUpdate = true; }
  drawCard();

  const video = document.createElement('video'); video.playsInline = true; video.loop = true; video.crossOrigin = 'anonymous';
  const vidTex = new T.VideoTexture(video); vidTex.encoding = T.sRGBEncoding;

  function resize() { renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.fov = innerWidth / innerHeight < 1 ? 72 : 52; camera.updateProjectionMatrix(); }
  resize();

  return { setCurtains, bounce, canvas, renderer, scene, camera, composer, bloom, screen, screenMat, screenLight, scrTex, searchlights, beamU, plane, nav, people, lamps, planFireworks, updateFireworks, shells, fw, sfx, video, vidTex, drawCard, resize };
}

/* ================= 进出场与每帧更新 ================= */
const st = { on: false, t: 0, last: 0, mx: 0, my: 0, look: new T.Vector3(), opts: null, playing: false, skip: false };
const $ = s => document.querySelector(s);

function frame(now) {
  if (!st.on) return;
  const B = built, dt = Math.min(.05, Math.max(0, (now - st.last) / 1000)); st.last = now; const wall = now / 1000;
  // 先拉窗帘、观众欢呼；场景加载好、窗帘也拉开了，飞机才出场
  st.c += dt; if (st.ready && st.c >= CUR.wait) st.t += dt; const t = st.t, c = st.c;
  if (!st.planeSnd && t >= TL.plane[0] && t < TL.plane[1]) { st.planeSnd = true; B.sfx.plane(); }
  { const k = ez(sm(CUR.open[0], CUR.open[1], c)); if (k !== st.curK) { st.curK = k; B.setCurtains(k, wall); if (k > 0 && !st.swished) { st.swished = true; B.sfx.swish(); } } }
  const cheer = st.c > 50 ? 0 : sm(CUR.open[0], CUR.open[0] + 1.5, c) * (t <= 0 ? 1 - .3 * sm(CUR.open[1], CUR.wait + 1, c) : 0)   // 窗帘拉开时欢呼，等加载时小一点
    + .9 * Math.exp(-Math.pow((t - (TL.plane[0] + 2.6)) / 1.3, 2)) + .75 * sm(TL.fireworks[0] + .5, TL.fireworks[0] + 1.5, t) * (1 - sm(TL.screenOn, TL.ui + 2, t));
  B.sfx.crowd(cheer); B.bounce(cheer, wall);
  if (Math.random() < dt * 40 * cheer) B.sfx.clap(); if (Math.random() < dt * .9 * cheer) B.sfx.woo();
  // 镜头：飞机来时抬头看夜空，飞机过后慢慢落回银幕；之后跟着鼠标轻轻环顾
  const k = 1 - lookUp(t);
  st.look.lerpVectors(SKY_TGT, REST.tgt, k);
  const cam = B.camera; cam.position.set(REST.pos.x + st.mx * 1.2 * k, REST.pos.y - .35 * (1 - k) - st.my * .4 * k, REST.pos.z + .6 * (1 - k));
  cam.lookAt(st.look.x + st.mx * 26 * k, st.look.y - st.my * 10 * k, st.look.z);
  // 飞机：从身后高空掠过头顶，飞向银幕那边
  { const [a, b] = TL.plane, p = (t - a) / (b - a); B.plane.visible = p > 0 && p < 1;
    if (B.plane.visible) { B.plane.position.set(lerp(-30, 24, p), lerp(78, 96, p), lerp(150, -700, p)); B.plane.lookAt(lerp(-30, 24, p + .1), lerp(78, 96, p + .1), lerp(150, -700, p + .1)); B.plane.rotation.z += .08;
      const n = B.nav; n.strobe.visible = wall % 1.1 < .07 || (wall % 1.1 > .16 && wall % 1.1 < .22); n.beaconT.visible = n.beaconB.visible = wall % 1.3 < .25; } }
  // 观众：飞机过时抬头看，烟花时右边那位举手指着天空，之后看银幕时轻轻晃
  const up = lookUp(t), arms = sm(CUR.open[0] + .4, CUR.open[0] + 1.2, c) * (1 - sm(CUR.wait - .5, CUR.wait + .5, c)), fwUp = sm(TL.fireworks[0], TL.fireworks[0] + 1, t) * (1 - sm(TL.fireworks[1] - 1, TL.fireworks[1] + 1, t));
  B.people.forEach(p => { p.head.rotation.x = -.75 * up - .25 * fwUp + Math.sin(wall * .4 + p.ph) * .03; p.head.rotation.y = Math.sin(wall * .23 + p.ph) * .08 + (p.i === 1 ? .25 * fwUp : 0);
    p.arms.forEach((a, j) => { const s = j ? 1 : -1, wave = arms * (2.5 + Math.sin(wall * 10 + p.ph + j) * .25);   // 窗帘拉开时举起双手欢呼
      a.rotation.x = -Math.max(wave, p.i === 2 && j ? 2.3 * fwUp : 0); a.rotation.z = s * (.2 + .25 * arms) + (p.i === 2 && j ? .3 * fwUp : 0); }); });
  if (B.people[0]) B.people[0].head.rotation.z = -.28 * sm(TL.ui, TL.ui + 2, t);   // 左边那位开场后靠到同伴肩上
  // 探照灯：开场时扫向夜空，之后慢慢收起
  const sl = 1 - sm(TL.screenOn, TL.screenOn + 4, t) * .75;
  B.searchlights.forEach(s => { s.u.uA.value = sm(CUR.open[0] + 1, CUR.open[1], c) * sl; s.pivot.rotation.z = s.s * .25 + Math.sin(wall * .5 + s.ph) * .35; s.pivot.rotation.x = Math.sin(wall * .37 + s.ph) * .25; });
  // 烟花
  B.updateFireworks(dt, t);
  // 银幕亮起：先闪两下再稳定
  const on = t < TL.screenOn ? 0 : Math.min(1, (t - TL.screenOn) / 1.2) * (t - TL.screenOn < .4 ? (Math.random() < .5 ? .2 : 1) : 1);
  B.screenMat.color.setScalar(on * (st.playing ? 1 : .85)); B.screenLight.intensity = on * (st.playing ? 2.2 : 1.6); B.beamU.uA.value = on; B.beamU.uT.value = wall;
  B.lamps.forEach((l, i) => l.intensity = .8 + .15 * Math.sin(wall * 9 + i * 2) * Math.sin(wall * 5.3 + i));
  if (t >= TL.ui && !document.body.classList.contains('scene-ui')) { document.body.classList.add('scene-ui'); $('#panel').setAttribute('aria-hidden', 'false'); }
  B.composer.render(dt);
  requestAnimationFrame(frame);
}

function skipIntro() { if (st.t >= TL.ui) return; st.c = 99; st.t = TL.ui; st.planeSnd = true; built.shells.length = 0; built.fw.n = 0; built.planFireworks(1e9); }

function renderPanel(body) {
  body.innerHTML = `<div class="code">SCENE · CINEMA</div><h2>放映厅</h2><p class="lead">露天影院的 VIP 高台。可以把本地视频放到远处的大银幕上，按空格或点画面可以跳过开场。</p><div class="rule"></div>
    <div class="row"><label class="btn" for="cineFile">在大银幕播放本地视频<input id="cineFile" type="file" accept="video/*" hidden></label><button class="btn ghost" id="cineAgain">重看开场</button></div>
    <p class="note" id="cineNow"></p>`;
  $('#cineFile').onchange = e => { const f = e.target.files[0]; if (f) play(f); };
  $('#cineAgain').onclick = () => start(true);
}

function play(file) { const B = built;
  if (B.video.src) URL.revokeObjectURL(B.video.src);
  B.video.src = URL.createObjectURL(file); B.video.play().catch(() => {});
  B.video.onloadedmetadata = () => { const a = B.video.videoWidth / B.video.videoHeight / (SCREEN.w / SCREEN.h); B.screen.scale.set(Math.min(1, a), Math.min(1, 1 / a), 1); };   // 按片子比例缩小银幕上的画面，不拉伸
  B.screenMat.map = B.vidTex; B.screenMat.needsUpdate = true; st.playing = true; document.body.classList.add('scene-playing'); $('#cineNow').textContent = '正在放映：' + file.name; }

function stopVideo() { const B = built; if (!st.playing) return; B.video.pause(); URL.revokeObjectURL(B.video.src); B.video.removeAttribute('src'); B.video.load();
  B.screenMat.map = B.scrTex; B.screenMat.needsUpdate = true; B.screen.scale.set(1, 1, 1); st.playing = false; document.body.classList.remove('scene-playing'); }

function start(replay) { const B = built;
  st.t = 0; st.c = 0; st.curK = -1; st.planeSnd = st.swished = false; st.last = performance.now(); B.shells.length = 0; B.fw.n = 0;
  if (!replay) document.body.classList.remove('scene-ui');
  B.planFireworks(TL.fireworks[0]); if (reduce) skipIntro();
}

const onKey = e => { if (!st.on) return; if (e.key === 'Escape') exit(); else if (e.key === ' ' || e.key === 'Enter') { if (e.target === document.body || e.target === built.canvas) { skipIntro(); e.preventDefault(); } } };
const onMove = e => { st.mx = e.clientX / innerWidth - .5; st.my = e.clientY / innerHeight - .5; };

function enter(opts) {
  if (!built) built = build();
  st.opts = opts; st.on = true; st.mx = st.my = 0;
  built.sfx.init(opts.audio || null);
  renderPanel(opts.body);
  document.body.classList.add('scene'); built.canvas.style.display = 'block';
  // “加载完成”：字体到位、着色器编译完、头两帧画出来。以后场景要加载贴图或片子，也在这里等
  st.ready = false; built.renderer.compile(built.scene, built.camera);
  Promise.all([document.fonts && document.fonts.ready, new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))]).then(() => { built.drawCard(); st.ready = true; });
  start(false); requestAnimationFrame(frame);
  addEventListener('keydown', onKey); addEventListener('pointermove', onMove, { passive: true }); addEventListener('resize', built.resize);
  built.canvas.onclick = skipIntro;
}

function exit() {
  if (!st.on) return; st.on = false; stopVideo(); built.sfx.stopCrowd();
  removeEventListener('keydown', onKey); removeEventListener('pointermove', onMove); removeEventListener('resize', built.resize);
  built.canvas.style.display = 'none'; document.body.classList.remove('scene', 'scene-ui'); $('#panel').setAttribute('aria-hidden', 'true');
  st.opts.onExit && st.opts.onExit();
}

window.__cinema = { enter, exit, skipIntro, get t() { return st.t; } };
})();
