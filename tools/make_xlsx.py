"""문제은행 엑셀 만들기: python tools/make_xlsx.py (openpyxl 필요)"""
import os, re, unicodedata
from openpyxl import Workbook
from openpyxl.cell.rich_text import CellRichText, TextBlock
from openpyxl.cell.text import InlineFont
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from bank import ALL, check
from engine import fill

bad, _ = check()
assert not bad, bad
FN, RED = '맑은 고딕', 'D3220C'
HEAD, LINE = PatternFill('solid', fgColor='1746D1'), Border(bottom=Side('thin', color='D9D9D9'))
width = lambda s: sum(2 if unicodedata.east_asian_width(c) in 'WF' else 1 for c in s)
need = lambda s, w: sum(max(1, -(-int(width(l) * 1.12) // max(1, int(w) - 1))) for l in str(s).split('\n'))
plain, red = InlineFont(rFont=FN, sz=10), InlineFont(rFont=FN, sz=10, b=True, color=RED)

wb = Workbook(); wb.remove(wb.active)


def sheet(name, title, sub, cols, rows, links=False):
    ws = wb.create_sheet(name); ws.sheet_view.showGridLines = False
    ws['A1'], ws['A2'] = title, sub
    ws['A1'].font, ws['A2'].font = Font(name=FN, size=15, bold=True), Font(name=FN, size=10, color='666666')
    for j, (h, wd) in enumerate(cols, 1):
        c = ws.cell(4, j, h); c.font, c.fill = Font(name=FN, size=10, bold=True, color='FFFFFF'), HEAD
        c.alignment = Alignment(vertical='center', wrap_text=True); ws.column_dimensions[c.column_letter].width = wd
    ws.row_dimensions[4].height = 24
    for i, r in enumerate(rows, 5):
        for j, v in enumerate(r, 1):
            c = ws.cell(i, j, v); c.font = Font(name=FN, size=10, bold=cols[j - 1][0] == '번호')
            if cols[j - 1][0].startswith('바른'): c.font = Font(name=FN, size=10, bold=True, color='0B7F4F')
            c.alignment, c.border = Alignment(vertical='top', wrap_text=True), LINE
            if links and str(v).startswith('http'): c.hyperlink = v; c.font = Font(name=FN, size=10, color='1746D1', underline='single')
        ws.row_dimensions[i].height = max(need(v, cols[j][1]) for j, v in enumerate(r)) * 16 + 8
    ws.freeze_panes = 'A5' if links or len(cols) == 3 else 'C5'
    ws.page_setup.orientation, ws.page_setup.paperSize, ws.page_setup.fitToWidth, ws.page_setup.fitToHeight = 'landscape', 9, 1, 0
    ws.sheet_properties.pageSetUpPr.fitToPage = True; ws.print_title_rows = '4:4'


def code12(d):  # 틀린 줄을 빨간색으로
    out = CellRichText()
    for i, l in enumerate(d['code']):
        out.append(TextBlock(red if i in d['mark'] else plain, l + ('\n' if i < len(d['code']) - 1 else '')))
    return out


def code3(d):  # 틀린 칸만 빨간색으로
    k = d['hole']; vals = list(d['atoms']); vals[k] = '\x01'
    s = re.sub(r'\{(\d)\}로(?= )', lambda m: '\x01' + fill('{0}로 ', [d['atoms'][k]])[len(str(d['atoms'][k])):-1] if int(m[1]) == k else m[0], d['tpl'])
    a, b = fill(s, vals).split('\x01')
    return CellRichText(*[TextBlock(f, t) for f, t in ((plain, a), (red, str(d['atoms'][k])), (plain, b)) if t])  # 빈 조각이 있으면 엑셀이 파일을 못 열어요


NOTE = {'3-01': '점수가 자연수일 때', '3-02': '키가 자연수일 때', '3-03': '나이가 자연수일 때', '3-13': '반대쪽으로 도는 셈이라 그림은 같음'}
def alts(d):
    return '\n'.join(f"{d['atoms'][i]} 대신 {v} 쓰기 ({NOTE[d['id']]})" for i, v in d['alts']) if d['alts'] else ''


C = {'번호': 7, '영역': 12, '할 일': 32, '고장 난 코드': 32, '틀린 곳': 22, '바른 명령': 22, '다른 보기': 24, '이것도 정답': 24, '실행하면': 24, '도움말': 26, '정답 설명': 30, '고른 이유': 30, '근거': 36, '성취기준': 13}
def table(n, keys, row):
    g = {'1': '1~2학년', '2': '3~4학년', '3': '5~6학년'}[n]
    sub = {'1': '답하는 방법: 큰 버튼 2개(틀린 곳 / 바른 명령) 중에서 고르기. 빨간 글자가 틀린 곳이에요.',
           '2': '답하는 방법: 틀린 줄을 누르고 보기 3개 중에서 고르기. 연필은 늘 오른쪽을 보고 시작해요. 빨간 글자가 틀린 곳이에요.',
           '3': '답하는 방법: 틀린 칸을 누르고 직접 써서 고치기. 빨간 글자가 틀린 곳이에요.'}[n]
    sheet(f'{n}단계 ({g})', f'{n}단계 · {g} 문제 20개', sub, [(k, C[k]) for k in keys], [row(d) for d in ALL if d['id'][0] == n])


tail = lambda d: [d['boom'], d['hint'], d['why'], d['reason'], d['basis'], d['std']]
T = ['실행하면', '도움말', '정답 설명', '고른 이유', '근거', '성취기준']

PAPER_T, PAPER_B, PAPER_C = 'https://koreascience.kr/article/JAKO201813742062039.pdf', 'https://par.nsf.gov/servlets/purl/10158761', 'https://arxiv.org/pdf/2605.26966'
sheet('왜 이렇게 했나', '코드 파괴 몬스터 · 문제를 이렇게 고른 이유', '문제는 1단계, 2단계, 3단계 시트에 20개씩 있어요. 빼고 싶은 문제는 번호로 알려 주세요.', [('정한 것', 34), ('이유', 80), ('근거', 46)], [
    ["왜 '틀린 명령 고치기'인가", '특정 프로그램 쓰는 법에 치우치지 말고 프로그래밍의 기본 원리를 익히게 하라고 함. 고장 난 코드를 찾아 고치면 엔트리나 스크래치를 몰라도 원리를 배울 수 있음', '실과 교육과정 (5) 디지털 사회와 인공지능, 적용 시 고려 사항'],
    ['1~4학년도 할 수 있나', '프로그램 만들기는 5~6학년 실과 내용이라 1~4학년에는 딱 맞는 코딩 성취기준이 없음. 그래서 1~2학년은 생활 순서와 규칙, 3~4학년은 칸 이동과 반복으로 풀었음. 맞는 성취기준이 없는 문제는 어느 것을 준비하는지 적고 뒤에 \'준비\'를 붙임', '실과, 수학 교육과정'],
    ['1단계: 순서, 방향, 규칙', '컴퓨터 낱말 없이 풀 수 있음. 규칙 찾기는 1~2학년 수학에서 배우고, 되풀이되는 묶음 찾기가 나중에 반복하기로 이어짐', '수학 2수02-01 / 실과 6실05-01 해설'],
    ['2단계: 이동과 반복', '3~4학년 수학에서 격자를 따라 몇 칸 움직이는지를 배움. 게임에서 연필이 괴물까지 가는 길과 똑같음', '수학 4수03-05 해설'],
    ["2단계에 '반복 안과 밖'을 넣은 이유", '초등학생이 반복 안의 블록을 일부만 되풀이하거나 반복 밖의 블록까지 되풀이하는 모습이 관찰됨', '초등 4~5학년 스크래치 연구(2020)'],
    ['3단계: 조건의 경계', "'이상, 이하, 초과, 미만'은 5~6학년 수학에서 배움. 딱 경계에 있는 수를 넣어 보면 틀린 것이 바로 드러나서 게임 장면으로 만들기 좋음", '수학 6수01-02 / 예비교사 오류 연구(2018)'],
    ['3단계 답이 짧은 이유', '문장을 통째로 쓰지 않고 칸 하나에 수나 낱말 하나만 씀. 띄어쓰기나 오타 때문에 틀리지 않게 하려는 것', '한글판을 만들며 알게 된 점'],
    ['정답을 어떻게 확인했나', '60문제의 코드를 실제로 돌려 봄. 고장 난 코드는 실패하고, 바른 답은 통과하고, 다른 보기는 모두 실패함. 1-01부터 1-06까지의 생활 순서는 컴퓨터가 옳은지 판단할 수 없어 사람이 정한 차례임', '직접 확인'],
    ['다르게 고쳐도 맞는 문제', "2단계와 3단계는 다른 줄이나 다른 칸을 고쳐도 되는지 하나씩 바꿔 봄. 3단계 네 문제가 그랬고 '이것도 정답' 칸에 적어 둠. 게임에서도 정답으로 받아 줄 것임", '직접 확인'],
    ['아쉬운 점', "자주 하는 실수의 근거 세 편 가운데 초등학생을 직접 본 것은 한 편뿐이고 규모가 작음. 나머지는 예비교사 연구와 여러 연구를 정리한 글이고, 정리 글은 아직 정식 심사 전일 수 있음. 근거를 못 찾은 문제는 '찾지 못함'이라고 적음", '찾아본 자료 시트'],
])
table('1', ['번호', '영역', '할 일', '고장 난 코드', '틀린 곳', '바른 명령'] + T, lambda d: [d['id'], d['area'], d['goal'], code12(d), d['bad'], d['right'], *tail(d)])
table('2', ['번호', '영역', '할 일', '고장 난 코드', '틀린 곳', '바른 명령', '다른 보기'] + T, lambda d: [d['id'], d['area'], d['goal'], code12(d), d['bad'], d['right'], '\n'.join(d['others']), *tail(d)])
table('3', ['번호', '영역', '할 일', '고장 난 코드', '틀린 곳', '바른 명령', '이것도 정답'] + T, lambda d: [d['id'], d['area'], d['goal'], code3(d), str(d['atoms'][d['hole']]), str(d['rightv']), alts(d), *tail(d)])
sheet('찾아본 자료', '찾아본 자료', '주소를 누르면 열려요.', [('자료', 56), ('쓴 내용', 50), ('주소', 80)], [
    ['실과(기술·가정)/정보과 교육과정 (교육부 고시 제2022-33호 별책 10)', '6실05-01, 6실05-02 성취기준과 해설, 적용 시 고려 사항', 'https://padlet-uploads.storage.googleapis.com/959036363/864bf79af45abc89fa632bebf89da5ad/2022________________.pdf'],
    ['2022 개정 초등 수학과 교육과정 (비상교육 올림)', '2수02-01, 4수03-05, 6수01-02, 6수04-01 성취기준과 해설', 'https://dn22.vivasam.com/VS/ES/MAT/106393/promo_library/ref_common/2022%20%EA%B0%9C%EC%A0%95%20%EC%B4%88%EB%93%B1%20%EC%88%98%ED%95%99%EA%B3%BC%20%EA%B5%90%EC%9C%A1%EA%B3%BC%EC%A0%95.pdf'],
    ['초등 4~5학년 스크래치 연구: Franklin 외, Eliciting Student Scratch Script Understandings via Scratch Charades (SIGCSE 2020)', '반복 블록의 안과 밖, 이어진 블록의 순서를 어떻게 잘못 이해하는지', PAPER_B],
    ['예비교사 오류 연구: 문외식, 예비교사들이 프로그래밍 학습 시 발생시키는 오류 데이터 분석 (2018)', '논리 오류가 가장 많았고(37.63%), 조건, 반복 횟수, 변수 실수가 논리 오류에 들어감', PAPER_T],
    ['조건과 반복 오해 정리: Eckert, Kautz, How Students (Mis)understand Conditionals and Loops (2026, 공개 원고)', "반복의 안과 밖, 끝나는 조건, '아니면'에 대한 오해 분류", PAPER_C],
    ['6학년 실과 수업안 예시: 블록 코딩으로 문제 해결하기 (6실05-02)', '반복 블록으로 정사각형 그리기 활동. 검색 결과 요약으로만 확인함', 'https://lessonflow.page/samples/6%ED%95%99%EB%85%84-%EC%8B%A4%EA%B3%BC-%EB%B8%94%EB%A1%9D-%EC%BD%94%EB%94%A9%EC%9C%BC%EB%A1%9C-%EB%AC%B8%EC%A0%9C-%ED%95%B4%EA%B2%B0%ED%95%98%EA%B8%B0'],
], links=True)
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '코딩-몬스터-문제은행.xlsx')
wb.save(out); print('저장', os.path.abspath(out))
