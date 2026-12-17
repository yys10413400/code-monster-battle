// 블록 거신: 코딩판 악당에게만 있는 것. 움직임은 js/boss.js
const SKIN = {
  name: '블록 거신', kind: 'block', ground: .965,
  tip: [.83, .12, .2],                        // 손 위에 떠 있는 블록
  hand: [.82, .16],                           // 빼앗은 명령이 들어가는 손
  spot: {}, stealAt: [290, 300],
  hold: { smug: [['반복', .78, .1], ['→', .92, .14], ['3', .72, .19]], worn: [['만약', .6, .5]], panic: [] },
  word: { tap: '펑', mid: '우당탕!', last: '콰앙!', steal: '내 것이다!' },
  dust: ['#6b2bb0', '#f47a12', '#2a4fd0', '#8d46d8'],
  chars: ['↑', '반복', '1', '?', '만약', '5', '←', '2', '↻', '→', '아니면', '<', '3', '+', '↓', '>'],
  piece(x, ch, i) { // 코딩 블록 한 개
    const [a, b, c] = [['#9a52e6', '#6c2bb5', '#431675'], ['#ff9b3d', '#ee6f0c', '#a34300'], ['#4d78f2', '#2449c4', '#132c80']][i % 3], P = new Path2D(PIECE_D);
    x.save(); x.translate(0, 13); x.fillStyle = c; x.fill(P); x.restore(); const g = x.createLinearGradient(0, 60, 0, 200); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fill(P);
    x.font = `900 ${[0, 96, 66, 48][ch.length]}px 'Noto Sans KR','Malgun Gothic',sans-serif`; x.fillStyle = '#fff'; x.fillText(ch, 140, 128);
  },
  way: 'rocket', dartSize: [270, 132], flash: '#ffe7b8', // 블록 로켓. 그림은 img/shot-색번호
};
