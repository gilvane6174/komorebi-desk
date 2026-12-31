/*
 * こもれびデスク — 配布用HTMLを作る（Node.js 18以上。追加のインストール不要）
 *
 *   node tools/build.cjs
 *
 * ・版（エディション）の構成は editions.json だけで決める（ここに版の一覧を書かない）。
 * ・各版は、必要な画面のファイル（src/mod/*.js）だけを1つのHTMLにまとめる。
 * ・スクリプトはすべてインラインにし、CSPにハッシュを入れる。外部ファイル・外部通信なし。
 * ・「最新情報に更新」の取得先は、環境変数 KOMOREBI_UPDATE_URL か
 *   GitHub Actions の GITHUB_REPOSITORY から自動で決める（どちらもなければ取得機能はオフ）。
 *   取得先が決まった版だけ、CSPの connect-src にその1か所を入れる。
 */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const out = path.join(root, 'dist');
fs.mkdirSync(out, { recursive: true });

const VERSION = JSON.parse(read('package-info.json')).version;
const editions = JSON.parse(read('editions.json'));
const RECORD_MODS = ['client', 'facility', 'staff', 'team', 'make', 'tutor', 'craft', 'service', 'creator', 'claims'];

// ---- 「最新情報に更新」の取得先（1か所だけ。https のみ） ----
function updateSource() {
  let url = process.env.KOMOREBI_UPDATE_URL || '';
  const repo = process.env.GITHUB_REPOSITORY || '';
  if (!url && process.env.KOMOREBI_SITE_URL) url = process.env.KOMOREBI_SITE_URL + 'rates.json';
  if (!url && /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) {
    const [owner, name] = repo.split('/');
    url = 'https://' + owner.toLowerCase() + '.github.io/' + name + '/rates.json';
  }
  if (!url) return null;
  const u = new URL(url);
  if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash || !/\.json$/.test(u.pathname)) throw new Error('KOMOREBI_UPDATE_URL は https の .json だけ指定できます');
  return { url: u.href, origin: u.origin };
}
const source = updateSource();

// ---- 制度値ファイル（rates.json）：calc.js の既定値から作り、公開サイトに置く ----
function writeRates() {
  const vm = require('vm'), ctx = { console };
  ctx.this = ctx; vm.createContext(ctx);
  vm.runInContext(read('src/core/calc.js').replace(/\}\)\(this\);\s*$/, '})(globalThis);'), ctx);
  const C = ctx.Calc;
  const d = C.DEFAULT_RATES;
  const rates = { format: 'komorebi-rates-v1', label: d.label, checkedAt: d.checkedAt, values: d.values, sources: C.SOURCES.filter(s => /nenkin|mhlw|nta|mof/.test(s.url)) };
  fs.writeFileSync(path.join(out, 'rates.json'), JSON.stringify(rates, null, 2) + '\n');
}

