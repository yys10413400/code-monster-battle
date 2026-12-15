// 먹물 보스: 그림은 코덱스로 그렸고(img/), 여기서는 젤리처럼 휘고 맞고 납작해지는 움직임을 맡아요
const Monster = (() => {
const W = 1600, H = 900, TAU = 6.2832, GROUND = .822, FACES = ['smug', 'hit', 'panic', 'eat', 'flat'];
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, k) => a + (b - a) * k;
const out = k => 1 - (1 - k) ** 3, back = k => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2, F = n => n / 60; // 격투 게임처럼 60분의 1초를 한 칸으로 세요
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, S = (...a) => Sound.fx(...a), stage = $('#stage');
const FONT = "'Black Han Sans','Malgun Gothic',sans-serif", TEXT = "'Noto Sans KR','Malgun Gothic',sans-serif", RED = '#e5310f', INK = '#0a0a0c', COBALT = '#1f5bff', PAPER = '#f6eee2';
const bg = $('#back').getContext('2d'), fx = $('#front').getContext('2d'), IMG = {};

/* ---------- 시간: 멈춤과 느린 화면은 모두 여기서 ---------- */
let now = 0, real = 0, freeze = 0, slow = 1, jobs = [], tweens = [];
const at = (s, f) => jobs.push({ t: now + s, f }), tween = (d, f, done) => tweens.push({ t0: now, d, f, done });
const stop = n => { freeze = Math.max(freeze, F(n)); };

/* ---------- 보스 그리기: 그림을 그물에 붙이고 그물을 휘어요 ---------- */
const cv = $('#boss'); let gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true });
const VS = `attribute vec2 p;attribute vec3 q;uniform vec4 box;uniform vec4 camv;uniform vec4 body;uniform vec2 tip;uniform vec4 hit[6];uniform vec2 dir[6];uniform float t;varying vec2 uv;varying vec2 at;varying float dim;
void main(){vec2 o=p;float up=max(0.,${GROUND}-p.y),low=step(${GROUND},p.y)*(p.y-${GROUND});
 float w=smoothstep(.42,.12,p.x)*smoothstep(.5,.25,p.y);                       // 머리 끝은 한 박자 늦게 따라와요
 o+=tip*w;
 o.x+=sin(p.y*9.+t*2.1)*.0045*up*2.+sin(p.x*13.-t*1.7)*.002; o.y+=sin(p.x*8.+t*1.9)*.004*up*2.;
 for(int i=0;i<6;i++){vec2 d=p-hit[i].xy;float r=length(d),a=hit[i].z,s=hit[i].w;
  o+=dir[i]*a*exp(-r*r/.022)*exp(-s*6.)*cos(s*17.);                              // 맞은 자리가 움푹
  o+=normalize(d+.0001)*a*.42*sin(r*26.-s*24.)*exp(-s*3.4)*smoothstep(0.,.05,s)*exp(-r*1.6)*min(1.,up*6.+.15);} // 물결이 온몸으로
 up=${GROUND}-o.y; o.x=.5+(o.x-.5)*body.y*(1.+(1.-body.x)*.25*(1.-up*1.2))+body.z*up*up*1.7+body.w; o.y=${GROUND}-up*body.x;
 vec2 s=(o-vec2(.5,${GROUND}))*box.z+box.xy; s=(s-vec2(800.,450.))*camv.z+vec2(800.,450.)+camv.xy;
 at=p;uv=q.xy;dim=q.z;gl_Position=vec4(s.x/800.-1.,1.-s.y/450.,0.,1.);}`;
// 몸 색. deep 속빛, lite 밝은 반사, ink 튀는 먹물, text 몸속 글자 [번짐, 테두리, 글자]. body 몸속 블록
const SKINS = {
  pink: { name: '자주', deep: [.95, .06, .46], lite: [1, .66, .86], ink: '#c8105f', body: ['#e0307f', '#8f0c48'], text: ['#ff2a86', '#38031b', '#ffe4f0'] },
};
let skin = SKINS.pink;
const FS = `precision mediump float;uniform sampler2D tex;uniform float glow,flash,lit,tint;uniform vec3 deep,lite;varying vec2 uv;varying vec2 at;varying float dim;
void main(){vec4 c=texture2D(tex,uv);c.rgb*=c.a;
 if(lit<.5){float b=clamp(c.b-max(c.r,c.g),0.,1.);c.rgb-=vec3(b*.35,b*.6,b)*(1.-glow)*.8;
  if(tint>.5&&c.b>c.r){float w=min(c.r,min(c.g,c.b)),t=c.b-w,h=clamp((c.g-w)/max(t,.001),0.,1.);c.rgb=min(vec3(w)+t*mix(deep,lite,h*h),vec3(c.a));} // 파란 만큼만 다른 색으로
  c.rgb=mix(c.rgb,vec3(c.a),flash);}
 else{c*=dim;c.rgb=mix(c.rgb,vec3(c.a),flash);}
 gl_FragColor=c;}`;
let prog, U, LP, LQ, gridB, letB; const TEX = {}, N = 56, grid = [];
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 0], [1, 1], [0, 1]]) { const u = (x + a) / N, v = (y + b) / N; grid.push(u, v, u, v, 1); }
function setup() {
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); return o; };
  prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); gl.useProgram(prog);
  U = new Proxy({}, { get: (o, k) => k in o ? o[k] : o[k] = gl.getUniformLocation(prog, k) }); LP = gl.getAttribLocation(prog, 'p'); LQ = gl.getAttribLocation(prog, 'q');
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enableVertexAttribArray(LP); gl.enableVertexAttribArray(LQ);
  const buf = data => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); return b; };
  gridB = buf(new Float32Array(grid)); letB = buf(new Float32Array(1));
  for (const f of FACES) TEX[f] = texture(IMG[f]); TEX.atlas = texture(atlas);
}
function texture(src) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); return t; }
const bind = b => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.vertexAttribPointer(LP, 2, gl.FLOAT, false, 20, 0); gl.vertexAttribPointer(LQ, 3, gl.FLOAT, false, 20, 8); };

