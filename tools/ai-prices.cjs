/*
 * こもれびデスク — AIサービスの料金表（紹介ページに出す参考の表）
 *
 *   node tools/ai-prices.cjs --sync          説明資料（DRIVE_START_KIT/05_料金とリミット.md）の表を src/ai-prices.json に合わせる
 *   node tools/ai-prices.cjs --update 出力先  公式ページの金額が元の表と同じか確かめ、同じなら確認日を新しくして、結果を書き出す（公開のときに GitHub Actions が使う）
 *
 * 守ること
 * ・見に行くのは、この下の READ に書いた公式ページだけ（https・ホスト名は完全一致）。別のホストへの転送は追わない
 * ・読むのは文字だけ。取ってきた中身を実行したり、そのまま表示したりしない。使うのは決まった場所にある数字だけ
 * ・数字は範囲と変わり幅を検査する。1つでもおかしければ、そのサービスは前回の値のまま
 * ・読めなかったときは前回の値を確認日つきで出す。確認日が古くなったら金額を出さず「公式で確認」にする
 * ・公式ページが「無い」（404・410）と続けて答えたサービスは、表から外す
 * ・リポジトリには書き込まない。訪問した人のブラウザは、ここに書いた先へ通信しない
 */
const fs = require('fs'), path = require('path'), https = require('https');
const root = path.resolve(__dirname, '..');
const DAY = 86400000, STALE_DAYS = 120, GONE_DAYS = 14, GONE_COUNT = 3, MAX_BYTES = 4 * 1024 * 1024, TIMEOUT = 15000, MAX_CHANGE = 3;
const LIMITS = { USD: [1, 2000], JPY: [100, 300000] };

// 読み取り方。plan名 → 金額の前後の決まった言い回し（文字数の上限つき）
const near = label => new RegExp('(?:^|\\s)' + label + '\\s[^$]{0,80}\\$(\\d{1,4})(?![\\d.,])');
const READ = {
  claude: { url: 'https://claude.com/pricing', plans: { Pro: /\$(\d{1,4}) if billed monthly/, Max: /\sMax\s[^$]{0,60}\$(\d{1,4})\s+Per month/, Ultra: /\sUltra\s[^$]{0,60}\$(\d{1,4})\s+Per month/ } },
  grok: { url: 'https://grok.com/pricing', plans: { Plus: near('Plus'), Premium: near('Premium'), Super: near('Super'), Ultra: near('Ultra') } },
  chatgpt: { url: 'https://help.openai.com/en/articles/9793128-about-chatgpt-pro-tiers', plans: { 'Pro 100': near('Pro 100'), 'Pro 200': near('Pro 200'), 'Pro 500': near('Pro 500') } },
  perplexity: { url: 'https://www.perplexity.ai/help-center/en/articles/11680686-perplexity-max', plans: { Max: /Max costs \$(\d{1,4}) per month/ } }
  // Google は金額を画面の中で後から描くため、自動では読まない（src/ai-prices.json を手で更新する）
};

const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !isNaN(Date.parse(s));
const days = (a, b) => Math.floor((Date.parse(b) - Date.parse(a)) / DAY);
const inLimit = (cur, n) => Number.isFinite(n) && n >= LIMITS[cur][0] && n <= LIMITS[cur][1];

// 元の表（src/ai-prices.json）は形をきびしく確かめる
function check(data) {
  if (!data || data.format !== 'komorebi-ai-prices-v1' || !Array.isArray(data.services)) throw new Error('AI料金表の形式が違います');
  const ids = new Set();
  for (const s of data.services) {
    if (!/^[a-z]{2,20}$/.test(s.id || '') || ids.has(s.id)) throw new Error('AI料金表：idが正しくありません'); ids.add(s.id);
    if (typeof s.name !== 'string' || s.name.length > 40 || typeof s.limit !== 'string' || s.limit.length > 120) throw new Error('AI料金表：文が長すぎます ' + s.id);
    if (!isDate(s.checkedAt) || !LIMITS[s.currency]) throw new Error('AI料金表：確認日か通貨が正しくありません ' + s.id);
    if (!s.plans.length || s.plans.some(p => typeof p[0] !== 'string' || p[0].length > 20 || !(p[1] === 0 || inLimit(s.currency, p[1])))) throw new Error('AI料金表：金額が正しくありません ' + s.id);
    if (!s.official.length || s.official.some(u => !/^https:\/\/[a-z0-9.-]+\/[A-Za-z0-9/_.-]*$/.test(u))) throw new Error('AI料金表：公式URLが正しくありません ' + s.id);
  }
  return data;
}
function base() { return check(JSON.parse(fs.readFileSync(path.join(root, 'src/ai-prices.json'), 'utf8'))); }

