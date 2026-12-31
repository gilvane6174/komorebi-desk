"""紹介サイト用の画像を作る（開発者用・任意）。Playwright（Python）と Pillow が必要。先に node tools/build.cjs を実行する。
  python3 tools/screens.py   （ブラウザの場所を指定するときは環境変数 KOMOREBI_BROWSER）
  docs/screens/        画面例（life.jpg・freelance.jpg・user.jpg・hero.gif）
  docs/scenarios.json  「自分の1日を、3コマで」の画像（文章はそのまま、画像だけ差し替える）
中身はすべて架空のサンプル。作り終えたら、もう一度 node tools/build.cjs を実行する。
"""
import base64, io, json, os, pathlib
from playwright.sync_api import sync_playwright
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parent.parent
DOCS = ROOT / 'docs'
OUT = DOCS / 'screens'; OUT.mkdir(parents=True, exist_ok=True)
def page(b, ed, w=1280, h=860, scale=1):
    c = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=scale, color_scheme='light', reduced_motion='reduce', locale='ja-JP', timezone_id='Asia/Tokyo'); p = c.new_page()
    p.goto((ROOT / 'dist' / f'komorebi-{ed}.html').as_uri()); p.wait_for_selector('dialog.dlg')
    p.click('dialog.dlg >> text=サンプルを見てみる'); p.add_style_tag(content=('.sidebar,' if w <= 650 else '') + '.topbar,.table-tabs{position:static!important}'); p.evaluate("Store.setSetting('tips',false);Store.setSetting('vatAsked',true);App.render()"); p.wait_for_timeout(200); return c, p
def image(png): return Image.open(io.BytesIO(png)).convert('RGB')
def save_jpg(png, name, width=900):
    im = image(png); r = width / im.width
    im.resize((width, int(im.height * r)), Image.LANCZOS).save(OUT / name, 'JPEG', quality=82, optimize=True, progressive=True)
def frame(p, selector=None, height=480):
    """スマホの幅で、見せたい部品を上端にそろえて1コマにする"""
    p.add_style_tag(content='.mobilebar,#toast{display:none!important}')
    if selector: p.locator(selector).first.evaluate('e=>{scrollTo(0,e.getBoundingClientRect().top+scrollY-14)}')
    p.wait_for_timeout(200); buf = io.BytesIO()
    image(p.screenshot()).crop((0, 0, 780, height * 2)).resize((520, height * 520 // 390), Image.LANCZOS).save(buf, 'JPEG', quality=78, optimize=True, progressive=True)
    return 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode()
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.environ.get('KOMOREBI_BROWSER') or None, args=['--lang=ja'], env={**os.environ, 'LANGUAGE': 'ja', 'LANG': 'ja_JP.UTF-8'})
    c, p = page(b, 'life', scale=1.5); p.evaluate("location.hash='#health'"); p.wait_for_timeout(250)
    save_jpg(p.locator('.overlay-card').screenshot(), 'life.jpg'); c.close()
    c, p = page(b, 'freelance', scale=1.5); p.evaluate("location.hash='#tax'"); p.wait_for_timeout(250)
    save_jpg(p.locator('.import-card').screenshot(), 'freelance.jpg'); c.close()
    c, p = page(b, 'user', 420, 900, 1.5); p.wait_for_timeout(150)
    save_jpg(p.locator('.step-card').first.screenshot(), 'user.jpg', 480); c.close()
    # 動きの見本：ホーム → 体調を記録 → 重ね合わせ → ふりかえり
    c, p = page(b, 'life', 1100, 720); frames = []
    def snap(): frames.append(image(p.screenshot()).resize((880, 576), Image.LANCZOS))
    p.evaluate("document.querySelector('.edition-intro').scrollIntoView();scrollBy(0,-20)"); p.wait_for_timeout(150); snap()
    p.evaluate("document.querySelector('.today-card').scrollIntoView()"); p.locator('.today-card .health-choice.good').click(); p.wait_for_timeout(250); p.evaluate("document.querySelector('.today-card').scrollIntoView();scrollBy(0,-20)"); p.wait_for_timeout(3600); snap()
    p.evaluate("location.hash='#health'"); p.wait_for_timeout(250); p.evaluate("document.querySelector('.overlay-card').scrollIntoView();scrollBy(0,-20)"); snap()
    p.evaluate("Review.open('month')"); p.wait_for_timeout(300); snap(); c.close()
    pal = [f.quantize(256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG) for f in frames]
    pal[0].save(OUT / 'hero.gif', save_all=True, append_images=pal[1:], duration=[2600, 2200, 3000, 3200], loop=0, optimize=True)
    # 1日の3コマ
    data = json.loads((DOCS / 'scenarios.json').read_text(encoding='utf-8')); shots = {}
    c, p = page(b, 'life', 390, 844, 2); a = [frame(p, '.today-card')]
    p.evaluate("location.hash='#money'"); p.wait_for_timeout(250); a.append(frame(p, 'main .card'))
    p.evaluate("Review.open('month')"); p.wait_for_timeout(300); a.append(frame(p)); shots['life'] = a; c.close()
    c, p = page(b, 'freelance', 390, 844, 2); p.evaluate("location.hash='#work'"); p.wait_for_timeout(250); a = [frame(p, 'main .card')]
    p.evaluate("location.hash='#invoice'"); p.wait_for_timeout(250); a.append(frame(p, '#record-invoices'))
    p.evaluate("location.hash='#tax'"); p.wait_for_timeout(250); p.locator('.import-card button').first.click(); p.wait_for_timeout(250); a.append(frame(p)); shots['freelance'] = a; c.close()
    c, p = page(b, 'user', 390, 844, 2); a = []
    for i in (0, 1, 3): p.locator('.step-dots button').nth(i).click(); p.mouse.move(0, 0); p.wait_for_timeout(200); a.append(frame(p, '.step-card'))
    shots['user'] = a; c.close()
    for s in data['scenarios']:
        for f, im in zip(s['frames'], shots[s['id']]): f['image'] = im
    (DOCS / 'scenarios.json').write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    b.close()
print('ok', sorted(x.name for x in OUT.iterdir()))