/* ---------- 몸속 글자 ---------- */
const CH = [...'→↑?1↻5만←2<+약↓3>0'], cell = {}; let atlas; // 글자 열여섯 개를 한 장에
let belly = 'pop'; // 먹은 것: pop 맞을 때만 블록이 튀어나옴, block 몸속에 블록, bit 몸속에 0과 1
const BLOCK = new Path2D('M24 48H52L62 62H88L98 48H168Q180 48 180 60V132Q180 144 168 144H98L88 158H62L52 144H24Q12 144 12 132V60Q12 48 24 48Z'), ARROW = new Path2D('M-46 -12H8V-32L50 0L8 32V12H-46Z');
function glyphs() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'), [glow, dark, lite] = skin.text; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = x.lineCap = 'round';
  CH.forEach((ch, i) => {
    const X = i % 4 * 256 + 128, Y = (i / 4 | 0) * 256 + 128; cell[ch] = [X - 128, Y - 128]; x.save(); x.translate(X, Y);
    if (belly === 'bit') { x.rotate(i * 2.399 % .5 - .25); x.font = '700 190px Consolas, Menlo, monospace'; x.lineWidth = 14; x.strokeStyle = dark; x.globalAlpha = .55; x.strokeText(i % 2, 0, 8); x.globalAlpha = 1; x.shadowColor = glow; x.shadowBlur = 24; x.fillStyle = lite; x.globalAlpha = .85; x.fillText(i % 2, 0, 8); }
    else { // 블록은 몸과 같은 색이라 젤리에 잠긴 것처럼 보여요
      x.rotate(i * 2.399 % 1.1 - .55); x.save(); x.scale(1.12, 1.12); x.translate(-96, -102); const g = x.createLinearGradient(0, 48, 0, 150); g.addColorStop(0, skin.body[0]); g.addColorStop(1, skin.body[1]); x.lineWidth = 9; x.strokeStyle = dark; x.stroke(BLOCK); x.fillStyle = g; x.fill(BLOCK); x.strokeStyle = lite; x.globalAlpha = .6; x.lineWidth = 5; x.beginPath(); x.moveTo(24, 74); x.lineTo(24, 60); x.lineTo(46, 60); x.stroke(); x.restore();
      x.translate(0, 0); x.fillStyle = x.strokeStyle = lite; x.globalAlpha = .92; const k = i % 6;
      if (k < 4) { x.rotate([0, -1.5708, 3.1416, 1.5708][k]); x.scale(k % 2 ? .78 : 1.1, k % 2 ? .78 : 1.1); x.fill(ARROW); }
      else if (k === 4) { x.lineWidth = 13; x.beginPath(); x.arc(0, 0, 31, -.4, 4.6); x.stroke(); x.beginPath(); x.moveTo(-4, -50); x.lineTo(24, -31); x.lineTo(-4, -12); x.fill(); } // 반복
      else { x.lineWidth = 14; x.beginPath(); x.moveTo(-54, -14); x.lineTo(50, -14); x.moveTo(-54, 16); x.lineTo(12, 16); x.stroke(); } // 글줄
    }
    x.restore();
  }); atlas = c;
}
const slots = []; { // 앞줄은 크고 밝게, 뒷줄은 작고 흐리게: 투명한 몸속의 깊이
  const ok = (x, y, m) => { const half = lerp(.16, .41, clamp((y - .3) / .46, 0, 1)); return Math.abs(x - .5) < half - m && y < .79 - m * .5 && !(x > .27 && x < .76 && y < .56 + m * .4); };
  for (const [n, size, gap] of [[8, .155, .15]]) for (let k = 0, i = 0; i < n && k < 6000; k++) { const g = gap * (1 - k / 12000), s = { x: rnd(.08, .92), y: rnd(.42, .78), size: size * rnd(.88, 1.12), far: size < .06 }; if (ok(s.x, s.y, size * .56) && slots.every(o => o.far !== s.far || Math.hypot(o.x - s.x, o.y - s.y) > g)) { slots.push(s); i++; } }
}
let stuck = [], shown = 48, count = 48, goal = 48; // count 지금 남은 수, goal 이번 공격이 끝나면 남을 수
const addLetter = ch => { const used = new Set(stuck.map(l => l.s)), s = slots.find(o => !used.has(o)) || slots[rnd(0, slots.length) | 0]; stuck.push({ ch, s, x: s.x, y: s.y, size: 0, ph: rnd(0, 9) }); };
function drawLetters() {
  const v = []; for (const l of [...stuck].sort((a, b) => a.size - b.size)) { const r = l.size / 2, x = l.x + Math.sin(real * .9 + l.ph) * .004, y = l.y + Math.cos(real * 1.1 + l.ph) * .005, [cx, cy] = cell[l.ch], d = l.s.far ? .3 : 1;
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 0], [1, 1], [0, 1]]) v.push(x - r + a * l.size, y - r + b * l.size, (cx + a * 256) / 1024, (cy + b * 256) / 1024, d); }
  if (!v.length) return; gl.bindBuffer(gl.ARRAY_BUFFER, letB); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.DYNAMIC_DRAW); bind(letB); gl.bindTexture(gl.TEXTURE_2D, TEX.atlas); gl.uniform1f(U.lit, 1); gl.drawArrays(gl.TRIANGLES, 0, v.length / 5);
}

