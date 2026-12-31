/*
 * 組み立てた12版と紹介ページを、本物のChromeで開いて動くか確かめる（追加の部品はいらない。先に node tools/build.cjs）
 *   node tests/smoke.cjs            GitHub の実行環境や、パソコンに入っている Chrome を探して使う
 *   CHROME_PATH=/場所 node tests/smoke.cjs
 * ・エラーや、CSPで止められた部品がないか ・全部の画面が開くか ・入れた記録が開き直しても残るか ・スマホの幅で横にはみ出さないか
 */
const fs = require('fs'), http = require('http'), os = require('os'), path = require('path'), { spawn } = require('child_process'), { pathToFileURL } = require('url');
const root = path.resolve(__dirname, '..'), dist = path.join(root, 'dist');
const found = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'].find(p => p && fs.existsSync(p));
if (!found) { console.error('Chrome が見つかりません。CHROME_PATH に場所を入れてください'); process.exit(1); }
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'komorebi-smoke-')), rootUser = process.getuid && process.getuid() === 0;
const chrome = spawn(found, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + dir, '--no-first-run', '--disable-background-networking', '--disable-gpu', ...(rootUser ? ['--no-sandbox'] : []), 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
// 紹介ページは、公開サイトと同じように http で開く（ファイルとして開くと、Chromeがアプリ用の設定ファイルを読ませない）。この端末の中だけで、dist の中身だけを返す
const TYPES = { '.html': 'text/html; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif' };
const server = http.createServer((q, r) => { const f = path.join(dist, path.normalize(decodeURIComponent(q.url.split('?')[0]))); if (!f.startsWith(dist + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
const wait = ms => new Promise(r => setTimeout(r, ms));
function finish(code) { server.close(); chrome.once('exit', () => { try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch (e) { /* 片付けの失敗は結果に含めない */ } process.exit(code); }); chrome.kill(); }
(async () => {
  const url = await new Promise((ok, ng) => { let log = ''; chrome.stderr.on('data', d => { log += d; const m = /DevTools listening on (ws:\/\/\S+)/.exec(log); if (m) ok(m[1]); }); chrome.on('exit', () => ng(new Error('Chrome が起動しませんでした\n' + log.slice(-800)))); setTimeout(() => ng(new Error('Chrome の起動が遅すぎます')), 30000); });
  const ws = new WebSocket(url); await new Promise((ok, ng) => { ws.onopen = ok; ws.onerror = () => ng(new Error('Chrome につながりません')); });
  let n = 0, errors = [], loaded = null; const calls = new Map();
  ws.onmessage = e => { const m = JSON.parse(e.data);
    if (m.id) { const c = calls.get(m.id); calls.delete(m.id); if (m.error) c.ng(new Error(m.error.message)); else c.ok(m.result); return; }
    if (m.method === 'Page.loadEventFired' && loaded) loaded();
    if (m.method === 'Runtime.exceptionThrown') errors.push(((m.params.exceptionDetails.exception || {}).description || m.params.exceptionDetails.text).slice(0, 300));
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(m.params.entry.text.slice(0, 300));
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('console: ' + m.params.args.map(a => a.value || a.description || '').join(' ').slice(0, 300)); };
  const send = (method, params, sessionId) => new Promise((ok, ng) => { const id = ++n; calls.set(id, { ok, ng }); ws.send(JSON.stringify({ id, method, params: params || {}, sessionId })); });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' }), { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true }), s = (m, p) => send(m, p, sessionId);
  for (const d of ['Page', 'Runtime', 'Log']) await s(d + '.enable');
  const run = async f => { const r = await s('Runtime.evaluate', { expression: '(' + f + ')()', awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception || {}).description || r.exceptionDetails.text); return r.result.value; };
  await new Promise(ok => server.listen(0, '127.0.0.1', ok)); const site = 'http://127.0.0.1:' + server.address().port + '/';
  const open = async (f, web) => { const done = new Promise((ok, ng) => { loaded = ok; setTimeout(() => ng(new Error('読み込みが終わりません')), 20000); }); await s('Page.navigate', { url: web ? site + f : pathToFileURL(path.join(dist, f)).href }); await done; await wait(150); };
  const size = w => s('Emulation.setDeviceMetricsOverride', { width: w, height: 800, deviceScaleFactor: 1, mobile: w < 700 });
  let bad = 0; const eds = JSON.parse(fs.readFileSync(path.join(dist, 'editions-list.json'), 'utf8'));
  const test = async (name, fn) => { errors = []; try { const note = await fn(); if (errors.length) throw new Error(errors.slice(0, 3).join(' / ')); console.log('PASS ' + name + (note ? ' ' + note : '')); } catch (e) { bad++; console.log('FAIL ' + name + '：' + e.message); } };
  const wide = () => document.documentElement.scrollWidth - innerWidth;
  await test('紹介ページ', async () => { for (const w of [390, 1280]) { await size(w); for (const f of ['index.html', 'start-here.html', ...(fs.existsSync(path.join(dist, '404.html')) ? ['404.html'] : [])]) { await open(f, true); if (await run(wide) > 1) throw new Error(f + ' が幅' + w + 'ではみ出し'); } } });
  for (const e of eds) await test(e.id, async () => {
    await size(390); await open(e.file); await run(() => { const b = [...document.querySelectorAll('dialog .dlg-btns .btn')].find(x => x.textContent.includes('消して始める')); if (!b) throw new Error('最初の窓が出ません'); b.click(); }); await wait(120);
    const ids = await run(() => [...document.querySelectorAll('#nav a')].map(a => a.getAttribute('href').slice(1))); if (ids.length < 5) throw new Error('メニューが少なすぎます');
    for (const id of ids) { await run('() => { location.hash = ' + JSON.stringify(id) + '; }'); await wait(40); const r = await run(() => ({ head: !!document.querySelector('#main h2'), over: document.documentElement.scrollWidth - innerWidth, broken: document.querySelector('#main').textContent.includes('表示できませんでした') })); if (!r.head || r.broken || r.over > 1) throw new Error('画面 ' + id + ' ' + JSON.stringify(r)); }
    await run(async () => { Store.setSetting('ownerName', '確かめ'); await Store.flush(); }); await open(e.file); if (await run(() => Store.settings().ownerName) !== '確かめ') throw new Error('開き直すと記録が残っていません');
    return ids.length + '画面';
  });
  console.log(bad ? bad + '件失敗' : '12版と紹介ページが開けました'); finish(bad ? 1 : 0);
})().catch(e => { console.error(e.message); finish(1); });
