/*
 * こもれびデスク — 紹介サイト（dist/index.html）を作る。スクリプトなしの静的ページ。
 * AI料金の表は src/ai-prices.json から作る（情報の出どころを1か所にするため。公開のときは tools/ai-prices.cjs が確かめ直す）。
 * 画面例の画像は docs/screens/ にあれば dist/screens/ へコピーして表示する（tools/screens.py で作成）。
 */
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const icons = require('../src/core/icons.js'), prices = require('./ai-prices.cjs');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const INFO = {
  life: ['体調の波がある方・家計と制度を整えたい方', '体調・気圧・勤務・服薬・通院・家計・年金や手当の期限。体調と働き方を同じ日付で重ねて、無理のないペースを見つけます。受診のときに見せる1か月のまとめも印刷できます。', 'くらし'],
  freelance: ['フリーランス・個人事業の方', '案件と作業時間、請求と入金、帳簿、確定申告の準備。銀行・カードの明細CSVを取り込み、自分で決めたルールで仕分けの候補を付けます。', '仕事'],
  user: ['福祉施設を利用している方', '気持ち・今日の予定・できたこと・伝えたいことを、1画面に1つずつ。最初は漢字まじりで、ひらがな表示にも切り替えられます。', '福祉の利用者'],
  full: ['いくつもの立場で使いたい方', 'すべての画面が入った版。仕事・お店・福祉・くらし・創作の記録を横断して使えます。', 'ぜんぶ'],
  facility: ['福祉事業所の管理者・サービス管理責任者の方', '利用者台帳・受給者証の期限、個別支援計画とモニタリングの期限、実績と工賃、委員会・研修の次回期限、月次集計、困った申し出の記録、シフト。担当者個人の手元の整理用で、事業所の正式な記録システムの代わりではありません。', '福祉の運営'],
  staff: ['福祉施設の支援員の方', '朝の様子・作業の割り当て・申し送り（既読つき）・定型文で書きやすい支援記録・ヒヤリハット、シフト。自分の担当分の下書き・整理用です。', '福祉の支援'],
  salon: ['美容室・個人サロンの方', '担当別の予約表、カルテ、来店周期から「そろそろ」のお客様とお知らせ文、スタッフ別の売上、店販・在庫・回数券、シフト。', 'サロン'],
  shop: ['小売店・小さなお店の方', '在庫と発注点、売れ筋（ABC）、曜日別の売上、廃棄、仕入先ごとの発注書、レジ締め、棚卸、シフト。', 'お店'],
  tutor: ['教室・個人講師の方', '週の予定表、出欠と振替の残り回数、月謝の未納と年間台帳、保護者への連絡文（コピーして自分で送る）、シフト。', '教室'],
  craft: ['ハンドメイド・受注制作の方', '注文の進捗、材料の残量と単価、レシピから原価を自動計算、販売先ごとの手数料を引いた利益と最低価格。', 'ものづくり'],
  service: ['清掃・訪問サービスの方', '担当別・移動時間込みの訪問予定表、作業ごとのチェックリスト、作業報告書の印刷、再訪期限、シフト。', '訪問'],
  creator: ['文章・漫画・写真・自己出版をする方', '執筆のペースと1日の目安、文字数の推移、締切と公開のカレンダー、販売報告と入金照合、権利確認。', '創作']
};
// 並び：はじめにフリーランスと個人、つぎに仕事やお店ごと、最後に福祉
const FEATURED = ['freelance', 'life'];
const ORDER = ['tutor', 'shop', 'salon', 'service', 'craft', 'creator', 'full'];
const WELFARE = ['user', 'staff', 'facility'];
// 更新の記録。新しいものを上に足す（日付は GitHub の記録で確かめたもの）
const HISTORY = [
  ['2026-12-31', 'v0.2.0', '消費税の税率を、国の予定どおり（2027年4月から飲食料品は1%）か自分で決めるかを選べるように。見た目を一新。全体の色を10色から選べるようにし、版ごとの使い方、画面ごとの短い説明、戻るボタン、スマホのメニュー、お試し用の画面、「困った申し出の記録」、福祉の数え方の設定、古い月をまとめる「繰越」を追加。税・医療費・福祉の集計と、保存まわりを見直し。'],
  ['2026-11-05', 'v0.1.0', '紹介ページに、SNSで共有したときの画像を追加。'],
  ['2026-10-23', 'v0.1.0', '最初の公開（作成日）。']
];

function links(urls) { return urls.map(u => '<a href="' + esc(u) + '" rel="noopener noreferrer">公式</a>').join('　'); }

