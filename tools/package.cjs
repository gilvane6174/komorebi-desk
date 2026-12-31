/* Reproducible release ZIPs using Node built-ins only. Run build.cjs first. */
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const {zip}=require('./zip.cjs'),root=path.resolve(__dirname,'..');
const version=JSON.parse(fs.readFileSync(path.join(root,'package-info.json'),'utf8')).version;
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const docs=['README.md','SAFE_USE_GUIDE.md','DATA_FORMAT.md','SECURITY.md','LICENSE'];
function walk(folder){const base=path.join(root,folder),out=[];for(const item of fs.readdirSync(base,{withFileTypes:true})){const name=folder+'/'+item.name;if(item.isDirectory())out.push(...walk(name));else if(item.isFile())out.push(name);}return out.sort();}
const manifest=JSON.parse(fs.readFileSync(path.join(root,'dist/editions-list.json'),'utf8'));
if(manifest.length!==Object.keys(JSON.parse(fs.readFileSync(path.join(root,'editions.json'),'utf8'))).length)throw Error('Edition manifest does not match');
for(const entry of manifest){const html=fs.readFileSync(path.join(root,'dist',entry.file));if(hash(html)!==entry.sha256)throw Error('Stale HTML hash: '+entry.file);if(!html.toString('utf8').includes('v'+version))throw Error('Stale edition version');}
// 紹介の画像と説明資料は、ここに書いた名前だけを入れる（足すときは、写っている中身を目で確かめてから書き足す）
const SCREENS=['freelance.jpg','hero.gif','life.jpg','user.jpg'];
const DOCS=['app-icons.json', 'ogp.png', 'scenarios.json', '制度管理の注意事項.md', 'SECURITY-DESIGN.md', 'OPERATIONS.md', 'MOVING.md'].concat(SCREENS.map(n=>'screens/'+n)).map(n=>'docs/'+n);
for(const n of walk('docs'))if(!DOCS.includes(n))throw Error('Unexpected file in docs: '+n);
// 単体利用ZIPは許可リストで組み立てる（distに私的ファイルが置かれていても入れない。想定外のファイルがあれば中止）
const SINGLE_ALLOW=new Set(['index.html','start-here.html','rates.json','editions-list.json','SHA256SUMS.txt','AI_PRICING.md','ai-prices.json','sbom.json','DRIVE_START_KIT.zip','ogp.png','icon-180.png','LICENSE.txt','SAFE_USE_GUIDE.txt',...manifest.map(e=>e.file),...SCREENS.map(n=>'screens/'+n),...JSON.parse(fs.readFileSync(path.join(root,'docs/scenarios.json'),'utf8')).scenarios.flatMap((s,i)=>s.frames.map((f,k)=>'screens/scene-'+(i+1)+'-'+(k+1)+'.jpg'))]);
const distFiles=walk('dist').map(p=>p.slice(5));
const unexpected=distFiles.filter(n=>!SINGLE_ALLOW.has(n));
if(unexpected.length)throw Error('Unexpected file(s) in dist (not packaged; remove them and rebuild): '+unexpected.join(', '));
const single=distFiles.filter(n=>SINGLE_ALLOW.has(n)).map(n=>({name:n,data:fs.readFileSync(path.join(root,'dist',n))}));
single.push(...docs.map(p=>({name:p,data:fs.readFileSync(path.join(root,p))})));
const repoPaths=['src','tests','.github','DRIVE_START_KIT','docs','ops'].flatMap(walk).concat([
  'tools/build.cjs','tools/check.cjs','tools/landing.cjs','tools/zip.cjs','tools/ai-prices.cjs','tools/last-update.cjs','tools/guard.cjs','tools/patrol.cjs','tools/elsewhere.cjs','tools/sbom.cjs','AGENTS.md','tools/screens.py','tools/icons.py','tools/particles.js','tools/package.cjs',
  '.gitignore','editions.json','package-info.json',...docs
]);
const repo=repoPaths.map(p=>({name:p,data:fs.readFileSync(path.join(root,p))}));
// 公開物の検査：ツールが書き出す私的ファイル名、記録データの形をしたファイル、既知の私的パターンが入っていたら止める（.gitignoreだけに頼らない）
const PRIVATE_NAME=/(^|\/)(komorebi-[^/]*\.(json|csv|txt|png|zip)|[^/]*_保管\.json|AI確認用_[^/]*\.json|確定申告まとめ_[^/]*\.csv|医療費の明細_[^/]*\.csv|fleet\.json|role-[^/]*\.md|00_OWNER\.md|00_START_HERE\.md|[^/]*\.csv|\.env[^/]*)$/i;
function scanPublic(entries,kind){for(const f of entries){
  if(PRIVATE_NAME.test(f.name))throw Error(kind+': private-looking file: '+f.name);
  if(/\.(json|txt|csv|md)$/i.test(f.name)){const t=f.data.toString('utf8');
    if(/"collections"\s*:/.test(t)&&/"settings"\s*:/.test(t)&&!/^tests\//.test(f.name))throw Error(kind+': saved-record shaped data: '+f.name);
    if(/komorebi-(enc|locked)-v1"[^]{0,200}"data"\s*:/.test(t))throw Error(kind+': encrypted backup: '+f.name);
  }
  // 鍵・トークン・メールアドレス・パソコン内の場所は、プログラムや設定も含めて全部の文字ファイルで調べる
  if(/\.(json|txt|csv|md|js|cjs|html|css|yml|yaml|py)$|(^|\/)(LICENSE|\.gitignore)$/i.test(f.name)){const t=f.data.toString('utf8');
    if(/-----BEGIN [A-Z ]*PRIVATE KEY-----|\bgh[pousr]_[A-Za-z0-9]{20,}|\bgithub_pat_[A-Za-z0-9_]{20,}|\bsk-[A-Za-z0-9_-]{20,}|AIza[0-9A-Za-z_-]{30,}|\bAKIA[0-9A-Z]{16}|xox[abpr]-[0-9A-Za-z-]{10,}/.test(t))throw Error(kind+': secret-like text: '+f.name);
    if(/(?<![\/A-Za-z0-9._%+-])[A-Za-z0-9._%+-]+@(?!example\.)[A-Za-z0-9-]+\.(com|jp|net|org|io)\b/.test(t))throw Error(kind+': mail address: '+f.name);
    if(/[A-Z]:\\Users\\[^\\\s%<]+|\/(?:Users|home)\/[a-z][^\s/'"<]+\//.test(t))throw Error(kind+': local path: '+f.name);}
}}
scanPublic(single,'single');scanPublic(repo,'github');


// GitHubの画面から一度に上げられるのは100ファイルまで。超えるときは、変わったファイルだけを上げる
if(repo.length+1>100)console.warn('GitHubの画面からは一度に100ファイルまでです（全部で'+(repo.length+1)+'）。変わったファイルだけを上げてください');
const out=path.join(root,'deliverables');fs.mkdirSync(out,{recursive:true});const release=[];
for(const [kind,entries] of [['単体利用_12版一式',single],['GitHubアップロード用',repo]]){
  entries.sort((a,b)=>a.name.localeCompare(b.name,'en'));
  if(new Set(entries.map(x=>x.name)).size!==entries.length)throw Error('Duplicate ZIP names');
  if(entries.some(x=>/(^|\/)(?:node_modules|deliverables|\.env|\.git)(\/|$)|(?:backup|test-results).*\.json$/i.test(x.name)))throw Error('Unexpected private/runtime file');
  const sums=entries.map(e=>hash(e.data)+'  '+e.name).join('\n')+'\n';
  entries.push({name:'PACKAGE_SHA256SUMS.txt',data:Buffer.from(sums,'utf8')});
  const data=zip(entries),name='こもれびデスク_v'+version+'_'+kind+'.zip';
  fs.writeFileSync(path.join(out,name),data);release.push({name,bytes:data.length,files:entries.length,sha256:hash(data)});
}
fs.writeFileSync(path.join(out,'RELEASE.json'),JSON.stringify({version,files:release},null,2)+'\n');
console.log(JSON.stringify(release));
