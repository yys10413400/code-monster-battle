// 모눈을 달리고 괴물에게 날아가는 것. 모두 오른쪽을 보게 그리고, 학생마다 색이 달라요
const RUNNERS = {
  cursor: { name: '커서', sub: '커서가', obj: '커서를', also: '커서도', draw: c => { // 마우스 커서
    const d = 'M0 0V17L4 13.4L6.9 19.6L10.3 18L7.4 12H12.6Z';
    return `<g transform="translate(100 100) rotate(112.5) scale(7.7) translate(-5.6 -9.6)" stroke-linejoin="round"><path d="${d}" fill="none" stroke="#0a0a0c" stroke-width="4.2"/><path d="${d}" fill="${c}" stroke="#fff" stroke-width="1.7"/></g>`; } },
  block: { name: '명령 블록', sub: '블록이', obj: '블록을', also: '블록도', draw: c => // 코딩 블록
    `<g stroke="#0a0a0c" stroke-width="10" stroke-linejoin="round"><path d="M24 48H52L62 62H88L98 48H168Q180 48 180 60V132Q180 144 168 144H98L88 158H62L52 144H24Q12 144 12 132V60Q12 48 24 48Z" fill="${c}"/></g><path d="M24 66V58H46" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".75"/><path d="M46 90H104V70L150 102L104 134V114H46Z" fill="#fff" stroke="#0a0a0c" stroke-width="6" stroke-linejoin="round"/>` },
  robot: { name: '코딩 로봇', sub: '로봇이', obj: '로봇을', also: '로봇도', draw: c => // 위에서 본 바퀴 로봇
    `<g stroke="#0a0a0c" stroke-width="9" stroke-linejoin="round"><rect x="46" y="20" width="92" height="36" rx="13" fill="#3a3a40"/><rect x="46" y="144" width="92" height="36" rx="13" fill="#3a3a40"/><path d="M62 24v28M84 24v28M106 24v28M62 148v28M84 148v28M106 148v28" stroke-width="6"/><path d="M58 42H112Q182 42 182 100T112 158H58Q22 158 22 122V78Q22 42 58 42Z" fill="${c}"/><path d="M124 62Q164 66 164 100T124 138Q110 138 110 124V76Q110 62 124 62Z" fill="#0a0a0c"/></g><path d="M40 84Q42 62 64 60H88" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity=".7"/><circle cx="138" cy="84" r="9" fill="#fff"/><circle cx="138" cy="116" r="9" fill="#fff"/><circle cx="66" cy="108" r="13" fill="#fff" stroke="#0a0a0c" stroke-width="7"/>` },
};
const runnerArt = (kind, color) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="400" height="400">${RUNNERS[kind].draw(color)}</svg>`);
