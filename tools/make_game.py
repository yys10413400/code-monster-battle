"""문제 원본으로 게임용 js/questions.js 만들기: python tools/make_game.py
고장 난 코드와 바른 코드가 움직이는 과정을 여기서 미리 뽑고, 원본의 검사 결과와 같은지 맞춰 봐요. 게임은 그대로 따라 그리기만 해요."""
import json, math, os
from bank import ALL, check
from engine import ARROW, DIRS, lines, run

bad, alt2 = check()
assert not bad, bad
assert all(k[0] == '3' for k in alt2), alt2
DEG = {(1, 0): 0, (0, 1): -90, (-1, 0): 180, (0, -1): 90}  # 화면에서 시계 방향 각도


def trace(prog, inp, puddle=()):
    """['l', 줄, 몇 번째] 줄 켜기, ['a', 각도] 돌기, ['p', x, y] 한 칸, ['j', x, y] 뛰기, ['w'] 풍덩, ['f'] 쏘기, ['s', 말]"""
    ev, st = [], dict(x=0, y=0, h=0, a=0, wet=False)

    def to(k, dx, dy):
        st['x'] += dx; st['y'] += dy; ev.append([k, st['x'], st['y']])
        if (st['x'], st['y']) in puddle: st['wet'] = True; ev.append(['w'])

    def go(p, n):
        for s in p:
            k, size = s[0], len(lines([s]))
            if not st['wet']:
                if k == 'REP':
                    for i in range(s[1]):
                        if not st['wet']: ev.append(['l', n, i + 1]); go(s[2], n + 1)
                elif k == 'IF':
                    ev.append(['l', n]); d = DIRS[st['h']]; mid = n + 1 + len(lines(s[2]))
                    ok = (st['x'] + d[0], st['y'] + d[1]) in puddle if s[1] == '앞에 웅덩이가 있으면' else inp.get('ok') == s[1]
                    if ok: go(s[2], n + 1)
                    else: ev.append(['l', mid]); go(s[3], mid + 1)
                else:
                    ev.append(['l', n])
                    if k == 'M':
                        d = ARROW[s[1]][1:]
                        if st['a'] != DEG[d]: st['a'] = DEG[d]; ev.append(['a', st['a']])
                        for _ in range(s[2]):
                            if not st['wet']: to('p', *d)
                    elif k == 'F':
                        for _ in range(s[1]):
                            if not st['wet']: to('p', *DIRS[st['h']])
                    elif k == 'T':
                        t = {'오른쪽으로': 1, '왼쪽으로': -1, '뒤로': 2}[s[1]]; st['h'] = (st['h'] + t) % 4; st['a'] += 90 * t; ev.append(['a', st['a']])
                    elif k == 'JUMP': d = DIRS[st['h']]; to('j', 2 * d[0], 2 * d[1])
                    elif k == 'FIRE': ev.append(['f'])
                    elif k == 'S': ev.append(['s', s[1]])
            n += size
    go(prog, 0)
    r = run(prog, inp, puddle)  # 원본 실행 결과와 똑같아야 해요
    assert r['wet'] == st['wet'] and (st['wet'] or r['pos'] == (st['x'], st['y'])) and r['out'] == [e[1] for e in ev if e[0] == 's'] and len(r['shots']) == sum(e[0] == 'f' for e in ev)
    return ev


def box(evs, extra):
    pts = [(0, 0)] + list(extra) + [(e[1], e[2]) for ev in evs for e in ev if e[0] in 'pj']
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    return [min(xs), min(ys), max(xs), max(ys)]


COLS = {'1-16': 3, '2-14': 4, '3-11': 4, '3-12': 4, '3-16': 3}  # 소리를 한 줄에 몇 개씩 놓을지


