// 시안: 단계마다 한 문제씩, 고장 난 코드 실행 → 고치기 → 다시 실행 → 공격 → 정답까지
/* ---------- 문제 (문제은행의 1-09, 2-10, 3-01) ---------- */
const DIR = { '오른쪽': [1, 0, '→'], '왼쪽': [-1, 0, '←'], '위': [0, -1, '↑'], '아래': [0, 1, '↓'] };
const M = d => ({ k: 'M', d, t: `${DIR[d][2]} ${d}${d === '위' || d === '아래' ? '' : '으'}로 1칸` }), F = n => ({ k: 'F', n, t: `앞으로 ${n}칸` }), T = d => ({ k: 'T', d, t: `${d}으로 돌기` });
const REP = (n, body) => ({ k: 'REP', n, body, t: `${n}번 반복하기` });
const Q = [
  { id: '1-09', name: '1~2학년', goal: '괴물은 오른쪽으로 2칸, 위로 1칸 자리에 있어요.', prog: h => [M('오른쪽'), M('오른쪽'), M(h)], opts: ['아래', '위'], show: v => M(v).t, mark: M('아래').t,
    start: [1, 2], at: [3, 1], miss: '괴물 발밑에서 끝났어요', hint: '괴물은 위에 있나요, 아래에 있나요?', why: '오른쪽으로 2칸 간 다음 위로 가야 해요.' },
  { id: '2-10', name: '3~4학년', goal: '계단을 3칸 올라가면 괴물이 있어요.', prog: n => [REP(n, [F(1), T('왼쪽'), F(1), T('오른쪽')])], opts: [4, 3, 2, 6], show: v => REP(v, []).t, mark: '4번 반복하기',
    start: [0, 4], at: [3, 1], miss: '하나 더 올라가서 끝났어요', hint: '네 줄이 한 묶음이에요. 묶음이 몇 번 필요할까요?', why: '한 번 반복할 때마다 계단 한 칸이라 3번이면 돼요.' },
  { id: '3-01', name: '5~6학년', goal: '점수가 10점이거나 그보다 높으면 이겨요.', atoms: [10, '초과'], hole: 1, right: '이상', alt: [0, '9'], tests: [9, 10, 11], miss: '딱 10점인데 졌다고 해요', hint: '10점도 이겨야 해요.', why: "'초과'에는 10이 들어가지 않아요. 10점도 이기려면 '이상'이에요." },
];

/* ---------- 블록 그리기. tag: 큰 화면은 div, 학생이 누를 곳은 button ---------- */
let who = 'cursor'; const R = () => RUNNERS[who], art = () => runnerArt(who, PENCILS[1]);
let q, gen = 0, fixed = null, answered = false; // gen: 문제가 바뀌면 앞 문제에서 돌던 것을 멈춰요
const condText = (a, chip) => `<span>만약 점수가 ${chip(a[0], 0)} ${chip(a[1], 1)}이면</span>`;
function blocks(prog, cls = () => '', tag = 'div') {
  let i = 0; const one = o => { const n = i++, me = `<${tag} class="b ${cls(o, n)}" data-i="${n}"><span>${esc(o.t)}</span></${tag}>`; return o.k === 'REP' ? `<div class="rep">${me}<div class="in">${o.body.map(one).join('')}</div></div>` : me; };
  return prog.map(one).join('');
}
const cond = (a, chip) => `<div class="b" data-i="0">${condText(a, chip)}</div><div class="in"><div class="b" data-i="1">'이겼다!' 말하기</div></div><div class="b" data-i="2">아니면</div><div class="in"><div class="b" data-i="3">'다시!' 말하기</div></div>`;
function drawCode(v, state = '') { // state: bad 틀린 곳 보이기, new 고친 곳 보이기
  const el = $('#code'); if (q.atoms) { const a = v || q.atoms; el.style.setProperty('--n', 4); el.innerHTML = cond(a, (t, i) => `<b class="chip ${state === 'new' && a[i] !== q.atoms[i] ? 'new' : ''}">${t}</b>`); return; }
  const t = q.show(v); let seen = false; el.innerHTML = blocks(q.prog(v), o => !seen && state && o.t === t ? (seen = true, state) : ''); el.style.setProperty('--n', $$('.b', el).length);
}

