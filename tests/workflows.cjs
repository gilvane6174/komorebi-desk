/* GitHub Actions の約束の試験：権限、部品の固定、自動で続ける仕組み（keepalive.yml）の中身、更新から日がたったときの知らせ */
const assert = require('assert/strict'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const dir = path.join(__dirname, '../.github/workflows'), read = f => fs.readFileSync(path.join(dir, f), 'utf8').replace(/\r\n/g, '\n');
const KEEPALIVE = '350f339a3bf78b325e8e3f592789becb24054b291e1c1fd9becd7c59b734d459'; // keepalive.yml を変えるときは、中身を人が確かめてから、ここも新しくする
const files = fs.readdirSync(dir).sort(); assert.deepEqual(files, ['check.yml', 'codeql.yml', 'keepalive.yml', 'pages.yml', 'patrol.yml'], '知らない自動処理がある');
assert.equal(crypto.createHash('sha256').update(read('keepalive.yml')).digest('hex'), KEEPALIVE, 'keepalive.yml の中身が、決めたものと違う');
for (const f of files) {
  const t = read(f), code = t.replace(/^\s*#.*$/gm, '');
  assert.ok(/^permissions:/m.test(code), f + '：権限が書かれていない'); assert.ok(!/write-all|contents:\s*write|pull_request_target|secrets\./.test(code), f + '：使わない決まりの権限がある');
  assert.equal(/actions:\s*write/.test(code), f === 'keepalive.yml', f + '：actions: write を持てるのは keepalive.yml だけ');
  for (const m of code.matchAll(/uses:\s*(\S+)/g)) assert.match(m[1], /^(actions\/[a-z-]+|github\/codeql-action\/(init|analyze))@[0-9a-f]{40}$/, f + '：部品が版で固定されていない');
}
assert.ok(!/uses:/.test(read('keepalive.yml').replace(/^\s*#.*$/gm, '')));
// 定期で動くものは、全部 keepalive の一覧に入っている
const kept = /for f in ([^;]+);/.exec(read('keepalive.yml'))[1].trim().split(/\s+/).sort(); assert.deepEqual(kept, files.filter(f => /^\s*- cron:/m.test(read(f))));
// 公開の前と、変更のたびに、混入の検査を通る。検査が組み立てより先にある
for (const f of ['pages.yml', 'check.yml']) { const t = read(f); assert.ok(t.indexOf('node tools/guard.cjs') > 0 && t.indexOf('node tools/guard.cjs') < t.indexOf('node tools/build.cjs'), f + '：混入の検査が無い'); }
assert.match(read('check.yml'), /node base\/tools\/guard\.cjs --pr base change/); assert.ok(!/node change\//.test(read('check.yml')), 'PRのプログラムを動かしている');
const { judge } = require('../tools/last-update.cjs');
assert.deepEqual([0, 44, 45, 51, 52, 59, 60, 200].map(d => judge(d).ok), [true, true, false, false, true, true, true, true]); assert.equal(judge(null).ok, false); assert.match(judge(70).text, /効いています/);
console.log('PASS 自動処理の権限・部品・続ける仕組み');
