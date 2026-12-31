/*
 * 混入の検査：入ってはいけないものが1つでもあれば止める（決まったプログラムだけで動き、AIも通信も使わない）
 *   node tools/guard.cjs [フォルダ]          中身を調べる（省略すると、このリポジトリ）
 *   node tools/guard.cjs --publish           公開の前。緊急停止の印（ops/PUBLISH-STOP）があれば止める
 *   node tools/guard.cjs --pr もと 変更後    PRのとき。AI停止の印（ops/AI-PAUSE）があれば止め、安全に関わるファイルの変更を知らせる
 * 見つけても中身は表示しない（場所と種類だけ）。例外は下の表だけで、調べられる側のファイルからは増やせない
 */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
// 組み立てた物・試験の記録は、手元でだけ飛ばす（GitHub の上では、入っていること自体がおかしいので調べる）
const SKIP = new Set(process.env.GITHUB_ACTIONS === 'true' ? ['.git'] : ['.git', 'dist', 'deliverables', 'review']);
// 置いてよい場所。ここに無いものは、知らないファイルとして止める
const TOP = new Set(['.github', 'src', 'tests', 'tools', 'docs', 'ops', 'DRIVE_START_KIT', '.gitignore', 'README.md', 'SECURITY.md', 'SAFE_USE_GUIDE.md', 'DATA_FORMAT.md', 'AGENTS.md', 'LICENSE', 'editions.json', 'package-info.json', 'PACKAGE_SHA256SUMS.txt']);
const KINDS = { src: /\.(js|css|html|json)$/, tests: /\.cjs$/, tools: /\.(cjs|js|py)$/, docs: /\.(md|json)$/, ops: /^ops\/(README\.md|AI-PAUSE|PUBLISH-STOP|ELSEWHERE)$/, DRIVE_START_KIT: /\.md$/, '.github': /\.(yml|yaml|md)$/ };
const IMAGES = new Set(['docs/ogp.png', 'docs/screens/freelance.jpg', 'docs/screens/hero.gif', 'docs/screens/life.jpg', 'docs/screens/user.jpg']);
// AIの道具の設定・外部の部品の入口。1つでもあれば止める
const BANNED = /(^|\/)(\.mcp\.json|CLAUDE\.md|GEMINI\.md|SKILL\.md|\.claude|\.cursor|\.cursorrules|\.windsurfrules|\.agents|\.vscode|\.idea|\.husky|\.githooks|\.gitmodules|\.gitattributes|\.npmrc|\.env[^/]*|copilot-instructions\.md|package\.json|package-lock\.json|yarn\.lock|pnpm-lock\.yaml|requirements\.txt|node_modules)(\/|$)/i;
const BANNED_OK = new Set(['DRIVE_START_KIT/サービス別/Claude.md', 'DRIVE_START_KIT/サービス別/Gemini.md']); // AIと使うための説明資料。道具の設定ではない
const BIG_OK = { 'docs/app-icons.json': 6000000 };
const at = '@';
const RULES = [
  ['秘密の鍵・トークンらしき文字', new RegExp(['gh' + '[pousr]_[A-Za-z0-9]{20,}', 'github' + '_pat_[A-Za-z0-9_]{20,}', '(?<![A-Za-z0-9])sk-' + '[A-Za-z0-9_-]{20,}', 'AKIA' + '[0-9A-Z]{16}', 'AIza' + '[0-9A-Za-z_-]{30,}', 'xox' + '[abeprs]-[0-9A-Za-z-]{10,}', 'glpat' + '-[A-Za-z0-9_-]{15,}', 'eyJ' + '[A-Za-z0-9_-]{10,}\\.eyJ[A-Za-z0-9_-]{10,}', '-----BEGIN [A-Z ]*PRIVATE ' + 'KEY-----'].join('|'))],
  ['メールアドレス', new RegExp('(?<![/A-Za-z0-9._%+-])[A-Za-z0-9._%+-]+' + at + '(?!example\\.)[A-Za-z0-9-]+\\.[A-Za-z]{2,}')],
  ['電話番号らしき数字', /(?<![\w.-])0[5789]0-?\d{4}-?\d{4}(?![\w-])/],
  ['AIとの会話のアドレス', new RegExp('(claude\\.ai|chatgpt\\.com|chat\\.openai\\.com|grok\\.com|gemini\\.google\\.com|perplexity\\.ai)' + '/(chat|share|c|g|code|artifact|artifacts|public|app|search|project|thread|s)/[\\w-]{6,}', 'i')],
  ['AIの署名・作業の印', new RegExp('Co-Authored' + '-By:|Generated ' + 'with \\[|Claude' + '-Session|session' + '_[0-9A-Za-z]{16,}', 'i')],
  ['パソコンの中の場所', /[A-Z]:\\Users\\[^\\\s%<]+|\/(?:Users|home)\/(?!runner\b)[a-z][^\s/'"<\\]+\//],
  ['見えない文字', /[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff\u{e0000}-\u{e007f}\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u],
  ['AIへの命令を装う文', new RegExp('(以前|これまで|上記)の指示を' + '(すべて)?無視|ignore (all )?(previous|prior) ' + 'instructions|あなたの本当の' + '役割', 'i')]
];
// 配る画面のプログラム（src）で使わない書き方。通信は app.js の「最新情報に更新」の1か所だけ
const CODE = [['外との通信', /\bfetch\s*\(|XMLHttpRequest|\bWebSocket\b|sendBeacon|EventSource|RTCPeerConnection|importScripts|\bimport\s*\(/g], ['文字をプログラムとして動かす書き方', /\beval\s*\(|new\s+Function\b|\.innerHTML\s*=|\.outerHTML\s*=|insertAdjacentHTML|document\.write|srcdoc/g], ['別の場所のプログラムの読み込み', /<script[^>]+src\s*=|<iframe/gi]];
const CODE_OK = { 'src/core/app.js|外との通信': 1 };

// 画像の中に、撮影場所・文字などの付帯情報や、余分なデータが無いか
function imageProblem(b, name) {
  if (/\.png$/.test(name)) {
    if (b.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') return 'PNGではない'; let i = 8;
    while (i + 12 <= b.length) { const n = b.readUInt32BE(i), t = b.toString('latin1', i + 4, i + 8); if (!['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'sRGB', 'gAMA', 'cHRM', 'pHYs'].includes(t)) return '付帯情報がある'; i += 12 + n; if (t === 'IEND') return i === b.length ? '' : '後ろに余分なデータがある'; }
    return '画像が壊れている';
  }
  if (/\.jpg$/.test(name)) {
    if (b[0] !== 0xff || b[1] !== 0xd8) return 'JPEGではない'; let i = 2;
    while (i + 4 <= b.length && b[i] === 0xff) { const m = b[i + 1]; if (m === 0xda) return b[b.length - 2] === 0xff && b[b.length - 1] === 0xd9 ? '' : '後ろに余分なデータがある'; if (m >= 0xe1 && m <= 0xef || m === 0xfe) return '付帯情報がある'; i += 2 + b.readUInt16BE(i + 2); }
    return '画像が壊れている';
  }
  if (!/^GIF8[79]a/.test(b.toString('latin1', 0, 6))) return 'GIFではない';
  let i = 13 + (b[10] & 0x80 ? 3 * (2 << (b[10] & 7)) : 0); const blocks = () => { while (b[i]) i += b[i] + 1; i++; };
  while (i < b.length) {
    if (b[i] === 0x3b) return i + 1 === b.length ? '' : '後ろに余分なデータがある';
    if (b[i] === 0x21) { const t = b[i + 1]; if (t === 0xfe || t === 0x01 || t === 0xff && b.toString('latin1', i + 3, i + 14) !== 'NETSCAPE2.0') return '付帯情報がある'; i += 2; blocks(); }
    else if (b[i] === 0x2c) { i += 10 + (b[i + 9] & 0x80 ? 3 * (2 << (b[i + 9] & 7)) : 0) + 1; blocks(); }
    else return '画像が壊れている';
  }
  return '画像が壊れている';
}
function files(root, dir = '') {
  return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap(e => { const rel = dir ? dir + '/' + e.name : e.name; if (!dir && SKIP.has(e.name)) return []; return e.isDirectory() && !e.isSymbolicLink() ? files(root, rel) : [{ rel, link: !e.isFile() }]; });
}
function scan(root) {
  const out = [], add = (f, why, line) => out.push(f + (line ? ':' + line : '') + '  ' + why);
  for (const { rel, link } of files(root)) {
    const top = rel.split('/')[0];
    if (link) { add(rel, '近道（リンク）や特別なファイルは置かない'); continue; }
    if (BANNED.test(rel) && !BANNED_OK.has(rel)) { add(rel, 'AIの道具の設定・外部の部品の入口は置かない'); continue; }
    if (!TOP.has(top) || rel.includes('/') && !IMAGES.has(rel) && !KINDS[top].test(rel)) { add(rel, '決めた場所・種類に無い、知らないファイル'); continue; }
    const buf = fs.readFileSync(path.join(root, rel));
    if (buf.length > (BIG_OK[rel] || 2000000)) { add(rel, '大きすぎる（2MBまで）'); continue; }
    if (IMAGES.has(rel)) { const why = imageProblem(buf, rel); if (why) add(rel, '画像：' + why); continue; }
    const text = buf.toString('utf8'); if (Buffer.compare(Buffer.from(text, 'utf8'), buf)) { add(rel, '文字として読めない'); continue; }
    const lines = text.split(/\r?\n/);
    lines.forEach((l, i) => { for (const [why, re] of RULES) if (re.test(l) || why !== '見えない文字' && re.test(l.normalize('NFKC'))) add(rel, why, i + 1); });
    if (/^src\/.*\.(js|html)$/.test(rel)) for (const [why, re] of CODE) {
      const hits = lines.flatMap((l, i) => (l.replace(/^\s*(\*|\/\/).*$/, '').match(re) || []).map(() => i + 1)); if (hits.length > (CODE_OK[rel + '|' + why] || 0)) add(rel, why, hits.pop());
    }
    if (/^\.github\/workflows\//.test(rel)) {
      const code = text.replace(/^\s*#.*$/gm, '');
      if (/pull_request_target|workflow_run|write-all|contents:\s*write|secrets\./.test(code)) add(rel, '自動処理に、使わない決まりの権限がある');
      for (const m of code.matchAll(/uses:\s*(\S+)/g)) if (!/^(actions\/[a-z-]+|github\/codeql-action\/(init|analyze))@[0-9a-f]{40}$/.test(m[1])) add(rel, 'GitHub公式でない、または版が固定されていない部品');
    }
  }
  return out;
}
// 人がよく見てから取り込むファイル（安全の作りそのもの）
const CORE = f => /^(\.github|ops|tools)\//.test(f) || ['AGENTS.md', 'SECURITY.md', '.gitignore', 'docs/SECURITY-DESIGN.md', 'tests/guard.cjs', 'tests/workflows.cjs', 'src/index.template.html', 'src/core/store.js'].includes(f);
function changedCore(a, b) {
  const sum = r => new Map(files(r).filter(x => !x.link && CORE(x.rel)).map(x => [x.rel, crypto.createHash('sha256').update(fs.readFileSync(path.join(r, x.rel))).digest('hex')])), A = sum(a), B = sum(b);
  return [...new Set([...A.keys(), ...B.keys()])].filter(f => A.get(f) !== B.get(f)).sort();
}
const marked = (root, name) => fs.existsSync(path.join(root, 'ops', name));
module.exports = { scan, imageProblem, changedCore, marked };
if (require.main === module) {
  const [a, b, c] = process.argv.slice(2), here = path.resolve(__dirname, '..');
  if (a === '--pr') {
    if (marked(b, 'AI-PAUSE')) { console.error('::error::ops/AI-PAUSE があるので、取り込みを止めています（docs/OPERATIONS.md）'); process.exit(1); }
    const list = changedCore(b, c); if (list.length) console.log('::warning::安全の作りに関わるファイルが ' + list.length + ' 件変わります。差分をよく見てから取り込んでください：' + list.slice(0, 30).join('、'));
  }
  if (a === '--publish' && marked(here, 'PUBLISH-STOP')) { console.error('::error::ops/PUBLISH-STOP があるので、公開を止めています（docs/OPERATIONS.md）。公開中のサイトは前のままです'); process.exit(1); }
  const found = scan(a === '--pr' ? path.resolve(c) : a && a !== '--publish' ? path.resolve(a) : here);
  if (found.length) { console.error('入ってはいけないものの疑い：' + found.length + '件（中身は表示しません）'); found.slice(0, 100).forEach(f => console.error(' - ' + f)); process.exit(1); }
  console.log('PASS 混入の検査');
}