/* ---------- 보스의 몸과 표정 ---------- */
// 장면마다 보스가 서는 자리 [가로, 바닥, 크기]. 글을 읽을 때는 작게 옆으로, 때릴 때는 크게 가운데로
const SPOT = { grid: [1180, 800, 200], test: [1230, 884, 500], lobby: [440, 872, 780], ask: [1250, 872, 670], hit: [900, 852, 1180], ans: [1290, 872, 600], tap: [860, 872, 940], cheer: [800, 884, 880], fin: [400, 872, 640] };
let mode = 'lobby', quiet = 1, talkEnd = 0;
const B = { x: 440, y: 872, size: 780, grow: 1, s: 1, v: 0, to: 1, k: 210, c: 9, lean: 0, lv: 0, push: 0, pv: 0, tx: 0, ty: 0, tvx: 0, tvy: 0, flash: 0 };
let face = 'smug', faceEnd = 0, dents = [];
const rest = () => count > 20 ? 'smug' : 'panic', look = (f, s) => { face = f; faceEnd = now + s; };
const toScreen = (x, y) => [B.x + (x - .5) * B.size * B.grow, B.y + (y - GROUND) * B.size * B.grow * B.s];

/* ---------- 카메라 ---------- */
let trauma = 0, zoom = 1, zoomTo = 1; const cam = { x: 0, y: 0, z: 1 };
const world = g => { const k = g.canvas.width / W; g.setTransform(k * cam.z, 0, 0, k * cam.z, k * (800 * (1 - cam.z) + cam.x), k * (450 * (1 - cam.z) + cam.y)); }, flatT = g => { const k = g.canvas.width / W; g.setTransform(k, 0, 0, k, 0, 0); };

/* ---------- 먹물 ---------- */
let drops = [], blots = []; const stain = document.createElement('canvas'); stain.width = W; stain.height = H; const sx = stain.getContext('2d');
function blot(g, i, x, y, size, rot, color = INK) { g.save(); g.translate(x, y); g.rotate(rot); g.drawImage(IMG[color === INK ? 'splat' : 'splatBlue'], i % 3 * 418, (i / 3 | 0) * 418, 418, 418, -size / 2, -size / 2, size, size); g.restore(); }
function mark(x, y, size, i = rnd(0, 9) | 0) { blot(sx, i, x, y, size, rnd(0, TAU), Math.random() < .08 ? COBALT : INK); }
function splash(x, y, dx, dy, n, power) {
  for (let i = 0; i < n; i++) { const a = Math.atan2(dy, dx) + rnd(-1, 1) * (i % 3 ? .75 : 2.6), v = rnd(260, 1150) * power; drops.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 160 * power, r: (Math.random() < .25 ? rnd(16, 30) : rnd(4, 14)) * (.6 + power * .5), life: rnd(.35, .9), t: 0, blue: Math.random() < .14 }); }
  blots.push({ x: x + dx * 40, y: y + dy * 40, size: 250 * power + 110, i: [0, 2, 4, 8][rnd(0, 4) | 0], r: rnd(0, TAU), t: 0, d: .5 }); // 등 뒤의 먹물 자국은 0.5초
}

/* ---------- 큰 글씨 ---------- */
let words = [];
const say = (txt, x, y, size, o = {}) => words.push({ txt, x, y, size, t: 0, d: .7, rot: rnd(-.16, .02), color: INK, ...o });

/* ---------- 빠져나온 글자와 연필 ---------- */
let loose = [], pens = [];
let SHOW = 8; const refill = () => { while (stuck.length < Math.min(SHOW, count)) addLetter(CH[poolN++ % CH.length]); }; let poolN = 0;
function knock(n, hx, hy, dx, power) { // 수는 다 줄지만, 화면에는 몇 개만 크게 튀어나와요
  count = Math.max(0, count - n); stuck.sort((a, b) => Math.hypot(a.x - hx, a.y - hy) - Math.hypot(b.x - hx, b.y - hy));
  (belly === 'pop' ? Array.from({ length: count ? Math.min(n, 3) : 8 }, () => ({ ch: CH[poolN++ % CH.length], x: clamp(hx, .3, .7) + rnd(-.1, .1), y: clamp(hy, .4, .7) + rnd(-.08, .08), size: rnd(.13, .17) })) : stuck.splice(0, count ? Math.min(n, 2) : SHOW)).forEach((l, i) => { const [x, y] = toScreen(l.x, l.y); loose.push({ ch: l.ch, x, y, vx: rnd(-420, 120) * power + dx * 160, vy: rnd(-900, -480) * power, w: rnd(-5, 5), a: 0, size: Math.max(.1, l.size) * B.size * .95, t: -i * .03 }); at(i * .05, () => S('pop', i)); });
  at(.5, refill);
}
const SPOTS = [[.2, .62], [.36, .42], [.16, .72], [.6, .3], [.28, .66], [.5, .6], [.33, .25], [.7, .5]]; let spot = 0;
// 한 방. o: 세기(0~1), 멈춤(칸), 떨어질 글자, 큰 글씨
function hitAt(o, done) {
  const [hx, hy] = o.at || SPOTS[spot++ % SPOTS.length], right = hx > .55, p = { c: o.c || 0, k: 0, rot: 0, gone: 0 }; pens.push(p);
  const sx0 = right ? W + 160 : -200, sy0 = rnd(250, 900); if (o.power > .3 || spot % 2) S('throw');
  tween(o.fly || .3, k => { const [tx, ty] = toScreen(hx, hy), e = k * k * .5 + k * .5; const px = p.x, py = p.y; p.x = lerp(sx0, tx, e); p.y = lerp(sy0, ty, e) - Math.sin(k * Math.PI) * 190; if (px != null) p.rot = Math.atan2(p.y - py, p.x - px) + Math.PI; }, () => {
    const a = p.rot + Math.PI, dx = Math.cos(a), dy = Math.sin(a), P = o.power, [x, y] = toScreen(hx, hy);
    if (dents.length > 5) dents.shift(); dents.push({ x: hx, y: hy, p: .07 + P * .16, dx, dy, t: 0 });
    stop(o.stop); trauma = Math.min(1, trauma + .18 + P * .5); B.v -= 1.2 + P * 4.4; B.lv += dx * (.5 + P * 2.2); B.pv += dx * P * .9; B.tvx -= dx * (1 + P * 3); B.tvy += 1.5 + P * 4; B.flash = calm ? 0 : .25 + P * .35;
    look('hit', .42 + P * .7); S('bonk', o.note || 0); splash(x, y, -dx * .6 + rnd(-.4, .4), -.8, 9 + P * 30 | 0, .5 + P * .75); if (o.drop) knock(o.drop, hx, hy, dx, .75 + P * .4);
    if (o.word) say(o.word, P > .8 ? 400 : 300, P > .8 ? 225 : 300, 90 + P * 135, { color: P > .8 ? RED : INK });
    p.v = [-dx * 520 + rnd(-100, 100), -rnd(520, 820)]; p.w = rnd(-14, 14); done?.(x, y);
  });
}

