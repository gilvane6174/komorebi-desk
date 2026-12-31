/*
 * 最後の更新から何日たったかを見る（毎週の公開のあとに動く。外への通信も、リポジトリへの書き込みもしない）
 * 自動で続ける仕組み（keepalive.yml）が効かなかったときの保険。45日を過ぎた最初の週だけ失敗にして、GitHubの知らせで気づけるようにする
 */
const { execFileSync } = require('child_process');
function judge(days) {
  if (days === null) return { ok: false, text: '最後の更新の日付を確かめられませんでした。リポジトリの画面で、最後のコミットの日付を見てください' };
  if (days < 45) return { ok: true, text: '最後の更新から' + days + '日。問題ありません' };
  if (days < 52) return { ok: false, text: '最後の更新から' + days + '日たちました。60日を過ぎると、GitHubが毎週の公開を止めることがあります。Actions の keepalive が成功しているかを見て、できれば何か1つ更新してください（この知らせは1回だけです）' };
  return { ok: true, text: '最後の更新から' + days + '日。' + (days >= 60 ? '60日を過ぎても動いているので、keepalive が効いています' : 'もう知らせてあります') };
}
function lastDays(now) {
  try { const s = Number(execFileSync('git', ['log', '-1', '--format=%ct'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()); return s > 0 ? Math.floor((now - s * 1000) / 86400000) : null; } catch (e) { return null; }
}
module.exports = { judge };
if (require.main === module) { const r = judge(lastDays(Date.now())); console.log((r.ok ? '' : '::error title=最後の更新から日がたっています::') + r.text); process.exitCode = r.ok ? 0 : 1; }
