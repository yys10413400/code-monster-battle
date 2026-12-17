// 선생님 화면: 방 열기, 한 판 진행
const ROUNDS = 8;     // 한 판에 나오는 문제 수
const START = 48;     // 블록 거신이 처음에 가지고 있는 블록 수
const HIT = 5;        // 모두 맞혔을 때 떨어지는 블록 수
const KEEP = 3;       // 뿅망치로 뗄 블록은 이만큼 남겨요
const EVERY = 4;      // 문제를 이만큼 풀 때마다 필살기가 나와요
const PICK_SEC = 20, FIX_SEC = 15, JUDGE_SEC = 15, MAX_KIDS = 40;
const TAP_SEC = 20;   // 뿅망치 키우는 시간
const RATE = { 1: 4, 2: 5, 3: 5 }; // 한 명이 1초에 이만큼까지만 세요. 몇 명이 하든, 아주 빨리 두드려도 비슷하게 걸려요
const taps = n => Math.max(11, Math.min(15, 10 + n * .25)) * RATE[level]; // 망치를 다 키우려면 한 명이 눌러야 하는 횟수. 남은 것이 적을수록 쉬워요

const root = $('#root'), dlg = $('#dlg'), qs = new URLSearchParams(location.search);
const newCode = () => String(100000 + Math.random() * 900000 | 0);
// 다시 열어도 같은 방 번호를 써요. 아이들이 들고 있는 QR과 번호가 계속 맞아요
let code = /^#\d{6}$/.test(location.hash) ? location.hash.slice(1) : String(load('code-monster.code', '')), busy = 0, blocked = 0;
if (!/^\d{6}$/.test(code)) code = newCode();
let level = load('code-monster.level', 2), off = load('code-monster.off', []), used = [];
let players = [], guests = new Set(), peer = null, netOK = false, viaOK = false, viaCode = '', stepNo = 0, G = null, tickT, next = null, lock = 0;
const keepCode = () => { store('code-monster.code', code); history.replaceState(null, '', location.search + '#' + code); }; keepCode();
const GIFTS = ['↑', '→', '↓', '←', '반복', '만약', '아니면', '1', '2', '3', '+', '>'];
const on = p => p.bot || !!p.conn?.open, here = () => players.filter(on);

/* ---------- 접속 ---------- */
function openPeer() {
  const p = peer = new Peer(PEER_PREFIX + code, NET);
  p.on('open', () => { netOK = true; busy = 0; netLabel(); openRelay(); });
  p.on('connection', guest);
  p.on('disconnected', () => {
    netOK = false; netLabel();
    setTimeout(() => { if (p === peer && !p.destroyed && p.disconnected) p.reconnect(); }, 2000);
  });
  p.on('error', e => {
    if (['peer-unavailable', 'webrtc'].includes(e.type)) return;
    if (e.type === 'unavailable-id' && ++busy > 5 && !G && !players.some(p => !p.bot)) { busy = 0; code = newCode(); keepCode(); lobby(); } // 같은 방이 다른 창에 열려 있으면 새 번호로
    netOK = false; netLabel(e.type === 'unavailable-id' ? '방을 다시 여는 중이에요. 같은 방이 다른 창에 열려 있으면 닫아 주세요.' : '');
    if (e.type === 'unavailable-id' || p.destroyed) setTimeout(() => { if (p === peer) { try { p.destroy(); } catch { } openPeer(); } }, 3000);
  });
}
// 와이파이가 막혀도 들어올 수 있는 길도 함께 열어요. 방 번호가 정해진 다음 한 번만
function openRelay() {
  if (viaCode === code) return; viaCode = code; const mine = code;
  Relay.host(code, guest, ok => { if (mine === code) { viaOK = ok; netLabel(); } }).catch(e => { console.warn('Firebase 길을 열지 못했어요:', e.code || e.message); if (viaCode !== mine) return; viaCode = '';
    if (/permission/i.test(e.code || e.message) && !G && !players.some(p => !p.bot)) { code = newCode(); keepCode(); lobby(); peer.destroy(); openPeer(); } }); // 이 번호를 다른 곳에서 쓰고 있으면 새 번호로
}
setTimeout(() => { if (!netOK && !busy) openRelay(); }, 9000);
function netLabel(t) { const n = $('#net'); if (n) n.textContent = viaOK ? '' : t || (!netOK ? '인터넷에 연결하는 중이에요.' : blocked ? '들어오려다 막힌 기기가 있어요. 이 와이파이가 기기끼리 연결하는 것을 막는 것 같아요.' : ''); }
function drop(c) { guests.delete(c); const p = players.find(p => p.conn === c); if (p) p.conn = null; roster(); }
function guest(c) {
  let id = null; c.seen = Date.now();
  setTimeout(() => { if (!c.open && !id) { blocked++; netLabel(); setTimeout(() => { blocked = Math.max(0, blocked - 1); netLabel(); }, 20000); } }, 11000);
  c.on('open', () => { if (guests.size > MAX_KIDS) return c.close(); guests.add(c); });
  c.on('data', m => {
    c.seen = Date.now();
    if (!m || typeof m !== 'object') return;
    if (m.t === 'ping') return c.send({ t: 'pong' });
    if (m.t === 'hello') {
      if (m.g !== GAME) return c.close();
      if (id || typeof m.id !== 'string' || !/^[0-9a-f]{24}$/.test(m.id)) return;
      let p = players.find(p => p.id === m.id);
      if (!p) {
        if (here().filter(x => !x.bot).length >= MAX_KIDS) return c.send({ t: 'full' });
        p = addPlayer({ id: m.id }); Sound.fx('join');
      }
      id = m.id;
      if (p.conn && p.conn !== c) { const old = p.conn; p.conn = null; old.close(); }
      p.conn = c; blocked = 0; netLabel(); guests.delete(c); c.send({ t: 'me', g: GAME, color: p.color }); push(p); roster();
      return;
    }
    const p = players.find(p => p.id === id);
    if (p && p.conn === c) onAnswer(p, m);
  });
  c.on('close', () => drop(c)); c.on('error', () => drop(c));
}
setInterval(() => {
  for (const c of [...guests, ...players.map(p => p.conn)]) if (c && Date.now() - c.seen > 15000) { drop(c); c.close(); }
}, 4000);
function addPlayer(p) {
  const n = PENCILS.map((_, i) => players.filter(x => x.color === i).length);
  p.color = n.indexOf(Math.min(...n)); p.ans = null; p.view = waitView(); players.push(p); return p;
}
const waitView = () => G ? (G.view ? { ...G.view } : { v: 'wait', msg: '큰 화면을 봐요' }) : { v: 'wait', msg: '곧 시작해요' };