/* ---------- 장면 ---------- */
let burst = null, dark = 0, ham = null, baby = null, gulp = null, prize = null;
function scene(m) {
  mode = m; stage.dataset.m = m; prize = null; // 공격할 때만 먹물과 연필이 보여요
  if (m !== 'hit') { loose = []; pens = []; drops = []; blots = []; words = []; dark = 0; } if (m === 'ask') sx.clearRect(0, 0, W, H);
  if (m !== 'tap' && m !== 'hit') ham = null;
}
// 화면 속 글자 자리를 보스가 사는 1600×900 자리로 바꿔요
const spotOf = el => { const a = el?.getBoundingClientRect(), b = stage.getBoundingClientRect(), k = W / b.width; return a?.width ? { x: (a.x + a.width / 2 - b.x) * k, y: (a.y + a.height / 2 - b.y) * k } : { x: 800, y: 290 }; };

/* ---------- 공격 ---------- */
let acting = 0;
// 움직임이 끝나면 done을 한 번만 불러요. 창이 가려져 화면이 멈춰도 max초 뒤에는 다음으로 넘어가요
function act(max, f, done) {
  const id = ++acting, end = () => { if (id !== acting) return; acting++; clearTimeout(tm); count = goal; freeze = 0; slow = zoomTo = 1; dark = 0; burst = null; done?.(); }, tm = setTimeout(() => { jobs = []; tweens = []; gulp = ham = null; at(0, refill); if (!goal) { face = 'flat'; stuck = []; } end(); }, max * 1000); f(end);
}
const share = (k, n, i) => Math.floor((i + 1) * k / n) - Math.floor(i * k / n); // 떨어질 글자 k개를 n번에 나눠요
const COLORS = c => { const u = shuffle([...new Set(c)]), o = [...u, ...shuffle(c)]; return i => o[i % o.length] || 0; }; // 맞힌 학생의 연필이 색깔마다 먼저 한 번씩 날아가요
const A = {
  small(k, c, end) { for (let i = 0; i < 2; i++) at(i * .55, () => hitAt({ power: .12, stop: 4, drop: share(k, 2, i), c: c(i), note: i, word: i ? '' : '톡', at: [[.2, .6], [.14, .7]][i] })); at(1.5, () => { S('tick'); B.v += 1.6; B.tvx += 2; }); at(1.9, end); }, // 간지럽다는 듯 으쓱
  mid(k, c, end) { const n = 5; for (let i = 0; i < n; i++) at(i * .27, () => hitAt({ power: .3 + i * .06, stop: 5, drop: share(k, n, i), c: c(i), note: i * 2, word: i === n - 1 ? '철푸덕!' : '' })); at(n * .27 + 1.1, end); },
  big(k, c, end) { // 연속 공격이 쏟아지다가 → 숨 고르기 → 마지막 한 방
    const n = 7, last = Math.ceil(k / 2); for (let i = 0; i < n; i++) at(i * .13, () => hitAt({ power: .2, stop: 2, drop: share(k - last, n, i), c: c(i), note: i, fly: .24 }));
    at(n * .13 + .42, () => { dark = 1; zoomTo = 1.07; S('raise'); look('panic', 1); });
    at(n * .13 + .95, () => hitAt({ power: 1, stop: 13, drop: last, c: c(n), at: [.3, .5], fly: .26, note: 0, word: '콰앙!' }, (x, y) => { dark = 0; S('heavy'); burst = { x: x + 60, y, t: 0, d: 1.07, red: false }; zoom = 1.22; zoomTo = 1.13; slow = .22; B.pv += 1; B.lv += 2;
      jobs.push({ r: real + 1.07, f: () => { slow = 1; zoomTo = 1; splash(x, y, -.7, -.7, 26, 1.1); for (let i = 0; i < 2; i++) mark(rnd(1250, 1540), rnd(100, 500), rnd(170, 280)); S('splash'); } }); }));
    at(n * .13 + 2.2, end);
  },
  eat(word, from, end) { // 틀린 말을 꿀꺽하고 커져요
    look('eat', 1.05); B.v += 2; gulp = { t: 0, txt: word, ...from }; tween(.75, k => { gulp.t = k; }, () => { gulp = null; S('gulp'); look('smug', 1.2); count += 2; refill(); B.v += 5; B.tvy -= 4; trauma = .3; say('꿀꺽', 300, 300, 150, { d: .9 }); }); at(1.9, end);
  },
};
// r: 맞힌 비율, k: 떨어질 글자 수, colors: 맞힌 학생의 연필 색, eat: 보스가 먹는 틀린 말과 그 글자가 있던 곳
function strike({ r, k, colors, eat, from }, done) {
  const pos = eat && spotOf(from), c = COLORS(colors); goal = count - k + (eat ? 2 : 0); scene('hit');
  act(9, end => at(.4, () => { const fin = () => eat ? A.eat(eat, pos, end) : end(); colors.length ? A[r >= .85 ? 'big' : r >= .5 ? 'mid' : 'small'](k, c, fin) : fin(); }), done);
}
// 보스가 훔쳐 간 바른 말이 문장의 빈자리로 돌아와요
function give(txt, el, size, done) {
  const p = spotOf(el), [x, y] = toScreen(.4, .45), me = prize = { txt, x, y, X: p.x, Y: p.y, size, k: 0, z: .3 }; S('pop', 3); look('hit', .5);
  act(2.5, end => tween(.75, k => { me.k = k; me.z = lerp(.3, 1, out(k)); }, end), () => { if (prize !== me) return; prize = null; S('right', 2); done(); });
}

