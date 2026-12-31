"""ホーム画面用のアイコンと、各版のSNS用画像を作る（開発者用・任意）。Playwright（Python）と Pillow が必要。
  python3 tools/icons.py   （ブラウザの場所を指定するときは環境変数 KOMOREBI_BROWSER）
  docs/app-icons.json に入れる：any＝角を丸めた透過PNG（パソコン用）、full＝全面のPNG（iPhone・Android用）、og＝SNS用のJPEG
"""
import base64, io, json, os, pathlib, subprocess
from playwright.sync_api import sync_playwright
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parent.parent
EDS = json.loads((ROOT / 'editions.json').read_text(encoding='utf-8'))
ART = json.loads(subprocess.run(['node', '-e', "const i=require('./src/core/icons.js');const o={};for(const k of process.argv.slice(1))o[k]=i.ICONS[i.key(k)];console.log(JSON.stringify({ed:o,mark:i.MARK}))", *EDS], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
LEAD = {'full': '仕事もお店もくらしも、ひとつの机で', 'freelance': '案件から入金まで、仕事を整える', 'facility': '期限・実績・工賃をまとめて確認', 'staff': '本人の言葉から、次の支援へ', 'user': 'ひとつずつ、自分の言葉で', 'salon': '予約・カルテ・売上をひとつに', 'shop': '売れた数と、残る数をつなぐ', 'life': '体調・通院・家計を、自分のペースで', 'tutor': '授業・出欠・月謝を整える', 'craft': '注文から発送まで、ひと目で', 'service': '訪問の予定と作業の記録', 'creator': '書く、届ける、売上を確かめる'}
BG = ('background:linear-gradient(113deg,transparent 40%,#cfe58f22 50%,transparent 58%),linear-gradient(119deg,transparent 60%,#e9cf8a33 69%,transparent 78%),'
      'radial-gradient(90% 80% at 88% 0,#4f9a5a99,transparent 70%),linear-gradient(155deg,#174428,#06140c 82%);')
LIGHT, GOLD, LEAF = ['#f3f8ee', '#ffffff', '#dfeedd', '#cfe6cf'], ['#e8bf62', '#ffe3a0', '#d39b3a', '#fff1c9', '#c98a2b'], ['#8fd29b', '#c9f0c4', '#6cb87d', '#e3f7d8']
def art(k):
    """版ごとの絵：[box, 粒の層]"""
    if k == 'desk':
        m = ART['mark']; return [[2, 3, 116], [{'d': m['sun'], 'c': GOLD, 'w': 4.2, 'n': 1.5}, {'d': m['leaf'], 'c': LEAF, 'w': 2.5, 'fill': 1}, {'d': m['leafGold'], 'c': GOLD, 'w': 2.5, 'fill': 1}, {'d': m['line'], 'c': LIGHT, 'w': 3.7, 'n': 1.25}]]
    a, b = ART['ed'][k]
    return [[-7, -7, 38], [{'d': 'M2.6 25.4A16.4 16.4 0 1 1 21.4 25.4', 'c': GOLD, 'w': 1.35, 'n': 1.5}, {'d': grow(a), 'c': LIGHT, 'w': 1.62, 'n': 1.35, 'core': .5}, {'d': grow(b), 'c': GOLD, 'w': 1.62, 'n': 1.35, 'core': .34}]]
def glyph(k, size, dust=2200):
    return f'<canvas width="1024" height="1024" style="display:block;width:{size}px;height:{size}px" data-art=\'{json.dumps([*art(k), {"dust": dust, "near": .3, "cy": .47, "c": GOLD + LEAF[:2], "glint": 9}])}\'></canvas>'
def b64(im, fmt, **k):
    f = io.BytesIO(); im.save(f, fmt, optimize=True, **k); return base64.b64encode(f.getvalue()).decode()
def smooth(im):
    # 色数を減らして軽くする。中は240色のなめらかな絵、角のふちだけ15段の透過、外は透明（256色のPNGに収める）
    al = im.getchannel('A'); p = im.convert('RGB').quantize(240, dither=Image.Dither.FLOYDSTEINBERG); pal = (p.getpalette() + [0] * 768)[:720]
    px, a, src = list(p.getdata()), list(al.getdata()), list(im.convert('RGB').getdata()); edge = [c for c, v in zip(src, a) if 0 < v < 255]
    mid = [sum(c[i] for c in edge) // max(1, len(edge)) for i in range(3)]
    q = Image.new('P', im.size); q.putpalette(pal + mid * 15 + [0, 0, 0]); q.putdata([255 if v == 0 else i if v == 255 else 240 + min(14, v * 15 // 255) for i, v in zip(px, a)])
    q.info['transparency'] = bytes([255] * 240 + [(k * 2 + 1) * 255 // 30 for k in range(15)] + [0]); return q
out = {}
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.environ.get('KOMOREBI_BROWSER') or None); p = b.new_page(viewport={'width': 1200, 'height': 630}, device_scale_factor=2)
    JS = (ROOT / 'tools/particles.js').read_text(encoding='utf-8'); q = b.new_page(); q.set_content('<svg xmlns="http://www.w3.org/2000/svg"></svg>')
    # 絵を中央から1.2倍にする（線をなぞって点の列にし、拡大した線に直す）
    def grow(d):
        return q.evaluate("""d=>{const s=document.querySelector('svg');return d.split(/(?=M)/).map(x=>{const p=document.createElementNS(s.namespaceURI,'path');p.setAttribute('d',x);s.appendChild(p);const n=p.getTotalLength(),m=Math.max(2,Math.ceil(n/.12)),o=[];for(let i=0;i<=m;i++){const q=p.getPointAtLength(n*i/m);o.push(((q.x-12)*1.2+12).toFixed(2)+' '+((q.y-12)*1.2+12).toFixed(2))}p.remove();return 'M'+o.join('L')}).join('')}""", d)
    def shot(html, w, h, clear=False):
        p.set_viewport_size({'width': w, 'height': h}); p.set_content('<style>*{box-sizing:border-box;margin:0}html,body{background:transparent}</style>' + html); p.add_script_tag(content=JS); p.evaluate("document.querySelectorAll('canvas[data-art]').forEach(c=>particles(c,...JSON.parse(c.dataset.art)))")
        return Image.open(io.BytesIO(p.screenshot(omit_background=clear))).resize((w, h), Image.LANCZOS)
    for k in ['desk', *EDS]:
        # Androidは円などに切り抜くので、絵は中央8割に収める
        full = shot(f'<div style="width:512px;height:512px;display:grid;place-items:center;{BG}">{glyph(k, 392)}</div>', 512, 512).convert('RGB')
        rnd = shot(f'<div style="width:512px;height:512px;padding:20px"><div style="width:472px;height:472px;border-radius:106px;display:grid;place-items:center;box-shadow:inset 0 0 0 3px #e3bd6666;{BG}">{glyph(k, 424)}</div></div>', 512, 512, True).convert('RGBA')
        out[k] = {'full': b64(full.quantize(256, dither=Image.Dither.FLOYDSTEINBERG), 'PNG'), 'any': b64(smooth(rnd), 'PNG')}
        if k == 'desk': out[k]['touch'] = b64(full.resize((180, 180), Image.LANCZOS), 'PNG'); continue
        og = shot(f'<div style="position:relative;width:1200px;height:630px;display:flex;align-items:center;gap:38px;padding:0 70px;color:#f3f8ee;font-family:\'Yu Gothic UI\',\'Noto Sans CJK JP\',\'Noto Sans JP\',sans-serif;{BG}">'
                  f'<div style="position:absolute;inset:24px;border:1px solid #e3bd6666;border-radius:22px"></div><div style="flex:none">{glyph(k, 400, 2800)}</div>'
                  f'<div><p style="color:#e8c26a;font-size:32px;letter-spacing:.14em">こもれびデスク</p><p style="font-size:{58 if len(EDS[k]["label"]) < 10 else 48}px;font-weight:700;letter-spacing:.04em;line-height:1.45;margin:14px 0 18px;text-wrap:balance;word-break:keep-all">{EDS[k]["label"].replace("・","・<wbr>").replace("・<wbr>B","・B")}</p><p style="font-size:30px;line-height:1.6;color:#d3e2d4;text-wrap:balance;word-break:auto-phrase">{LEAD[k]}</p>'
                  f'<p style="font-size:23px;color:#e8c26a;margin-top:26px">登録なし・広告なし・無料</p></div></div>', 1200, 630).convert('RGB')
        out[k]['og'] = b64(og, 'JPEG', quality=86, progressive=True)
    # 紹介ページの共有用の画像（紹介ページの上部と同じ部品で組む。先に tools/build.cjs で dist を作っておく）
    c = b.new_context(viewport={'width': 1200, 'height': 630}, device_scale_factor=2, bypass_csp=True); p = c.new_page(); p.goto((ROOT / 'dist' / 'index.html').as_uri())
    p.evaluate("""()=>{const hero=document.querySelector('.hero');document.querySelector('header.top').remove();
      hero.querySelector('.wrap').innerHTML='<div class="og-mark"></div><p class="og-name">こもれびデスク</p><p class="og-lead">仕事も、お店も、くらしも。<br>自分のペースで記録できる、ひとつの机。</p><p class="og-tags"><span>登録なし</span><span>広告なし</span><span>記録は送らない</span><span>無料</span></p><p class="og-url">gilvane6174.github.io/komorebi-desk</p>'}""")
    p.add_style_tag(content=".hero{height:630px;padding:26px 0 0}.hero:after{content:'';position:absolute;inset:24px;border:1px solid #e3bd6666;border-radius:22px}.hero .wrap{display:block;text-align:center}.og-mark{height:206px;display:grid;place-items:center}.og-name{font:600 70px/1.3 var(--mincho);letter-spacing:.14em;margin:0 0 8px .14em}.og-lead{font:500 27px/1.75 var(--mincho);letter-spacing:.06em;margin:0 0 20px;color:#dfeadd}.og-tags{display:flex;justify-content:center;gap:14px;margin:0 0 16px}.og-tags span{border:1px solid #e3bd66aa;color:#efd08a;border-radius:99px;padding:4px 21px;font-size:20px}.og-url{font-size:20px;letter-spacing:.06em;color:#c6d8c8;margin:0}")
    p.add_script_tag(content=JS); p.evaluate('''h=>{const e=document.querySelector('.og-mark');e.innerHTML=h;const c=e.firstChild;particles(c,...JSON.parse(c.dataset.art))}''', glyph('desk', 214, 2600))
    p.wait_for_timeout(300); Image.open(io.BytesIO(p.screenshot())).convert('RGB').resize((1200, 630), Image.LANCZOS).save(ROOT / 'docs' / 'ogp.png', optimize=True)
    b.close()
(ROOT / 'docs/app-icons.json').write_text(json.dumps(out, indent=1) + '\n', encoding='utf-8')
print('ok', len(out), round((ROOT / 'docs/app-icons.json').stat().st_size / 1024), 'KB')