def easy(d):  # 1, 2단계
    q = dict(code=[lines(p) for p in d['progs']], say=[d['bad'], d['right'], *d['others']], mark=d['mark'])
    q['fix'] = [i for i, l in enumerate(q['code'][1]) if i >= len(q['code'][0]) or l != q['code'][0][i]]
    two, pud, want = d['progs'][:2], d.get('puddle', ()), d['tests'][0][1]
    if len(d['tests']) > 1:
        q['kind'], q['head'], q['run'] = 'rows', ['이럴 때', '하는 일'], []
        for p in two:
            rows = []
            for inp, w in d['tests']:
                ev = trace(p, inp); out = [e[1] for e in ev if e[0] == 's']
                rows.append([inp['ok'], ', '.join(out), [e[1] for e in ev if e[0] == 'l'], int(out == w['out'])])
            q['run'].append(rows)
        return q
    q['run'] = [trace(p, {}, pud) for p in two]
    if 'out' in want:
        q['kind'] = 'steps' if d['area'] == '생활 순서' else 'say'
        if q['kind'] == 'say': q['want'], q['cols'] = want['out'], COLS.get(d['id'], 5 if len(set(want['out'])) == 1 else 2 if d['id'] != '2-12' else 6)
        return q
    q['kind'] = 'grid'
    n = want.get('square')
    q['at'] = [n / 2, -n / 2] if n else [2, 1] if 'shots' in want else list(want['pos'])
    if pud: q['puddle'] = [list(p) for p in pud]
    if 'via' in want: q['star'] = list(want['via'])
    q['box'] = box(q['run'], [tuple(q['at'])] if not n else []) if not pud else box(q['run'], [tuple(q['at']), *pud])
    if 'star' in q: q['box'] = box(q['run'], [tuple(q['at']), tuple(q['star'])])
    return q


# ---------- 3단계: 실행하면 화면에 무엇이 보이는지 ----------
def branch(head, label, picks, yes, no):  # 만약/아니면. 값을 하나씩 넣어 봐요
    return dict(head=head, picks=picks, label=label, out=lambda d, a, s: (yes if d['f'](a, s) else no(s) if callable(no) else no), path=lambda d, a, s: [0, 1] if d['f'](a, s) else [0, 2, 3])


def table(head, label, picks, out, path): return dict(head=head, picks=picks, label=label, out=out, path=path)


def count(name, order):  # 변수가 바뀌며 말하는 반복. order: 'av' 더하고 말하기, 'va' 말하고 더하기
    def ev(d, a):
        s = -1 if '빼기' in d['tpl'] else 1; n, e = a[0], []
        e += [['l', 0], ['v', name, n]]
        for i in range(a[1]):
            e.append(['l', 1, i + 1])
            for j, o in enumerate(order):
                e.append(['l', 2 + j])
                if o == 'v': e.append(['s', str(n)])
                else: n += s * a[2]; e.append(['v', name, n])
        return e
    return ev


def nest(words):  # 반복 안의 반복
    def ev(d, a):
        e = []
        for i in range(a[0]):
            e.append(['l', 0, i + 1])
            for j in range(a[1]): e += [['l', 1, j + 1], ['l', 2], ['s', words[0]]]
            e += [['l', 3], ['s', words[1]] if words[1] else ['n']]
        return e
    return ev


def gugu(d, a):
    e, n = [['l', 0], ['v', '곱하는 수', 1]], 1
    for i in range(a[0]): e += [['l', 1, i + 1], ['l', 2], ['s', str(a[1] * n)], ['l', 3]]; n += a[2]; e.append(['v', '곱하는 수', n])
    return e


def poly(d, a):
    x = y = 0.0; g, e = 0, []
    for i in range(a[0]):
        x += math.cos(math.radians(g)); y -= math.sin(math.radians(g)); e += [['l', 0, i + 1], ['l', 1], ['p', round(x, 3) + 0.0, round(y, 3) + 0.0], ['l', 2], ['a', g + a[1]]]; g += a[1]
    return e


def far(d, a):
    e, x = [['l', 0]], 0
    def go(n):
        nonlocal x
        for _ in range(n): x += 1; e.append(['p', x, 0])
    go(a[0])
    for i in range(a[1]): e.extend([['l', 1, i + 1], ['l', 2]]); go(a[2])
    return e