/* ---------- 모눈 ---------- */
const C = 126, GX = 842, GY = 122, cols = 5, rows = 5, mid = ([x, y]) => [GX + (x + .5) * C, GY + (y + .5) * C];
function drawGrid() {
  let s = ''; for (let i = 0; i <= cols; i++) s += `<path class="cell" d="M${GX + i * C} ${GY}v${rows * C}"/>`; for (let i = 0; i <= rows; i++) s += `<path class="cell" d="M${GX} ${GY + i * C}h${cols * C}"/>`;
  const [x, y] = mid(q.start); $('#grid').innerHTML = `${s}<circle cx="${x}" cy="${y}" r="15"/><text x="${x}" y="${y + 93}">출발</text><path class="path" d=""/>`;
  const [mx, my] = mid(q.at); Monster.stand(mx, my + C * .44, C * 1.62);
}
const put = ([x, y], a, jump) => { const p = $('#pen'), [X, Y] = mid([x, y]); p.classList.toggle('jump', !!jump); p.style.left = X / 16 + 'cqw'; p.style.top = Y / 16 + 'cqw'; p.style.rotate = a + 'deg'; if (jump) void p.offsetWidth; };

/* ---------- 실행 ---------- */
const wait = ms => new Promise(r => setTimeout(r, ms));
const light = i => $$('#code .b').forEach(b => b.classList.toggle('now', +b.dataset.i === i));
async function run(v) { // 괴물에 닿으면 true
  const g = gen, live = () => g === gen; if (q.atoms) return test(v, live);
  const pts = [q.start], path = $('#grid .path'); let [x, y] = q.start, a = 0; path.setAttribute('class', 'path'); path.setAttribute('d', ''); put([x, y], a, true); await wait(350);
  const line = () => path.setAttribute('d', 'M' + pts.map(p => mid(p).join(' ')).join('L')), on = () => x === q.at[0] && y === q.at[1];
  const ops = []; { let i = 0; const walk = o => { const n = i++; if (o.k !== 'REP') return () => [[n, o]]; const kids = o.body.map(walk); return () => Array.from({ length: o.n }, (_, k) => [[n, o, k + 1], ...kids.flatMap(f => f())]).flat(); }; q.prog(v).map(walk).forEach(f => ops.push(...f())); }
  for (const [n, o, k] of ops) {
    if (!live()) return; light(n); Sound.fx('tick');
    if (o.k === 'REP') { const b = $(`#code [data-i="${n}"]`), s = $('small', b) || b.appendChild(document.createElement('small')); s.textContent = `${k}번째`; await wait(420); continue; }
    if (o.k === 'T') { a += o.d === '왼쪽' ? -90 : 90; put([x, y], a); await wait(430); continue; }
    const [dx, dy] = o.k === 'M' ? DIR[o.d] : [Math.round(Math.cos(a * Math.PI / 180)), Math.round(Math.sin(a * Math.PI / 180))]; if (o.k === 'M') a = Math.atan2(dy, dx) * 180 / Math.PI;
    for (let i = 0; i < (o.n || 1); i++) { x += dx; y += dy; pts.push([x, y]); put([x, y], a); if (on()) Monster.flinch(); await wait(440); if (!live()) return; line(); }
  }
  light(-1); path.classList.add(on() ? 'hit' : 'miss'); return on();
}
async function test(a, live) {
  const tb = $('#test tbody'), ok = s => a[1] === '초과' ? s > +a[0] : s >= +a[0]; let all = true;
  tb.innerHTML = q.tests.map(s => `<tr><td>${s}점</td><td></td><td></td></tr>`).join('');
  for (const [i, s] of q.tests.entries()) {
    if (!live()) return; const tr = tb.rows[i], got = ok(s), want = s >= 10; tr.className = 'now'; light(0); Sound.fx('tick'); await wait(650); if (!live()) return;
    if (!got) { light(2); await wait(350); } light(got ? 1 : 3); tr.cells[1].textContent = got ? "'이겼다!'" : "'다시!'"; Sound.fx('pop', i); await wait(450); if (!live()) return;
    tr.cells[2].textContent = got === want ? '맞아요' : '이상해요'; tr.cells[2].className = tr.cells[1].className = got === want ? 'ok' : 'no'; if (got !== want) { all = false; Monster.taunt(); Sound.fx('boing'); } await wait(500); tr.className = '';
  }
  light(-1); return all;
}