/* ---------- 뿅망치: 누를수록 커져요 ---------- */
let hamTo = .42;
function hammer() { scene('tap'); look('panic', 999); hamTo = .42; ham = { a: -.5, s: .3, y: 0, sq: 1, x: 0, hold: true }; S('raise'); B.v -= 2; }
function power(k, beep) { hamTo = .42 + k * .58; if (beep) { S('charge', k); B.tvx += 1.2; trauma = Math.max(trauma, .12 + k * .22); } }
function slam(full, k, done) { // 내려치기 5칸 → 멈춤 → 붉은 화면 → 납작. 덜 컸으면 튕겨 나와요
  goal = count - k; scene('hit'); look('panic', 9); ham.hold = false; const a0 = ham.a, s0 = ham.s;
  act(11, end => { if (full) dark = 1; zoomTo = .96; B.to = 1.08;
    tween(.4, t => { ham.a = lerp(a0, -1.5, out(t)); ham.s = lerp(s0, full ? 1 : .62, out(t)); ham.x = full ? 0 : out(t) * 270; }, () => at(.12, () => { S('swing'); tween(F(5), t => { ham.a = lerp(-1.5, full ? 0 : -.42, t * t); }, () => {
      dark = 0; zoomTo = 1; B.to = 1; S('squeak'); ham.sq = .55;
      const lift = () => tween(.45, t => { ham.a = -1.6 * back(t); ham.s = (full ? 1 : .62) * (1 - t * .4); ham.sq = lerp(.55, 1, back(t)); ham.y = -t * t * 700; }, () => { ham = null; });
      if (!full) { stop(7); trauma = .6; B.v -= 4; B.tvy += 4; look('hit', .9); knock(k, .5, .3, 0, 1); say('뿅', 420, 240, 170, { color: RED, d: .9 }); splash(B.x, B.y - 560, 0, -1, 16, .8); at(.3, lift); at(1.9, () => { S('tick'); B.v += 2; }); return at(2.4, end); }
      stop(15); trauma = 1; S('heavy'); face = 'flat'; faceEnd = now + 1e9; B.s = 1.5; B.v = 0; B.k = 260; B.c = 13; B.flash = calm ? 0 : .8;
      const x = B.x, y = B.y - 120; knock(count, .5, .5, 0, 1.35); burst = { x, y, t: 0, d: 1.25, red: true }; zoom = 1.25; zoomTo = 1.1; slow = .22; say('뿅!!', 800, 290, 360, { color: PAPER, d: 1.2, rot: -.14, edge: INK });
      splash(x - 240, y, -1, -.5, 34, 1.4); splash(x + 240, y, 1, -.5, 34, 1.4);
      jobs.push({ r: real + 1.25, f: () => { slow = 1; zoomTo = 1; S('splash'); lift(); for (let i = 0; i < 4; i++) at(.25 + i * .4, () => { splash(rnd(600, 1200), rnd(690, 800), 0, -1, 7, .7); S('pop', i); }); at(.5, () => S('dizzy'));
        at(2.1, () => { S('boing'); loose = []; baby = { x: 440, y: 850, t: 0 }; splash(440, 820, -.5, -1, 14, .6); at(.5, () => say('두고 보자~!', 330, 570, 110, { d: 1.4, rot: -.05, color: RED })); at(.9, () => S('flee')); }); at(4.6, end); } });
    }); })); }, done);
}
function reset(n) {
  acting++; jobs = []; tweens = []; stuck = []; dents = []; baby = gulp = prize = burst = ham = null; spot = freeze = dark = trauma = poolN = 0; slow = zoom = zoomTo = 1; face = 'smug'; faceEnd = 0; B.grow = 1; scene('ask');
  Object.assign(B, { s: 1, v: 0, to: 1, k: 210, c: 9, lean: 0, lv: 0, push: 0, pv: 0, tx: 0, ty: 0, tvx: 0, tvy: 0, flash: 0 }); count = shown = goal = n; refill();
}