medal = {'금': ("'금메달'", [0, 1]), '은': ("'은메달'", [0, 2, 3]), '동': ("'동메달'", [0, 2, 4, 5])}
SHOW = {
    '3-01': branch(['점수', '나온 말'], '{}점', [9, 10, 11], "'이겼다!'", "'다시!'"),
    '3-02': branch(['키', '나온 말'], '{}cm', [119, 120, 121], "'다음에 만나요'", "'어서 타세요'"),
    '3-03': branch(['나이', '나온 말'], '{}살', [11, 12, 13], "'어린이 요금'", "'청소년 요금'"),
    '3-04': branch(['나이', '나온 말'], '{}살', [5, 8, 13, 40], "'들어오세요'", "'미안해요'"),
    '3-05': branch(['수', '나온 말'], '{}', [2, 3, 4, 5], "'짝수'", "'홀수'"),
    '3-06': (count('수', 'av'), 5), '3-07': (count('수', 'va'), 5), '3-08': (count('수', 'va'), 5),
    '3-09': table(['세 사람 점수', '합'], '{}점', [(0, 0, 0), (3, 4, 5), (10, 2, 1)], lambda d, a, s: f"{d['f'](a, s)}점", lambda d, a, s: [0, 1, 2, 3, 4]),
    '3-10': table(['맞힌 횟수', '결과'], '{}번', [0, 2, 5], lambda d, a, s: '점수 %d, 목숨 %d' % d['f'](a, s), lambda d, a, s: [0, 1] + [2, 3] * min(s, 2)),
    '3-11': (nest(['짝', '만세']), 4), '3-12': (nest(['★', '']), 4), '3-16': (gugu, 3),
    '3-14': table(['처음 힘', '결과'], '힘 {}', [3, 5, 8], lambda d, a, s: f"{d['f'](a, s)}번 쏘고 힘 {a[0]}", lambda d, a, s: [0, 1, 2, 0]),
    '3-17': branch(['수', '하는 일'], '{}', [3, 4, 6, 9], '손뼉 치기', lambda s: f"'{s}' 말하기"),
    '3-18': table(['점수', '나온 말'], '{}점', [95, 90, 89, 70, 69], lambda d, a, s: medal[d['f'](a, s)][0], lambda d, a, s: medal[d['f'](a, s)][1]),
    '3-19': table(['두 수', '큰 수'], '{}', [(3, 8), (8, 3), (5, 5)], lambda d, a, s: str(d['f'](a, s)), lambda d, a, s: [0, 1, 2, 3] if s[1] > s[0] else [0, 1, 3]),
    '3-20': table(['줄넘기 횟수', '평균'], '{}번', [(6, 6, 6), (1, 2, 3), (10, 20, 30)], lambda d, a, s: f"{d['f'](a, s):g}번", lambda d, a, s: [0, 1, 2, 3]),
}
ALSO = {'3-01': "점수가 자연수라면 '9 초과'라고 써도 맞아요.", '3-02': "키가 자연수라면 '119 이하'라고 써도 맞아요.", '3-03': "나이가 자연수라면 '13 미만'이라고 써도 맞아요.", '3-13': '240도를 돌아도 반대쪽으로 같은 삼각형이 그려져요.'}


# 필살기에서 선생님에게 나오는 틀린 보기 (5~6학년)
TRAP = {
    '3-01': ['미만', '이하'],
    '3-02': ['이상', '초과'],
    '3-03': ['이상', '초과'],
    '3-04': ['아니면', '그래서'],
    '3-05': [2, 3],
    '3-06': [3, 0],
    '3-07': [3, 6],
    '3-08': [2, 3],
    '3-09': [2, 3],
    '3-10': ['괴물', '시간'],
    '3-11': [1, 4],
    '3-12': [2, 5],
    '3-13': [90, 45],
    '3-14': [2, 3],
    '3-15': [3, 6],
    '3-16': [7, 10],
    '3-17': [2, 9],
    '3-18': [80, 100],
    '3-19': ['큰 수', '합'],
    '3-20': [1, 4],
}