// 紹介ページ上部のふちに散らす光の粒。毎回同じ形になるよう、決まった数列から作る
// cls は表示する幅（広い画面用・スマホ用）、depth は左右のふちの幅
function dust(cls, W, H, n, depth) {
  let seed = 20261; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647; let c = '';
  for (let i = 0; i < n; i++) {
    const side = r(), k = Math.pow(r(), 2.2), x = side < .3 ? k * depth : side < .6 ? W - k * depth : r() * W, y = side < .6 ? r() * H : side < .72 ? k * 40 : H - k * 56, big = depth > 40 && r() < .16;
    c += '<circle cx="' + x.toFixed(0) + '" cy="' + y.toFixed(0) + '" r="' + (big ? 3 + r() * 6 : .7 + r() * 1.7).toFixed(1) + '" fill="' + (r() < .78 ? '#e3bd66' : '#a4d9a8') + '" opacity="' + (big ? .08 + r() * .16 : .25 + r() * .55).toFixed(2) + '"/>';
  }
  return '<svg class="dust ' + cls + '" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">' + c + '</svg>';
}
module.exports = function (out, sizes, opts) {
  opts = opts || {};
  const version = opts.version || '';
  // SNSで共有したときの画像（docs/ogp.png）。公開URLが分かるときだけ紹介タグを入れる（SNSは絶対URLしか読まない）
  const siteUrl = opts.site || '';
  // Search Console の持ち主の確認。公開サイトの紹介ページにだけ入れる。消すと確認が外れるので残す（読む人の情報は集めない）
  const searchTag = siteUrl === 'https://gilvane6174.github.io/komorebi-desk/' ? '<meta name="google-site-verification" content="j2WXkCoWuqkwhqQ7WdhOnaivfxs6XOSo2PxVRGI36sI">' : '';
  const ogpSrc = path.join(root, 'docs/ogp.png'), hasOgp = fs.existsSync(ogpSrc);
  if (hasOgp) fs.copyFileSync(ogpSrc, path.join(out, 'ogp.png'));
  // スマホのホーム画面用アイコンは、ファイル数を増やさないよう app-icons.json に入れてある
  const icon180 = JSON.parse(fs.readFileSync(path.join(root, 'docs/app-icons.json'), 'utf8')).desk.touch, hasIcon = /^[A-Za-z0-9+/=]+$/.test(icon180 || '');
  if (hasIcon) fs.writeFileSync(path.join(out, 'icon-180.png'), Buffer.from(icon180, 'base64'));
  const ogTitle = 'こもれびデスク｜仕事も、お店も、くらしも。自分のペースで記録できる机';
  const ogDesc = '登録なし・広告なし。記録は外へ送らず、あなたの端末のブラウザの中だけに。体調・仕事・お金・福祉・お店の記録を1つのHTMLで。';
  const ogTags = siteUrl ? '<meta property="og:type" content="website"><meta property="og:site_name" content="こもれびデスク"><meta property="og:title" content="' + esc(ogTitle) + '"><meta property="og:description" content="' + esc(ogDesc) + '"><meta property="og:url" content="' + esc(siteUrl) + '"><meta property="og:locale" content="ja_JP">' +
    (hasOgp ? '<meta property="og:image" content="' + esc(siteUrl) + 'ogp.png"><meta property="og:image:type" content="image/png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="こもれびデスク｜自分のペースで記録できる、ひとつの机"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="' + esc(ogTitle) + '"><meta name="twitter:description" content="' + esc(ogDesc) + '"><meta name="twitter:image" content="' + esc(siteUrl) + 'ogp.png">' : '<meta name="twitter:card" content="summary">') : '';
  const repo = process.env.GITHUB_REPOSITORY && /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(process.env.GITHUB_REPOSITORY) ? 'https://github.com/' + process.env.GITHUB_REPOSITORY : '';
  // 画面例の画像
  const shotsSrc = path.join(root, 'docs/screens'), shots = fs.existsSync(shotsSrc) ? fs.readdirSync(shotsSrc).filter(f => /\.(png|jpe?g|gif|webp)$/i.test(f)) : [];
  if (shots.length) { fs.mkdirSync(path.join(out, 'screens'), { recursive: true }); shots.forEach(f => fs.copyFileSync(path.join(shotsSrc, f), path.join(out, 'screens', f))); }
  const size = b => { if (b[0] !== 0xff || b[1] !== 0xd8) return ''; for (let i = 2; i < b.length - 9;) { if (b[i] !== 0xff) return ''; const m = b[i + 1], n = b.readUInt16BE(i + 2); if (m >= 0xc0 && m <= 0xc3) return ' width="' + b.readUInt16BE(i + 7) + '" height="' + b.readUInt16BE(i + 5) + '"'; i += 2 + n; } return ''; };
  const img = (name, alt, cls) => shots.indexOf(name) >= 0 ? '<img src="screens/' + name + '" alt="' + esc(alt) + '"' + size(fs.readFileSync(path.join(shotsSrc, name))) + ' loading="lazy" class="' + (cls || '') + '">' : '';
  // 動く画像は、端末で「動きを減らす」にしている人には止まった1枚を出す
  const hero = img('hero.gif', '体調を記録して、体調と働き方の重ね合わせを見る動きの例（架空のサンプル）'), heroPic = hero ? '<picture><source media="(prefers-reduced-motion: reduce)" srcset="screens/life.jpg">' + hero.replace(' loading="lazy"', ' width="880" height="576"') + '</picture>' : img('life.jpg', 'くらし版の画面の例（架空のサンプル）');
  const by = Object.fromEntries(sizes.map(x => [x.id, x]));
  const edCard = (id, big) => {
    const x = by[id], d = INFO[id]; if (!x || !d) return '';
    return '<article class="ed' + (big ? ' big' : '') + '"><div class="ed-head"><span class="seal">' + icons.text(id) + '</span><div><span class="tag">' + esc(d[2]) + '</span><h3>' + esc(x.label) + '</h3></div></div><p class="for">' + esc(d[0]) + '</p><p>' + esc(d[1]) + '</p>' +
      '<p class="dl"><a class="btn" href="' + esc(x.file) + '" download>この版をダウンロード</a><a class="try" href="' + esc(x.file) + '">この場で試す</a><span class="meta">' + Math.ceil(x.bytes / 1024) + ' KB・HTML 1ファイル</span></p>' +
      '<details><summary>ファイルの確認用（SHA-256）</summary><code>' + esc(x.sha256) + '</code></details></article>';
  };
  const featured = FEATURED.map(id => {
    const x = by[id]; if (!x) return '';
    const shot = img(id + '.jpg', INFO[id][2] + 'の版の画面の例（架空のサンプル）', 'shot');
    return '<article class="feature">' + shot + '<div><div class="ed-head"><span class="seal">' + icons.text(id) + '</span><div><span class="tag">' + esc(INFO[id][2]) + '</span><h3>' + esc(x.label) + '</h3></div></div><p class="for">' + esc(INFO[id][0]) + '</p><p>' + esc(INFO[id][1]) + '</p><p><a class="btn" href="' + esc(x.file) + '" download>ダウンロード（' + Math.ceil(x.bytes / 1024) + ' KB）</a><a class="try" href="' + esc(x.file) + '">この場で試す</a></p></div></article>';
  }).join('');
  const others = ORDER.map(id => edCard(id)).join(''), welfare = WELFARE.map(id => edCard(id)).join('');
  const ai = prices.load();
  const priceTable = '<div class="tbl"><table class="price"><thead><tr><th>サービス</th><th>月額の参考</th><th>上限の要点</th><th>確認日</th><th>公式</th></tr></thead><tbody>' + ai.rows.map(r => '<tr><td>' + esc(r.name) + '</td><td>' + r.price.split('／').map(x => '<span class="pl">' + esc(x) + '</span>').join('') + '</td><td>' + esc(r.limit) + '</td><td>' + esc(r.checkedAt) + '</td><td>' + links(r.official) + '</td></tr>').join('') + '</tbody></table></div><p class="small">ドルの金額は、Webで月ごとに払うときの公表額です。料金と上限は数か月で変わるので、契約の前に必ず公式ページで確かめてください。こもれびデスク自体は無料で、AIの契約は要りません。</p>';
  const scenarioData = JSON.parse(fs.readFileSync(path.join(root, 'docs/scenarios.json'), 'utf8'));
  const scenarios = scenarioData.scenarios.map((s, i) => '<details class="scenario"' + (i === 0 ? ' open' : '') + '><summary>' + esc(s.label) + '</summary><div class="scene-frames">' + s.frames.map((f, k) => {
    if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(f.image)) throw new Error('Unexpected scenario image source');
    const name = 'scene-' + (i + 1) + '-' + (k + 1) + '.jpg'; fs.mkdirSync(path.join(out, 'screens'), { recursive: true }); const pic = Buffer.from(f.image.split(',')[1], 'base64'); fs.writeFileSync(path.join(out, 'screens', name), pic);
    return '<figure><figcaption><strong>' + esc(f.title) + '</strong><p>' + esc(f.text) + '</p></figcaption><img src="screens/' + name + '" alt="' + esc(f.title + 'の操作画面。架空のサンプル') + '"' + size(pic) + ' loading="lazy"></figure>';
  }).join('') + '</div></details>').join('');
  const csp = "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; manifest-src 'self'; base-uri 'none'; form-action 'none'";
  const navLinks = [['featured', '選ぶ', '版を選ぶ'], ['welfare', '福祉', '福祉'], ['start', '始め方', '始め方'], ['safe', '安全', '安全と責任'], ['ai', 'AI', 'AIと使う'], ['history', '履歴', '更新履歴']].map(x => '<a href="#' + x[0] + '" aria-label="' + x[2] + '"><span class="s">' + x[1] + '</span><span class="l">' + x[2] + '</span></a>').join('');
  const html = `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="${csp}">
<title>こもれびデスク｜仕事も、お店も、くらしも。自分のペースで記録できる机</title><meta name="description" content="登録なし・広告なし。記録は外へ送らず、あなたの端末のブラウザの中だけに。体調・仕事・お金・福祉・お店の記録を1つのHTMLで。">${ogTags}${siteUrl ? '<link rel="canonical" href="' + esc(siteUrl) + '">' : ''}${searchTag}<meta name="apple-mobile-web-app-title" content="こもれび"><meta name="theme-color" content="#0b2216"><link rel="icon" type="image/svg+xml" href="${icons.favicon()}">${hasIcon ? '<link rel="icon" type="image/png" sizes="180x180" href="icon-180.png"><link rel="apple-touch-icon" href="icon-180.png">' : ''}${siteUrl ? '<link rel="manifest" href="apps/desk.webmanifest">' : ''}
<style>
:root{color-scheme:light;--bg:#f4f3ea;--paper:#fffefa;--ink:#17352a;--muted:#4f655a;--line:#d8dccb;--accent:#1f5f45;--soft:#e9f0e3;--gold:#a87a1d;--gold-ink:#7d5a10;--gold-line:#cfae62;--leaf:#4f9468;--on-accent:#fff;--mincho:'Yu Mincho','Hiragino Mincho ProN','Noto Serif JP',serif;--sprig:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 96 60' fill='none' stroke='%23000' stroke-width='1.1' stroke-linecap='round'%3E%3Cpath d='M94 5C74 9 50 16 14 44M78 8.500c-3 5-3 9-1 14M62 13.500c-4 5-5 9-4 15M46 21c-4 5-5 8-5 13M70 11c-4-2-7-3-12-2M53 17.500c-5-2-8-2-13 0M37 27c-5-1-8 0-12 3'/%3E%3Cpath d='M77 22.500c-3 2-3 5 0 8 3-3 3-6 0-8zM58 28.500c-3 2-3 5 0 8 3-3 3-6 0-8zM41 34c-3 2-3 5 0 8 3-3 3-6 0-8zM58 9c-3-3-6-2-8 0 2 3 5 3 8 0zM40 17.500c-3-2-6-1-8 1 3 2 6 2 8-1zM25 30c-3-1-6 0-7 3 3 1 6 0 7-3zM14 44c-4 0-6 2-7 6 4 0 6-2 7-6z' fill='%23000' fill-opacity='.4'/%3E%3C/svg%3E")}
@media(prefers-color-scheme:dark){:root{color-scheme:dark;--bg:#07160e;--paper:#0f2519;--ink:#eef5ea;--muted:#b5c9b9;--line:#2f4e3b;--accent:#a6dcb3;--soft:#183625;--gold:#e3bd66;--gold-ink:#e3bd66;--gold-line:#8f7a45;--leaf:#8fcf9b;--on-accent:#0c2316}}
.hero,.deep,header.top,footer{--ink:#f3f8ee;--muted:#c6d8c8;--line:#ffffff2b;--paper:#ffffff0d;--soft:#ffffff12;--accent:#a6dcb3;--gold:#e3bd66;--gold-ink:#e3bd66;--gold-line:#a98d4c;--leaf:#8fcf9b;--on-accent:#0c2316;color:var(--ink)}
*{box-sizing:border-box}html{scroll-behavior:smooth;scroll-padding-top:74px}body{margin:0;font-family:'Yu Gothic UI','Hiragino Sans','Meiryo',sans-serif;line-height:1.8;color:var(--ink);background:var(--bg)}a{color:var(--accent);text-underline-offset:3px}:focus-visible{outline:3px solid var(--gold);outline-offset:3px;border-radius:4px}img{max-width:100%;height:auto}
.ic{width:1.5em;height:1.5em;display:block}.ic .au{stroke:var(--gold)}.mark{display:block;height:36px;width:auto}
.wrap{max-width:1120px;margin:auto;padding:0 22px}header.top{position:sticky;top:0;background:#0b2216;border-bottom:1px solid #e3bd6640;z-index:5}header.top .wrap{display:flex;gap:8px 28px;align-items:center;min-height:62px;flex-wrap:wrap}.logo{display:flex;align-items:center;gap:10px;font-family:var(--mincho);font-size:1.1rem;font-weight:600;letter-spacing:.1em;text-decoration:none;color:var(--ink)}header nav{display:flex;gap:4px 20px;flex-wrap:wrap;font-size:.86rem}header nav a{text-decoration:none;color:var(--muted);padding:6px 0}header nav a:hover{color:var(--gold)}
.hero{position:relative;overflow:hidden;padding:52px 0 50px;background:linear-gradient(113deg,transparent 48%,#cfe58f1c 55%,transparent 62%),linear-gradient(119deg,transparent 64%,#e9cf8a26 70%,transparent 78%),linear-gradient(124deg,transparent 80%,#e9cf8a1f 85%,transparent 91%),radial-gradient(1100px 620px at 96% -12%,#4f9a5a73,transparent 70%),linear-gradient(160deg,#12351f,#06140c 75%)}.dust{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}.dust.narrow{display:none}
.hero .wrap{position:relative;display:grid;grid-template-columns:1.08fr .92fr;gap:48px;align-items:center}.eyebrow{letter-spacing:.18em;font-size:.74rem;color:var(--gold-ink);margin:0 0 14px}h1{font-family:var(--mincho);font-weight:600;font-size:clamp(1.55rem,3.5vw,2.45rem);line-height:1.6;letter-spacing:.05em;margin:0 0 20px}.lead{font-size:1.02rem;color:var(--muted);margin:0 0 22px}
.btn{display:inline-block;background:var(--accent);color:var(--on-accent);text-decoration:none;font-weight:700;border:1px solid var(--accent);border-radius:999px;padding:10px 21px;margin:5px 9px 5px 0;line-height:1.6}.btn:hover{filter:brightness(1.07)}.btn.ghost{background:transparent;color:var(--accent)}
.hero-pic{background:#ffffff14;border:1px solid #e3bd6673;border-radius:20px;padding:10px;box-shadow:0 30px 60px -20px #000a}.hero-pic img{border-radius:12px;display:block;width:100%}
section{padding:42px 0}p,li,td,h1,h2,h3,summary,.btn{word-break:keep-all;overflow-wrap:anywhere;line-break:strict}section.alt{background:var(--paper)}section.deep{background:linear-gradient(113deg,transparent 56%,#cfe58f12 63%,transparent 70%),radial-gradient(900px 620px at 100% 0,#2d6b4059,transparent 70%),linear-gradient(170deg,#0f2d1b,#06140c)}#name-story{padding-bottom:6px}#name-story .sub{margin-bottom:0}#promise{padding-top:22px}
section h2{font-family:var(--mincho);font-weight:600;letter-spacing:.06em;font-size:1.65rem;line-height:1.5;margin:0 0 6px}h3{line-height:1.6}.sub{color:var(--muted);margin:0 0 18px}.k{display:flex;align-items:center;gap:12px;font-size:.72rem;letter-spacing:.18em;color:var(--gold-ink);font-weight:700;margin:0 0 4px}.k:before{content:'';width:30px;height:1px;background:var(--gold-line)}.gap{margin-top:22px}
.promise article,.ed,.box,.feature,.steps li,.scenario{background:var(--paper);border:1px solid var(--line);border-radius:16px}.alt .box,.alt .feature,.alt .steps li{background:var(--bg)}
.promise{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}.promise article{padding:18px 20px;display:grid;grid-template-columns:auto 1fr;gap:10px 18px;align-items:center;align-content:start}.promise article .seal{margin-left:5px}.promise h3{margin:0}.promise p{grid-column:1/-1}.promise p{margin:0;font-size:.92rem}
.seal{display:inline-grid;place-items:center;flex:none;width:52px;height:52px;border-radius:50%;border:1px solid var(--gold-line);outline:1px solid var(--line);outline-offset:4px;color:var(--accent)}.seal .ic{width:34px;height:34px}.ed-head{display:flex;align-items:center;gap:18px;padding:4px 0 6px 5px}.ed-head h3{margin:3px 0 0;font-size:1.06rem}
.features{display:grid;gap:14px}.feature{display:grid;grid-template-columns:300px 1fr;gap:26px;align-items:center;padding:16px 20px}.feature .shot{max-height:230px;width:auto}.feature .shot{border-radius:12px;border:1px solid var(--line);display:block;margin:auto}
.tag{color:var(--gold-ink);font-size:.78rem;font-weight:700;letter-spacing:.06em}.for{color:var(--muted);font-size:.9rem;margin:6px 0}
.eds{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}.ed{position:relative;overflow:hidden;padding:17px 19px;display:flex;flex-direction:column}.ed:before{content:'';position:absolute;inset:5px;border:1px solid #e3bd662b;border-radius:12px;pointer-events:none}.ed:after{content:'';position:absolute;right:12px;top:11px;width:82px;height:51px;background:var(--leaf);opacity:.32;pointer-events:none;-webkit-mask:var(--sprig) center/contain no-repeat;mask:var(--sprig) center/contain no-repeat}.ed p{margin:4px 0;font-size:.9rem}.ed .dl{margin-top:auto;padding-top:8px}.ed details{position:relative;z-index:1}.try{display:inline-block;padding:8px 0;font-size:.88rem;white-space:nowrap}.meta{display:block;font-size:.77rem;color:var(--muted);margin-top:4px}details{font-size:.77rem;color:var(--muted)}summary{cursor:pointer}code{word-break:break-all;font-size:.72rem}
.steps{counter-reset:s;list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.steps li{counter-increment:s;padding:14px 16px 14px 62px;position:relative;font-size:.94rem}.steps li:before{content:counter(s);position:absolute;left:15px;top:14px;width:35px;height:35px;border-radius:50%;border:1px solid var(--gold-line);color:var(--gold-ink);font-family:var(--mincho);display:flex;align-items:center;justify-content:center;font-weight:700}
.two{display:grid;grid-template-columns:1fr 1fr;gap:14px}.steps+.two,.two+.box,.steps+.box,.place+.two{margin-top:14px}.box{padding:17px 20px}.box h3{margin:0 0 8px}.box p:last-child{margin-bottom:0}.box.warm{border-color:var(--gold-line)}.box ul{padding-left:1.2em;margin:0}.box li{margin:3px 0}
.tbl a,.tbl td:last-child{white-space:nowrap}.tbl{overflow-x:auto;border:1px solid var(--line);border-radius:12px}table{border-collapse:collapse;width:100%;min-width:620px;background:var(--paper);font-size:.86rem}th,td{border-bottom:1px solid var(--line);padding:10px 12px;text-align:left;vertical-align:top}.price td:first-child,.price td:nth-child(4){white-space:nowrap}.pl{display:inline-block;white-space:nowrap;margin-right:14px}tr:last-child td{border-bottom:0}th{background:var(--soft)}
.hist td:last-child{white-space:normal}.wrap>.box+.box{margin-top:14px}.hist td:first-child,.hist td:nth-child(2){white-space:nowrap}.two+.box+.note{margin-top:14px}.small{font-size:.84rem;color:var(--muted)}footer{background:#06140c;border-top:1px solid #e3bd6640;padding:22px 0 26px;font-size:.84rem}footer p{color:var(--muted)}.foot-mark .mark{height:44px}.foot-list{margin:0 0 12px;padding-left:1.2em;color:var(--muted)}.foot-links{display:flex;flex-wrap:wrap;gap:0 22px}.foot-links a{white-space:nowrap;padding:5px 0}
.note{background:var(--soft);border:1px solid var(--line);border-radius:14px;padding:12px 18px;font-size:.92rem;margin:14px 0 0}
.scenario{padding:12px 18px;margin:10px 0;font-size:1rem;color:var(--ink)}.scenario summary{font-weight:700;padding:4px}.scene-frames{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-top:10px}.scene-frames figure{margin:0;min-width:0;background:var(--bg);border-radius:12px;overflow:hidden;border:1px solid var(--line)}.scene-frames figcaption{padding:11px 14px}.scene-frames figcaption p{font-size:.88rem;color:var(--muted);margin:6px 0 0}.scene-frames img{display:block;width:100%;max-height:440px;object-fit:contain;object-position:top}.scenario-note{margin-bottom:0}
@media(max-width:1000px){.eds,.steps{grid-template-columns:1fr 1fr}.feature{grid-template-columns:240px 1fr;gap:20px}.hero .wrap{gap:26px}.promise{gap:12px}}
@media(min-width:761px) and (max-width:1000px){.ed:last-child:nth-child(odd){grid-column:1/-1}}
@media(max-width:760px){.dust.wide{display:none}.dust.narrow{display:block}.hero .wrap,.feature,.two,.promise,.eds,.steps,.scene-frames{grid-template-columns:1fr}.hero{padding:30px 0 32px}.hero .wrap{gap:20px}h1{margin-bottom:12px}.lead{margin-bottom:14px;font-size:.96rem;line-height:1.75}section{padding:30px 0}#name-story{padding-bottom:2px}#promise{padding-top:16px}section h2{font-size:1.32rem}.sub{margin-bottom:14px}.wrap{padding:0 18px}.promise article{padding:14px 16px}.feature{gap:12px;padding:14px 16px}.ed{padding:15px 17px}.box{padding:14px 16px}.scene-frames img{max-height:440px}.ed .btn,.feature .btn,.ed .try,.feature .try{display:block;text-align:center;margin-right:0}.ed .meta{text-align:center}}
@media(max-width:760px){.tbl:has(.price){border:0;overflow:visible}.price,.price tbody,.price tr,.price td{display:block;min-width:0;width:auto}.price thead{display:none}.price tr{border:1px solid var(--line);border-radius:12px;padding:11px 14px;margin:0 0 10px}.price td{border:0;padding:2px 0}.price td:first-child{font-weight:700;font-size:.98rem}.price td:nth-child(3){color:var(--muted)}.price td:nth-child(4),.price td:nth-child(5){display:inline-block;margin-right:14px}.price td:nth-child(4):before{content:'確認日 '}}
@media(max-width:760px){.tbl:has(.hist){border:0;overflow:visible}.hist,.hist tbody,.hist tr,.hist td{display:block;min-width:0;width:auto}.hist{background:none}.hist thead{display:none}.hist tr{border:1px solid var(--line);border-radius:12px;padding:11px 14px;margin:0 0 10px;background:var(--paper)}.hist td{border:0;padding:2px 0}.hist td:first-child,.hist td:nth-child(2){display:inline-block;margin-right:12px;font-weight:700}}
.nb{white-space:nowrap}
/* 狭い画面：ページ内の移動（タブ）を1段で並べ、スクロールしても上に残す。名前の段だけが隠れる */
header nav .s{display:none}
@media(max-width:900px){html{scroll-padding-top:58px}header.top{top:-46px}header.top .wrap{display:block;padding:0}.logo{height:46px;padding:0 18px}header nav{display:flex;flex-wrap:nowrap;gap:0;padding:0 8px;font-size:.88rem}header nav a{flex:1 1 auto;display:grid;place-items:center;min-height:44px;padding:0 4px;color:var(--ink);white-space:nowrap}header nav a+a{border-left:1px solid #ffffff1c}}
@media(max-width:560px){header nav .s{display:inline}header nav .l{display:none}}
@media(max-height:480px) and (min-width:561px) and (max-width:900px){header.top{top:0}header.top .wrap{display:flex;gap:0 12px}.logo{padding:0 0 0 14px;font-size:.95rem}.logo .mark{height:28px}header nav{flex:1}}
@media(min-width:761px) and (max-width:900px){.promise{grid-template-columns:1fr}}
@media(max-width:760px){h1{font-size:clamp(1.24rem,6.2vw,1.55rem)}}@media(max-width:380px){header.top .wrap{gap:8px}.brand{font-size:.98rem;white-space:nowrap}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
@media print{:root,.hero,.deep,header.top,footer{color-scheme:light;--bg:#fff;--paper:#fff;--soft:#f0f3ee;--ink:#111;--muted:#444;--line:#bbb;--accent:#1f5f45;--gold-ink:#5c430c}.hero,.deep,header.top,footer{background:none}.dust,header nav{display:none}}
</style></head><body><header class="top"><div class="wrap"><a class="logo" href="#">${icons.logoText()}<span>こもれびデスク</span></a><nav aria-label="ページ内の移動">${navLinks}</nav></div></header>
<main>
<div class="hero">${dust('wide', 1440, 640, 230, 130) + dust('narrow', 430, 960, 150, 15)}<div class="wrap"><div><p class="eyebrow">OFFLINE LITTLE DESK　v${esc(version)}</p>
<h1>仕事も、お店も、くらしも。<br>自分のペースで記録できる、<br>ひとつの机。</h1>
<p class="lead">フリーランス・お店・サロン・教室・創作・福祉・くらしの記録を、用途別の12の版で。予定・作業時間・売上・在庫・期限を同じ日付で重ねて見られる無料の記録ツール。登録なし・広告なし。記録はブラウザ内に保存。外部へ自動送信しません。</p>
<p><a class="btn" href="#featured">自分に合う版を選ぶ</a><a class="btn ghost" href="#start">始め方を見る</a></p></div>
<div class="hero-pic">${heroPic}</div></div></div>

<section id="name-story"><div class="wrap"><p class="k">THE NAME</p><h2>「こもれび」という名前</h2><p class="sub">会社や施設、お店での管理を少しでも楽にしたい。忙しい毎日の中、画面を開いたときに心が落ち着く、木漏れ日の差すオアシスのような机にしたい。そんな願いを名前に込めました。</p></div></section>
<section id="promise"><div class="wrap"><p class="k">3 PROMISES</p><h2>3つの約束</h2><p class="sub">いちばん大事なことだけ、先にお伝えします。</p>
<div class="promise"><article><span class="seal">${icons.text('nolog')}</span><h3>登録しない</h3><p>アカウントもメールアドレスも要りません。ダウンロードしたHTMLを開くだけ。</p></article>
<article><span class="seal">${icons.text('inside')}</span><h3>外へ送らない</h3><p>入れた記録はインターネットに送りません。通信は、ブラウザの機能（CSP）で止めています。例外は、「最新情報に更新」を自分で押したときに金額のファイルを1つ読むことと、公式サイトのリンクを自分で開くことだけです（相手には、ふつうのアクセス情報が届きます）。</p></article>
<article><span class="seal">${icons.text('own')}</span><h3>データはあなたのもの</h3><p>いつでも全部をバックアップ（JSON）と表（CSV）で書き出せます。このツールがなくなっても、データは読めます。</p></article></div></div></section>

<section id="featured" class="alt"><div class="wrap"><p class="k">FOR YOUR WORK AND LIFE</p><h2>フリーランス・個人の方へ</h2><p class="sub">まずは、この2つから。どれも架空のサンプル入りで、すぐに試せます。</p>
<div class="features">${featured}</div>
<p class="note">たとえば：明細CSVの取り込みと、自分で決めた仕分けルールで、月末の帳簿づけをまとめて片づけられます。体調の記録と働いた時間を重ねれば、記録した期間の過ごし方を振り返れます。</p></div></section>

<section id="scenarios"><div class="wrap"><p class="k">A DAY AT YOUR DESK</p><h2>自分の1日を、3コマで</h2><p class="sub">実際の操作画面を使った例です。必要なときに、必要な記録だけ。</p>${scenarios}<p class="small scenario-note">画面内の記録はすべて架空です。操作の流れを示すもので、作業時間・収入・体調の改善を保証するものではありません。</p></div></section>

<section id="choose" class="deep"><div class="wrap"><p class="k">FOR YOUR TRADE</p><h2>仕事やお店に合わせて選ぶ</h2><p class="sub">必要な画面だけが入った軽い版です。迷ったら小さい版から。全部入りは「フル版」。版ごとに保存場所が分かれるので、乗り換えるときはバックアップから復元します。</p>
<div class="eds">${others}</div>
<p class="small">「この場で試す」は、お試し用です。入れた内容は外へ送らず、そのタブの中にだけ置き、タブを閉じると消えます。使うときは、ダウンロードしたファイルを開いてください。スマホで続けて使う方は、下の「アイコンを置く」を見てください。</p></div></section>

<section id="welfare" class="alt"><div class="wrap"><p class="k">FOR WELFARE</p><h2>福祉の場で使う方へ</h2><p class="sub">利用する本人、支援する人、運営する人の3つの版があります。手元の整理用で、事業所の正式な記録や請求の仕組みの代わりにはなりません。</p>
<div class="eds">${welfare}</div>
<p class="small">人の情報を扱う前に、施設の責任者が、入れてよい情報・使う端末・保存期間を決めてください。職員ごとのログインや、だれが直したかの記録はありません。</p></div></section>

<section id="shift-demo"><div class="wrap"><p class="k">TEAM PLANNING</p><h2>勤務の組合せも、実際に試せます</h2><p class="sub">スタッフの予定を扱う方へ。20人の架空サンプルで、シフト作成の流れを確かめられます。</p><div class="two"><div class="box"><h3>希望と人数を見ながら、勤務案を作る</h3><p>休み・勤務希望68件に、一緒に組みたい2人、重なりを避けたい2人、それぞれの許容日数を設定済み。ボタンで作った案は、条件ごとの結果を見てから反映できます。</p><a class="btn" href="komorebi-full.html?demo=20#shift">20人のサンプルを開く</a></div><div class="box"><h3>まず試して、それから自分の記録へ</h3><p>通常の記録とは別の保存領域で開きます。サンプルに実名や実際の勤務情報を入力する必要はありません。</p><p class="small">すべての希望を満たす保証はありません。人数・休み・夜勤・組合せの結果を人が確認して確定してください。</p></div></div></div></section>

<section id="start" class="alt"><div class="wrap"><p class="k">START</p><h2>始め方</h2><p class="sub">パソコンにインストールは要りません。EdgeやChromeなど、いつものブラウザで開きます。</p>
<ol class="steps"><li><strong>版を選んで保存</strong><br>上の「ダウンロード」で、HTMLを1つ保存します。</li><li><strong>ダブルクリックで開く</strong><br>保存したファイルを開くと、架空のサンプルが入った状態で始まります。</li><li><strong>サンプルを眺める</strong><br>ホームから各画面へ。「＋ 追加」や表の行を押して、使い方を確かめます。</li>
<li><strong>サンプルを消して始める</strong><br>ホームのボタンで、まっさらに。見やすさの設定は残ります。</li><li><strong>人の情報を入れるならロック</strong><br>設定でロックをオンにすると、保存データそのものを暗号化します。</li><li><strong>ときどきバックアップ</strong><br>設定の「ボタン1つで全体バックアップ」。年度や年が変わると、お知らせが出ます。</li></ol>
<div class="box place" id="install"><h3>ホーム画面やパソコンに、アイコンを置く</h3><p>使う版の「この場で試す」を開いてから、次のように置きます。版ごとに絵の違うアイコンが付きます。アイコンから開いたときは、記録がその端末の中に残ります（タブで開いたお試しの内容は引き継ぎません）。</p><ul><li><b>iPhone・iPad</b>　Safariの共有ボタン →「ホーム画面に追加」</li><li><b>Android</b>　Chromeのメニュー →「ホーム画面に追加」</li><li><b>Windows</b>　Edgeはメニューの「アプリ」→「このサイトをアプリとしてインストール」。Chromeはメニューの「キャスト、保存、共有」→「ページをアプリとしてインストール」</li><li><b>Mac</b>　Safariの「ファイル」→「Dockに追加」。Chromeは、Windowsと同じ手順です</li></ul><p class="small">タブで開く画面はお試し用、アイコンから開く画面が記録用です。サンプルのまま「全体バックアップ」が保存できることを確かめてから、記録を始めてください。開くときはインターネットを使います。</p><p class="small">実際の記録を入れるときは、設定の「ロック」をオンにしてください。お客様や利用者など、ほかの人の情報を扱うときは、ダウンロードした版を使ってください。</p></div>
<div class="two"><div class="box warm"><h3>保存のことで、ひとつだけ大事なこと</h3><p>記録はHTMLファイルではなく、使っているブラウザの中に保存されます。HTMLをコピーしても記録は移りません。別のパソコンや新しい版へ移るときは、「全体バックアップ」を保存して、移った先で復元します。ブラウザの「閲覧データを消す」でも記録は消えます。</p></div>
<div class="box"><h3>くわしい手引き</h3><p><a href="start-here.html">はじめての方へ（導入・福祉の配慮・会社での導入の確認表）</a></p><p>ツールの中の「ご利用にあたって」に、注意事項・免責・プライバシー・著作権・セキュリティをまとめています。</p></div></div></div></section>

<section id="safe"><div class="wrap"><p class="k">SAFETY</p><h2>安全と、責任のこと</h2>
<div class="two"><div class="box"><h3>できること</h3><ul><li>記録・集計・期限のお知らせ・検索・印刷・CSV・バックアップ</li><li>帳簿の集計と申告書に写す金額の目安、明細CSVの取り込み</li><li>福祉の記録・期限・実績・工賃の整理、シフト案の作成</li><li>「最新情報に更新」：押して確認したときだけ、公開サイトの制度値ファイル1か所を読む（記録は送らない）</li></ul></div>
<div class="box warm"><h3>しないこと・保証しないこと</h3><ul><li>電子申告・正式な複式簿記・個別の税務判断</li><li>国保連への請求・配置基準の判定・法定帳票の代わり</li><li>医療の診断・治療の判断、制度の受給資格の判定</li><li>自動送信・自動同期・広告・解析・AIの自動呼び出し</li><li>欠陥がないこと・あらゆる攻撃を防ぐこと</li></ul></div></div>
<div class="box warm" id="terms"><h3>使う前に読んでください（免責のまとめ）</h3><ul><li>無料の補助ツールで、今あるままの形で提供しています。計算・期限・集計の正しさや、データが消えないことを約束するものではありません。</li><li>税金・年金・福祉・医療・労務・契約の情報は、変わることがあります。大事なことは、公式の窓口やページ、専門家に、自分で確かめてから決めてください。</li><li>入れた情報の管理、バックアップ、使ったことで起きた結果、ほかの人との間のもめごとは、使う人の責任になります。</li><li>作者の故意や重い過失による損害を除き、作者は損害の責任を負いません。法律で免除や制限が認められない責任まで、なくすものではありません。</li><li>予告なく、内容を変えたり公開を終えたりすることがあります。個別の相談や修理の約束はしていません。</li></ul><p class="small">全文は、各版の「ご利用にあたって」と、利用条件（LICENSE）にあります。</p></div>
<p class="note">実データを入れる前に、設定から暗号化ロックを有効にし、バックアップを別の場所へ保存してください。共有パソコンでは専用のOSアカウントやブラウザプロフィールを使い、未知のHTMLや拡張機能を開かないでください。校正・翻訳・入力同期の設定も確認してください。</p><p class="small">計算はすべて目安です。正式な額や手続きは、税務署・年金事務所・自治体・専門家で確認してください。記録に氏名・住所・診断名などを入れる必要はありません。IDや呼び名で使えます。</p></div></section>

<section id="ai" class="alt"><div class="wrap"><p class="k">OPTIONAL</p><h2>AIやbotと一緒に使いたい方へ</h2><p class="sub">使わなくても、すべての機能が使えます。使いたい方だけ、自分で選んで、自分で渡す方式です。</p>
<div class="two"><div class="box"><h3>いちばん簡単：手渡し</h3><p>ツールの設定で「AIへの依頼ファイル」を保存して、使いたいAIに自分で添付します。返ってきた提案ファイルを読み込むと、変更点を1つずつ確かめてから反映できます。APIキーもDriveも要りません。記録の本文は、はじめは入らない設定です。</p></div>
<div class="box"><h3>Google Driveを使う</h3><p>依頼ファイルを専用フォルダに置き、各AIの公式のDrive接続で渡せます。自動更新機能は同梱していません。導入時の注意点を説明資料で確認できます。</p><p><a class="btn ghost" href="DRIVE_START_KIT.zip" download>AI・Drive説明資料</a><a class="btn ghost" href="AI_PRICING.md" download>料金と上限の説明</a></p></div></div>
<div class="box"><h3>AIの担当を決めて使っている方へ</h3><p>設定の「AI・botの復旧と循環運営」で、担当の設定・次に戻す担当・最後の作業地点を復旧ZIPに保存できます。必要な担当から順に戻し、作る担当と確かめる担当を分けて、少しずつ受け渡せます。ログインやAIの起動は、自分で行います。</p></div>
<div class="box"><h3>3か月に1回、AIとの付き合い方を見直す</h3><ul><li>料金・使える回数・データの扱い（学習に使うか、切る方法）を、公式ページで見直す</li><li>渡してよい情報と、渡さない情報を決め直す</li><li>AIが答えた金額・制度・法律は、公式ページで確かめてから使う</li><li>使っていない連携やアカウントを片づける</li></ul><p class="small">ツールの「使い方」の画面で見直した日を記録すると、3か月後にホームでお知らせします。</p></div>
<h3 class="gap">AIサービスの料金と上限（参考）</h3><p class="small">確認日から120日を過ぎていたら、この金額は使わず公式ページを見てください。</p>${priceTable}
<p class="small">AIに渡した情報には、相手のサービスの保存・学習・利用規約が適用されます。実名・健康・福祉の利用者の情報を含むファイルは特に慎重に。提案は正しいとは限らないので、最後は人が確認します。</p></div></section>

<section id="history"><div class="wrap"><p class="k">HISTORY</p><h2>更新履歴</h2><div class="tbl"><table class="hist"><thead><tr><th>日付</th><th>版</th><th>内容</th></tr></thead><tbody>${HISTORY.map(x => '<tr><td>' + x.map(esc).join('</td><td>') + '</td></tr>').join('')}</tbody></table></div><p class="small">くわしい変更点は、公開元のREADMEにあります。</p></div></section>

<section id="links" class="alt"><div class="wrap"><p class="k">ALSO</p><h2>調べものに</h2><p class="sub">同じ作者が作っている、公的な情報などへの案内をまとめた非営利の閲覧サイトです。こもれびデスクとは別のもので、記録が渡ることはありません。</p><p><a href="https://gilvane6174.github.io/Tomoshibi-atlas/" rel="noopener noreferrer">ともしびアトラス</a></p><p class="small">載っている情報は、古くなったり、あなたの場合に当てはまらなかったりすることがあります。大事なことは、出典の公式ページで自分で確かめてください。</p></div></section>

<section id="feedback"><div class="wrap"><p class="k">FEEDBACK</p><h2>ご意見・不具合のご報告</h2>
<p>${repo ? '<a class="btn ghost" href="' + esc(repo) + '/issues" rel="noopener noreferrer">GitHubで報告する（Issues）</a>' : 'このページの公開元（GitHubのリポジトリ）の「Issues」から送れます。'}</p>
<p class="small">報告には、版・画面・やったこと・起きたことだけを書いてください。記録の中身・バックアップファイル・実名・連絡先は添付しないでください。セキュリティの問題は、公開のIssuesには書かないでください。リポジトリの「Security」から非公開で送れます。見つからないときは、作者のホームページのお問い合わせフォームから知らせてください。</p></div></section>
</main>
<footer><div class="wrap"><span class="foot-mark">${icons.logoText()}</span><p>こもれびデスク v${esc(version)}</p><ul class="foot-list"><li>個人・業務の通常利用は無料です。</li><li>改変・再配布・ソフト自体の販売は、事前の許諾が必要です。</li><li>記録は、あなたの端末のブラウザの中だけに保存されます。</li></ul><p class="foot-links"><a href="SHA256SUMS.txt" download>12版の確認用ハッシュ（SHA-256）</a><a href="rates.json" download>制度値ファイル（rates.json）</a><a href="start-here.html">導入ガイド</a><a href="LICENSE.txt">利用条件</a><a href="SAFE_USE_GUIDE.txt">安全に使うための手引き</a><a href="https://gilvane6174.github.io/" rel="noopener noreferrer">作者のホームページ</a></p><p>© 2026 吉岡有隆（こもれび運用工房）</p></div></footer>
</body></html>`;
  fs.writeFileSync(path.join(out, 'index.html'), require('../src/core/wrap.js').html(html));
  // AI料金の説明（キットと同じ内容）を配布物に置く
  fs.writeFileSync(path.join(out, 'AI_PRICING.md'), prices.markdown(ai.rows));
  // 次の公開のときに前回の値として読む（数字と日付だけ使う）
  fs.writeFileSync(path.join(out, 'ai-prices.json'), JSON.stringify(ai.data, null, 2) + '\n');
};
module.exports.INFO = INFO;
module.exports.LIST = FEATURED.concat(ORDER, WELFARE);