// 학생에게 보여 줄 화면. 끊겼다 돌아와도 같은 화면이 다시 가요
function setAll(v) { if (G) G.view = v; players.forEach(p => { p.ans = null; p.view = { ...v }; push(p); }); }
function push(p) {
  const v = p.view; if (p.bot) return bot(p, v);
  if (p.conn?.open) p.conn.send({ t: 'view', view: v.end ? { ...v, ms: Math.max(1, v.end - Date.now()) } : v });
}
function onAnswer(p, m) {
  if (m.t === 'tap') return onTap(p, m);
  if (!G || !G.open || m.n !== stepNo || p.ans != null) return;
  if (m.t === 'ans' && G.phase === 'ask') p.ans = [0, .4, .6, 1].includes(m.s) ? m.s : 0;
  else if (m.t === 'pick' && G.phase === 'pick' && Number.isInteger(m.i) && m.i >= 0 && m.i < G.cands.length) p.ans = m.i;
  else if (m.t === 'judge' && G.phase === 'judge') p.ans = m.ok ? 1 : 0;
  else return;
  p.view = { v: 'done', kind: G.phase, s: p.ans, n: stepNo }; Sound.fx('ready'); roster();
}

/* 연습 친구: 선생님 혼자 미리 해 볼 때 */
function bot(p, v) {
  clearTimeout(p.tm); const n = stepNo;
  const say = (m, a, b) => { p.tm = setTimeout(() => onAnswer(p, { ...m, n }), a + Math.random() * b); };
  if (v.v === 'q') say({ t: 'ans', s: Math.random() < .62 ? 1 : Math.random() < .7 ? (level === 1 ? .4 : .6) : 0 }, 2500, 7000);
  if (v.v === 'pick') say({ t: 'pick', i: Math.random() * G.cands.length | 0 }, 1200, 4000);
  if (v.v === 'tap') { const f = () => { if (stepNo !== n || G?.phase !== 'tap') return; onTap(p, { n, c: (p.c = (p.c || 0) + 1) }); p.tm = setTimeout(f, 110 + Math.random() * 170); }; p.c = 0; p.tm = setTimeout(f, 300 + Math.random() * 600); }
  if (v.v === 'judge') say({ t: 'judge', ok: Math.random() < .7 ? G.ok : !G.ok }, 900, 2500);
}
function toggleBots() {
  if (players.some(p => p.bot)) { players.forEach(p => clearTimeout(p.tm)); players = players.filter(p => !p.bot); }
  else for (let i = 0; i < 12; i++) addPlayer({ bot: true, id: 'b' + i });
  roster();
}

