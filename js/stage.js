// 큰 화면의 문제판: 왼쪽에 코드, 오른쪽에 모눈이나 소리와 값 표를 늘 나란히 그리고, 코드를 한 줄씩 실행해 보여요
const Board = (() => {
  let gen = 0, rush = false, geo = null, q = null, ang = 0, H = 30.9; // H: 오른쪽 판의 높이 (화면 너비의 %)
  const nap = ms => new Promise(r => setTimeout(r, rush ? 12 : ms));
  const right = q => q.atoms.map((v, i) => i === q.hole ? q.right : v);
  // 모눈에 자리가 보이니까 큰 화면의 할 일은 짧게 써요. 긴 글은 학생 태블릿에 그대로 있어요
  const SHORT = { '1-12': '웅덩이를 피해서 괴물에게 가요', '2-03': '별을 줍고 괴물에게 가요', '2-04': '웅덩이를 돌아서 괴물에게 가요', '2-06': '오른쪽으로 2칸 가서 위로 별을 쏴요', '2-10': '계단을 3칸 올라가면 괴물이 있어요', '2-16': '계단을 3칸 올라가면 괴물이 있어요', '2-19': '웅덩이가 있으면 뛰어넘고, 없으면 1칸 가요' };
  const isLong = () => q.kind === 'grid' && q.box[2] - q.box[0] > 11; // 옆으로 아주 길면 모눈을 코드 아래에 넓게

  /* ---------- 코드 ---------- */
  // v: 0 고장 난 코드, 1 바른 코드, 2~3 다른 보기. fresh면 고친 곳을 노랗게, mark면 선생님이 고치는 곳에 밑줄
  // put: 선생님이 칸에 넣은 값, old: 지워서 보여 줄 틀린 코드(번호나 칸에 넣은 값)
  function code(v, { fresh, mark, put, old, pick }) {
    const lines = q.tpl || q.code[v], cls = mark ? 'mark' : 'new', vals = q.tpl && (v === 1 ? right(q) : put != null ? q.atoms.map((x, i) => i === q.hole ? put : x) : q.atoms);
    const plain = plainLines(q, v), here = n => (fresh || mark) && (q.tpl ? q.tpl[n].includes(`{${q.hole}}`) : q.fix.includes(n));
    const was = n => { // 틀렸던 줄. 두 줄을 바꾸거나 안팎으로 옮긴 문제는 지울 말이 따로 없어요
      if (old == null || !here(n) || !q.tpl && q.fix.length > 1) return '';
      const t = q.tpl ? slot(q.tpl[n], q.atoms.map((x, i) => i === q.hole && typeof old === 'string' ? old : x), x => esc(x)) : esc((q.code[old]?.[n] || '').trim());
      return t && t !== esc(plain[n].trim()) ? `<em>${t}</em>` : '';
    };
    const wide = q.kind === 'steps' || isLong(), room = (wide ? 91 : 46) - 5.2, tall = isLong() ? 17 : pick ? 28.4 : q.kind === 'steps' ? 30 : 38.4, h = Math.min(11.7, tall / lines.length);
    const ems = plain.map(l => (room - depth(l) * 4) / widthOf(l.trim())), one = Math.min(4.85, h * .62, ...ems), fs = one < 2.7 ? Math.max(one, Math.min(2.9, h / 2.5)) : one; // 너무 작아지면 두 줄로 써요
    const el = $('#code'); el.style.cssText = `--h:${h}cqw;--fs:${fs}cqw;height:${tall}cqw;width:${wide ? 91 : 46}cqw`;
    el.innerHTML = lines.map((l, n) => { const on = here(n), t = vals ? slot(l, vals, (x, i) => `<b class="chip ${on && i === q.hole ? cls : ''}">${esc(x)}</b>`) : esc(l.trim());
      return `<div class="b" data-i="${n}" style="--d:${depth(l)};--up:${Math.max(1, Math.min(1.25, ems[n] / fs, was(n) ? (h / fs - .72) / 1.16 : h / fs / 1.3))}">${'<u></u>'.repeat(depth(l))}<i>${n + 1}</i><span>${was(n)}<span class="${on && !vals ? cls : ''}">${t}</span></span></div>`; }).join('');
    // 어림한 너비가 모자라면 한 줄에 들어갈 때까지 조금씩 줄여요
    el.className = one >= 2.7 ? 'one' : ''; if (one >= 2.7) for (let f = fs; f > 2.4 && $$('.b', el).some(b => b.scrollWidth > b.clientWidth + 1); f -= .1) el.style.setProperty('--fs', f + 'cqw');
  }
  const light = (n, k) => { $$('#code .b').forEach(b => b.classList.toggle('now', +b.dataset.i === n)); if (k) { const b = $(`#code [data-i="${n}"]`), s = $('small', b) || b.appendChild(document.createElement('small')); s.textContent = `${k}번째`; } };

  /* ---------- 모눈. 문제의 위쪽이 화면 위쪽이에요 ---------- */
  const mid = (x, y) => [geo.X + (x - geo.x0 + .5) * geo.C, geo.Y + (geo.y1 - y + .5) * geo.C];
  const put = (x, y, jump) => { const p = $('#pen'), [X, Y] = mid(x, y); geo.x = x; geo.y = y; p.classList.toggle('jump', !!jump); p.style.left = X / 16 + 'cqw'; p.style.top = Y / 16 + 'cqw'; if (jump) void p.offsetWidth; };
  const turn = a => { ang += ((a - ang) % 360 + 540) % 360 - 180; $('#pen').style.rotate = ang + 'deg'; }; // 늘 가까운 쪽으로 돌아요
  function grid() {
    let [x0, y0, x1, y1] = q.box; const long = isLong(), T = long ? [70, 415, 1460, 175] : [830, 132, 700, H * 16];
    if (!long && !q.free) { while (y1 - y0 < 2) { y1++; if (y1 - y0 < 2) y0--; } while (x1 - x0 < 2) { x1++; if (x1 - x0 < 2) x0--; } }
    const w = x1 - x0 + 1, h = y1 - y0 + 1, C = Math.min(q.free ? 250 : 156, (T[2] - 30) / w, (T[3] - 26) / h);
    geo = { C, x0, y1, X: T[0] + (T[2] - w * C) / 2, Y: T[1] + (T[3] - h * C) / 2, x: 0, y: 0 };
    let s = `<rect class="tile" x="${T[0]}" y="${T[1]}" width="${T[2]}" height="${T[3]}" rx="15"/>`; const pud = ([x, y]) => { const [X, Y] = mid(x, y); return `<g transform="translate(${X} ${Y}) scale(${C / 124})"><path class="pud" d="M-50 8C-56-14-30-22-18-30C2-44 22-32 38-24C56-14 56 12 42 24C22 40-6 34-24 32C-38 30-47 22-50 8Z"/><path class="rip" d="M-28 2Q-14-8 0 2T28 2"/></g>`; };
    if (!q.free) { for (let i = 0; i <= w; i++) s += `<path class="cell" d="M${geo.X + i * C} ${geo.Y}v${h * C}"/>`; for (let i = 0; i <= h; i++) s += `<path class="cell" d="M${geo.X} ${geo.Y + i * C}h${w * C}"/>`; }
    s += (q.puddle || []).map(pud).join(''); if (q.star) { const [X, Y] = mid(...q.star); s += `<path id="star" class="star" transform="translate(${X} ${Y}) scale(${C / 124})" d="${STAR}"/>`; }
    const [X, Y] = mid(0, 0);
    $('#grid').innerHTML = `${s}<circle class="dot" cx="${X}" cy="${Y}" r="${C * .1}"/><path class="path" d=""/>`;
    const [mx, my] = mid(...q.at), big = q.free ? C * .5 : q.at[0] % 1 ? C * 1.6 : C * 1.1; Monster.stand(mx, my + (q.at[0] % 1 ? big * .42 : C * .47), big);
    $('#pen').style.setProperty('--s', C * (q.free ? .5 : .84) / 16 + 'cqw'); ang = 0; $('#pen').style.rotate = '0deg'; put(0, 0, true);
  }
  const STAR = 'M0-40 11-14 39-12 18 7 24 35 0 20-24 35-18 7-39-12-11-14Z';
  async function shoot() { // 보는 쪽으로 별을 쏴요. 괴물에 닿거나 화면 끝까지 날아가요
    const dx = Math.round(Math.cos(ang * Math.PI / 180)), dy = -Math.round(Math.sin(ang * Math.PI / 180)), hit = Math.sign(q.at[0] - geo.x) === dx && Math.sign(q.at[1] - geo.y) === dy, [X0, Y0] = mid(geo.x, geo.y), [X1, Y1] = hit ? mid(...q.at) : mid(geo.x + dx * 1.5, geo.y + dy * 1.5);
    $('#grid').insertAdjacentHTML('beforeend', `<path class="star fly" d="${STAR}"/>`); const s = $('#grid .fly'), k = geo.C / 190; Sound.fx('throw');
    for (let i = 1; i <= 14; i++) { s.setAttribute('transform', `translate(${X0 + (X1 - X0) * i / 14} ${Y0 + (Y1 - Y0) * i / 14}) rotate(${i * 24}) scale(${k})`); await nap(30); } s.remove(); if (hit) { Sound.fx('bonk', 4); Monster.flinch(); }
  }

  /* ---------- 소리와 값 ---------- */
  const COLOR = { '빨강': '#d3220c', '파랑': '#1a66e8' };
  const tile = (w, cls = '') => `<li class="${cls}${COLOR[w] ? ' bead' : ''}" ${COLOR[w] ? `style="--c:${COLOR[w]}"` : ''}>${esc(w)}</li>`;
  // 코드 v가 내는 소리들. 줄이 바뀌면 남은 칸을 비워요
  function sounds(v) {
    const out = []; for (const [k, a] of q.run[v]) if (k === 's') out.push([a, q.want[out.length] === a ? 'ok' : 'no']); else if (k === 'n') while (out.length % q.cols) out.push(['', 'miss']);
    while (out.length < q.want.length) out.push(['', 'miss']); return out;
  }
  const setTile = (at, w, cls) => { const li = $('#panel ol').children[at]; li ? li.outerHTML = tile(w, cls) : $('#panel ol').insertAdjacentHTML('beforeend', tile(w, cls)); };
  function panel() {
    const p = $('#panel'); p.innerHTML = ''; p.className = q.kind;
    if (q.kind === 'say') {
      const n = Math.max(q.want.length, sounds(0).length), rows = Math.ceil(n / q.cols), hasVar = q.run.some(r => r.some(x => x[0] === 'v')), w = (43.75 - (q.cols - 1) * 1.2) / q.cols;
      const h = Math.min(14.8, q.cols > 3 ? 10 : 99, COLOR[q.want[0]] ? w - .8 : 99, (H - (hasVar ? 5 : 0) - (rows - 1) * 1.2) / rows), long = Math.max(...q.want.map(widthOf));
      p.innerHTML = `<ol style="--n:${q.cols};--t:${h}cqw;--f:${Math.min(7.5, h * .52, w * .84 / long)}cqw">${'<li></li>'.repeat(n)}</ol><p id="var"></p>`;
    }
    if (q.kind === 'rows') {
      const n = q.run[0].length, cells = q.run.flat(), w = Math.max(...cells.map(r => widthOf(r[0]))) + Math.max(...cells.map(r => widthOf(r[1]))) + 4.2, h = Math.min(6.8, (H - 4) / n);
      p.innerHTML = `<table style="--t:${h}cqw;--f:${Math.min(3.1, h * .58, 36 / w)}cqw"><thead><tr><th>${q.head[0]}</th><th>${q.head[1]}</th><th></th></tr></thead><tbody>${q.run[0].map(r => `<tr><td>${esc(r[0])}</td><td></td><td></td></tr>`).join('')}</tbody></table>`;
    }
  }
  const fillRow = (tr, [, out, , ok]) => { const [, a, b] = tr.cells; a.textContent = out; b.textContent = ok ? '맞아요' : '이상해요'; a.className = b.className = ok ? 'ok' : 'no'; };
  const trace = pts => $('#grid .path').setAttribute('d', 'M' + pts.map(p => p.join(' ')).join('L'));
  const gotStar = (a, b) => q.star && a === q.star[0] && b === q.star[1];
  // 다 실행한 모습을 한 번에 보여 줘요 (정답 장면)
  function result(v) {
    if (q.kind === 'rows') $$('#panel tbody tr').forEach((tr, i) => fillRow(tr, q.run[v][i]));
    if (q.kind === 'say') { $('#panel ol').innerHTML = sounds(v).map(x => tile(...x)).join(''); const n = q.run[v].findLast(x => x[0] === 'v'); if (n) $('#var').innerHTML = `${esc(n[1])} <b>${n[2]}</b>`; }
    if (q.kind !== 'grid') return;
    const go = q.run[v].filter(x => x[0] === 'p' || x[0] === 'j'); trace([[0, 0], ...go.map(x => [x[1], x[2]])].map(p => mid(...p))); $('#grid .path').classList.add(v === 1 ? 'hit' : 'miss');
    if (go.some(x => gotStar(x[1], x[2]))) $('#star')?.remove();
  }
  // 오른쪽 판 아래의 한마디: 무슨 일이 생겼는지, 왜 이렇게 고치는지
  function tell(t, also = '') {
    const y = $('#why'), wide = q.kind === 'steps' || isLong(), W = wide ? 88 : 42; y.className = wide ? 'wide' : '';
    y.style.fontSize = Math.min(3, (also ? 1.25 : 2) * W / widthOf(t) / 1.14) + 'cqw'; y.innerHTML = t && `<p>${esc(t)}</p>${also ? `<p class="also">${esc(also)}</p>` : ''}`;
  }

  /* ---------- 그리기와 실행 ---------- */
  // pick: 선생님이 답을 누르는 장면이라 아래를 비워요, done: 실행을 마친 모습으로
  function draw(nq, o = {}) {
    gen++; q = nq; H = o.pick ? 27.4 : 30.9; const g = $('#goal'), t = SHORT[q.id] || q.goal, w = widthOf(t), one = Math.min(3.6, 68 / w);
    g.textContent = t; g.style.fontSize = (one < 2.7 ? Math.min(2.5, 2 * 68 / w / 1.14) : one) + 'cqw';
    code(o.v || 0, o); $('#grid').innerHTML = ''; $('#pen').hidden = q.kind !== 'grid'; panel(); tell(''); if (q.kind === 'grid') grid();
    Monster.scene(q.kind === 'grid' ? 'grid' : 'none'); if (o.done) result(1); else Monster.snap();
  }
  // 실행. 끝까지 갔으면 true, 다른 장면으로 넘어갔으면 false
  async function play(v) {
    const g = ++gen, live = () => g === gen, run = q.run[v]; rush = false; $$('#code small').forEach(s => s.remove()); panel(); if (q.kind === 'grid') grid();
    await nap(350); if (!live()) return false;
    if (q.kind === 'rows') {
      const tr = $$('#panel tbody tr');
      for (const [i, [, , path, ok]] of run.entries()) {
        tr[i].className = 'now'; for (const n of path) { light(n); Sound.fx('tick'); await nap(330); if (!live()) return false; }
        fillRow(tr[i], run[i]); ok ? Sound.fx('pop', i) : Sound.fx('boing');
        await nap(620); if (!live()) return false; tr[i].className = '';
      }
      light(-1); return true;
    }
    const ms = Math.max(130, Math.min(q.kind === 'steps' ? 900 : 430, 9500 / run.length)), pts = [], path = $('#grid .path'), list = $('#panel ol'); let at = 0;
    if (q.kind === 'grid') { pts.push(mid(0, 0)); $('#pen').style.setProperty('--d', ms * .95 + 'ms'); }
    for (const [k, a, b] of run) {
      if (k === 'l') { light(a, b); Sound.fx('tick'); if (q.kind === 'steps') { await nap(ms); if (!live()) return false; continue; } }
      else if (k === 'a') turn(a);
      else if (k === 'p' || k === 'j') {
        if (k === 'j') Sound.fx('boing'); put(a, b); await nap(ms); if (!live()) return false; pts.push(mid(a, b)); trace(pts);
        if (gotStar(a, b)) { $('#star')?.remove(); Sound.fx('star'); } continue;
      } else if (k === 'w') { Sound.fx('splash'); $('#pen').classList.add('wet'); }
      else if (k === 'f') await shoot();
      else if (k === 's') { if (list) { const ok = q.want[at] === a; setTile(at, a, ok ? 'ok' : 'no'); at++; Sound.fx(ok ? 'pop' : 'boing', at); } else continue; }
      else if (k === 'n') { while (at % q.cols) { setTile(at, '', 'miss'); at++; } continue; }
      else if (k === 'v') $('#var').innerHTML = `${esc(a)} <b>${b}</b>`;
      await nap(k === 'l' && !list ? ms * .6 : ms); if (!live()) return false;
    }
    if (list) for (; at < q.want.length; at++) setTile(at, '', 'miss'); // 모자란 자리는 빈칸으로
    light(-1); path?.classList.add(v === 1 ? 'hit' : 'miss'); if (v === 1 && q.kind === 'grid') Monster.flinch(); return true;
  }
  return { draw, play, tell, stop() { gen++; }, hurry() { rush = true; } };
})();
