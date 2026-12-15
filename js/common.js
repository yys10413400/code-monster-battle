// 선생님 화면과 학생 화면이 함께 쓰는 것들
const PEER_PREFIX = 'code-monster-', GAME = 'code'; // GAME: 한글판 방에 잘못 들어가지 않게 서로 확인해요
// 주소 찾기 서버만 써요. 기기끼리 바로 이어져야 해요
const NET = { config: { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] } };
const PENCILS = ['#F0301A', '#2F86FF', '#FFB800', '#1FB573', '#9257F0', '#FF6BA6', '#12B5CC', '#BD6A2C']; // 커서 색
// 학생 화면 바탕색. 흰 글자가 또렷하게 보이도록 커서 색보다 조금 진하고, 노랑만 검은 글자를 써요
const FIELDS = ['#D3220C', '#1A66E8', '#FFC21A', '#0B7F4F', '#7A3BE0', '#CF2169', '#007D93', '#96501B'];
const COLOR_NAMES = ['빨간', '파란', '노란', '초록', '보라', '분홍', '청록', '갈'];
const LEVELS = { 1: { grade: '1~2학년', how: '둘 중에 고르기', sec: 40 }, 2: { grade: '3~4학년', how: '틀린 줄 찾고 고르기', sec: 45 }, 3: { grade: '5~6학년', how: '틀린 칸 찾고 직접 쓰기', sec: 60 } };

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } };
const ALL = Object.values(BANK).flat();
const byId = id => ALL.find(q => q.id === id);

/* ---------- 커서와 블록 그림 ---------- */
const ARROW_D = 'M0 0V17L4 13.4L6.9 19.6L10.3 18L7.4 12H12.6Z';
const runnerArt = color => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="400" height="400"><g transform="translate(100 100) rotate(112.5) scale(7) translate(-5.6 -9.6)" stroke-linejoin="round"><path d="${ARROW_D}" fill="none" stroke="#0a0a0c" stroke-width="4.2"/><path d="${ARROW_D}" fill="${color}" stroke="#fff" stroke-width="1.7"/></g></svg>`);
const cursor = (i, cls = '') => `<img class="cursor ${cls}" src="${runnerArt(PENCILS[i])}" alt="">`; // 오른쪽을 보고 있어요
const PIECE_D = 'M62 62H196Q214 62 214 80V176Q214 194 196 194H160A22 22 0 0 1 116 194H80Q62 194 62 176V150A24 24 0 1 1 62 106Z';

/* ---------- 코드 글을 명령 블록으로 ---------- */
const tail = v => { const c = String(v).at(-1); return /\d/.test(c) ? ('036'.includes(c) ? '으로' : '로') : [0, 8].includes((c.charCodeAt(0) - 0xAC00) % 28) ? '로' : '으로'; };
const depth = s => (s.length - s.trimStart().length) / 4;
// 3단계 한 줄: {번호} 자리에 값을 넣어요. chip(값, 번호)
const slot = (line, vals, chip) => esc(line.trim()).replace(/\{(\d)\}(로(?= ))?/g, (m, i, ro) => chip(vals[i], +i) + (ro ? tail(vals[i]) : ''));
// 들여 쓴 줄은 앞줄 안에 들어가요. line(번호, 글) → 블록 하나
function codeHTML(lines, line) {
  let i = 0;
  const level = d => {
    let h = '';
    while (i < lines.length && depth(lines[i]) >= d) {
      const n = i, t = lines[i++].trim(), me = line(n, t), kids = i < lines.length && depth(lines[i]) > d ? `<div class="in">${level(d + 1)}</div>` : '';
      h += kids && /(반복하기|때마다)$/.test(t) ? `<div class="rep">${me}${kids}</div>` : me + kids;
    }
    return h;
  };
  return level(0);
}
// 글자 너비 어림: 한글은 1, 숫자와 기호와 빈칸은 그보다 좁게. 블록 글자 크기를 정할 때 써요
const widthOf = s => [...s].reduce((a, c) => a + (c === ' ' ? .28 : c.charCodeAt(0) > 0x2000 ? .95 : .6), 0);
const plainLines = (q, v = 0) => q.tpl ? q.tpl.map(l => l.replace(/\{(\d)\}/g, (m, i) => v === 1 && +i === q.hole ? q.right : q.atoms[i])) : q.code[v];

// 직접 쓴 답이 맞는지 봐요. 칸의 값만 써도, 뒤에 붙은 말까지 이어 써도 맞아요 ('이상이면', '3번')
const flat = s => String(s).normalize('NFKC').replace(/[\s'"‘’“”.,!]/g, '');
function rightAtom(q, i, text) {
  const t = flat(text), line = q.tpl.find(l => l.includes(`{${i}}`)), after = flat(slot(line.slice(line.indexOf(`{${i}}`)), q.atoms, (v, j) => j === i ? '' : v).replace(/&#39;/g, ''));
  const ok = [...(i === q.hole ? [q.right] : []), ...(q.alt || []).filter(a => a[0] === i).map(a => a[1])];
  return ok.some(v => { const f = flat(v), rest = t.slice(f.length); return t.startsWith(f) && (after.startsWith(rest) || (tail(v) + after).startsWith(rest)); });
}

async function keepAwake() {
  const on = async () => { try { if (document.visibilityState === 'visible') await navigator.wakeLock?.request('screen'); } catch { } };
  document.addEventListener('visibilitychange', on); on();
}