def trap(d):  # 보기를 넣고 정말 돌려 봐서, 틀린 값이 맞는지 확인해요
    for x in TRAP[d['id']]:
        a = list(d['atoms']); assert x not in (a[d['hole']], d['rightv']), d['id']; a[d['hole']] = x
        try: ok = all(d['f'](a, i) == w for i, w in d['tests3'])
        except (KeyError, ValueError, IndexError): ok = False  # 없는 명령
        assert not ok, (d['id'], x)
    return TRAP[d['id']]


def hard(d):
    a = list(d['atoms']); r = a[:]; r[d['hole']] = d['rightv']; id = d['id']
    q = dict(tpl=d['tpl'].split('\n'), atoms=a, hole=d['hole'], right=d['rightv'], say=[str(a[d['hole']]), str(d['rightv'])])
    q['trap'] = trap(d)
    if d['alts']: q['alt'], q['also'] = [list(x) for x in d['alts']], ALSO[id]
    if id in ('3-13', '3-15'):
        q['kind'], f = 'grid', poly if id == '3-13' else far; q['run'] = [f(d, a), f(d, r)]
        q['at'] = [.5, -.2887] if id == '3-13' else [14, 0]; q['box'] = box(q['run'], [tuple(q['at'])])
        if id == '3-13': q['free'] = 1
        end = [next(e for e in reversed(v) if e[0] == 'p')[1:] for v in q['run']]
        assert (end[0], end[1]) == (([1.0, -1.732], [0.0, 0.0]) if id == '3-13' else ([17, 0], [14, 0])), end
        return q
    s = SHOW[id]
    if isinstance(s, tuple):
        q['kind'], q['cols'], q['run'] = 'say', s[1], [s[0](d, a), s[0](d, r)]
        out = lambda ev: [e[1] for e in ev if e[0] == 's']
        q['want'] = out(q['run'][1]); want = d['tests3'][0][1]
        assert q['want'] == (['★'] * sum(want) if id == '3-12' else [str(x) for x in want]), (id, q['want'])
        assert id == '3-12' or out(q['run'][0]) == [str(x) for x in d['f'](a, None)], id
        return q
    tests = dict(d['tests3']); name = lambda p: s['label'].format('과 '.join(map(str, p)) if id == '3-19' else ', '.join(map(str, p)) if isinstance(p, tuple) else p)
    q['kind'], q['head'] = 'rows', s['head']
    q['run'] = [[[name(p), s['out'](d, v, p), s['path'](d, v, p), int(s['out'](d, v, p) == s['out'](d, r, p))] for p in s['picks']] for v in (a, r)]
    for p, row in zip(s['picks'], q['run'][0]): assert row[3] == (d['f'](a, p) == tests[p]), (id, p)  # 화면에 '이상해요'가 뜨는 값이 정말 틀린 값인지
    assert all(d['f'](r, p) == tests[p] for p in s['picks']) and not all(x[3] for x in q['run'][0]), id
    return q


bank = {1: [], 2: [], 3: []}
for d in ALL:
    q = dict(id=d['id'], area=d['area'], goal=d['goal'], boom=d['boom'], hint=d['hint'], why=d['why'])
    q.update(hard(d) if 'tpl' in d else easy(d)); bank[int(d['id'][0])].append(q)
assert {d['id'] for d in ALL if d.get('alts')} == set(ALSO)
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
with open('js/questions.js', 'w', encoding='utf8', newline='\n') as f:
    f.write('// tools/make_game.py가 만든 파일이에요. 문제를 고칠 때는 tools/bank.py를 고치고 다시 만들어 주세요.\n'
            '// code 고장 난 코드, 바른 코드, 다른 보기 / say 그 이름 / mark 틀린 줄 / fix 고친 줄 / run 실행 과정(고장, 바름) / trap 필살기에서 선생님에게 나오는 틀린 보기\nconst BANK = {\n')
    for k, v in bank.items(): f.write(f'  {k}: [\n' + ''.join('    ' + json.dumps(q, ensure_ascii=False, separators=(',', ':')) + ',\n' for q in v) + '  ],\n')
    f.write('};\n')
from collections import Counter
print({k: dict(Counter(q['kind'] for q in v)) for k, v in bank.items()}, os.path.getsize('js/questions.js') // 1024, 'KB')