/* ---------- 화면 조각 ---------- */
const tools = () => `<div class="tools"><button id="snd">${Sound.mute ? '소리 켜기' : '소리 끄기'}</button><button id="full">크게 보기</button>${G ? '<button id="quit">처음으로</button>' : ''}</div><p id="net" role="status"></p>`;
function wire() {
  $('#snd').onclick = e => { Sound.mute = !Sound.mute; e.target.textContent = Sound.mute ? '소리 켜기' : '소리 끄기'; };
  $('#full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
  if ($('#quit')) $('#quit').onclick = () => { if (G.phase === 'end' || confirm('이 판을 그만하고 처음으로 갈까요? 학생들은 그대로 남아 있어요.')) lobby(); };
  netLabel();
}
const say = s => { Monster.talk(900 + s.length * 130); Sound.say(s); };
// 글자를 자리에 꽉 차게. max에서 시작해 높이 h(화면 너비의 %)에 들어갈 때까지 줄여요
function fitText(el, max, h) {
  const k = $('#stage').clientWidth / 100, t = el.firstElementChild; let f = max;
  do { el.style.fontSize = f + 'cqw'; f -= .2; } while (f > 3 && (t.offsetHeight > h * k || t.scrollWidth > el.clientWidth + 1));
}
// 코드가 있는 장면. 왼쪽 코드, 오른쪽 모눈이나 표, 아래에 안내 한 줄과 단추. picks가 있으면 선생님이 누를 답이 나와요
function page(q, o = {}) {
  root.dataset.v = o.picks ? 'pick' : 'code'; Board.draw(q, { ...o, pick: !!o.picks }); $('#picks').innerHTML = (o.picks || []).map(x => `<button>${esc(x).replace(', 그다음 ', ',<br>그다음 ')}</button>`).join('');
  if (o.picks) { const w = Math.max(...o.picks.flatMap(x => x.split(', 그다음 ').map((t, i) => widthOf(t) + (i ? 3.5 : 0)))), two = o.picks.some(x => x.includes(', 그다음 ')); $('#picks').style.fontSize = Math.max(2.3, Math.min(two ? 3 : 4.2, (91 / o.picks.length - 4) / w * (!two && w > 9 ? 1.5 : 1))) + 'cqw'; }
  Board.tell(o.why || '', o.also); note(o.msg); act(o.btn, o.fn);
}
// 글만 크게 나오는 장면: 필살기 안내, 뿅망치
function title(m, { lead = '', text = '', html, hint = '', btn, fn }) {
  Board.stop(); const v = root.dataset.v = m === 'tap' ? 'tap' : 'big', t = $('#sent'); Monster.scene(m); $('#picks').innerHTML = '';
  t.innerHTML = `<span>${html ?? esc(text)}</span>`; fitText(t, v === 'tap' ? 4.6 : 8.2, v === 'tap' ? 10.4 : 24); $('#hint').innerHTML = hint; note(lead); act(btn, fn);
}
const note = (t = '') => { $('#msg').textContent = t; $('#prog').innerHTML = `${G.bar ? G.bar + '&emsp;' : ''}남은 블록 ${Monster.count}개`; };
function act(btn, fn) {
  next = fn || null; lock = Date.now() + 350; if (G) G.free = false; $('#act').innerHTML = btn ? `<p id="cnt" role="status"></p><div id="more"></div><button class="text" id="skip" hidden>그만 기다리기</button><button class="go" id="go" data-t="${btn}">${btn}</button>` : '';
  if (btn) { $('#go').onclick = go; $('#skip').onclick = skipWait; } roster();
}
const more = list => { $('#more').innerHTML = list.map(([t], i) => `<button class="text" data-i="${i}">${t}</button>`).join(''); $$('#more button').forEach((b, i) => b.onclick = list[i][1]); };
function go() { if (!next || Date.now() < lock || $('#go')?.disabled) return; const f = next; next = null; f(); }
addEventListener('keydown', e => {
  if (dlg.open || e.repeat || !G || e.target.closest?.('button,input')) return;
  if (['Enter', ' ', 'ArrowRight', 'PageDown'].includes(e.key)) { e.preventDefault(); go(); }
});
function roster() {
  const now = here();
  if (!G) {
    const r = $('#kids'); if (!r) return;
    r.innerHTML = now.map(p => cursor(p.color)).join(''); r.classList.toggle('many', now.length > 13);
    $('#who').textContent = now.length ? `커서 ${now.length}개가 모였어요` : '들어온 학생이 아직 없어요';
    $('#start').disabled = !now.length;
    $('#bots').textContent = players.some(p => p.bot) ? '연습 친구 빼기' : '연습 친구 12명과 해 보기';
    return;
  }
  const c = $('#cnt'); if (!c) return;
  const b = $('#go'), skip = $('#skip'), gate = ok => { b.disabled = !ok; b.textContent = ok ? b.dataset.t : '기다리는 중'; b.classList.toggle('hot', ok && G.open); };
  if (!G.open) { c.textContent = ''; skip.hidden = true; return gate(true); }
  const done = players.filter(p => p.ans != null), all = new Set([...now, ...done]).size;
  c.textContent = `${all}명 중 ${done.length}명`;
  // 모두 고르거나 시간이 끝나야 선생님 단추가 열려요. 몇 명만 남았으면 그만 기다릴 수 있어요
  const ok = G.free || all > 0 && done.length >= all; gate(ok); skip.hidden = ok || !done.length || done.length < all * .8;
}
const timeUp = () => { G.free = true; roster(); $('#cnt').textContent = '시간이 끝났어요'; };
const skipWait = () => { G.free = true; roster(); lock = 0; go(); };
function clock(sec, end) {
  clearInterval(tickT); const el = $('#clock'); if (!el) return;
  if (!sec) { el.hidden = true; return; }
  const t1 = Date.now() + sec * 1000; let lastS = 99; el.hidden = false;
  const f = () => {
    const left = Math.max(0, t1 - Date.now()), s = Math.ceil(left / 1000);
    el.style.setProperty('--k', left / 1000 / sec); $('b', el).textContent = s; el.classList.toggle('hurry', s <= 5);
    if (s !== lastS && s <= 5 && s > 0) Sound.fx('clock'); lastS = s;
    if (!left) { clearInterval(tickT); end(); }
  };
  f(); tickT = setInterval(f, 200); return t1;
}

/* ---------- 들어오는 화면 ---------- */
const pool = () => BANK[level].filter(q => !off.includes(q.id));
function lobby() {
  clearInterval(tickT); Sound.hush(); Board.stop(); $('#grid').innerHTML = ''; G = null; next = null; stepNo++;
  Monster.reset(START); Monster.scene('lobby');
  players.forEach(p => { clearTimeout(p.tm); p.ans = null; p.view = waitView(); push(p); });
  const base = location.href.split(/[?#]/)[0].replace(/[^/]*$/, ''), url = base + '?c=' + code;
  const q = qrcode(0, 'M'); q.addData(url); q.make();
  const qr = q.createSvgTag({ scalable: true, margin: 2 });
  const local = /^(localhost|127\.|\[::1\])/.test(location.host) || location.protocol === 'file:';
  root.innerHTML = `<h1>코드 파괴 몬스터</h1><p class="intro">블록 거신이 코드를 훔쳐 갔어요.<br>바르게 고쳐서 되찾아요.</p><button id="how">게임 방법</button>
    <aside class="sheet">
      <div class="join"><button class="qr" id="qr" aria-label="QR 코드 크게 보기">${qr}</button><div><p>카메라로 찍거나<br>방 번호를 써요</p><p class="code" aria-label="방 번호">${code}</p></div></div>
      ${local ? '<p class="warn">지금은 이 컴퓨터에서만 열려요. 인터넷 주소로 열어야 학생들이 들어올 수 있어요.</p>' : ''}
      <div class="lv" role="radiogroup" aria-label="단계">${Object.entries(LEVELS).map(([k, l]) => `<button role="radio" data-l="${k}" aria-checked="${+k === level}"><b>${l.grade}</b><span>${l.how}</span></button>`).join('')}</div>
      <button class="text" id="pickq"></button>
      <div id="kids" aria-hidden="true"></div><div class="row"><p id="who" role="status"></p><button class="text" id="bots"></button></div>
      <button class="go" id="start">시작하기</button>
    </aside>${tools()}`;
  const label = () => { $('#pickq').textContent = `나올 문제 고르기 (${BANK[level].length}개 중 ${pool().length}개)`; };
  label();
  $$('.lv button').forEach(b => b.onclick = () => {
    level = +b.dataset.l; store('code-monster.level', level);
    $$('.lv button').forEach(x => x.setAttribute('aria-checked', x === b)); label();
  });
  $('#qr').onclick = () => {
    dlg.className = 'bigqr'; dlg.innerHTML = `<div class="qr">${qr}</div><p class="code">${code}</p><button class="go">닫기</button>`;
    $('.go', dlg).onclick = () => dlg.close(); dlg.showModal();
  };
  $('#how').onclick = howTo;
  $('#pickq').onclick = () => pickQuestions(label);
  $('#start').onclick = start; $('#bots').onclick = toggleBots; wire(); roster();
}
// 게임 방법: 시작하기 전에 큰 화면에 띄워 놓고 같이 봐요
function howTo() {
  const answer = { 1: '내 화면에서 둘 중 바른 명령을 골라요.', 2: '내 화면에서 틀린 줄을 누르고, 바른 명령을 골라요.', 3: '내 화면에서 틀린 칸을 누르고, 바르게 고쳐 써요.' }[level];
  const pic = f => `<img src="img/${f}.webp" alt="">`;
  const steps = [
    [[0, 1, 2, 3].map(i => cursor(i)).join(''), '들어와요', '카메라로 QR을 찍어요. 내 커서 색이 정해져요.'],
    [pic('boss-smug'), '지켜봐요', '고장 난 코드를 실행해요. 어디에서 잘못되는지 잘 봐요.'],
    [pic('boss-panic'), '고쳐요', answer + ' 빠르기는 상관없어요.'],
    [pic('boss-hit'), '공격해요', `맞히면 커서를 위로 밀어 장전해요. 많이 맞힐수록 세게 때려요.`],
    [pic('hammer'), '필살기와 뿅망치', `코드 ${EVERY}개마다 선생님에게 틀린 코드를 쏴요. 끝은 뿅망치!`]];
  dlg.className = 'howto';
  dlg.innerHTML = `<div><h2>게임 방법</h2><ol>${steps.map(([p, h, t], i) => `<li><div class="pic">${p}</div><h3>${i + 1}. ${h}</h3><p>${t}</p></li>`).join('')}</ol>
    <ul class="tip"><li>선생님은 노란 단추나 Enter 키로 넘어가요. 학생들이 모두 고르거나 시간이 끝나면 열려요.</li><li>필살기에서는 선생님이 ${FIX_SEC}초 안에 답을 눌러요. 일부러 틀려서 학생들을 속여 봐도 좋아요.</li><li>수업 전에 '연습 친구 12명과 해 보기'로 혼자 미리 해 볼 수 있어요.</li></ul><button class="go">알겠어요</button></div>`;
  $('.go', dlg).onclick = () => dlg.close(); dlg.showModal();
}
function pickQuestions(done) {
  dlg.className = 'list';
  dlg.innerHTML = `<h2>${LEVELS[level].grade} 문제</h2><p>표시한 문제 중에서 ${ROUNDS}개가 무작위로 나와요.</p>
    <ul>${BANK[level].map(x => `<li><label><input type="checkbox" value="${x.id}" ${off.includes(x.id) ? '' : 'checked'}><span>${esc(x.goal)}</span><span class="fix"><s>${esc(x.say[0])}</s> <b>${esc(x.say[1])}</b></span></label></li>`).join('')}</ul>
    <div class="row"><button class="text" id="allq">모두 표시</button><button class="go">다 골랐어요</button></div>`;
  const boxes = $$('input', dlg), upd = () => { $('.go', dlg).disabled = !boxes.some(i => i.checked); };
  boxes.forEach(i => i.onchange = upd); upd();
  $('#allq').onclick = () => { boxes.forEach(i => i.checked = true); upd(); };
  $('.go', dlg).onclick = () => {
    off = [...off.filter(i => !i.startsWith(level + '-')), ...boxes.filter(i => !i.checked).map(i => i.value)];
    store('code-monster.off', off); dlg.close(); done();
  };
  dlg.showModal();
}

/* ---------- 한 판 ---------- */
function start() {
  const P = pool(), fresh = shuffle(P.filter(q => !used.includes(q.id))), old = shuffle(P.filter(q => used.includes(q.id)));
  const list = [...fresh, ...old].slice(0, ROUNDS); // 지난 판에 안 나온 문제부터
  used = fresh.length <= ROUNDS ? list.map(q => q.id) : [...used, ...list.map(q => q.id)];
  G = { list, i: -1, log: [], phase: '', shot: 0, seen: list.map(q => q.id), open: false, win: false };
  Monster.reset(START);
  root.innerHTML = `<p id="goal"></p><p id="prog"></p><div id="code"></div><div id="panel"></div><img id="pen" src="${runnerArt(PENCILS[1])}" alt="" hidden><section id="why"></section>
    <p id="sent"></p><p id="hint"></p><div id="picks"></div><div id="low"><p id="msg" role="status"></p><div id="clock" hidden><span></span><b></b></div><div id="act"></div></div><p id="left" aria-hidden="true">남은 블록<b id="num"></b></p>${tools()}`;
  wire(); watch();
}
const bar = t => { G.bar = t; };
const still = () => { const g = G, s = stepNo; return () => G === g && stepNo === s; }; // 그사이에 다른 장면으로 넘어갔는지
// 1. 고장 난 코드를 다 같이 봐요
function watch() {
  G.i++; stepNo++; const q = G.q = G.list[G.i]; G.phase = 'watch'; G.open = false; clock(0);
  bar(`${G.i + 1} / ${G.list.length}`); setAll({ v: 'wait', msg: '큰 화면을 봐요', sub: '고장 난 코드가 어떻게 될까요?' });
  page(q, { msg: '거신이 코드를 망가뜨렸어요', btn: '실행하기', fn: broken }); more([['다시 듣기', () => say(q.goal)]]); say(q.goal);
}
const running = t => { note(t); act('빨리 보기', function f() { Board.hurry(); next = f; }); };
async function broken() {
  const ok = still(), q = G.q; Sound.hush(); running('실행하는 중이에요'); if (!await Board.play(0) || !ok()) return;
  Sound.fx('boing'); openAsk(LEVELS[level].sec);
}
// 2. 학생들이 고쳐요. 무엇이 잘못됐는지와 내 화면에서 할 일을 같이 보여 줘요
const TODO = { 1: '태블릿에서 바른 명령을 골라요', 2: '태블릿에서 틀린 줄을 눌러 고쳐요', 3: '태블릿에서 틀린 칸을 고쳐 써요' };
const boom = () => { Board.tell(G.q.boom); note(level === 3 && G.q.atoms.length === 1 ? '태블릿에서 색칠한 칸을 고쳐 써요' : TODO[level]); };
function openAsk(sec, longer) {
  const q = G.q; G.open = true; G.free = false; if (!longer) { stepNo++; G.phase = 'ask'; }
  const end = clock(sec, () => { shut('시간이 끝났어요. 큰 화면을 봐요'); timeUp(); });
  const v = { v: 'q', id: q.id, n: stepNo, end };
  if (longer) { G.view = v; players.forEach(p => { if (p.ans == null) { p.view = { ...v }; push(p); } }); return roster(); }
  setAll(v); boom(); act('고친 코드 실행하기', strike);
  more([['다시 보기', replay], ['15초 더', () => openAsk((+$('#clock b').textContent || 0) + 15, true)]]);
}
const shut = msg => { G.open = false; G.view = { v: 'wait', msg }; players.forEach(p => { if (p.ans == null) { p.view = { ...G.view }; push(p); } }); };
async function replay() { const ok = still(); note('다시 실행하는 중이에요'); if (await Board.play(0) && ok()) boom(); }
const shots = () => Math.ceil(G.list.length / EVERY), isShot = () => (G.i + 1) % EVERY === 0 || G.i + 1 >= G.list.length;
// 이번에 뗄 수 있는 가장 많은 수. 남은 공격마다 적어도 하나씩은 떨어지게 남겨 둬요
const spare = () => Math.max(0, Monster.count - KEEP - (G.list.length - 1 - G.i) - (shots() - G.shot));
function ratio() {
  const ps = players.filter(p => on(p) || p.ans != null);
  return ps.length ? ps.reduce((a, p) => a + (p.ans || 0), 0) / ps.length : 0;
}
// 3. 고친 코드를 실행하고 공격해요. 공격할 때는 글이 숨고 악당만 커져요
function attack(o, done) {
  next = null; clock(0); Sound.hush(); $('#act').innerHTML = ''; Board.stop(); const ok = still(); Monster.strike({ from: $('#code .new') || $('#code'), ...o }, () => { if (ok()) done(); });
}
async function strike() {
  const q = G.q, r = ratio(), colors = players.filter(p => p.ans > 0).map(p => p.color), ate = r < .5;
  shut('큰 화면을 봐요'); stepNo++; G.phase = 'show'; clock(0); G.log.push({ q, r }); const ok = still();
  page(q, { v: 1, fresh: true }); running('바르게 고친 코드예요'); if (!await Board.play(1) || !ok()) return;
  note('고쳤어요!'); act(); Sound.fx('right', 2); await new Promise(f => setTimeout(f, 900)); if (!ok()) return;
  setAll({ v: 'wait', msg: '큰 화면을 봐요', fire: true });
  const k = Math.min(Math.round(HIT * r), spare()), power = isShot();
  attack({ r, k, colors, eat: ate && bite(q, 0) }, () => reveal(q, 0, {
    msg: ate ? '거신이 블록 2개를 빼앗아 갔어요' : `블록 ${k}개를 되찾았어요. ${Monster.count}개 남았어요`,
    btn: power ? '필살기 쓰기' : '다음 코드', fn: !power ? watch : G.shot ? shot : finale }, !ate));
}
const bite = (q, v) => q.say[v].split(/, 그다음 | \(/)[0]; // 거신이 빼앗는 말. 둘이면 앞엣것만
// 4. 정답 장면: 바른 명령이 코드에 들어가고, 무엇이 왜 바뀌었는지 보여 줘요
function reveal(q, v, o, won) {
  page(q, { v: 1, fresh: true, done: true, old: v, why: q.why, also: q.also, ...o }); const y = $('#why');
  if (!won) return;
  const b = $$('#code .new'), el = b[0]; b.forEach(x => x.classList.add('wait')); y.classList.add('wait');
  Monster.give(b.map(x => x.textContent).join('  '), el, parseFloat(getComputedStyle(el).fontSize) * 1600 / $('#stage').clientWidth, () => { b.forEach(x => x.classList.remove('wait')); y.classList.remove('wait'); });
}

/* ---------- 필살기: 학생들이 고장 난 코드를 쏘고 선생님이 고쳐요 ---------- */
function finale() {
  stepNo++; G.phase = 'intro'; G.open = false; bar('');
  setAll({ v: 'wait', msg: '이번에는 우리가 고장 낼 차례예요' });
  title('ask', { lead: '필살기가 나왔어요', text: '이제 선생님이 고칠 차례', hint: `고장 난 코드를 골라 선생님에게 쏘세요.<br>선생님이 틀렸을 때 알아채면 거신이 크게 맞아요.`, btn: '필살기 시작', fn: shot });
}
function shot() {
  G.shot++; stepNo++; G.phase = 'pick'; G.open = true;
  const rest = [...shuffle(BANK[level].filter(q => !G.seen.includes(q.id))), ...shuffle(BANK[level].filter(q => G.seen.includes(q.id)))].filter(q => level !== 2 || !q.say.some(s => /반복 [안밖]/.test(s))); // 안팎으로 옮기는 문제는 망가뜨린 모습마다 고치는 말이 달라져서 빼요
  // 3~4학년은 바른 코드를 어떻게 망가뜨릴지 골라요. 다른 학년은 어떤 고장 난 코드를 쏠지 골라요
  G.cands = level === 2 ? shuffle([0, 2, 3]).map(v => ({ id: rest[0].id, v })) : rest.slice(0, 3).map(q => ({ id: q.id, v: 0 }));
  bar(`필살기 ${G.shot} / ${shots()}`);
  const end = clock(PICK_SEC, () => { if (G?.phase === 'pick') players.some(p => p.ans != null) ? fix() : timeUp(); });
  setAll({ v: 'pick', n: stepNo, end, cands: G.cands });
  title('ask', { lead: '태블릿에서 골라요', text: level === 2 ? '어떻게 망가뜨릴까요?' : '어떤 코드를 쏠까요?', hint: '선생님이 못 고칠 것 같은 걸로 골라요.', btn: '쏘기', fn: fix });
}
// 선생님이 큰 화면에서 답을 눌러요. 일부러 틀려서 학생들을 속여도 돼요. 답은 1~4학년이면 보기 번호, 5~6학년이면 칸에 넣을 값
function fix() {
  next = null;
  const votes = G.cands.map((_, i) => players.filter(p => p.ans === i).length);
  const c = G.cands[shuffle(votes.map((v, i) => [v, i])).sort((a, b) => b[0] - a[0])[0][1]], q = byId(c.id);
  G.colors = players.filter(p => p.ans != null).map(p => p.color);
  stepNo++; G.phase = 'fix'; G.open = false; G.c = c; G.q = q; G.pick = null; G.ok = false; G.seen.push(c.id);
  setAll({ v: 'wait', msg: '선생님이 고치는 중이에요. 쉿!' });
  const list = shuffle(level === 3 ? [q.right, ...q.trap] : level === 2 ? [0, 1, 2, 3].filter(v => v !== c.v) : [0, 1]);
  page(q, { v: c.v, mark: true, msg: '선생님, 바른 답을 눌러 주세요', picks: list.map(x => String(level === 3 ? x : q.say[x])) });
  $$('#picks button').forEach((b, i) => b.onclick = () => { if (G?.phase === 'fix' && Date.now() > lock) judge(list[i]); });
  clock(FIX_SEC, () => { if (G?.phase === 'fix') hit(); });
}
function judge(x) {
  const q = G.q, o = level === 3 ? { put: x } : { v: x };
  stepNo++; G.phase = 'judge'; G.open = true; G.pick = x; G.ok = x === (level === 3 ? q.right : 1); clock(0); Sound.hush();
  const end = clock(JUDGE_SEC, timeUp); setAll({ v: 'judge', n: stepNo, end, id: q.id, put: o.put, v2: o.v });
  page(q, { ...o, mark: true, msg: '태블릿에서 골라요', why: '선생님이 고친 코드예요. 맞았을까요, 틀렸을까요?', btn: '정답 보기', fn: hit });
}
// 학생들이 맞게 알아챘는지 저마다 알려 줘요
function tell() {
  G.view = { v: 'wait', msg: '큰 화면을 봐요' };
  players.forEach(p => { const a = p.ans; p.ans = null; p.view = { ...G.view, ...(a != null && { msg: !!a === G.ok ? '잘 알아챘어요!' : '앗, 속았어요!' }) }; push(p); });
}
// 선생님이 틀린 것을 반 이상이 알아채면 크게 맞아요. 시간 안에 못 골랐을 때도 크게 맞아요
function hit() {
  const yes = players.filter(p => p.ans === 1).length, no = players.filter(p => p.ans === 0).length, late = G.pick === null;
  const big = late || !G.ok && no > 0 && no >= yes, k = Math.min(spare(), big ? 4 : 1);
  next = null; stepNo++; G.phase = 'hit'; G.open = false; tell();
  const last = G.i + 1 >= G.list.length, why = late ? '선생님이 시간 안에 못 고쳤어요!' : G.ok ? '선생님이 맞게 고쳤어요.' : big ? `선생님이 틀렸어요! ${no}명이 알아챘어요.` : '선생님이 틀렸는데 속았어요.';
  attack({ r: big ? .7 : .2, k, colors: G.colors.length ? G.colors : [0] }, () => reveal(G.q, late || G.ok ? G.c.v : level === 3 ? String(G.pick) : G.pick, {
    msg: `${why} 블록 ${k}개가 떨어졌어요`, btn: last ? '뿅망치 꺼내기' : '다음 코드', fn: last ? hammer : watch }));
}

/* ---------- 뿅망치: 다 같이 화면을 두드려 키워요 ---------- */
function hammer() {
  stepNo++; G.phase = 'ready'; G.open = false; clock(0); bar('다 같이 뿅망치'); setAll({ v: 'wait', msg: '준비! 곧 화면을 마구 눌러요' });
  title('tap', { text: '화면을 마구 눌러 뿅망치를 키워요', btn: '시작', fn: tapping });
  Monster.hammer(); say('하, 하나도 안 무섭거든?');
}
function tapping() {
  stepNo++; G.phase = 'tap'; G.need = taps(Monster.count); G.power = G.told = 0; players.forEach(p => { p.taps = p.tapOld = p.tapNow = 0; });
  G.t0 = Date.now(); const end = clock(TAP_SEC, slam); setAll({ v: 'tap', n: stepNo, end });
  title('tap', { text: '1단계! 다 같이 두드려요!', html: '<span id="grow">1단계! 다 같이 두드려요!</span><span class="gauge" role="img" aria-label="뿅망치 크기"><i></i><b></b><b></b></span>' });
}
function onTap(p, m) { // 학생 기기는 지금까지 누른 횟수를 보내요. 새로고침해서 0부터 다시 세도 이어서 더해요
  if (G?.phase !== 'tap' || m.n !== stepNo || !Number.isFinite(m.c) || m.c < 0) return;
  if (m.c < p.tapNow) p.tapOld += p.tapNow;
  p.tapNow = m.c; const c = Math.min(p.tapOld + m.c, (Date.now() - G.t0) / 1000 * RATE[level] + 2); if (!(c > (p.taps || 0))) return;
  p.taps = c; const kids = new Set([...here(), ...players.filter(x => x.taps)]).size; // 한 명이 너무 많이 채우지는 못해요
  const was = G.power, step = k => Math.min(3, Math.floor(k * 3) + 1);
  G.power = Math.min(1, players.reduce((a, x) => a + (x.taps || 0), 0) / (G.need * kids));
  if (G.power - G.told >= .05 || G.power >= 1) { G.told = G.power; players.forEach(x => { if (x.conn?.open) x.conn.send({ t: 'power', k: G.told }); }); } // 학생 화면의 망치도 같이 커져요
  if (step(G.power) > step(was) && $('#grow')) $('#grow').textContent = ['', '', '2단계! 더 크게!', '3단계! 조금만 더!'][step(G.power)];
  Monster.power(G.power, Date.now() - (G.beep || 0) > 90 && (G.beep = Date.now()));
  $('.gauge i')?.style.setProperty('--k', G.power);
  if (G.power >= 1) slam();
}
function slam() {
  if (G?.phase !== 'tap') return;
  next = null; clock(0); stepNo++; G.phase = 'slam'; const full = G.win = G.power >= 1, n = Monster.count, k = full ? n : Math.min(n - 1, Math.round(n * G.power * .6)), g = G, s = stepNo;
  setAll({ v: 'wait', msg: '큰 화면을 봐요!' }); $('#act').innerHTML = '';
  Monster.slam(full, k, () => { if (G === g && stepNo === s) finish(); });
}
function finish() {
  stepNo++; G.phase = 'end'; G.open = false; clearInterval(tickT);
  const n = Monster.count, win = G.win; setAll({ v: 'end', win });
  players.forEach(p => { if (win) { p.view.ch = GIFTS[Math.random() * GIFTS.length | 0]; push(p); } }); // 거신에게서 떨어진 블록을 하나씩 나눠 줘요
  Board.stop(); $('#grid').innerHTML = ''; Monster.scene('fin'); if (win) Sound.fx('win'); else say('두고 보자!');
  const list = [...G.log].sort((a, b) => a.r - b.r).slice(0, 4); // 많이 틀린 코드부터
  root.innerHTML = `<div class="fin"><h1>${win ? '블록 거신을 물리쳤어요' : '블록 거신이 버텼어요'}</h1><p class="intro">${win ? '훔쳐 간 블록을 모두 되찾았어요.' : `블록이 ${n}개 남았어요.<br>한 판 더 하면 잡을 수 있어요.`}</p></div>
    <section class="review"><h2>많이 헷갈린 코드</h2>${list.map(({ q }) => `<div><p class="chg">${q.say[0].length < 9 ? `<s>${esc(q.say[0])}</s> ` : ''}<b>${esc(q.say[1])}</b></p><p>${esc(q.why)}</p></div>`).join('')}<button class="go" id="one">한 판 더</button></section>${tools()}`;
  $('#one').onclick = start; wire();
}

addEventListener('beforeunload', e => { if (G && G.phase !== 'end' && players.some(p => p.conn?.open)) e.preventDefault(); });
addEventListener('pagehide', () => peer?.destroy());
if (!BANK[level]) level = 2;
Monster.ready.catch(e => { netLabel(e.message + ' 화면을 새로 고쳐 주세요.'); }); lobby(); openPeer(); keepAwake();
