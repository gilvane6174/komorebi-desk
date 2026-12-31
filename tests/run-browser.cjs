/*
 * ブラウザのテストをまとめて動かす（Playwright のある環境だけ。先に node tools/build.cjs）
 *   node tests/run-browser.cjs           全部
 *   node tests/run-browser.cjs ui care   名前を指定
 */
const fs = require('fs'), path = require('path'), root = path.resolve(__dirname, '..');
const names = process.argv.length > 2 ? process.argv.slice(2) : ['ui', 'browser', 'care', 'assurance', 'durability', 'review27', 'review28', 'review29', 'review303', 'review304', 'review305', 'audiences', 'fleet', 'handoff', 'visual', 'workflow'];
(async () => {
  const { chromium } = require('playwright'), made = !fs.existsSync(path.join(root, 'review'));
  fs.mkdirSync(path.join(root, 'review'), { recursive: true });
  let ok = 0, bad = 0;
  for (const name of names) {
    const browser = await chromium.launch();
    try {
      const list = await require(path.join(__dirname, path.basename(name) + '.cjs'))(browser, root);
      if (!Array.isArray(list) || !list.length) throw new Error('結果がありません');
      const failed = list.filter(x => !x.pass); ok += list.length - failed.length; bad += failed.length;
      console.log((failed.length ? 'FAIL ' : 'PASS ') + name + ' ' + (list.length - failed.length) + '/' + list.length);
      failed.forEach(x => console.log('  ' + x.name + '：' + x.error));
    } catch (e) { bad++; console.log('FAIL ' + name + '：' + e.message); }
    await browser.close();
  }
  if (made) fs.rmSync(path.join(root, 'review'), { recursive: true, force: true });
  console.log('合計 ' + ok + '件通過・' + bad + '件失敗'); if (bad) process.exitCode = 1;
})();