// 前回公開した結果のうち、確かめられる数字と日付だけを引き継ぐ（名前・文・リンクは必ず元の表のものを使う）
function carry(data, prev, today) {
  const old = {}; try { (prev.services || []).forEach(s => { if (s && typeof s.id === 'string') old[s.id] = s; }); } catch (e) { return data; }
  for (const s of data.services) {
    const o = old[s.id]; if (!o) continue;
    if (isDate(o.checkedAt) && o.checkedAt > s.checkedAt && o.checkedAt <= today && o.currency === s.currency && Array.isArray(o.plans)) {
      const found = Object.fromEntries(o.plans.filter(p => Array.isArray(p) && typeof p[0] === 'string').map(p => [p[0], p[1]]));
      // 金額は元の表のものだけを使う。前回と同じ金額のときに限り、新しい確認日を引き継ぐ
      if (s.plans.every(p => p[1] === 0 || found[p[0]] === p[1])) s.checkedAt = o.checkedAt;
    }
    if (o.gone && isDate(o.gone.since) && o.gone.since <= today && Number.isInteger(o.gone.count) && o.gone.count > 0 && o.gone.count < 1000) s.gone = { since: o.gone.since, count: o.gone.count };
  }
  return data;
}
const sane = (a, b) => b <= a * MAX_CHANGE && b >= a / MAX_CHANGE;

// HTML を文字だけにする（取り出した文字は、数字を探すためだけに使う）
function toText(html) {
  return String(html).slice(0, MAX_BYTES).replace(/<(script|style|noscript|svg)\b[\s\S]*?<\/\1\s*>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^<>]{0,5000}>/g, ' ')
    .replace(/&nbsp;|&#160;/g, ' ').replace(/&#36;|&dollar;/g, '$').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
}
// 決まった場所の数字を読む。1つでも読めない・範囲外・変わりすぎなら null
function read(service, text) {
  const rule = READ[service.id]; if (!rule) return null;
  const out = {};
  for (const [name, re] of Object.entries(rule.plans)) {
    const now = service.plans.find(p => p[0] === name), m = re.exec(text);
    if (!now || !m) return null;
    const n = Number(m[1]); if (!inLimit(service.currency, n) || !sane(now[1], n)) return null;
    out[name] = n;
  }
  return out;
}
function get(url, hop) {
  const u = new URL(url), hosts = new Set(Object.values(READ).map(r => new URL(r.url).host));
  if (process.env.GITHUB_REPOSITORY_OWNER) hosts.add(process.env.GITHUB_REPOSITORY_OWNER.toLowerCase() + '.github.io');
  if (u.protocol !== 'https:' || u.port || u.username || !hosts.has(u.host)) return Promise.resolve({ status: 0 });
  return new Promise(done => {
    let size = 0, chunks = [], over = false;
    const end = r => { if (!over) { over = true; clearTimeout(timer); req.destroy(); done(r); } };
    const req = https.get(u, { headers: { 'user-agent': 'komorebi-desk price check', accept: 'text/html,application/json', 'accept-language': 'en-US,en' } }, res => {
      const st = res.statusCode || 0;
      if (st >= 300 && st < 400 && res.headers.location && !hop) { let next; try { next = new URL(res.headers.location, u); if (next.host !== u.host) throw 0; next = next.href; } catch (e) { return end({ status: 0 }); } over = true; clearTimeout(timer); req.destroy(); return get(next, 1).then(done); }
      if (st !== 200) return end({ status: st });
      res.on('data', c => { size += c.length; if (size > MAX_BYTES) return end({ status: 0 }); chunks.push(c); });
      res.on('end', () => end({ status: 200, body: Buffer.concat(chunks).toString('utf8') }));
      res.on('error', () => end({ status: 0 }));
    });
    const timer = setTimeout(() => end({ status: 0 }), TIMEOUT);
    req.on('error', () => end({ status: 0 }));
  });
}
async function update(data, today, fetcher) {
  for (const s of data.services) {
    const rule = READ[s.id]; if (!rule) continue;
    let r; try { r = await fetcher(rule.url); } catch (e) { r = { status: 0 }; }
    if (r.status === 404 || r.status === 410) { s.gone = s.gone ? { since: s.gone.since, count: s.gone.count + 1 } : { since: today, count: 1 }; continue; }
    if (r.status !== 200) continue;
    delete s.gone;
    const found = read(s, toText(r.body)); if (!found) continue;
    // 金額は自動では変えない。違っていたら前回の値と確認日のまま、作業の記録に知らせを出す（人が公式を見て src/ai-prices.json を直す）
    if (s.plans.some(p => p[0] in found && found[p[0]] !== p[1])) { console.log('::warning::' + s.id + ' の金額が変わったかもしれません。公式ページを確認して src/ai-prices.json を直してください'); continue; }
    // 全部のプランを読めたときだけ、確認日を新しくする
    if (s.plans.every(p => p[1] === 0 || p[0] in found)) s.checkedAt = today;
  }
  return data;
}

