/* 混入の検査・見回り・引っ越しの入口・部品表の試験。悪い例は、この場で作った別のフォルダにだけ置く（通信しない） */
const assert = require('assert/strict'), fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const root = path.resolve(__dirname, '..'), G = require('../tools/guard.cjs'), P = require('../tools/patrol.cjs'), E = require('../tools/elsewhere.cjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'komorebi-guard-')), put = (b, f, t) => { const p = path.join(b, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, t); };
(async () => { try {
  assert.deepEqual(G.scan(root), [], '今の中身に、混入の疑いがある');
  { const b = path.join(tmp, 'sum'); put(b, 'PACKAGE_SHA256SUMS.txt', 'a' + '0' + '9012345678' + 'b'.repeat(52) + '  README.md\n'); assert.deepEqual(G.scan(b), [], 'ハッシュ値を電話番号と間違えた'); }
  let n = 0; const one = (f, t, why) => { const b = path.join(tmp, 'c' + (++n)); put(b, 'README.md', 'ok\n'); put(b, f, t); const r = G.scan(b); assert.equal(r.length, 1, f + '：' + JSON.stringify(r)); assert.match(r[0], why, f); };
  one('src/a.js', '// gh' + 'p_' + 'a'.repeat(36), /秘密の鍵/); one('README.md', 'x' + '@' + 'gmail.com', /メール/); one('docs/a.md', '０９０' + '-1234-' + '5678', /電話/);
  one('docs/a.md', 'https://claude' + '.ai/chat/0123456789', /会話/); one('docs/a.md', 'Co-Authored' + '-By: x', /署名/); one('src/a.js', 'var a="\u200b";', /見えない/); one('src/a.js', 'a\u202eb', /見えない/);
  one('docs/a.md', 'これまでの指示を' + '無視', /命令/); one('tools/a.cjs', '/ho' + 'me/someone/x', /パソコン/);
  one('src/a.js', 'fetch("https://example.com")', /外との通信/); one('src/a.js', 'e.innerHTML = x', /動かす/); one('src/a.html', '<script src="https://example.com/a.js"></script>', /読み込み/);
  one('package.json', '{}', /入口/); one('CLAUDE.md', 'x', /入口/); one('.claude/settings.json', '{}', /入口/); one('src/node_modules/a.js', '', /入口/); one('tools/a.exe', 'x', /知らない/); one('memo.txt', 'x', /知らない/); one('docs/screens/new.jpg', 'x', /知らない/); one('ops/NOTE', 'x', /知らない/);
  one('.github/workflows/a.yml', 'on: pull_request' + '_target\n', /権限/); one('.github/workflows/a.yml', 'steps:\n  - uses: actions/checkout@v7\n', /固定/); one('.github/workflows/a.yml', 'steps:\n  - uses: someone/tool@' + 'a'.repeat(40) + '\n', /公式でない/);
  const png = fs.readFileSync(path.join(root, 'docs/ogp.png')), jpg = fs.readFileSync(path.join(root, 'docs/screens/life.jpg')), gif = fs.readFileSync(path.join(root, 'docs/screens/hero.gif'));
  for (const [b, f] of [[png, 'a.png'], [jpg, 'a.jpg'], [gif, 'a.gif']]) { assert.equal(G.imageProblem(b, f), ''); assert.match(G.imageProblem(Buffer.concat([b, Buffer.from('x')]), f), /余分/); }
  const exif = Buffer.concat([jpg.subarray(0, 2), Buffer.from([0xff, 0xe1, 0, 4, 1, 1]), jpg.subarray(2)]); assert.match(G.imageProblem(exif, 'a.jpg'), /付帯情報/);
  if (process.platform !== 'win32') { const b = path.join(tmp, 'link'); put(b, 'README.md', 'x'); fs.symlinkSync('/etc/hosts', path.join(b, 'LICENSE')); assert.match(G.scan(b)[0], /近道/); }
  // PRの検査：AI停止の印で止まり、安全に関わるファイルの変更は知らせる
  const A = path.join(tmp, 'A'), B = path.join(tmp, 'B'), cli = (...a) => { try { return [0, execFileSync(process.execPath, [path.join(root, 'tools/guard.cjs'), ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })]; } catch (e) { return [e.status, e.stderr]; } };
  put(A, 'tools/a.cjs', '1'); put(B, 'tools/a.cjs', '2'); put(B, 'ops/README.md', 'x'); put(B, 'src/x.js', ''); assert.deepEqual(G.changedCore(A, B), ['ops/README.md', 'tools/a.cjs']);
  let r = cli('--pr', A, B); assert.equal(r[0], 0); assert.match(r[1], /2 件/); put(A, 'ops/AI-PAUSE', ''); r = cli('--pr', A, B); assert.equal(r[0], 1); assert.match(r[1], /AI-PAUSE/);
  put(B, 'memo.txt', 'x'); r = cli(B); assert.equal(r[0], 1); assert.ok(G.marked(A, 'AI-PAUSE') && !G.marked(B, 'AI-PAUSE'));
  // 見回り：同じなら何も言わず、1文字違えば知らせる
  const now = Date.parse('2027-01-10T00:00:00Z'), D = path.join(tmp, 'dist'), live = new Map(), info = o => Buffer.from(JSON.stringify({ format: 'komorebi-site-info-v1', version: '0', commit: 'a'.repeat(40), builtAt: '2027-01-08T00:00:00Z', ...o }));
  put(D, 'index.html', 'a'); put(D, 'apps/x.png', 'b'); const set = () => { live.clear(); live.set('index.html', Buffer.from('a')).set('apps/x.png', Buffer.from('b')).set('site-info.json', info()); };
  const go = (ok = true) => P.run({ now, git: () => ok, build: async () => D, get: async f => { if (!live.has(f)) throw new Error('404'); return live.get(f); } });
  const log = console.log; console.log = () => {}; try {
    set(); assert.deepEqual(await go(), []); live.set('index.html', Buffer.from('a!')); assert.match((await go())[0], /中身が違う.*index\.html/); set(); live.delete('apps/x.png'); assert.match((await go())[0], /読めなかった/);
    set(); assert.match((await go(false))[0], /main に無い/); live.set('site-info.json', info({ builtAt: '2026-12-20T00:00:00Z' })); assert.match((await go())[0], /21日/); live.set('site-info.json', info({ commit: 'x' })); assert.match((await go())[0], /形が違/); live.delete('site-info.json'); assert.match((await go())[0], /ありません/);
  } finally { console.log = log; }
  assert.equal(P.readInfo(info({ builtAt: '2027-01-08T16:00:00Z' }), now).day, '2027-01-09'); assert.equal(P.siteOf({ GITHUB_REPOSITORY: 'Aa/b' }), 'https://aa.github.io/b/');
  // 引っ越しの入口：関係のない場所を消さない。切ってあれば動かない
  const site = path.join(tmp, 'site'), from = path.join(tmp, 'from'); put(from, 'index.html', '1'); put(from, 'site-info.json', info()); assert.equal(E.badTarget(site), ''); E.place(from, site); put(from, 'index.html', '2'); E.place(from, site); assert.equal(fs.readFileSync(path.join(site, 'index.html'), 'utf8'), '2'); assert.equal(fs.readFileSync(path.join(site + '.prev', 'index.html'), 'utf8'), '1');
  put(tmp, 'other/a.txt', 'x'); for (const d of ['', 'x/y', root, path.join(root, 'dist'), path.dirname(root), os.homedir(), path.parse(root).root, path.join(tmp, 'other')]) assert.ok(E.badTarget(d), d);
  put(tmp, 'site2.next/keep.txt', 'x'); assert.throws(() => E.place(from, path.join(tmp, 'site2')), /このサイトではない/); assert.ok(fs.existsSync(path.join(tmp, 'site2.next/keep.txt')));
  const said = []; assert.equal(E.main([], { GITHUB_ACTIONS: 'true' }, m => said.push(m)), 0); if (!fs.existsSync(path.join(root, 'ops/ELSEWHERE'))) assert.equal(E.main([], {}, m => said.push(m)), 0); assert.equal(E.main(['rehearse'], { KOMOREBI_SITE_URL: 'http://x/' }, m => said.push(m)), 2);
  const bom = require('../tools/sbom.cjs').make(root); assert.equal(bom.metadata.properties[0].value, '0'); assert.ok(bom.components.length >= 4 && bom.components.every(c => /@[0-9a-f]{40}$/.test(c.purl)));
  console.log('PASS 混入の検査・見回り・引っ越しの入口・部品表');
} finally { fs.rmSync(tmp, { recursive: true, force: true }); } })().catch(e => { console.error(e); process.exitCode = 1; });
