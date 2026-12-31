/*
 * 公開中のサイトの見回り（1日1回。patrol.yml）。読むだけで、どこにも書き込まない。開くのは自分のサイトだけ
 *   1. 公開中のサイトが、main に入っている版から作られたものか
 *   2. その版をもう一度組み立て、公開中のファイルと1つずつ同じか（書き換えられていないか）
 *   3. 毎週の公開が続いているか（9日より古ければ知らせる）
 */
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const DAY = 86400000, root = path.resolve(__dirname, '..');
function siteOf(env) {
  if (env.KOMOREBI_SITE_URL) return env.KOMOREBI_SITE_URL; const m = /^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/.exec(env.GITHUB_REPOSITORY || '');
  return m ? 'https://' + m[1].toLowerCase() + '.github.io/' + m[2] + '/' : '';
}
function readInfo(buf, now) {
  let o; try { o = JSON.parse(buf.toString('utf8')); } catch (e) { return { error: '公開の記録（site-info.json）を読めません。publish-site を1回動かしてください' }; }
  const t = Date.parse(o && o.builtAt); if (!o || o.format !== 'komorebi-site-info-v1' || !/^[0-9a-f]{40}$/.test(o.commit) || !(t <= now + 3600000)) return { error: '公開の記録（site-info.json）の形が違います' };
  return { commit: o.commit, builtAt: t, day: new Date(t + 9 * 3600000).toISOString().slice(0, 10), old: Math.floor((now - t) / DAY) };
}
function list(dir, sub = '') { return fs.readdirSync(path.join(dir, sub), { withFileTypes: true }).flatMap(e => e.isDirectory() ? list(dir, sub + e.name + '/') : [sub + e.name]).sort(); }
async function compare(dir, get) {
  const diff = [], miss = []; let n = 0;
  for (const f of list(dir)) { if (f === 'site-info.json') continue; n++; const live = await get(f).catch(() => null); if (!live) miss.push(f); else if (Buffer.compare(live, fs.readFileSync(path.join(dir, f)))) diff.push(f); }
  return { n, diff, miss };
}
async function run({ get, git, build, now }) {
  const buf = await get('site-info.json').catch(() => null); if (!buf) return ['公開の記録（site-info.json）がありません。publish-site を1回動かしてください'];
  const info = readInfo(buf, now); if (info.error) return [info.error];
  const bad = []; if (info.old > 9) bad.push('最後の公開から' + info.old + '日たっています（ふだんは毎週）。Actions の publish-site と keepalive を見てください');
  if (!git(info.commit)) return bad.concat('公開中のサイトが、main に無い版から作られています');
  const r = await compare(await build(info, await get('ai-prices.json').catch(() => null)), get), few = l => l.slice(0, 10).join('、') + (l.length > 10 ? ' ほか' + (l.length - 10) + '件' : '');
  if (r.diff.length) bad.push('main から作ったものと中身が違うファイル ' + r.diff.length + '件：' + few(r.diff)); if (r.miss.length) bad.push('読めなかったファイル ' + r.miss.length + '件：' + few(r.miss));
  if (!bad.length) console.log('PASS 公開中の ' + r.n + ' ファイルが、main から作ったものと同じ（最後の公開から' + info.old + '日）'); return bad;
}
module.exports = { siteOf, readInfo, compare, run };
if (require.main === module) (async () => {
  const site = siteOf(process.env); if (!/^https:\/\/[a-z0-9.-]+\/(?:[A-Za-z0-9._-]+\/)*$/.test(site)) throw new Error('公開先が分かりません（KOMOREBI_SITE_URL）');
  const get = async f => { const r = await fetch(site + f.split('/').map(encodeURIComponent).join('/'), { redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error(String(r.status)); const b = Buffer.from(await r.arrayBuffer()); if (b.length > 12e6) throw new Error('大きすぎる'); return b; };
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'komorebi-patrol-')); let made = 0;
  const git = c => { try { execFileSync('git', ['merge-base', '--is-ancestor', c, 'HEAD'], { cwd: root, stdio: 'ignore' }); return true; } catch (e) { return false; } };
  const build = (info, prices) => { const dir = path.join(tmp, 'src' + (++made)), p = path.join(tmp, 'p' + made + '.json'); execFileSync('git', ['worktree', 'add', '--detach', dir, info.commit], { cwd: root, stdio: 'ignore' }); if (prices) fs.writeFileSync(p, prices);
    execFileSync(process.execPath, ['tools/build.cjs'], { cwd: dir, stdio: 'ignore', env: { PATH: process.env.PATH, KOMOREBI_SITE_URL: process.env.KOMOREBI_SITE_URL || '', GITHUB_REPOSITORY: process.env.GITHUB_REPOSITORY || '', GITHUB_SHA: info.commit, KOMOREBI_BUILD_DAY: info.day, KOMOREBI_AI_PRICES: prices ? p : '' } }); return path.join(dir, 'dist'); };
  const once = () => run({ get, git, build, now: Date.now() }); let bad = await once();
  // 公開の途中や一時的な不調で知らせないように、10分おいてもう一度確かめる
  if (bad.length) { console.log('1回目：' + bad.join('／') + '（10分おいて、もう一度確かめます）'); await new Promise(r => setTimeout(r, 600000)); bad = await once(); }
  bad.forEach(b => console.log('::error title=公開サイトの見回り::' + b)); process.exitCode = bad.length ? 1 : 0;
})().catch(e => { console.error('見回りができませんでした：' + e.message); process.exitCode = 1; });