/* ---------- 한 문제의 흐름 ---------- */
const msg = (t, cls = '', btn, fn) => { $('#say').innerHTML = `<p id="msg" class="${cls}" role="status">${t}</p>${btn ? `<button class="go">${btn}</button>` : ''}`; if (btn) $('.go').onclick = fn; };
function open(i) {
  gen++; q = Q[i]; fixed = null; answered = false; $$('#pick button').forEach((b, j) => b.setAttribute('aria-pressed', i === j));
  $('#root').innerHTML = `<p id="goal">${q.goal}</p><div id="code"></div>${q.atoms ? '<table id="test"><thead><tr><th>넣은 점수</th><th>나온 말</th><th></th></tr></thead><tbody></tbody></table>' : `<img id="pen" src="${art()}" alt="">`}<div id="say"></div>`;
  Monster.reset(48); Monster.scene(q.atoms ? 'test' : 'grid'); $('#grid').innerHTML = '';
  drawCode(q.atoms || q.opts[0]); if (!q.atoms) { drawGrid(); put(q.start, 0, true); } else $('#test tbody').innerHTML = q.tests.map(s => `<tr><td>${s}점</td><td></td><td></td></tr>`).join('');
  Monster.snap(); msg(q.atoms ? '괴물이 코드 한 칸을 망가뜨렸어요.<br>점수를 넣어서 확인해 봐요' : '괴물이 명령 하나를 망가뜨렸어요.<br>코드가 끝난 자리에서 ' + R().obj + ' 쏴요', '', '실행하기', broken); rest('큰 화면을 봐요', '고장 난 코드가 어떻게 움직일까요?');
}
async function broken() {
  const g = gen; msg('실행하는 중이에요'); await run(q.atoms || q.opts[0]); if (g !== gen) return;
  if (!q.atoms) { Monster.taunt(); Sound.fx('boing'); } msg(q.miss + '.<br>태블릿에서 고쳐 주세요', 'miss', '고친 코드 실행하기', repaired); $('.go').insertAdjacentHTML('afterend', '<button class="text">다시 보기</button>'); $('#say .text').onclick = () => { drawCode(q.atoms || q.opts[0]); broken(); }; student();
}
async function repaired() {
  const g = gen, v = q.atoms ? fixed || [q.atoms[0], q.right] : q.opts[1]; drawCode(v, 'new'); msg('고친 코드를 실행해요'); rest(answered ? '발사!' : '큰 화면을 봐요', answered ? `내 ${R().also} 날아가요` : '친구들이 고친 코드예요', answered); if (answered) { void $('#app').offsetWidth; $('#app').classList.add('fire'); }
  await run(v); if (g !== gen) return; msg('맞혔어요!', 'hit'); Sound.fx('right', 2); await wait(650); if (g !== gen) return;
  Monster.strike({ r: .9, k: 10, colors: [1, 0, 2, 3, 4, 5, 6, 7], eat: null }, () => { if (g === gen) answer(v); });
}
function answer(v) {
  Monster.scene('ans'); $('#test')?.remove(); const k = q.atoms ? v.findIndex((t, i) => t !== q.atoms[i]) : 0, [bad, good] = q.atoms ? [q.atoms[k], v[k]] : [q.show(q.opts[0]), q.show(v)];
  $('#root').insertAdjacentHTML('beforeend', `<div id="why"><p class="chg"><s>${bad}</s><b>${good}</b></p><p>${k === 0 && q.atoms ? "점수가 자연수라면 '9 초과'는 10점부터예요." : q.why}</p></div>`);
  drawCode(v, 'new'); msg('', '', '처음부터 다시 보기', () => open(Q.indexOf(q))); rest(answered ? '맞혔어요!' : '다음 문제에서 또 도전해요', '큰 화면에서 까닭을 같이 봐요');
}