function roleSettings() {
  const guide=read('DRIVE_START_KIT/担当別_役割の設定.md');
  const sections=guide.split(/(?=^## [^\n]+｜)/m);
  return Object.fromEntries(JSON.parse(read('src/roles.json')).map(r=>[r.key,{name:r.name,role:r.intro,guide:(sections.find(s=>s.startsWith('## '+r.name+'｜'))||r.intro).slice(0,5000)}]));
}
// ---- 公開サイト用：ホーム画面のアイコンと、SNSで共有したときの画像（docs/app-icons.json。tools/icons.py で作る） ----
// 公開サイトでビルドしたときだけ入れる。ダウンロードしたHTMLは、ここに書いた先へ自分から通信しない
const repoName = /^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/.exec(process.env.GITHUB_REPOSITORY || '');
// GitHub Pages 以外へ引っ越すときは、KOMOREBI_SITE_URL に公開先（https://…/ で終わる）を入れて組み立てる
const moved = process.env.KOMOREBI_SITE_URL || '';
if (moved && !/^https:\/\/[a-z0-9.-]+\/(?:[A-Za-z0-9._-]+\/)*$/.test(moved)) throw new Error('KOMOREBI_SITE_URL は https:// で始まり / で終わるURLにしてください');
const SITE = moved || (repoName ? 'https://' + repoName[1].toLowerCase() + '.github.io/' + repoName[2] + '/' : '');
const attr = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
// 名前はアイコンの下に出るので短くする
const APP_NAMES = { full: 'フル版', freelance: 'しごと', facility: '施設運営', staff: '支援記録', user: 'わたし', salon: 'サロン', shop: 'お店', life: 'くらし', tutor: '教室', craft: '制作', service: '訪問', creator: '創作' };
const APP = JSON.parse(read('docs/app-icons.json'));
function appFiles(id, page, name, short) {
  const dir = path.join(out, 'apps'); fs.mkdirSync(dir, { recursive: true });
  const put = (n, data) => { if (!/^[A-Za-z0-9+/=]+$/.test(data)) throw new Error('アイコンの形式が違います ' + id); fs.writeFileSync(path.join(dir, n), Buffer.from(data, 'base64')); };
  put(id + '.png', APP[id].any); put(id + '-full.png', APP[id].full); if (APP[id].og) put(id + '-share.jpg', APP[id].og);
  fs.writeFileSync(path.join(dir, id + '.webmanifest'), JSON.stringify({ name, short_name: short, lang: 'ja', start_url: '../' + page, scope: '../' + page, display: 'standalone', background_color: '#0b2216', theme_color: '#0b2216',
    icons: [{ src: id + '.png', sizes: '512x512', type: 'image/png', purpose: 'any' }, { src: id + '-full.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] }, null, 2) + '\n');
}
function shareTags(title, desc, page, image, type) {
  const m = (k, v, a) => '<meta ' + (a || 'property') + '="' + k + '" content="' + attr(v) + '">';
  return m('og:type', 'website') + m('og:site_name', 'こもれびデスク') + m('og:title', title) + m('og:description', desc) + m('og:url', SITE + page) + m('og:locale', 'ja_JP') + m('og:image', SITE + image) + m('og:image:type', type) + m('og:image:width', '1200') + m('og:image:height', '630') + m('og:image:alt', title) +
    m('twitter:card', 'summary_large_image', 'name') + m('twitter:title', title, 'name') + m('twitter:description', desc, 'name') + m('twitter:image', SITE + image, 'name');
}
// 版ごとの紹介文（検索とSNSに出る）。紹介ページの短い説明と同じものを使う
const { INFO, LIST } = require('./landing.cjs');
const describe = id => INFO[id][0] + '向け。' + INFO[id][1].split('。')[0] + '。登録なし・広告なしの無料の記録ツールで、記録は端末のブラウザの中だけに保存します。';
if (SITE) appFiles('desk', '', 'こもれび', 'こもれび');
const sizes = [];
for (const [id, ed] of Object.entries(editions)) {
  const store = read('src/core/store.js')
    .replace("var DEV = root.KD_EDITIONS && EDITION === 'dev' ? root.KD_EDITIONS : null;", 'var DEV = root.KD_EDITIONS;')
    .replace("if (DEV) { var q = /[?&]edition=([a-z]{2,20})/.exec(root.location.search); EDITION = q && DEV[q[1]] ? q[1] : 'full'; }", "if (DEV && !DEV[EDITION]) throw new Error('Unknown edition');");
  const scripts = [
    `this.KD_EDITIONS=${JSON.stringify({ [id]: { ...ed, net: false } })};`,
    read('src/core/calc.js'), read('src/core/icons.js'), read('src/core/wrap.js'), store, read('src/core/ui.js'), read('src/core/vat.js'), read('src/core/samples.js'), read('src/core/legal.js'), read('src/core/visuals.js')
  ];
  if (ed.mods.some(m => RECORD_MODS.includes(m))) scripts.push(read('src/core/records.js'));
  scripts.push(read('src/core/quicknotes.js'));
  scripts.push(read('src/core/reports.js'));
  for (const mod of ed.mods) scripts.push(read('src/mod/' + mod + '.js'));
  scripts.push(
    `this.KD.legal.push({id:'license',title:'利用許諾条件（全文）',body:[${JSON.stringify(read('LICENSE'))}]});`,
    read('src/core/app.js'), read('src/core/calendar.js'), read('src/core/consent.js'),
    'this.KD_ASSIST_ROLES=' + JSON.stringify(roleSettings()) + ';',
    read('src/core/assist.js'), read('src/core/care.js'), read('src/core/workflow.js'), read('src/core/review.js'), read('src/core/pickup.js'), read('src/core/bankcsv.js'), read('src/core/power.js'), read('src/core/fleet.js'), read('src/core/guide.js')
  );
  scripts.forEach((s, i) => { scripts[i] = s.replaceAll('{{VERSION}}', VERSION); });
  const hashes = scripts.map(s => "'sha256-" + crypto.createHash('sha256').update(s).digest('base64') + "'");
  const connect = source ? source.url : "'none'";
  const csp = "default-src 'none'; script-src " + hashes.join(' ') + "; style-src 'unsafe-inline'; img-src data: blob:" + (SITE ? ' ' + SITE + 'apps/' : '') + "; font-src 'none'; connect-src " + connect +
    "; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'; worker-src 'none'; manifest-src " + (SITE ? SITE + 'apps/' : "'none'") + "; require-trusted-types-for 'script'; trusted-types 'none'";
  const html = read('src/index.template.html')
    .replace('{{DESC}}', attr('こもれびデスクの' + ed.label + '。' + describe(id)))
    .replace('{{APP}}', SITE ? '<link rel="canonical" href="' + SITE + 'komorebi-' + id + '.html"><meta name="komorebi-app" content="' + id + '"><link rel="apple-touch-icon" href="apps/' + id + '-full.png">' + shareTags('こもれびデスク｜' + ed.label, describe(id), 'komorebi-' + id + '.html', 'apps/' + id + '-share.jpg', 'image/jpeg') : '')
    .replaceAll('{{SHORT}}', APP_NAMES[id])
    .replace('{{CSP}}', csp)
    .replaceAll('{{EDITION}}', id).replaceAll('{{LABEL}}', ed.label).replaceAll('{{VERSION}}', VERSION)
    .replace('{{UPDATE_URL}}', source ? source.url : '')
    .replace('{{CSS}}', () => read('src/css/app.css'))
    .replace('{{SCRIPTS}}', () => scripts.map(s => '<script>' + s + '</script>').join('\n'));
  const filename = 'komorebi-' + id + '.html';
  if (SITE) appFiles(id, filename, 'こもれび ' + APP_NAMES[id], APP_NAMES[id]);
  fs.writeFileSync(path.join(out, filename), html);
  sizes.push({ id, label: ed.label, file: filename, bytes: Buffer.byteLength(html), sha256: crypto.createHash('sha256').update(html).digest('hex'), modules: ed.mods });
}
fs.writeFileSync(path.join(out, 'editions-list.json'), JSON.stringify(sizes, null, 2));
fs.writeFileSync(path.join(out, 'SHA256SUMS.txt'), sizes.map(x => x.sha256 + '  ' + x.file).join('\n') + '\n');
fs.writeFileSync(path.join(out, 'start-here.html'), require('../src/core/wrap.js').html(read('src/start-here.html').replace('<!--APP-->', '<meta name="description" content="こもれびデスクのはじめ方、バックアップ、福祉施設や会社で使うときの確認をまとめた導入ガイドです。"><link rel="icon" type="image/png" sizes="180x180" href="icon-180.png">' + (SITE ? '<link rel="canonical" href="' + SITE + 'start-here.html"><link rel="apple-touch-icon" href="icon-180.png"><meta name="apple-mobile-web-app-title" content="こもれび">' + shareTags('こもれびデスク 導入ガイド', 'はじめ方、バックアップ、福祉施設や会社で使うときの確認をまとめています。', 'start-here.html', 'ogp.png', 'image/png') : ''))));
writeRates();
fs.writeFileSync(path.join(out, 'DRIVE_START_KIT.zip'), require('./zip.cjs').zipDir(path.join(root, 'DRIVE_START_KIT'), 'DRIVE_START_KIT'));
require('./landing.cjs')(out, sizes, { version: VERSION, updateUrl: source ? source.url : '', site: SITE });
// 利用条件と手引きは、GitHubが無くても読めるように、同じ場所に置く
for (const [from, to] of [['LICENSE', 'LICENSE.txt'], ['SAFE_USE_GUIDE.md', 'SAFE_USE_GUIDE.txt']]) fs.writeFileSync(path.join(out, to), read(from));
// 公開サイトだけ：場所を間違えたときのページ。どの深さのURLからでも開けるよう、リンクは公開先から書く
if (SITE) fs.writeFileSync(path.join(out, '404.html'), `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>ページが見つかりません｜こもれびデスク</title><style>:root{color-scheme:light dark}body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:'Yu Gothic UI','Hiragino Sans','Meiryo',sans-serif;line-height:1.8;background:#0b2216;color:#f3f8ee}main{max-width:34em;padding:24px}h1{font-size:1.35rem;margin:0 0 10px}a{color:#a6dcb3}li{margin:4px 0}</style></head><body><main><h1>ページが見つかりません</h1><p>場所が変わったか、アドレスが少し違うようです。端末に保存した記録は、このページとは関係なく残っています。</p><ul><li><a href="${attr(SITE)}">紹介ページ（版を選ぶ）</a></li><li><a href="${attr(SITE)}start-here.html">導入ガイド（困ったとき）</a></li></ul><h2 style="font-size:1rem">12の版</h2><ul>${LIST.map(id => sizes.find(x => x.id === id)).map(x => '<li><a href="' + attr(SITE + x.file) + '">' + attr(x.label) + '</a></li>').join('')}</ul></main></body></html>\n`);
// 公開サイトだけ：検索サイトに、紹介ページ・導入ガイド・12の版の場所を知らせる
if (SITE) fs.writeFileSync(path.join(out, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ['', 'start-here.html', ...sizes.map(x => x.file)].map(p => '<url><loc>' + attr(SITE + p) + '</loc></url>').join('\n') + '\n</urlset>\n');
// 部品表（SBOM）：何で作られているかを、だれでも確かめられるように置く
fs.writeFileSync(path.join(out, 'sbom.json'), JSON.stringify(require('./sbom.cjs').make(root), null, 2) + '\n');
// 公開サイトだけ：どの版から、いつ作ったか。見回り（tools/patrol.cjs）が、main から作り直して見比べる
if (SITE) fs.writeFileSync(path.join(out, 'site-info.json'), JSON.stringify({ format: 'komorebi-site-info-v1', version: VERSION, commit: /^[0-9a-f]{40}$/.test(process.env.GITHUB_SHA || '') ? process.env.GITHUB_SHA : '', builtAt: new Date().toISOString() }, null, 2) + '\n');
console.log(JSON.stringify({ version: VERSION, update: source ? source.url : 'off', editions: sizes.map(x => ({ id: x.id, kb: Math.round(x.bytes / 1024) })) }));
