/*
 * 部品表（SBOM。CycloneDX 1.6 の形）を作る。外部のパッケージは使っていないので、載るのは本体と、GitHub の上で使う公式の部品だけ
 *   node tools/sbom.cjs    画面に出す（組み立てのときは dist/sbom.json に入る）
 */
const fs = require('fs'), path = require('path');
function make(root) {
  const info = JSON.parse(fs.readFileSync(path.join(root, 'package-info.json'), 'utf8')), dir = path.join(root, '.github/workflows'), found = new Map();
  for (const f of fs.readdirSync(dir).sort()) for (const m of fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/^\s*(?:- )?uses:\s*([\w.-]+)\/([\w.-]+)((?:\/[\w.-]+)*)@([0-9a-f]{40})(?:\s*#\s*v?([\w.-]+))?/gm)) found.set(m[1] + '/' + m[2] + '@' + m[4], { type: 'application', group: m[1], name: m[2], version: m[5] || m[4], purl: 'pkg:githubactions/' + m[1] + '/' + m[2] + '@' + m[4], scope: 'excluded' });
  return { bomFormat: 'CycloneDX', specVersion: '1.6', version: 1, metadata: { component: { type: 'application', name: 'komorebi-desk', version: info.version, 'bom-ref': 'komorebi-desk' }, properties: [{ name: 'komorebi:runtime-dependencies', value: '0' }] }, components: [...found.keys()].sort().map(k => ({ 'bom-ref': found.get(k).purl, ...found.get(k) })), dependencies: [{ ref: 'komorebi-desk', dependsOn: [] }] };
}
module.exports = { make };
if (require.main === module) console.log(JSON.stringify(make(path.resolve(__dirname, '..')), null, 2));
