"""코딩판 문제의 명령, 실행, 검사. 코드 글과 실제 동작을 한 곳에서 만들어 글과 답이 어긋나지 않게 해요."""
import re

M = lambda d, n=1: ('M', d, n)           # 위, 아래, 오른쪽, 왼쪽으로 n칸
F = lambda n: ('F', n)                   # 보는 쪽으로 n칸
R, L, B = ('T', '오른쪽으로'), ('T', '왼쪽으로'), ('T', '뒤로')
JUMP, FIRE, STOP = ('JUMP',), ('FIRE',), ('S', '멈추기')
S = lambda w: ('S', w)                   # 소리 내기, 행동하기
REP = lambda n, *b: ('REP', n, list(b))
IF = lambda c, a, b: ('IF', c, a, b)
ARROW = {'오른쪽': ('→', 1, 0), '왼쪽': ('←', -1, 0), '위': ('↑', 0, 1), '아래': ('↓', 0, -1)}
DIRS = [(1, 0), (0, -1), (-1, 0), (0, 1)]  # 오른쪽으로 돌 때마다 다음 것


def ro(w):  # 위로, 오른쪽으로, 4로, 6으로
    w = str(w)
    if w[-1].isdigit():
        return w + ('으로' if w[-1] in '036' else '로')
    return w + ('으로' if (ord(w[-1]) - 0xAC00) % 28 not in (0, 8) else '로')


def lines(prog, ind=0):
    out, p = [], '    ' * ind
    for s in prog:
        k = s[0]
        if k == 'M': out.append(f'{p}{ARROW[s[1]][0]} {ro(s[1])} {s[2]}칸')
        elif k == 'F': out.append(f'{p}앞으로 {s[1]}칸')
        elif k == 'T': out.append(f'{p}{s[1]} 돌기')
        elif k == 'JUMP': out.append(p + '뛰어넘기 (2칸)')
        elif k == 'FIRE': out.append(p + '연필 쏘기')
        elif k == 'S': out.append(p + s[1])
        elif k == 'REP': out += [f'{p}{s[1]}번 반복하기'] + lines(s[2], ind + 1)
        elif k == 'IF': out += [f'{p}만약 {s[1]}'] + lines(s[2], ind + 1) + [p + '아니면'] + lines(s[3], ind + 1)
    return out


def fill(tpl, vals):  # 3단계 코드의 빈칸 채우기. {0}로 는 앞말에 맞춰 로/으로
    tpl = re.sub(r'\{(\d)\}로(?= )', lambda m: ro(vals[int(m[1])]), tpl)
    return tpl.format(*vals)


def run(prog, inp, puddle=()):
    st = dict(x=0, y=0, h=0, out=[], path=[(0, 0)], segs=0, wet=False, shots=[])

    def step(dx, dy):
        st['x'] += dx; st['y'] += dy; st['path'].append((st['x'], st['y']))
        if (st['x'], st['y']) in puddle: st['wet'] = True

    def go(p):
        for s in p:
            if st['wet']: return
            k = s[0]
            if k == 'M':
                for _ in range(s[2]): step(*ARROW[s[1]][1:])
            elif k == 'F':
                st['segs'] += 1
                for _ in range(s[1]): step(*DIRS[st['h']])
            elif k == 'T': st['h'] = (st['h'] + {'오른쪽으로': 1, '왼쪽으로': 3, '뒤로': 2}[s[1]]) % 4
            elif k == 'JUMP':
                dx, dy = DIRS[st['h']]; step(2 * dx, 2 * dy)
            elif k == 'FIRE': st['shots'].append((st['x'], st['y'], st['h']))
            elif k == 'S': st['out'].append(s[1])
            elif k == 'REP':
                for _ in range(s[1]): go(s[2])
            elif k == 'IF':
                dx, dy = DIRS[st['h']]
                ok = (st['x'] + dx, st['y'] + dy) in puddle if s[1] == '앞에 웅덩이가 있으면' else inp.get('ok') == s[1]
                go(s[2] if ok else s[3])
    go(prog)
    st['pos'] = (st['x'], st['y'])
    return st


def passes(prog, q):
    for inp, want in q['tests']:
        st = run(prog, inp, q.get('puddle', ()))
        if st['wet']: return False
        for k, v in want.items():
            if k == 'via':
                if v not in st['path']: return False
            elif k == 'square':
                if not (st['pos'] == (0, 0) and st['segs'] == 4 and len(set(st['path'])) == 4 * v): return False
            elif st[k] != v: return False
    return True


ALL = []