/* ---------- 학생 태블릿 ---------- */
const app = $('#app');
function rest(h, p, pen) { app.className = 'rest'; app.innerHTML = `<h1>${h}</h1><p>${p}</p>${pen ? `<img src="${art()}" style="--r:${who === 'block' ? 0 : -90}deg" alt="">` : ''}`; }
const done = ok => { answered = ok; if (ok) { rest('정답!', `선생님이 실행하면 내 ${R().sub} 날아가요`, true); Sound.fx('ready'); if ($('#msg')) $('#msg').innerHTML = q.miss + '.<br>친구들이 고쳤어요'; } else rest('다음 문제에서 또 도전해요', '바른 코드는 큰 화면에서 같이 봐요'); };
function student() {
  const g = gen; let miss = 0; const later = (f, ms) => setTimeout(() => g === gen && f(), ms), note = t => { $('#note').textContent = t; };
  const frame = (ask, code, rest) => { app.className = ''; app.innerHTML = `<p class="ask">${ask}</p><p class="task">${q.goal}</p><div class="mini ${q.id[0] === '3' ? 'long' : ''}">${code}</div><p id="note" role="status"></p>${rest}`; };
  const choose = () => { // 둘(셋) 중에 고르기
    let seen = false; frame('바른 명령을 골라요', blocks(q.prog(q.opts[0]), o => !seen && o.t === q.mark ? (seen = true, 'spot') : ''), `<div class="opts">${shuffle(q.id[0] === '1' ? q.opts : q.opts.slice(1)).map(v => `<button class="opt" data-v="${v}">${esc(q.show(v))}</button>`).join('')}</div>`); if (miss) note(q.hint);
    $$('.opt').forEach(b => b.onclick = () => { const ok = b.dataset.v === String(q.opts[1]); b.classList.add(ok ? 'ok' : 'no'); b.disabled = true; if (ok || miss) { $$('.opt').forEach(x => x.disabled = true); later(() => done(ok), 450); } else { miss++; note(q.hint); } });
  };
  if (q.id[0] === '1') return choose();
  if (!q.atoms) { // 틀린 줄 누르기
    frame('틀린 줄을 눌러요', blocks(q.prog(q.opts[0]), () => '', 'button'), '');
    return $$('.mini button').forEach(b => b.onclick = () => { if (b.textContent === q.mark) { b.classList.add('spot'); return later(choose, 350); } b.disabled = true; b.classList.add('no'); if (miss++) { note('노란 줄이 이상해요'); $$('.mini button').find(x => x.textContent === q.mark).classList.add('spot'); later(choose, 1000); } else note(q.hint); });
  }
  const write = k => { // 틀린 칸에 직접 쓰기. 9 초과로 고쳐도 맞아요
    frame('바르게 고쳐 써요', cond(q.atoms, (t, i) => `<b class="chip ${i === k ? 'spot' : ''}">${t}</b>`), '<form class="write"><input aria-label="바르게 고친 것" autocomplete="off" maxlength="8"><button>고치기</button></form>'); if (miss) note(q.hint); const t = $('.write input'); t.focus({ preventScroll: true });
    $('.write').onsubmit = e => { e.preventDefault(); const v = t.value.trim().replace(/이면$/, ''); if (!v) return; const ok = v === (k === q.hole ? q.right : q.alt[1]); if (ok) { fixed = q.atoms.map((x, i) => i === k ? v : x); t.disabled = true; return later(() => done(true), 400); } if (miss++) { t.disabled = true; return later(() => done(false), 600); } note(q.hint); t.select(); };
  };
  frame('틀린 칸을 눌러요', cond(q.atoms, (t, i) => `<button class="chip" data-k="${i}">${t}</button>`), ''); $$('.mini .chip').forEach(b => b.onclick = () => write(+b.dataset.k));
}

/* ---------- 시작 ---------- */
$('#pick').innerHTML = Q.map(x => `<button>${x.name}</button>`).join(''); $$('#pick button').forEach((b, i) => b.onclick = () => open(i));
$('#who').innerHTML = Object.entries(RUNNERS).map(([k, r]) => `<button data-k="${k}" aria-pressed="${k === who}"><img src="${runnerArt(k, PENCILS[1])}" alt="">${r.name}</button>`).join('');
$$('#who button').forEach(b => b.onclick = async () => { who = b.dataset.k; $$('#who button').forEach(x => x.setAttribute('aria-pressed', x === b)); await Monster.dress(who); open(Q.indexOf(q)); });
let belly = 'pop';
$('#hue').innerHTML = '<span>괴물이 먹은 것</span>' + Object.entries({ pop: '맞을 때만 블록', block: '늘 블록', bit: '0과 1' }).map(([k, t]) => `<button data-k="${k}" aria-pressed="${k === belly}">${t}</button>`).join('');
$$('#hue button').forEach(b => b.onclick = () => { $$('#hue button').forEach(x => x.setAttribute('aria-pressed', x === b)); Monster.paint('pink', belly = b.dataset.k); });
$('#full').onclick = () => $('#box').requestFullscreen?.();
Monster.ready.then(() => { Monster.paint('pink', belly); open(1); });
