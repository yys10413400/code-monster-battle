"""시안을 그림까지 담은 파일 하나로 묶기: python tools/pack_sample.py → 코드-파괴-몬스터-시안.html"""
import base64, json, os, re
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
read = lambda p: open(p, encoding='utf8').read()
data = lambda p, t: f'data:{t};base64,' + base64.b64encode(open(p, 'rb').read()).decode()
html, css = read('sample.html'), read('sample.css')
css = css.replace('vendor/NanumSquareRoundB.woff2', data('vendor/NanumSquareRoundB.woff2', 'font/woff2'))
names = [f[:-5] for f in os.listdir('img')]
js = 'const ART_DATA = ' + json.dumps({n: data(f'img/{n}.webp', 'image/webp') for n in names}) + ';\n' + '\n'.join(read(f'js/{f}.js') for f in ('common', 'sound', 'runner', 'boss', 'sample'))
def one(s, a, b):
    assert s.count(a) == 1, a
    return s.replace(a, b)
js = one(js, 'i.src = `img/${k}.webp`', 'i.src = ART_DATA[k]')
assert '"img/' not in js and '</script' not in js
html = one(html, '<link rel="stylesheet" href="sample.css">', '<style>\n' + css + '</style>')
html = one(html, '<link rel="icon" href="icon.svg">', f'<link rel="icon" href="{data("icon.svg", "image/svg+xml")}">')
html = re.sub(r'(<script src="js/[^\n]+\n)+', lambda m: '<script>\n' + js + '</script>\n', html)
open('코드-파괴-몬스터-시안.html', 'w', encoding='utf8', newline='\n').write(html)
print(round(len(html) / 1e6, 2), 'MB')
