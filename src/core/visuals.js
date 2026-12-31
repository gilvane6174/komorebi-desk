/* Local visual summaries. Decorative charts always have text values; no external library. */
(function(root){'use strict';var U=root.UI,h=U.h,St=root.Store,C=root.Calc;
function donut(items,fmt){fmt=fmt||String;var clean=items.map(function(x){return {label:x.label,value:Number(x.value)||0};});if(clean.some(function(x){return x.value<0;}))return h('div',null,h('p',{class:'small muted'},'負の値を含むため、内訳は棒と数値で表示します。'),U.bars(clean,fmt));var total=clean.reduce(function(a,x){return a+x.value;},0);if(!total)return U.empty('集計できる記録がまだありません。');var colors=['#2f8a62','#cf9f3c','#5d8fb0','#b0694c','#8672ad','#8a9c4f'],pos=0,stops=clean.map(function(x,i){var from=pos;pos+=x.value/total*100;return colors[i%colors.length]+' '+from+'% '+pos+'%';});var ring=h('div',{class:'chart-ring','aria-hidden':'true'},h('div',{class:'chart-center'},h('span',null,'合計'),h('strong',null,fmt(total))));ring.style.background='conic-gradient('+stops.join(',')+')';return h('div',{class:'donut-chart'},ring,h('ul',{class:'chart-legend'},clean.map(function(x,i){var mark=h('span',{class:'chart-dot','aria-hidden':'true'});mark.style.background=colors[i%colors.length];return h('li',null,mark,h('span',null,x.label),h('strong',null,fmt(x.value)),h('span',{class:'small muted'},(x.value/total*100).toFixed(1)+'%'));})));}
var themes={
full:{title:'仕事もお店もくらしも、ひとつの机で',tag:'こもれびデスク・フル版',lead:'仕事・お金・お店・くらしの記録を、同じ日付で重ねて見られます。使う画面だけ開けば大丈夫。',kind:'hub',steps:[['仕事と請求','work'],['暮らしと体調','health'],['作品と売上','creator']]},
freelance:{title:'案件から入金まで、仕事を整える',tag:'フリーランスの業務室',lead:'案件・作業時間・請求・収支をひとつの流れに。',kind:'business',steps:[['案件・作業を記録','work'],['請求と入金を確認','invoice'],['収支を振り返る','money']]},
facility:{title:'運営の確認を、見落とさずに',tag:'福祉施設運営者の管理室',lead:'期限・利用実績・職員稼働を確認し、運営の根拠を残します。',kind:'control',steps:[['実績と期限を確認','facility'],['支援の引継ぎを確認','staff']]},
staff:{title:'本人の言葉から、次の支援へ',tag:'福祉施設支援者の記録室',lead:'本人の意思、観察した事実、実施した支援を分けて残します。',kind:'care',steps:[['支援記録をひらく','staff'],['保存と引継ぎを確認','settings']]},
user:{title:'今日、何を残す？',titleKana:'きょう、なにを のこす？',tag:'わたしの暮らしノート',tagKana:'わたしの くらしノート',lead:'予定・気持ち・作業。ひとつだけでも、大丈夫。',leadKana:'よてい・きもち・さぎょう。ひとつだけでも、だいじょうぶ。',kind:'gentle',heart:true,steps:[['自分のノートを開く','client','じぶんのノートを ひらく'],['文字・色を変える','settings','もじ・いろを かえる']]},
salon:{title:'今日のお店を、美しく整える',tag:'SALON / 予約と接客のアトリエ',lead:'予約・来店・店販・材料を確認。接客に集中するための準備を。',kind:'boutique',steps:[['予約と来店を確認','salon'],['請求を整える','invoice'],['帳簿を振り返る','tax']]},
shop:{title:'売れた数と、残る数をつなぐ',tag:'小売店のストックデスク',lead:'商品・入出庫・棚卸・レジ締め。数が合わない所を探せます。',kind:'inventory',steps:[['商品と在庫を確認','shop'],['売上の帳簿を確認','tax']]},
life:{title:'暮らしの見通しを、ゆっくり整える',tag:'体調と家計の手帳',lead:'体調・通院・支出・制度の記録を、自分のペースで。',kind:'journal',steps:[['体調をのこす','health'],['家計をみる','money'],['制度の記録をみる','pension']]},
tutor:{title:'授業・出欠・月謝の記録',tag:'教室・個人講師の学習運営室',lead:'授業・出欠・振替・月謝・教材準備を順に確認します。',kind:'academic',steps:[['授業と振替を確認','tutor'],['受講料の請求を確認','invoice'],['教室の収支を確認','money']]},
craft:{title:'ひとつの注文を、届けるまで',tag:'受注制作の作業台',lead:'注文・材料・制作工程・発送をつなぐ、ものづくりの記録。',kind:'workshop',steps:[['注文と材料を確認','craft'],['制作工程を進める','make'],['請求を仕上げる','invoice']]},
service:{title:'訪問の予定と、作業の報告',tag:'清掃・訪問サービスの現場ボード',lead:'訪問予定と確認事項を開き、作業報告・再訪・請求へ。',kind:'field',steps:[['訪問と作業を確認','service'],['作業時間を記録','work'],['請求を確認','invoice']]},
creator:{title:'原稿・公開先・売上の記録',tag:'創作・自己出版の編集室',lead:'作品と章、公開先、権利、制作費、入金までを一冊の記録に。',kind:'editorial',steps:[['作品・出版・売上をひらく','creator'],['制作時間を記録','work'],['経費と帳簿を確認','tax']]}
};
function flow(items){return h('ol',{class:'journey','aria-label':'この版でできることの流れ'},items.map(function(x,i){return h('li',null,h('span',{class:'step-num','aria-hidden':'true'},String(i+1).padStart(2,'0')),h('a',{href:'#'+x[1]},U.k(x[0],x[2])));}));}
// 見出しは「、」のあとで折り返し、言葉の途中で切れないようにする
function phrases(s){return String(s).split(/(?<=[、。])/).map(function(x){return h('span',{class:'phrase'},x);});}
function kanaSwitch(){var on=U.kanaOn();return h('button',{type:'button',class:'btn small ghost kana-switch','aria-pressed':on?'true':'false',on:{click:function(){St.setSetting('kanaMode',!on);root.App.render();}}},on?'かんじに もどす':'ひらがなにする');}
function home(){var t=themes[St.EDITION]||themes.full,K=U.k,title=K(t.title,t.titleKana);return h('section',{class:'edition-intro design-'+t.kind,'aria-label':K(t.tag,t.tagKana)},h('div',{class:'edition-mark'},root.KDIcons.emblem(St.EDITION)),h('div',{class:'edition-story'},St.EDITION==='user'?h('div',{class:'story-tools'},kanaSwitch()):null,h('p',{class:'eyebrow'},K(t.tag,t.tagKana)),h('h3',null,phrases(title),t.heart?h('span',{class:'title-heart','aria-hidden':'true'},'\u2661'):null),h('p',null,K(t.lead,t.leadKana))),flow(t.steps));}
function section(id){var defs=Object.keys(root.KD.defs).filter(function(k){return St.def(k).mod===id;});if(!defs.length)return null;return h('nav',{class:'section-map','aria-label':'この画面の記録へ移動'},h('strong',null,id==='client'?U.k('書くところを選ぶ','かくところを えらぶ'):'この画面の記録'),h('div',{class:'section-links'},defs.map(function(k){return h('a',{href:'#'+id,on:{click:function(e){e.preventDefault();var target=root.document.getElementById('record-'+k);if(target){target.scrollIntoView({block:'start'});target.focus({preventScroll:true});}}}},U.k(St.def(k).title,St.def(k).kanaTitle));})));}
// ---- 余白をためない並べ方 ----
// 短い値は途中で折らない／長い文は読める幅を保つ、の目印を表のマスに付ける
function markCells(main){
  Array.prototype.forEach.call(main.querySelectorAll('.table-wrap .grid td:not(.nb):not(.lg):not(.act)'),function(td){
    if(td.querySelector('button')&&!td.querySelector('input,select,textarea')&&td.children.length){td.classList.add(td.querySelector('.btn')?'act':'nb');return;}
    if(td.querySelector('input,select,textarea,ul,div'))return;
    var n=td.textContent.trim().length;if(n)td.classList.add(n<=14?'nb':n>22?'lg':'md');
  });
}
// 2列のカードを、低いほうの列へ順に積む。高さの違いで空く余白をなくす（DOMの順番は変えない）
var STEP=2;
function pack(grid){
  var items=Array.prototype.filter.call(grid.children,function(c){return !c.hidden;});
  items.forEach(function(c){c.classList.remove('fill');c.style.gridColumn='';c.style.gridRow='';});grid.classList.remove('packed');
  var cs=root.getComputedStyle(grid),cols=cs.gridTemplateColumns.split(' ').length,gap=parseFloat(cs.columnGap)||0;
  if(cols!==2||!items.length)return;
  // 全幅のカードにはさまれて1枚だけ残るものは、全幅にする
  var full=items.map(function(c){return c.classList.contains('wide');}),i=0;
  while(i<items.length){if(full[i]){i++;continue;}var j=i;while(j<items.length&&!full[j])j++;if(j-i===1)full[i]=true;i=j;}
  items.forEach(function(c,k){if(full[k])c.style.gridColumn='1 / -1';});
  grid.classList.add('packed');
  var h=items.map(function(c){return Math.ceil((c.getBoundingClientRect().height+gap)/STEP);}),y=[0,0],last=[null,null];
  function put(c,col,from,span){c.style.gridColumn=col===2?'1 / -1':String(col+1);c.style.gridRow=(from+1)+' / span '+span;}
  function level(){var d=Math.abs(y[0]-y[1]),s=y[0]<y[1]?0:1,t=last[s];if(t&&d&&d*STEP<=110){put(t.c,s,t.from,t.span+d);t.c.classList.add('fill');}y[0]=y[1]=Math.max(y[0],y[1]);last=[null,null];}
  items.forEach(function(c,k){
    if(full[k]){level();put(c,2,y[0],h[k]);y[0]=y[1]=y[0]+h[k];return;}
    var s=y[1]<y[0]?1:0;put(c,s,y[s],h[k]);last[s]={c:c,from:y[s],span:h[k]};y[s]+=h[k];
  });
  level();
}
var watcher=null,queued=false;
function tidy(main){
  if(watcher)watcher.disconnect();
  var grids=Array.prototype.slice.call(main.querySelectorAll('.cards'));
  function run(){markCells(main);grids.forEach(pack);}
  run();
  if(!root.ResizeObserver)return;
  watcher=new root.ResizeObserver(function(){if(queued)return;queued=true;root.requestAnimationFrame(function(){queued=false;if(main.isConnected)run();});});
  grids.forEach(function(g){watcher.observe(g);Array.prototype.forEach.call(g.children,function(c){Array.prototype.forEach.call(c.children,function(x){watcher.observe(x);});});});
}
root.Visuals={donut:donut,tidy:tidy,home:home,section:section,themes:themes};
})(this);