// 表示用の行。外すサービス・古い金額はここで決める
function rows(data, today) {
  return data.services.filter(s => !(s.gone && s.gone.count >= GONE_COUNT && days(s.gone.since, today) >= GONE_DAYS)).map(s => {
    const old = days(s.checkedAt, today) > STALE_DAYS, money = n => s.currency === 'JPY' ? n.toLocaleString('ja-JP') + '円' : '$' + n;
    return { name: s.name, price: old ? '前回の確認から日がたっています。公式で確認してください' : s.plans.map(p => p[1] === 0 ? p[0] : p[0] + ' ' + money(p[1])).join('／'), limit: s.limit, checkedAt: s.checkedAt, official: s.official };
  });
}
function table(list) {
  return '|サービス|月額の参考|上限の要点|確認日|公式|\n|---|---|---|---|---|\n' + list.map(r => '|' + [r.name, r.price, r.limit, r.checkedAt, r.official.join(' ')].join('|') + '|').join('\n');
}
const MD = path.join(root, 'DRIVE_START_KIT/05_料金とリミット.md'), MARK = /(<!-- 料金表ここから -->\n)[\s\S]*?(\n<!-- 料金表ここまで -->)/;
function markdown(list) { const md = fs.readFileSync(MD, 'utf8'); if (!MARK.test(md)) throw new Error('料金表の目印がありません'); return md.replace(MARK, (all, a, b) => a + table(list) + b); }
// 見回り（tools/patrol.cjs）は、公開した日と同じ日付で組み立て直して見比べる
const todayJST = () => /^\d{4}-\d{2}-\d{2}$/.test(process.env.KOMOREBI_BUILD_DAY || '') ? process.env.KOMOREBI_BUILD_DAY : new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
// 公開のときは確かめ直した結果（環境変数で渡す）、手元では元の表を使う
function load() {
  const file = process.env.KOMOREBI_AI_PRICES; let data = base();
  if (file && fs.existsSync(file)) data = carry(data, JSON.parse(fs.readFileSync(file, 'utf8')), todayJST());
  return { data, rows: rows(data, todayJST()) };
}
module.exports = { READ, base, check, carry, toText, read, update, rows, table, markdown, load, todayJST, get };

if (require.main === module) (async () => {
  if (process.argv[2] === '--sync') { const d = base(); fs.writeFileSync(MD, markdown(rows(d, d.services.map(s => s.checkedAt).sort().pop()))); console.log('料金表をそろえました'); return; }
  if (process.argv[2] !== '--update' || !process.argv[3]) throw new Error('使い方：--sync ／ --update 出力先');
  const today = todayJST(), data = base(), repo = /^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/.exec(process.env.GITHUB_REPOSITORY || '');
  if (repo) { const r = await get('https://' + repo[1].toLowerCase() + '.github.io/' + repo[2] + '/ai-prices.json'); if (r.status === 200) { try { carry(data, JSON.parse(r.body), today); } catch (e) { /* 前回分が読めなければ元の表から */ } } }
  await update(data, today, get);
  fs.writeFileSync(process.argv[3], JSON.stringify(check(data), null, 2) + '\n');
  data.services.forEach(s => console.log(s.id + '：確認日 ' + s.checkedAt + (s.gone ? '（公式ページが見つからない ' + s.gone.count + '回）' : '')));
})().catch(e => { console.error(e.message); process.exit(1); });
