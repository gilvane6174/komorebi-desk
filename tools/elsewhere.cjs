/*
 * GitHub とは別の場所で、確認・検査・組み立て・公開を動かす入口（docs/MOVING.md）。今は切ってある
 *   node tools/elsewhere.cjs rehearse    練習。印が無くても動く。通信せずに、置き場所に置くところまで試す
 *   node tools/elsewhere.cjs             本番。ops/ELSEWHERE があるときだけ動く。週1回呼ぶ
 * 設定（秘密の情報ではない）：KOMOREBI_SITE_URL＝公開先のアドレス、KOMOREBI_PUBLISH_DIR＝置き場所（空のフォルダか、前に置いた場所）
 * 1つでも検査に落ちたら置かない。新しいものを隣に全部書き終えてから入れ替え、前のものを1つだけ残す
 */
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
const root = path.resolve(__dirname, '..');
const ours = d => { try { return JSON.parse(fs.readFileSync(path.join(d, 'site-info.json'), 'utf8')).format === 'komorebi-site-info-v1'; } catch (e) { return false; } };
const inside = (a, b) => a === b || a.startsWith(b.endsWith(path.sep) ? b : b + path.sep);
function badTarget(dir, base = root, home = os.homedir()) {
  if (!dir || !path.isAbsolute(dir)) return '置き場所（KOMOREBI_PUBLISH_DIR）は、先頭からの完全な場所で書いてください';
  const real = p => { try { return fs.realpathSync(p); } catch (e) { return path.resolve(p); } }, t = path.join(real(path.dirname(path.resolve(dir))), path.basename(path.resolve(dir)));
  if (path.dirname(t) === t || inside(real(home), t)) return '置き場所に、いちばん上の場所やホームは使えません';
  if (inside(t, real(base)) || inside(real(base), t)) return '置き場所は、このプログラムの場所と分けてください';
  const s = fs.lstatSync(t, { throwIfNoEntry: false }); if (!s) return '';
  if (!s.isDirectory()) return '置き場所がフォルダではありません'; return fs.readdirSync(t).length && !ours(t) ? '置き場所に、このサイトではないものが入っています。空の場所を使ってください' : '';
}
function place(from, dir) {
  const next = dir + '.next', prev = dir + '.prev', mark = path.join(next, '.komorebi-working');
  if (!ours(from) || !fs.existsSync(path.join(from, 'index.html'))) throw new Error('組み立てたものがそろっていません');
  for (const p of [next, prev]) { const s = fs.lstatSync(p, { throwIfNoEntry: false }); if (s && (!s.isDirectory() || fs.readdirSync(p).length && !ours(p) && !fs.existsSync(path.join(p, '.komorebi-working')))) throw new Error('隣の作業用の場所に、このサイトではないものが入っています'); }
  fs.rmSync(next, { recursive: true, force: true }); fs.mkdirSync(next, { recursive: true }); fs.writeFileSync(mark, ''); fs.cpSync(from, next, { recursive: true }); fs.rmSync(mark);
  if (!fs.existsSync(dir) && fs.existsSync(prev)) fs.renameSync(prev, dir);
  fs.rmSync(prev, { recursive: true, force: true }); const had = fs.existsSync(dir); if (had) fs.renameSync(dir, prev);
  try { fs.renameSync(next, dir); } catch (e) { if (had) fs.renameSync(prev, dir); throw e; }
}
function main(argv, env, log = console.log) {
  const mode = argv[0] || 'publish', rehearse = mode === 'rehearse'; if (!['publish', 'rehearse'].includes(mode)) { log('使い方：node tools/elsewhere.cjs [rehearse]'); return 2; }
  if (env.GITHUB_ACTIONS === 'true') { log('GitHub Actions の上では、何もしません'); return 0; }
  if (!rehearse && !fs.existsSync(path.join(root, 'ops/ELSEWHERE'))) { log('切ってあるので、何もしません（使うときは ops/ELSEWHERE を置く。docs/MOVING.md）'); return 0; }
  if (!/^https:\/\/[a-z0-9.-]+\/(?:[A-Za-z0-9._-]+\/)*$/.test(env.KOMOREBI_SITE_URL || '')) { log('公開先（KOMOREBI_SITE_URL）は、https:// で始まり / で終わる形で書いてください'); return 2; }
  const dir = env.KOMOREBI_PUBLISH_DIR, bad = badTarget(dir); if (bad) { log(bad); return 2; }
  if (rehearse && fs.existsSync(path.join(dir, 'index.html')) && !fs.existsSync(path.join(dir, 'REHEARSAL.txt'))) { log('練習は、公開中の場所には置けません。別の空の場所を書いてください'); return 2; }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'komorebi-')), prices = path.join(tmp, 'ai-prices.json'), pass = {};
  // 子のプログラムへ渡す設定は、ここに書いた名前だけ（ほかの環境変数・秘密の値は渡さない）
  for (const k of ['PATH', 'Path', 'SystemRoot', 'TEMP', 'TMP', 'TMPDIR', 'HOME', 'USERPROFILE', 'KOMOREBI_SITE_URL']) if (env[k] !== undefined) pass[k] = env[k];
  const git = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }), sha = /^[0-9a-f]{40}\s*$/.test(git.stdout || '') ? git.stdout.trim() : '';
  const step = (f, args = [], more = {}) => { const r = spawnSync(process.execPath, [path.join(root, f), ...args], { cwd: root, stdio: 'inherit', env: { ...pass, ...more } }); return r.status === 0 && !r.error; };
  try {
    for (const [f, a] of [['tools/guard.cjs', ['--publish']], ['tests/calc.cjs'], ['tests/ai-prices.cjs'], ['tests/logic.cjs'], ['tests/review302.cjs'], ['tests/workflows.cjs'], ['tests/guard.cjs']]) if (!step(f, a)) { log('検査に落ちたので、置きません：' + f); return 1; }
    if (!rehearse) step('tools/ai-prices.cjs', ['--update', prices]); // 料金の確認は、失敗しても公開を続ける（GitHub の上と同じ）
    fs.rmSync(path.join(root, 'dist'), { recursive: true, force: true });
    if (!step('tools/build.cjs', [], { KOMOREBI_AI_PRICES: prices, GITHUB_SHA: sha }) || !step('tools/check.cjs')) { log('組み立てか検査に落ちたので、置きません'); return 1; }
    if (rehearse) fs.writeFileSync(path.join(root, 'dist/REHEARSAL.txt'), '練習で置いたもの。公開には使わない\n');
    place(path.join(root, 'dist'), path.resolve(dir)); log((rehearse ? '練習：できました（' : '公開する場所へ置きました（') + dir + '）'); return 0;
  } catch (e) { log(e.message); return 1; } finally { fs.rmSync(tmp, { recursive: true, force: true }); if (rehearse) fs.rmSync(path.join(root, 'dist/REHEARSAL.txt'), { force: true }); }
}
module.exports = { badTarget, place, main };
if (require.main === module) process.exitCode = main(process.argv.slice(2), process.env);
