const fs=require('fs'),path=require('path'),vm=require('vm'),crypto=require('crypto'),root=path.resolve(__dirname,'..');let n=0;
for(const dir of ['src/core','src/mod'])for(const f of fs.readdirSync(path.join(root,dir))){if(!f.endsWith('.js'))continue;new vm.Script(fs.readFileSync(path.join(root,dir,f),'utf8'),{filename:f});n++;}
const manifest=JSON.parse(fs.readFileSync(path.join(root,'dist/editions-list.json'),'utf8'));
// 通信先の決まり：build.cjsと同じ条件で「最新情報に更新」の取得先を求め、
// 取得先なし→connect-src 'none'、取得先あり→その https の1か所だけを許す（それ以外は失敗）。
function expectedConnect(){let url=process.env.KOMOREBI_UPDATE_URL||'';const repo=process.env.GITHUB_REPOSITORY||'';if(!url&&process.env.KOMOREBI_SITE_URL)url=process.env.KOMOREBI_SITE_URL+'rates.json';
 if(!url&&/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)){const [o,n]=repo.split('/');url='https://'+o.toLowerCase()+'.github.io/'+n+'/rates.json';}
 if(!url)return "'none'";const u=new URL(url);if(u.protocol!=='https:')throw Error('Update URL must be https');return u.href;}
const CONNECT=expectedConnect();
// 組み立てで入れたプログラムを、始まりと終わりの印で1つずつ取り出す。印の数が合わない・決めた形と違う印があれば止める
function scripts(html,name){const open='<script>',close='</script>',out=[];let i=0;for(;;){const a=html.indexOf(open,i);if(a<0)break;const b=html.indexOf(close,a);if(b<0)throw Error('Script is not closed in '+name);out.push(html.slice(a+open.length,b));i=b+close.length;}
 const low=html.toLowerCase();if(!out.length||low.split('<script').length-1!==out.length||low.split('</script').length-1!==out.length)throw Error('Unexpected script tag in '+name);return out;}
function connectSrc(html){const m=html.match(/connect-src ([^;"]*)/);if(!m)throw Error('Network CSP missing');return m[1].trim();}
for(const f of manifest){let html=fs.readFileSync(path.join(root,'dist',f.file),'utf8');if(connectSrc(html)!==CONNECT)throw Error('Network CSP: expected connect-src '+CONNECT+' in '+f.file);if(crypto.createHash('sha256').update(html).digest('hex')!==f.sha256)throw Error('Hash mismatch');for(const code of scripts(html,f.file)){const hash=crypto.createHash('sha256').update(code).digest('base64');if(!html.includes("'sha256-"+hash+"'"))throw Error('Script hash');}if(/<script[^>]+src=|<img|<iframe|<link[^>]+href=/i.test(html.replace('<link rel="apple-touch-icon" href="apps/'+f.id+'-full.png">','').replace(/<link rel="canonical" href="https:\/\/[a-z0-9.-]+\/[A-Za-z0-9_.\/-]*">/,'')))throw Error('External resource element');}
console.log('PASS syntax '+n+' source files; CSP/hashes/resources '+manifest.length+' editions; connect-src '+CONNECT);
// AI料金の表は形を確かめ、説明資料の表と食い違っていないかを見る
const prices=require('./ai-prices.cjs'),pd=prices.base();if(prices.markdown(prices.rows(pd,pd.services.map(s=>s.checkedAt).sort().pop()))!==fs.readFileSync(path.join(root,'DRIVE_START_KIT/05_料金とリミット.md'),'utf8'))throw Error('AI price table is out of sync: run node tools/ai-prices.cjs --sync');
if(/<script/i.test(fs.readFileSync(path.join(root,'dist/index.html'),'utf8')))throw Error('Landing page must not contain scripts');
// 公開サイト用：全ページに共有用の画像があり、指している画像とアイコンが実際にあるか
if(process.env.GITHUB_REPOSITORY||process.env.KOMOREBI_SITE_URL){for(const name of ['index.html','start-here.html',...manifest.map(f=>f.file)]){const html=fs.readFileSync(path.join(root,'dist',name),'utf8'),og=/property="og:image" content="https:\/\/[^"]*?\/((?:apps\/)?[^"/]+)"/.exec(html),icon=/rel="apple-touch-icon" href="([^"]+)"/.exec(html);for(const m of [og,icon])if(!m||!fs.existsSync(path.join(root,'dist',m[1])))throw Error('Share image or icon missing: '+name);}
 for(const id of ['desk',...manifest.map(f=>f.id)]){const m=JSON.parse(fs.readFileSync(path.join(root,'dist/apps',id+'.webmanifest'),'utf8'));if([...m.short_name].length>5||m.icons.some(i=>!fs.existsSync(path.join(root,'dist/apps',i.src))))throw Error('App manifest: '+id);}
 const map=fs.readFileSync(path.join(root,'dist/sitemap.xml'),'utf8').match(/<loc>[^<]+<\/loc>/g)||[];if(map.length!==manifest.length+2)throw Error('Sitemap');
 console.log('PASS share images, app icons and sitemap');}
