// 큰 화면의 문제판: 코드 블록, 모눈, 소리와 값 표를 그리고 코드를 한 줄씩 실행해 보여요
const Board = (() => {
  let gen = 0, rush = false, geo = null, q = null, ang = 0;
  const nap = ms => new Promise(r => setTimeout(r, rush ? 12 : ms));
  const right = q => q.atoms.map((v, i) => i === q.hole ? q.right : v);

  /* ---------- 코드 ---------- */
  // v: 0 고장 난 코드, 1 바른 코드, 2~3 다른 보기. fresh면 고친 곳을 파랗게
  function code(v, fresh, mark, put) { // mark: 선생님이 고치는 곳, put: 선생님이 칸에 넣은 값
    const lines = q.tpl || q.code[v], vals = q.tpl && (v === 1 ? right(q) : put != null ? q.atoms.map((x, i) => i === q.hole ? put : x) : q.atoms), isNew = n => fresh && !q.tpl && q.fix.includes(n), cls = mark ? 'mark' : 'new';
    $('#code').innerHTML = codeHTML(lines, (n, t) => `<div class="b ${isNew(n) ? cls : ''}" data-i="${n}"><span>${vals ? slot(t, vals, (x, i) => `<b class="chip ${fresh && i === q.hole ? cls : ''}">${esc(x)}</b>`) : esc(t)}</span></div>`);
    // 줄이 많거나 길면 글자를 줄여요. 그래도 교실 뒤에서 읽히게 2.1 아래로는 안 내려가고, 넘치면 줄이 바뀌어요
    const plain = plainLines(q, v), wide = Math.max(...plain.map(l => widthOf(l.trim()) + depth(l) * 1.1)), reps = plain.filter(l => /(반복하기|때마다)$/.test(l)).length;
    $('#code').style.setProperty('--fs', Math.max(2.1, Math.min(3.1, 41 / wide, ((32 - reps * 1.6) / plain.length - .7) / 1.75)) + 'cqw');
  }
  const light = (n, k) => { $$('#code .b').forEach(b => b.classList.toggle('now', +b.dataset.i === n)); if (k) { const b = $(`#code [data-i="${n}"]`), s = $('small', b) || b.appendChild(document.createElement('small')); s.textContent = `${k}번째`; } };

  /* ---------- 모눈. 문제의 위쪽이 화면 위쪽이에요 ---------- */
  const mid = (x, y) => [geo.X + (x - geo.x0 + .5) * geo.C, geo.Y + (geo.y1 - y + .5) * geo.C];
  const put = (x, y, jump) => { const p = $('#pen'), [X, Y] = mid(x, y); geo.x = x; geo.y = y; p.classList.toggle('jump', !!jump); p.style.left = X / 16 + 'cqw'; p.style.top = Y / 16 + 'cqw'; if (jump) void p.offsetWidth; };
  const turn = a => { ang += ((a - ang) % 360 + 540) % 360 - 180; $('#pen').style.rotate = ang + 'deg'; }; // 가까운 쪽으로 돌아요
  function grid() {
    let [x0, y0, x1, y1] = q.box, long = y1 === y0 && x1 - x0 > 7, R = long ? [60, 505, 1480, 150] : [836, 190, 716, 498]; // 길게 한 줄이면 코드 아래에 넓게
    if (!long && !q.free) { while (y1 - y0 < 2) { y1++; if (y1 - y0 < 2) y0--; } while (x1 - x0 < 2) { x1++; if (x1 - x0 < 2) x0--; } }
    const w = x1 - x0 + 1, h = y1 - y0 + 1, C = Math.min(q.free ? 250 : 124, R[2] / w, R[3] / h);
    geo = { C, x0, y1, X: R[0] + (R[2] - w * C) / 2, Y: R[1] + (R[3] - h * C) / 2, x: 0, y: 0 };
    let s = ''; const pud = ([x, y]) => { const [X, Y] = mid(x, y); return `<g transform="translate(${X} ${Y}) scale(${C / 124})"><path class="pud" d="M-50 8C-56-14-30-22-18-30C2-44 22-32 38-24C56-14 56 12 42 24C22 40-6 34-24 32C-38 30-47 22-50 8Z"/><path class="rip" d="M-28 2Q-14-8 0 2T28 2"/></g>`; };
    if (!q.free) { for (let i = 0; i <= w; i++) s += `<path class="cell" d="M${geo.X + i * C} ${geo.Y}v${h * C}"/>`; for (let i = 0; i <= h; i++) s += `<path class="cell" d="M${geo.X} ${geo.Y + i * C}h${w * C}"/>`; }
    s += (q.puddle || []).map(pud).join(''); if (q.star) { const [X, Y] = mid(...q.star); s += `<path id="star" class="star" transform="translate(${X} ${Y}) scale(${C / 124})" d="${STAR}"/>`; }
    const [X, Y] = mid(0, 0), f = Math.max(22, C * .24);
    $('#grid').innerHTML = `${s}<circle class="dot" cx="${X}" cy="${Y}" r="${C * .1}"/>${q.free ? '' : `<text x="${X}" y="${geo.Y + h * C + f * 1.15}" font-size="${f}">출발</text>`}<path class="path" d=""/>`;
    const [mx, my] = mid(...q.at), big = q.free ? C * .5 : q.at[0] % 1 ? C * 1.9 : C * 1.36; Monster.stand(mx, my + (q.at[0] % 1 ? big * .42 : C * .44), big);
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
  const tile = (w, cls = '') => `<li class="${cls}${COLOR[w] ? ' bead' : ''}${w === '★' ? ' big' : ''}" ${COLOR[w] ? `style="--c:${COLOR[w]}"` : ''}>${esc(w)}</li>`;
  function panel(show) {
    const p = $('#panel'); p.innerHTML = ''; p.className = q.kind; if (!show) return;
    if (q.kind === 'say') p.innerHTML = `<p class="cap">${{ '★': '찍은 별', '빨강': '꿴 구슬' }[q.want[0]] || '나온 소리'}</p><ol style="--c:${q.cols};--k:${Math.max(2, ...q.want.map(w => w.length))}"></ol><p id="var"></p>`;
    if (q.kind === 'rows') p.innerHTML = `<table><thead><tr><th>${q.head[0]}</th><th>${q.head[1]}</th><th></th></tr></thead><tbody>${q.run[0].map(r => `<tr><td>${esc(r[0])}</td><td></td><td></td></tr>`).join('')}</tbody></table>`;
  }

  /* ---------- 그리기와 실행 ---------- */
  function draw(nq, { v = 0, fresh = false, show = true, mark = false, put } = {}) {
    gen++; q = nq; $('#goal').textContent = q.goal; $('#goal').classList.toggle('small', q.goal.length > 34); code(v, fresh || mark, mark, put); $('#grid').innerHTML = ''; $('#pen').hidden = !(show && q.kind === 'grid'); panel(show);
    Monster.scene(!show ? 'test' : q.kind === 'grid' ? 'grid' : q.kind === 'steps' ? 'steps' : q.kind === 'rows' && q.run[0].length > 4 ? 'low' : 'test'); if (show && q.kind === 'grid') grid();
  }
  // 실행. 끝까지 갔으면 true, 다른 장면으로 넘어갔으면 false
  async function play(v) {
    const g = ++gen, live = () => g === gen, run = q.run[v]; rush = false; $$('#code small').forEach(s => s.remove()); panel(true); if (q.kind === 'grid') grid();
    await nap(350); if (!live()) return false;
    if (q.kind === 'rows') {
      const tr = $$('#panel tbody tr');
      for (const [i, [, out, path, ok]] of run.entries()) {
        tr[i].className = 'now'; for (const n of path) { light(n); Sound.fx('tick'); await nap(330); if (!live()) return false; }
        const [, a, b] = tr[i].cells; a.textContent = out; b.textContent = ok ? '맞아요' : '이상해요'; a.className = b.className = ok ? 'ok' : 'no'; ok ? Sound.fx('pop', i) : (Sound.fx('boing'), Monster.taunt());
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
        if (k === 'j') Sound.fx('boing'); put(a, b); await nap(ms); if (!live()) return false; pts.push(mid(a, b)); path.setAttribute('d', 'M' + pts.map(p => p.join(' ')).join('L'));
        if (q.star && a === q.star[0] && b === q.star[1]) { $('#star')?.remove(); Sound.fx('star'); } continue;
      } else if (k === 'w') { Sound.fx('splash'); $('#pen').classList.add('wet'); }
      else if (k === 'f') await shoot();
      else if (k === 's') { if (list) { const ok = q.want[at] === a; list.insertAdjacentHTML('beforeend', tile(a, ok ? 'ok' : 'no')); at++; Sound.fx(ok ? 'pop' : 'boing', at); } else continue; }
      else if (k === 'n') { while (at % q.cols) { list.insertAdjacentHTML('beforeend', tile('', 'miss')); at++; } continue; }
      else if (k === 'v') $('#var').innerHTML = `${esc(a)} <b>${b}</b>`;
      await nap(k === 'l' && !list ? ms * .6 : ms); if (!live()) return false;
    }
    if (list) for (; at < q.want.length; at++) list.insertAdjacentHTML('beforeend', tile('', 'miss')); // 모자란 자리는 빈칸으로
    light(-1); path?.classList.add(v === 1 ? 'hit' : 'miss'); if (v === 1 && q.kind === 'grid') Monster.flinch(); return true;
  }
  return { draw, play, stop() { gen++; }, hurry() { rush = true; } };
})();