/* ---------- 매 순간 ---------- */
function step(rt) {
  rt = Math.min(rt, .05); real += rt; let dt = rt * slow; if (freeze > 0) { freeze -= rt; dt = 0; } now += dt;
  for (const j of jobs.filter(j => j.r ? j.r <= real : j.t <= now)) { const i = jobs.indexOf(j); if (i < 0) continue; jobs.splice(i, 1); j.f(); }
  for (const w of [...tweens]) { if (!tweens.includes(w)) continue; const k = clamp((now - w.t0) / w.d, 0, 1); w.f(k); if (k === 1) { tweens.splice(tweens.indexOf(w), 1); w.done?.(); } }
  for (let i = 0; i < 4; i++) { const h = dt / 4; B.v += (-(B.s - B.to) * B.k - B.v * B.c) * h; B.s = clamp(B.s + B.v * h, face === 'flat' ? .5 : .74, 1.6); B.lv += (-B.lean * 130 - B.lv * 6) * h; B.lean = clamp(B.lean + B.lv * h, -.2, .2); B.pv += (-B.push * 60 - B.pv * 9) * h; B.push = clamp(B.push + B.pv * h, -.12, .12);
    B.tvx += (-B.tx * 90 - B.tvx * 4.5) * h; B.tx = clamp(B.tx + B.tvx * h, -.12, .12); B.tvy += (-B.ty * 90 - B.tvy * 4.5) * h; B.ty = clamp(B.ty + B.tvy * h, -.12, .16); }
  if (face !== 'flat') { B.grow += (lerp(.66, 1, clamp(count / 48, 0, 1.1)) - B.grow) * (1 - Math.exp(-dt * 3.5)); if (now > faceEnd) face = rest(); }
  { const g = SPOT[mode], e = 1 - Math.exp(-rt * 9); B.x = lerp(B.x, g[0], e); B.y = lerp(B.y, g[1], e); B.size = lerp(B.size, g[2], e); quiet = lerp(quiet, mode === 'hit' ? 0 : 1, e); }
  if (ham?.hold) { const e = 1 - Math.exp(-rt * 7); ham.s = lerp(ham.s, hamTo, e); ham.a = lerp(ham.a, -1.15 + Math.sin(real * 3) * .05, e); }
  if (real < talkEnd && !freeze) B.s += Math.sin(real * 26) * .0035;
  B.flash = Math.max(0, B.flash - rt * 11); dents = dents.filter(d => (d.t += dt) < 1.4);
  for (const l of stuck) { const e = 1 - Math.exp(-dt * 6); l.x = lerp(l.x, l.s.x, e); l.y = lerp(l.y, l.s.y, e); l.size = lerp(l.size, l.s.size, e); }
  for (const d of drops) { d.t += dt; d.vy += 1700 * dt; d.x += d.vx * dt; d.y += d.vy * dt; if (d.t > d.life && d.r > 8 && Math.random() < .05) mark(d.x, clamp(d.y, 20, 880), d.r * rnd(5, 9)); } drops = drops.filter(d => d.t < d.life && d.y < 960);
  blots = blots.filter(b => (b.t += dt) < b.d); words = words.filter(w => (w.t += rt) < w.d);
  for (const l of loose) { l.t += dt; if (l.t < 0) continue; l.vy += 2300 * dt; l.x += l.vx * dt; l.y += l.vy * dt; l.a += l.w * dt; const g = 866 - l.size * .22; if (l.y > g && l.vy > 0) { l.y = g; if (l.vy > 420) S('tick'); l.vy *= -.42; l.vx *= .72; l.w *= .5; if (Math.abs(l.vy) < 60) l.vy = 0; } } loose = loose.filter(l => l.t < 1.5);
  for (const p of pens) if (p.v) { p.gone += dt; p.v[1] += 2000 * dt; p.x += p.v[0] * dt; p.y += p.v[1] * dt; p.rot += p.w * dt; } pens = pens.filter(p => p.gone < .75);
  if (burst && (burst.t += rt) > burst.d) burst = null; if (baby) { baby.t += dt; if (baby.t > 3) baby = null; }
  shown += (count - shown) * (1 - Math.exp(-dt * 12)); { const t = String(Math.round(shown)), c = $('#num'); if (c && c.textContent !== t) c.textContent = t; stage.classList.toggle('boom', !!burst); }
  trauma = Math.max(0, trauma - rt * 1.5); zoom += (zoomTo - zoom) * (1 - Math.exp(-rt * 9)); const t2 = calm ? 0 : trauma * trauma; cam.x = Math.sin(real * 71) * 13 * t2; cam.y = Math.sin(real * 83) * 10 * t2; cam.z = calm ? 1 : zoom;
}
let kind = 'cursor';
const dress = k => { kind = k; return Promise.all(PENCILS.map((c, i) => new Promise(ok => { const m = new Image(); m.onload = () => { IMG['pen-' + i] = m; ok(); }; m.src = runnerArt(k, c); }))); }; // 날아가는 것 갈아입히기
function pencil(p) { // 앞머리가 맞은 자리에 닿게 그려요. 블록은 화살표가 뒤집혀도 괜찮아서 그대로 돌려요
  if (p.x == null) return; const w = kind === 'block' ? 250 : 220; fx.save(); fx.translate(p.x, p.y); fx.rotate(p.rot + Math.PI); fx.globalAlpha = 1 - clamp((p.gone - .45) / .3, 0, 1); fx.drawImage(IMG['pen-' + p.c], p.v ? -w / 2 : -w * .9, -w / 2, w, w); fx.restore();
}
function type(g, txt, x, y, size, color, k = 1) { g.save(); g.translate(x, y); g.transform(1, -.1, -.14, 1, 0, 0); g.scale(k, k); g.font = `${size}px ${FONT}`; g.fillStyle = color; g.fillText(txt, 0, 0); g.restore(); }
function slab(g, x, y, w, h, color) { g.fillStyle = color; g.beginPath(); g.moveTo(x + h * .3, y - 6); g.lineTo(x + w, y - 18); g.lineTo(x + w - h * .3, y + h - 12); g.lineTo(x, y + h); g.fill(); }
const pose = () => ({ shiver: freeze > 0 && !calm ? Math.sin(real * 190) * .011 : face === 'panic' ? Math.sin(real * 60) * .0022 : 0, flat: face === 'flat', sc: B.s * (1 + Math.sin(real * 2.2) * .012) }); // 멈춘 동안 보스만 부르르 떨어요
function body3() {
  gl.viewport(0, 0, gl.canvas.width, gl.canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  const { shiver, flat, sc } = pose();
  gl.uniform4f(U.box, B.x, B.y, B.size * B.grow * (flat ? 1.12 : 1), 0); gl.uniform4f(U.camv, cam.x, cam.y, cam.z, 0); gl.uniform4f(U.body, sc, flat ? 1 + (1 - sc) * .35 : 1 / Math.sqrt(Math.max(.4, sc)), flat ? 0 : B.lean, B.push + shiver); gl.uniform2f(U.tip, flat ? 0 : B.tx, flat ? 0 : B.ty); gl.uniform1f(U.t, real); gl.uniform1f(U.flash, B.flash); gl.uniform1f(U.tint, skin.deep ? 1 : 0); if (skin.deep) { gl.uniform3f(U.deep, ...skin.deep); gl.uniform3f(U.lite, ...skin.lite); } gl.uniform1f(U.glow, clamp(count / 40, .12, 1));
  const h = new Float32Array(24), d2 = new Float32Array(12); dents.forEach((d, i) => { h.set([d.x, d.y, flat ? 0 : d.p, d.t], i * 4); d2.set([d.dx, d.dy], i * 2); }); gl.uniform4fv(U.hit, h); gl.uniform2fv(U.dir, d2);
  bind(gridB); gl.bindTexture(gl.TEXTURE_2D, TEX[face]); gl.uniform1f(U.lit, 0); gl.drawArrays(gl.TRIANGLES, 0, grid.length / 5); if (!flat) drawLetters();
}
// WebGL을 못 쓰는 컴퓨터에서는 물결 없이 그림만 늘이고 줄여요
function body2() {
  const { shiver, flat, sc } = pose(), z = B.size * B.grow * (flat ? 1.12 : 1); bg.save(); bg.translate(B.x + (B.push + shiver) * z, B.y); bg.transform(flat ? 1 : 1 / Math.sqrt(Math.max(.4, sc)), 0, flat ? 0 : -B.lean, sc, 0, 0); bg.drawImage(IMG[face], -z / 2, -z * GROUND, z, z);
  if (!flat) for (const l of stuck) { const [cx, cy] = cell[l.ch], r = l.size * z; bg.drawImage(atlas, cx, cy, 256, 256, (l.x - .5) * z - r / 2, (l.y - GROUND) * z - r / 2, r, r); } bg.restore();
}
function draw() {
  // 뒤: 종이, 얼룩, 붓자국
  flatT(bg); bg.fillStyle = PAPER; bg.fillRect(0, 0, W, H); world(bg); bg.drawImage(IMG.paper, -20, -11, W + 40, H + 22); bg.drawImage(stain, 0, 0);
  bg.globalAlpha = quiet * .95; flatT(bg); bg.fillStyle = '#faf5ec'; bg.fillRect(0, 0, W, H); bg.globalAlpha = 1; // 글을 읽을 때는 얼룩과 붓자국을 덮어요
  if (!burst) { if (dark) { bg.fillStyle = 'rgba(10,10,12,.28)'; bg.fillRect(0, 0, W, H); }
  } else { // 맞는 순간: 배경이 통째로 붓자국으로
    flatT(bg); bg.fillStyle = burst.red ? RED : '#fff'; bg.fillRect(0, 0, W, H); const f = calm ? 0 : (burst.t * 12 | 0) % 3, z = 1.12 + out(clamp(burst.t / .18, 0, 1)) * .18; bg.save(); bg.translate(burst.x + cam.x, burst.y + cam.y); bg.scale(f === 1 ? -z : z, f === 2 ? -z : z); bg.drawImage(IMG.burst, -W * .85, -H * .95, W * 1.7, H * 1.9); bg.rotate(.35); bg.scale(-.72, -.8); bg.drawImage(IMG.burst, -W * .85, -H * .95, W * 1.7, H * 1.9); bg.restore();
  }
  world(bg); for (const b of blots) { const k = out(clamp(b.t / .07, 0, 1)); bg.globalAlpha = 1 - clamp((b.t / b.d - .7) / .3, 0, 1); blot(bg, b.i, b.x, b.y, b.size * (.5 + k * .6), b.r); } bg.globalAlpha = 1;
  gl ? body3() : body2();
  // 앞: 연필, 글자, 먹물, 망치, 큰 글씨
  flatT(fx); fx.clearRect(0, 0, W, H); world(fx); fx.textAlign = 'center'; fx.textBaseline = 'middle';
  for (const l of loose) { if (l.t < 0) continue; const [cx, cy] = cell[l.ch], k = 1 - clamp((l.t - 1.1) / .4, 0, 1); fx.save(); fx.translate(l.x, l.y); fx.rotate(l.a); fx.globalAlpha = k; fx.drawImage(atlas, cx, cy, 256, 256, -l.size / 2, -l.size / 2, l.size, l.size); fx.restore(); }
  pens.forEach(pencil);
  for (const d of drops) { const sp = Math.hypot(d.vx, d.vy), k = 1 - (d.t / d.life) ** 3; fx.fillStyle = d.blue ? skin.ink : INK; fx.beginPath(); fx.arc(d.x, d.y, d.r * k, 0, TAU); const tx = d.vx / sp, ty = d.vy / sp, tl = d.r * k * (1.4 + sp / 420); fx.moveTo(d.x - ty * d.r * k * .9, d.y + tx * d.r * k * .9); fx.lineTo(d.x - tx * tl, d.y - ty * tl); fx.lineTo(d.x + ty * d.r * k * .9, d.y - tx * d.r * k * .9); fx.fill('nonzero'); }
  if (prize) { const k = prize.k, e = k * k * (3 - 2 * k), x = lerp(prize.x, prize.X, e), y = lerp(prize.y, prize.Y, e) - Math.sin(k * Math.PI) * 120; fx.save(); fx.translate(x, y); fx.scale(prize.z, prize.z); fx.font = `900 ${prize.size}px ${TEXT}`; fx.lineJoin = 'round'; fx.lineWidth = prize.size * .14; fx.strokeStyle = '#faf5ec'; fx.strokeText(prize.txt, 0, 0); fx.fillStyle = '#1746d8'; fx.fillText(prize.txt, 0, 0); fx.restore(); }
  if (gulp) { const k = gulp.t, [mx, my] = toScreen(.51, .5), e = k * k; const q = lerp(1, .15, e); fx.save(); fx.translate(lerp(gulp.x, mx, e), lerp(gulp.y, my, e) - Math.sin(k * Math.PI) * 60); fx.scale(q, q); fx.font = `900 150px ${TEXT}`; fx.fillStyle = RED; fx.fillText(gulp.txt, 0, 0); fx.restore(); }
  if (ham) { fx.save(); fx.translate(B.x - 640 + ham.x, B.y - 60 + ham.y); fx.rotate(ham.a + Math.PI / 2); fx.scale(ham.s, ham.s); fx.translate(0, -640); fx.scale(ham.sq, 1); fx.drawImage(IMG.hammer, -420, -60, 840, 840); fx.restore(); }
  if (baby) { const t = Math.max(0, baby.t - .9), x = baby.x - out(clamp(baby.t / .5, 0, 1)) * 230 - t * t * 520, hop = Math.abs(Math.sin(baby.t * 11)) * (t > 0 ? 46 : 14) + Math.sin(clamp(baby.t / .5, 0, 1) * Math.PI) * 100, s = 250 * back(clamp(baby.t / .3, 0, 1)), q = 1 + Math.sin(baby.t * 22) * .12; fx.save(); fx.translate(x, baby.y - hop); fx.rotate(t > 0 ? -.16 : 0); fx.scale(1 / q, q); fx.drawImage(IMG.panic, -s / 2, -s * GROUND, s, s); fx.restore(); }
  for (const w of words) { const k = w.t < .1 ? lerp(1.7, 1, out(w.t / .1)) : 1, g = clamp((w.t / w.d - .75) / .25, 0, 1); fx.save(); fx.globalAlpha = 1 - g; fx.translate(w.x, w.y - g * 20); fx.rotate(w.rot); fx.transform(1, 0, -.16, 1, 0, 0); fx.scale(k, k); fx.font = `${w.size}px ${FONT}`; fx.lineJoin = 'round'; fx.lineWidth = w.size * .16; fx.strokeStyle = w.edge || PAPER; fx.strokeText(w.txt, 0, 0); fx.fillStyle = w.color; fx.fillText(w.txt, 0, 0); fx.restore(); }
}

/* ---------- 시작 ---------- */
function fit() { const r = stage.getBoundingClientRect(), w = Math.max(320, Math.min(1920, Math.round(r.width * Math.min(devicePixelRatio, 1.5)))); for (const c of [bg.canvas, fx.canvas, cv]) { c.width = w; c.height = Math.round(w * 9 / 16); } }
let last = 0; function loop(t) { requestAnimationFrame(loop); step(Math.max(0, (t - last) / 1000)); last = t; draw(); }
const ART = ['smug', 'hit', 'panic', 'eat', 'flat', 'hammer', 'splat', 'burst', 'paper'];
const stainArt = () => { const c = document.createElement('canvas'); c.width = c.height = 1254; const x = c.getContext('2d'); x.drawImage(IMG.splat, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = skin.ink; x.fillRect(0, 0, 1254, 1254); IMG.splatBlue = c; };
const paint = (k, b) => { skin = SKINS[k]; belly = b; SHOW = b === 'pop' ? 0 : b === 'block' ? 6 : 8; stuck = []; stainArt(); glyphs(); if (gl) { gl.deleteTexture(TEX.atlas); TEX.atlas = texture(atlas); } refill(); }; // 몸 색과 몸속에 든 것 바꾸기
const ready = (async () => {
  await dress(kind);
  await Promise.all(ART.map(k => new Promise((ok, no) => { const i = IMG[k] = new Image(); i.onload = ok; i.onerror = () => no(Error('그림을 못 불러왔어요: ' + k)); i.src = `img/${k}.webp`; })));
  await Promise.race([document.fonts.load(`60px 'Black Han Sans'`, CH.join('') + '톡철푸덕콰앙뿅꿀꺽두고보자~!'), new Promise(r => setTimeout(r, 3000))]).catch(() => { });
  stainArt();
  glyphs(); try { if (gl) setup(); } catch (e) { console.warn(e); gl = null; } // 파일로 바로 열면 WebGL이 그림을 못 써요
  if (!gl) cv.hidden = true; else cv.addEventListener('webglcontextlost', () => { gl = null; cv.hidden = true; });
  fit(); addEventListener('resize', fit); refill(); requestAnimationFrame(t => { last = t; loop(t); });
})();
return { ready, SKINS, paint, dress, scene, stand(x, y, size) { SPOT.grid = [x, y, size]; }, snap() { [B.x, B.y, B.size] = SPOT[mode]; }, taunt() { look('smug', 2); B.v += 2.4; B.tvx += 3; }, flinch() { look('panic', .9); }, reset, strike, give, hammer, power, slam, talk(ms) { talkEnd = real + ms / 1000; }, get count() { return goal; } };
})();