def q(id, area, goal, p, opts, boom, hint, why, reason, basis, std, want=None, tests=None, labels=None, **kw):
    """p(구멍) = 코드, opts = [틀린 것, 바른 것, 다른 보기...]"""
    d = dict(id=id, area=area, goal=goal, boom=boom, hint=hint, why=why, reason=reason, basis=basis, std=std, tests=tests or [({}, want)], **kw)
    d['progs'] = [p(o) for o in opts]
    t = [lines(x) for x in d['progs']]
    d['code'] = t[0]
    if labels:
        d['bad'], d['mark'], d['right'], d['others'] = labels[0], labels[1], labels[2], labels[3:]
    else:
        ix = [i for i in range(len(t[0])) if t[0][i] != t[1][i]]
        say = lambda x: ', 그다음 '.join(x[i].strip() for i in ix)
        assert all(len(x) == len(t[0]) and all(x[i] == t[0][i] for i in range(len(x)) if i not in ix) for x in t), id
        d['mark'], d['bad'], d['right'], d['others'] = ix, say(t[0]), say(t[1]), [say(x) for x in t[2:]]
    ALL.append(d)


def w(id, area, goal, code, atoms, doms, hole, right, f, tests, boom, hint, why, reason, basis, std):
    """3단계. atoms = 고장 난 값들, doms = 칸마다 넣을 수 있는 값, f(값들, 입력) = 실행 결과, tests = [(입력, 나와야 하는 것)]"""
    ALL.append(dict(id=id, area=area, goal=goal, tpl=code, atoms=atoms, doms=doms, hole=hole, rightv=right, f=f, tests3=tests,
                    boom=boom, hint=hint, why=why, reason=reason, basis=basis, std=std))


# ---------- 검사 ----------
def ok3(d, a):
    try: return all(d['f'](a, s) == want for s, want in d['tests3'])
    except (ZeroDivisionError, IndexError): return False


def spots(prog, path=()):  # 한 줄씩 바꿔 볼 자리
    for i, s in enumerate(prog):
        yield path + (i,), s
        if s[0] in ('REP', 'IF'): yield from spots(s[2], path + (i, 2))
        if s[0] == 'IF': yield from spots(s[3], path + (i, 3))


def put(prog, path, new):
    p = list(prog)
    if len(path) == 1:
        p[path[0]] = new
        return p
    s = list(p[path[0]])
    s[path[1]] = put(s[path[1]], path[2:], new)
    p[path[0]] = tuple(s)
    return p


WORDS = [S(x) for x in ('쿵', '짝', '만세', '쉬기', '건너기', '멈추기', '문 열기', '우산 챙기기', '그냥 나가기', "'삐' 소리 내기")]
VOCAB = [F(n) for n in range(1, 13)] + [R, L, B, JUMP, FIRE] + WORDS
CONDS = ('초록불이면', '빨간불이면', '비가 오면', '맑으면', '비밀번호가 맞으면', '틀리면')


def check():
    """바른 답만 통과하는지, 다른 곳을 고쳐도 통과하는지(alt) 모두 돌려 봐요"""
    bad, alt = [], {}
    for d in ALL:
        if 'tpl' in d:
            a = list(d['atoms']); r = a[:]; r[d['hole']] = d['rightv']
            if ok3(d, a): bad.append((d['id'], '고장 난 코드가 통과함'))
            if not ok3(d, r): bad.append((d['id'], '바른 답이 통과 못 함'))
            d['alts'] = [(i, v) for i, dom in enumerate(d['doms']) for v in dom
                         if v != a[i] and (i, v) != (d['hole'], d['rightv']) and ok3(d, a[:i] + [v] + a[i + 1:])]
            if d['alts']: alt[d['id']] = [(a[i], v) for i, v in d['alts']]
            continue
        res = [passes(p, d) for p in d['progs']]
        if res != [False, True] + [False] * (len(res) - 2): bad.append((d['id'], res))
        if d['id'][0] != '2': continue
        if len(d['others']) != 2 or len({d['bad'], d['right'], *d['others']}) != 4: bad.append((d['id'], '보기가 겹침'))
        for path, s in spots(d['progs'][0]):
            tries = [('REP', n, s[2]) for n in range(21)] if s[0] == 'REP' else [('IF', c, s[2], s[3]) for c in CONDS] if s[0] == 'IF' else VOCAB
            for t in tries:
                new = put(d['progs'][0], path, t)
                if t != s and passes(new, d) and lines(new) != lines(d['progs'][1]):
                    alt.setdefault(d['id'], []).append((lines([s])[0], lines([t])[0]))
    return bad, alt
