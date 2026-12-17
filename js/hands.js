// 학생이 하는 동작. 코딩은 조각을 끼워 로켓을 만들고, 불 켜진 블록을 차례대로 눌러요. 게임마다 이 파일만 달라요
const HANDS = {
  name: '로켓', load: '조각을 끌어다 끼워 로켓을 만들어요', aim: '로켓 장전하기',
  // 꼬리, 가운데, 머리 차례로 끼워요
  charge(svg, n, lock) {
    const HOME = [[178, 26, 10], [178, -8, -8], [178, -44, 10]], part = (i, cls) => `<g class="${cls}"><image href="img/part-${i}-${color}.webp" x="-160" y="-78" width="320" height="156" transform="translate(112 210) rotate(-90)"/></g>`;
    svg.innerHTML = `<image class="ghost" href="${shotArt(color)}" x="-160" y="-78" width="320" height="156" transform="translate(112 210) rotate(-90)"/>${[0, 1, 2].map(i => part(i, 'part')).join('')}<g class="go"><path d="M22 0H-22M-4 -20-24 0-4 20"/></g>`;
    const ps = $$('.part', svg), go = $('.go', svg), Y = [300, 190, 96]; let i = 0, from = null, d = [0, 0];
    const set = (j, x, y, r) => ps[j].style.transform = `translate(${x}px, ${y}px) rotate(${r}deg)`;
    const show = () => { ps.forEach((p, j) => { p.style.transformOrigin = `112px ${Y[j]}px`; p.classList.toggle('next', j === i); if (j >= i) set(j, ...HOME[j]); }); go.setAttribute('transform', `translate(202 ${Y[i] + HOME[i][1] / 2})`); };
    const snap = () => { set(i, 0, 0, 0); ps[i].classList.remove('held', 'next'); ps[i].classList.add('in'); from = null; navigator.vibrate?.(30); if (++i > 2) { go.remove(); setTimeout(lock, 260); } else show(); };
    show();
    return (x, y, how) => {
      if (i > 2) return;
      if (how === 'down') { from = [x, y]; d = [0, 0]; ps[i].classList.add('held'); return; }
      if (!from) return; d = [x - from[0], y - from[1]]; const [hx, hy, r] = HOME[i], near = Math.hypot(hx + d[0], hy + d[1]);
      if (near < 70 || (how === 'up' && Math.hypot(...d) < 8)) return snap(); // 근처에만 가도 착 붙어요. 톡 눌러도 끼워져요
      if (how === 'up') { from = null; ps[i].classList.remove('held'); show(); } else set(i, hx + d[0], hy + d[1], r * Math.min(1, near / 178));
    };
  },
  tap: '불 켜진 블록을<br>차례대로 눌러요', power: 1.7, pads: '<div class="pads four"><button>1</button><button>2</button><button>3</button><button>4</button></div>', play: pads,
};
// 여러 단추 가운데 불이 켜진 것을 눌러야 세요. 누르면 다음 단추에 불이 켜져요
function pads(app, hit) {
  const bs = $$('.pads button', app); let i = 0; const lit = () => bs.forEach((b, j) => b.classList.toggle('on', j === i));
  const press = j => { if (j !== i) return; i = (i + 1) % bs.length; lit(); hit(); };
  bs.forEach((b, j) => { b.onpointerdown = e => { e.preventDefault(); press(j); }; b.onclick = e => { if (!e.detail) press(j); }; }); lit();
}
