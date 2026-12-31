/*
 * こもれびデスク — 操作を速く・迷わなくする共通機能
 * ・Ctrl+K（⌘K）で開く「探す・操作」窓：画面移動・記録の追加・記録の検索・バックアップ・元に戻す
 * ・元に戻す（ボタンと Ctrl+Z。直前の20操作まで。メモリ内だけ）
 * ・各画面の表をタブで1つずつ表示（全部を同時に並べない）
 * ・よく使う画面をホームの上に（並びは自分で固定もできる）
 * ・スマホは下部のタブバー
 * ・通信の確認（このページが行った外部通信の回数を表示）
 * どれも通信・外部送信はしない。
 */
(function (root) {
  'use strict';
  var U = root.UI, h = U.h, St = root.Store, C = root.Calc, KD = root.KD, App = root.App, doc = root.document;

  // ---- よく使う入力（ひな形）を保存する表。どの版にも入る ----
  KD.mod({ id: 'templates', core: true, title: 'ひな形', order: 999, collections: { rowTemplates: { title: 'よく使う入力（ひな形）', desc: '表ごとの「よく使う入力」。各表の「ひな形から追加」で使います。', fields: [{ k: 'table', label: '表' }, { k: 'name', label: '名前' }, { k: 'data', label: '内容', type: 'textarea' }] } } });

  // ---- 利用回数（ホームの「よく使う」用。端末内の設定にだけ保存） ----
  function parseMap(s) { var o = {}; String(s || '').split(',').forEach(function (p) { var m = /^([a-z]{2,20}):(\d{1,6})$/.exec(p); if (m) o[m[1]] = Number(m[2]); }); return o; }
  function usage() { return parseMap(St.settings().navUsage); }
  function pins() { return String(St.settings().navPins || '').split(',').filter(function (x) { return /^[a-z]{2,20}$/.test(x) && KD.has(x); }); }
  function bump(id) {
    var u = usage(); u[id] = Math.min(99999, (u[id] || 0) + 1);
    var keys = Object.keys(u).sort(function (a, b) { return u[b] - u[a]; }).slice(0, 20);
    St.setLater('navUsage', keys.map(function (k) { return k + ':' + u[k]; }).join(','));
  }
  function views() { return KD.mods.filter(function (m) { return m.view && m.nav !== false; }); }
  function favorites(n) {
    var u = parseMap(St.settings().navRank), p = pins(), rest = views().map(function (m) { return m.id; }).filter(function (id) { return p.indexOf(id) < 0 && u[id]; }).sort(function (a, b) { return u[b] - u[a]; });
    return p.concat(rest).slice(0, n || 4);
  }
  function modById(id) { return KD.mods.filter(function (m) { return m.id === id; })[0]; }
  function pinDialog() {
    var p = pins(), boxes = views().map(function (m) { return h('label', { class: 'field check' }, h('input', { type: 'checkbox', value: m.id, checked: p.indexOf(m.id) >= 0 }), h('span', null, m.title)); });
    U.ask('ホームに固定する画面', h('div', null, h('p', null, '選んだ画面は「よく使う」の先頭にいつも出ます。選ばない場合は、開いた回数の多い順に並びます。'), h('div', { class: 'pin-list' }, boxes)), [{ label: 'やめる', value: false, tone: 'ghost' }, { label: '保存', value: true }]).then(function (ok) {
      if (!ok) return; St.setSetting('navPins', boxes.filter(function (b) { return b.querySelector('input').checked; }).map(function (b) { return b.querySelector('input').value; }).join(',')); App.render();
    });
  }

  // ---- 表のタブ（1画面に表が2つ以上あるとき） ----
  App.ui.tabs = App.ui.tabs || {};
  function applyTabs(main, id) {
    var sections = Array.prototype.slice.call(main.querySelectorAll('section.table-card[data-table]'));
    if (sections.length < 2) return;
    var keys = sections.map(function (s) { return s.getAttribute('data-table'); }), active = App.ui.tabs[id];
    if (active !== 'all' && keys.indexOf(active) < 0) active = keys[0];
    var bar = h('div', { class: 'table-tabs', role: 'group', 'aria-label': id === 'client' ? U.k('書くところを選ぶ', 'かくところを えらぶ') : 'この画面の記録' });
    sections.forEach(function (s, i) {
      var key = keys[i], def = St.def(key), on = active === 'all' || active === key;
      s.hidden = !on;
      var n = St.rows(key).length;
      bar.appendChild(h('button', { type: 'button', class: 'tab', 'aria-pressed': active === key ? 'true' : 'false', 'data-tab': key, on: { click: function () { App.ui.tabs[id] = key; App.render(); var t = doc.getElementById('record-' + key); if (t) t.scrollIntoView({ block: 'start' }); } } },
        U.k(def.title, def.kanaTitle), h('span', { class: 'tab-count' }, String(n))));
    });
    bar.appendChild(h('button', { type: 'button', class: 'tab all', 'aria-pressed': active === 'all' ? 'true' : 'false', on: { click: function () { App.ui.tabs[id] = 'all'; App.render(); } } }, 'すべて表示'));
    sections[0].parentNode.insertBefore(bar, sections[0]);
    var old = main.querySelector('.section-map'); if (old) old.remove();
  }
  App.showTable = function (key) { var d = St.def(key); if (!d) return; App.ui.tabs[d.mod] = key; };

  // ---- 元に戻す ----
  function undo() { var l = St.undo(); U.toast(l ? '「' + l + '」を元に戻しました' : '戻せる操作はありません'); }
  function topTools() {
    var bar = doc.querySelector('.topbar'); if (!bar || doc.getElementById('top-tools')) return;
    bar.insertBefore(h('span', { id: 'top-tools', class: 'top-tools' },
      h('button', { type: 'button', class: 'btn small ghost', id: 'undo-btn', title: '直前の操作を元に戻す（Ctrl+Z）', on: { click: undo } }, '元に戻す'),
      h('button', { type: 'button', class: 'btn small ghost top-search', title: '探す・操作（Ctrl+K）', on: { click: palette } }, '探す・操作', h('kbd', null, 'Ctrl+K'))), doc.getElementById('today'));
  }
  function refreshUndo() { var b = doc.getElementById('undo-btn'); if (b) b.disabled = !St.canUndo(); }

  // ---- 探す・操作（Ctrl+K） ----
  function go(id, after) { if (root.location.hash !== '#' + id) { root.location.hash = '#' + id; } else App.render(); if (after) root.setTimeout(after, 30); }
  function commands(q) {
    var list = [];
    list.push({ label: 'ホームを開く', kind: '画面', run: function () { go('home'); } });
    views().forEach(function (m) { list.push({ label: m.title + 'を開く', kind: '画面', run: function () { go(m.id); } }); });
    Object.keys(KD.defs).forEach(function (k) {
      var d = St.def(k); if (k === 'rowTemplates' || !modById(d.mod) || !modById(d.mod).view) return;
      list.push({ label: '「' + d.title + '」に追加', kind: '追加', run: function () { App.showTable(k); go(d.mod, function () { var s = doc.getElementById('record-' + k), b = s && s.querySelector('.card-head .btn'); if (b) b.click(); }); } });
    });
    if (KD.defs.health) ['良い', '普通', '悪い'].forEach(function (c) { list.push({ label: '今日の体調を「' + c + '」で記録', kind: '記録', run: function () { var t = C.today(), r = St.rows('health').filter(function (x) { return x.date === t; })[0]; if (r) St.setRow('health', r._id, { cond: c }); else St.addRow('health', { date: t, cond: c }); U.toast('今日の体調を「' + c + '」で記録しました'); } }); });
    list.push({ label: '全体バックアップ', kind: '保存', run: function () { App.backupFlow(); } });
    list.push({ label: '直前の操作を元に戻す', kind: '操作', run: undo });
    list.push({ label: '設定・バックアップを開く', kind: '画面', run: function () { go('settings'); } });
    list.push({ label: 'ご利用にあたって（注意事項・プライバシー）', kind: '画面', run: function () { go('info'); } });
    if (KD.defs.health || KD.defs.ledger || KD.defs.myPlans) list.push({ label: '今月のふりかえりを見る', kind: '画面', run: function () { if (root.Review) root.Review.open('month'); } });
    var qq = String(q || '').trim().toLocaleLowerCase();
    var hit = qq ? list.filter(function (c) { return c.label.toLocaleLowerCase().indexOf(qq) >= 0; }) : list.slice(0, 12);
    if (qq.length >= 2 && root.Pickup) root.Pickup.find(qq, 'all').slice(0, 8).forEach(function (r) {
      hit.push({ label: r.title + '：' + r.text.slice(0, 70), kind: '記録', run: function () { App.showTable(r.key); go(r.module, function () { var row = St.rows(r.key).filter(function (x) { return x._id === r.id; })[0]; if (row) U.openForm(r.key, row); }); } });
    });
    return hit.slice(0, 20);
  }
  function palette() {
    if (!St.get()) return;
    if (root.App && root.App.isSoftLocked && root.App.isSoftLocked()) return;
    if (doc.querySelector('dialog.palette')) return;
    var input = h('input', { type: 'search', 'aria-label': '探す・操作', placeholder: '画面名・「追加」・記録の言葉を入力', maxlength: '80', autocomplete: 'off', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'pal-list' });
    var listEl = h('ul', { id: 'pal-list', role: 'listbox', class: 'pal-list', 'aria-label': '候補' }), sel = 0, cur = [], closeFn = null;
    function draw() {
      cur = commands(input.value); U.clear(listEl); if (sel >= cur.length) sel = 0;
      cur.forEach(function (c, i) { listEl.appendChild(h('li', { role: 'option', id: 'pal-' + i, 'aria-selected': i === sel ? 'true' : 'false', class: i === sel ? 'on' : '', on: { click: function () { pickIt(i); } } }, h('span', { class: 'pal-kind' }, c.kind), h('span', null, c.label))); });
      if (!cur.length) listEl.appendChild(h('li', { class: 'muted' }, '見つかりませんでした'));
      input.setAttribute('aria-activedescendant', cur.length ? 'pal-' + sel : '');
    }
    function pickIt(i) { var c = cur[i]; if (!c) return; if (closeFn) closeFn(null); root.setTimeout(c.run, 10); }
    input.addEventListener('input', function () { sel = 0; draw(); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(cur.length - 1, sel + 1); draw(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); draw(); }
      else if (e.key === 'Enter') { e.preventDefault(); pickIt(sel); }
    });
    draw();
    U.ask('探す・操作', h('div', null, input, listEl, h('p', { class: 'small muted' }, '↑↓で選んでEnter。記録の検索はこの端末の中だけで行います。')), [{ label: '閉じる', value: null, tone: 'ghost' }], { cls: 'palette', focus: input, onOpen: function (dlg, close) { closeFn = close; } });
  }
  doc.addEventListener('keydown', function (e) {
    if (root.App && root.App.isSoftLocked && root.App.isSoftLocked()) return;
    var k = (e.key || '').toLowerCase(), typing = /^(input|textarea|select)$/i.test((e.target && e.target.tagName) || '') || (e.target && e.target.isContentEditable);
    if ((e.ctrlKey || e.metaKey) && k === 'k') { e.preventDefault(); palette(); }
    else if ((e.ctrlKey || e.metaKey) && k === 'z' && !e.shiftKey && !typing && !doc.querySelector('dialog[open]')) { e.preventDefault(); undo(); }
  });

  // ---- スマホの下部タブバー ----
  function mobileBar(cur) {
    var old = doc.getElementById('mobilebar'); if (old) old.remove();
    var fav = favorites(2); if (fav.length < 2) views().forEach(function (m) { if (fav.length < 2 && fav.indexOf(m.id) < 0) fav.push(m.id); });
    var items = [{ id: 'home', title: 'ホーム' }].concat(fav.map(function (id) { var m = modById(id); return { id: id, title: id === 'client' ? 'くらし' : m.title }; }));
    var bar = h('nav', { id: 'mobilebar', class: 'mobilebar', 'aria-label': 'よく使う画面' },
      items.map(function (it) { return h('a', { href: '#' + it.id, 'aria-current': it.id === cur ? 'page' : null }, h('span', { class: 'mb-icon', 'aria-hidden': 'true' }, root.KDIcons.svg(it.id)), h('span', { class: 'mb-label' }, it.title)); }),
      h('button', { type: 'button', 'aria-label': '探す・操作を開く', on: { click: palette } }, h('span', { class: 'mb-icon', 'aria-hidden': 'true' }, root.KDIcons.svg('search')), h('span', { class: 'mb-label', 'aria-hidden': 'true' }, '探す')),
      h('button', { type: 'button', 'aria-controls': 'nav', 'aria-expanded': doc.body.classList.contains('nav-open') ? 'true' : 'false', on: { click: function () { App.toggleMenu('#mobilebar button[aria-expanded]'); } } }, h('span', { class: 'mb-icon', 'aria-hidden': 'true' }, root.KDIcons.svg('menu')), h('span', { class: 'mb-label' }, 'メニュー')));
    doc.body.appendChild(bar);
  }

  // ---- ホームの「よく使う」 ----
  function favoritesRow() {
    var list = favorites(4);
    var row = h('div', { class: 'fav-row' }, h('span', { class: 'eyebrow' }, 'よく使う'),
      list.length ? list.map(function (id) { var m = modById(id); return h('a', { class: 'fav-chip', href: '#' + id }, h('span', { class: 'fav-mark', 'aria-hidden': 'true' }, root.KDIcons.svg(id)), m.title); }) : h('span', { class: 'muted small' }, '画面を開くと、よく使う順にここへ並びます。'),
      h('button', { type: 'button', class: 'btn tiny ghost', on: { click: pinDialog } }, '固定する'));
    return row;
  }

  // ---- 通信の確認：このページが行った外部通信を、ブラウザの記録から数える ----
  function netCount() {
    try { return (root.performance && root.performance.getEntriesByType ? root.performance.getEntriesByType('resource') : []).filter(function (e) { return /^https?:/i.test(e.name); }).length; } catch (e) { return 0; }
  }
  App.netCount = netCount;
  function netCard() {
    var n = netCount(), url = (doc.querySelector('meta[name="komorebi-update-url"]') || {}).content || '';
    return U.card('通信の確認', { wide: true, cls: 'net-card', desc: 'このツールは、記録を外へ送りません。ブラウザに残る通信の記録から、このページを開いてからの外部通信を数えています。' },
      h('div', { class: 'stats' }, U.stat('このページを開いてからの外部通信', n + '回', n ? '「最新情報に更新」を押したときの取得です' : '外部への通信はありません', n ? '' : 'good'),
        U.stat('「最新情報に更新」で取得した回数（累計）', (Number(St.settings().updateCount) || 0) + '回', url ? '取得先は1か所だけ：' + url.replace(/^https:\/\//, '') : 'この版では取得機能はオフ（ファイル読込のみ）')),
      h('p', { class: 'small muted' }, 'ブラウザの機能（Content-Security-Policy）で、' + (url ? '上の取得先以外への' : 'すべての') + '通信を止めています。外部リンクを自分で開いたときは、その接続先にIPアドレスなどが届きます。'));
  }

  // ---- ひらがな表示：共通の決まり文句と選択肢を、画面に出すときだけ読みかえる（保存する値は変えない） ----
  var KANA = {
    '設定・バックアップ': 'せってい・バックアップ', 'ご利用にあたって': 'つかう まえに', '端末内に保存': 'この なかに のこします', '保存しました': 'のこしました', '架空のサンプル': 'つくりものの れい', '元に戻す': 'もとに もどす', '探す・操作': 'さがす', '探す': 'さがす', 'メニュー': 'メニュー', '毎日の記録を置く、小さな机。': 'まいにちの きろくを おく、ちいさな つくえ。', '本文へ': 'ほんぶんへ', '福祉施設利用者版': 'じぶんで つかう ノート',
    '今月のふりかえり': 'こんげつの ふりかえり', 'いまは架空のサンプルを表示しています。': 'いまは つくりものの れいが でて います。', 'ひととおり眺めたら、サンプルを消して自分の記録を始めましょう。': 'みおわったら、れいを けして、じぶんの きろくを はじめましょう。', 'サンプルを消して始める': 'れいを けして はじめる',
    '開く': 'ひらく', '1年': '1ねん', '気持ちを記録した日': 'きもちを かいた ひ', 'できた予定': 'できた よてい', '記録すると、ここに数字が出ます。': 'きろくすると、ここに かずが でます。',
    '検索・ピックアップ': 'きろくを さがす', '記録を探す': 'きろくを さがす', '選んだ記録をCSVに保存': 'えらんだ きろくを ファイルに のこす', '在庫・材料不足': 'ざいりょうが すくない', '未完了': 'まだの もの', '期限超過': 'ひづけを すぎた もの', 'すべて': 'ぜんぶ',
    'この版にある記録を横断検索。空欄で検索すると条件に合う全件。チェックした記録を一覧CSVにできます。原記録は変更せず、外部サイトは検索しません。': 'かいた きろくを まとめて さがせます。さがしても、きろくは かわりません。',
    '今日のひとことを日付で記録': 'きょうの ひとことを のこす', '予定・希望・作業を、自分の言葉で': 'よてい・きぼう・さぎょうを、じぶんの ことばで', '使い方・注意事項': 'つかいかた・きを つける こと', 'よく使う画面の並びを更新': 'よく つかう ものを まえに だす', 'この画面の使い方': 'この がめんの つかいかた', 'メモ': 'メモ', '段取りの机': 'だんどりの つくえ',
    '検索': 'さがす', '解除': 'やめる', '＋ 追加': '＋ ついか', 'まとめて編集': 'まとめて なおす', '一覧に戻す': 'いちらんに もどす', '印刷': 'いんさつ', 'CSV': 'ファイルに のこす', 'すべて表示': 'ぜんぶ みる', 'さらに表示': 'もっと みる', '操作': 'そうさ', '追加': 'ついか', '編集': 'なおす', '複製': 'おなじものを つくる', 'ひな形に保存': 'よく つかう ものに する', 'ひな形から追加…': 'よく つかう ものから…', '削除': 'けす', '削除する': 'けす', '閉じる': 'とじる', 'やめる': 'やめる', '保存': 'のこす', '保存する': 'のこす', 'あとで': 'あとで', '今すぐバックアップ': 'いま バックアップする', 'この行を削除しますか？': 'これを けしますか？', '削除した直後なら「元に戻す」で戻せます。': 'けした すぐ あとなら「もとに もどす」で もどせます。',
    '要配慮情報を含みます。氏名・診断名・連絡先・住所は入れず、IDや呼び名で管理してください。': 'だいじな ことを かく ところです。ほんとうの なまえ・びょうきの なまえ・でんわ・じゅうしょは かかないで、よびなで かいてください。', '要配慮の記録（氏名ではなくID・呼び名で）': 'だいじな きろくです（なまえは よびなで）',
    '「＋ 追加」から記録できます。': '「＋ ついか」から かけます。', '一致する記録がありません。検索を解除して確認してください。': 'みつかりませんでした。「やめる」を おすと もとに もどります。',
    '通う日・休み・病院・やること。': 'かよう ひ・やすみ・びょういん・やること。', '選ぶだけで大丈夫。言いたくない日は「言いたくない」で。': 'えらぶだけで だいじょうぶ。いいたくない ひは「いいたくない」で。', '小さなことでも大丈夫。あとで見返せます。': 'ちいさな ことでも だいじょうぶ。あとで みられます。', '済': 'できた', '使う機能': 'つかう きのう', '途中の仕事': 'とちゅうの しごと', '忘れないようにメモ。支援者さんにこの画面を見せてもいいです。': 'わすれないように メモ。しえんしゃさんに この がめんを みせても いいです。', '作業と時間、もらった工賃のメモ。': 'さぎょうと じかん、もらった こうちんの メモ。',
    '飲んだらチェック。薬の名前は書かなくて大丈夫。量や種類のことは、必ず医師・薬剤師に相談してください。': 'のんだら チェック。くすりの なまえは かかなくて だいじょうぶ。りょうや しゅるいの ことは、かならず おいしゃさん・やくざいしさんに きいてください。', '入ったお金・使ったお金。': 'はいった おかね・つかった おかね。', '日付ごとに保存。後から一覧・日付で探せます。': 'ひづけごとに のこります。あとで さがせます。',
    '元気': 'げんき', '疲れた': 'つかれた', '不安': 'ふあん', '言いたくない': 'いいたくない', 'イライラ': 'いらいら', '痛いところはない': 'いたい ところは ない', '頭が痛い': 'あたまが いたい', 'おなかが痛い': 'おなかが いたい', '眠い': 'ねむい', 'よく寝た': 'よく ねた', 'あまり寝ていない': 'あまり ねて いない', '支援者': 'しえんしゃ', '家族': 'かぞく', '病院': 'びょういん', '話した': 'はなした', '朝': 'あさ', '昼': 'ひる', '夜': 'よる', '寝る前': 'ねる まえ',
    'かけるところだけで だいじょうぶ。もじや いろ、ひらがなは せっていで かえられます。': 'かける ところだけで だいじょうぶ。もじや いろは「せってい」で かえられます。', 'ID・日付・言葉で検索': 'ことばや ひづけで さがす', '商品コード・作品ID・言葉': 'ことばを かく', '記録しました': 'きろくしました', '削除しました': 'けしました', '行を追加しました': 'ついかしました', '複製しました': 'おなじものを つくりました', '元に戻しました': 'もとに もどしました', '← 戻る': '← もどる', '暗くする': 'くらく する', '明るくする': 'あかるく する', '色': 'いろ', '色と明るさ': 'いろと あかるさ', '好きな色を押すと、すぐに変わります。': 'すきな いろを おすと、かわります。', '明るさ': 'あかるさ', '明るい': 'あかるい', '暗い': 'くらい', '端末に合わせる': 'じどう', '緑': 'みどり', '赤': 'あか', '茶': 'ちゃいろ', '青': 'あお', '紺': 'こい あお', '紫': 'むらさき', '黒': 'くろ', '白': 'しろ', '× メニューを閉じる': '× とじる', '使い方': 'つかいかた', '注意事項・免責': 'たいせつな おしらせ', '色と見やすさ': 'いろと みやすさ', '全体の色': 'ぜんたいの いろ', '文字の大きさ': 'もじの おおきさ', 'はっきりした色（高コントラスト）': 'はっきりした いろ', '動きを減らす': 'うごきを へらす', '全体バックアップ': 'バックアップ', 'ボタン1つで全体バックアップ': 'バックアップを する', '画面の説明': 'がめんの せつめい', 'この画面を開く': 'この がめんを ひらく', '出席': 'しゅっせき', 'まだ': 'まだ', 'そのほか': 'そのほか', 'お試し中': 'ためして いる ところ',
    'バックアップは取りましたか？': 'バックアップは しましたか？', '本当にデータを一括削除しますか？': 'ほんとうに ぜんぶ けしますか？', '削除した記録は元に戻せません。': 'けした きろくは もとに もどせません。', 'すべて削除する': 'ぜんぶ けす', '見本を見ている間に、自分で入れた行や直した行も、いっしょに消えます。残したい行は、先に書き出してください。': 'れいを みている あいだに、じぶんで かいた きろくも いっしょに きえます。のこしたい ときは、さきに しえんしゃさんと バックアップ してください。', '呼び名・色・文字の大きさ・税率などの設定は残ります。': 'よびな・いろ・もじの おおきさは、そのまま のこります。', '先にバックアップする': 'さきに バックアップする', 'サンプルを消して始めますか？': 'れいを けして はじめますか？', '架空のサンプルをすべて消して、空の状態から始めます。見やすさの設定は残ります。': 'つくりものの れいを ぜんぶ けします。いろや もじの おおきさは そのままです。', '消して始める': 'けして はじめる', '空の状態から始めました': 'からっぽに しました。ここから はじめましょう', 'すべて削除しました': 'ぜんぶ けしました', 'すべての記録を一括削除': 'ぜんぶ けす', 'サンプルに戻す': 'つくりものの れいに もどす', 'データの削除': 'きろくを けす', 'バックアップから復元': 'バックアップから もどす', '復元する': 'もどす',
    'こもれびデスク：設定・バックアップ': 'せってい・バックアップ', 'このツールの記録は、このブラウザの中だけにあります。': 'かいた ことは、この なかだけに あります。', '記録・設定・制度値をまとめて1ファイルに保存。保存先は自分で選べます。': 'きろくの うつしを、ひとつの ファイルに のこします。', 'お知らせする間隔（日）': 'おしらせ する ひにち', '年度（4月）や年が変わったときも自動でお知らせします': '4がつや、としが かわった ときも おしらせします', '最後のバックアップ：': 'さいごの バックアップ：', 'まだありません': 'まだ ありません', '端末の設定に合わせる': 'じどう', 'かんたん表示（ホームを大事な項目だけに）': 'かんたんな がめんに する', '疲れている日や、初めての方に': 'つかれた ひや、はじめての ときに', 'ひらがなで表示する（わたしのくらし）': 'ひらがなに する', '初期は漢字まじり。読みやすいほうを選べます': 'よみやすい ほうを えらんで ください', '使い始めた後の一括削除は、毎回バックアップの確認をしてから行います。呼び名・色・文字の大きさ・税率などの設定は残ります。': 'けす まえに、バックアップを したか ききます。いろや もじの おおきさは のこります。', '端末を人に渡す前（設定も全部消す）': 'ほかの ひとに わたす まえ（しえんしゃさんと）', '記録に加えて、呼び名・設定・制度の金額・ロックまで、この版がこのブラウザに置いたものを全部消します。ほかの版の記録と、書き出したファイルは消えません。それぞれの版と、「ダウンロード」フォルダなどのファイルも、自分で消してください。': 'きろくも せっていも、ぜんぶ けします。もとに もどせません。かならず しえんしゃさんと いっしょに して ください。', '設定も含めて全部消す': 'せっていも ぜんぶ けす', 'この版の保存を、設定も含めて全部消しますか？': 'きろくも せっていも、ぜんぶ けしますか？', '元に戻せません。必要な記録は、先に全体バックアップを保存してください。': 'もとに もどせません。しえんしゃさんと いっしょに して ください。', '次へ': 'つぎへ', '本当に全部消しますか？': 'ほんとうに ぜんぶ けしますか？', '記録・呼び名・設定・ロックが消え、はじめて開いたときの見本の画面に戻ります。': 'ぜんぶ きえて、はじめの れいの がめんに もどります。', '全部消す': 'ぜんぶ けす', '記録と設定をまるごと1つのファイルに保存します。保存先は次の画面で選べます（選べないブラウザでは「ダウンロード」フォルダに保存されます）。': 'きろくを、ひとつの ファイルに のこします。しえんしゃさんと いっしょに して ください。', '暗号化のパスフレーズ（推奨）': 'ひみつの ことば（あった ほうが あんぜん）', 'パスフレーズの確認': 'ひみつの ことばを もう いちど', '暗号化しない保存も選べますが、体調・お金・福祉施設利用者の記録がそのまま読めるファイルになります。GitHubやクラウドに置かないでください。': 'ひみつの ことばを つけないと、ほかの ひとにも よめる ファイルに なります。', '暗号化しないで保存': 'つけないで のこす', '暗号化して保存': 'ひみつの ことばを つけて のこす', '10文字以上（忘れると復元できません）': '10もじ いじょう（わすれないで）', 'もう一度': 'もう いちど', 'バックアップのパスフレーズ': 'ひみつの ことば',
    'ひとつ前の画面へ': 'まえの がめんへ', '直前の操作を元に戻す（Ctrl+Z）': 'もとに もどす', '探す・操作（Ctrl+K）': 'さがす', '画面の明るさを切り替える': 'あかるさを かえる', '全体の色を変える': 'いろを かえる', '表の中で直接まとめて編集する': 'まとめて なおす', '表計算ソフトで開けるCSVを保存': 'ファイルに のこす',
    '（新しいタブで開きます）': '（あたらしい がめんで ひらきます）',
    '画面': 'がめん', '候補': 'でて きた もの', '画面名・「追加」・記録の言葉を入力': 'ことばを かく', '見つかりませんでした': 'みつかりませんでした', '↑↓で選んでEnter。記録の検索はこの端末の中だけで行います。': 'ことばを かくと、したに でます。おすと ひらきます。', '元の画面を開く': 'もとの がめんを ひらく', 'この窓を消す': 'とじる', '説明を消す': 'せつめいを けす',
    'メニュー（画面の一覧）': 'メニュー', '画面を選ぶ': 'がめんを えらぶ', 'よく使う画面': 'よく つかう がめん', '探す・操作を開く': 'さがす', '全体から検索': 'ぜんぶから さがす', 'ピックアップ条件': 'さがしかた', 'この版でできることの流れ': 'できること', 'ひな形から追加': 'よく つかう ものから', 'この行を削除': 'これを けす', 'つうしょの日': 'つうしょの ひ',
    '絞込結果を印刷しますか': 'いんさつ しますか？', '内容を確認して印刷': 'いんさつ する', '中止': 'やめる', '画像では金額を伏せる': 'えでは おかねの かずを かくす', '画像で保存': 'えに して のこす', '1年を見る': '1ねんを みる', '今月を見る': 'こんげつを みる', '画像のダウンロードを開始しました（保存先はブラウザで確認）': 'えを のこしました', 'CSVのダウンロードを開始しました（保存先はブラウザで確認）': 'ファイルを のこしました', 'よく使う画面の並びを更新しました': 'よく つかう ものを まえに だしました',
    '保存できませんでした。今の記録を書き出してください。': 'のこせませんでした。このまま とじないで、しえんしゃさんを よんで ください。', '保存できませんでした。この画面の変更は、閉じたり再読込したりすると消えます。': 'のこせませんでした。このまま とじないで ください。', 'まず「今の記録を書き出す」で救出してください。容量不足なら、設定の「保存容量」で古い年の記録を外せます。': 'しえんしゃさんを よんで、「いまの きろくを ファイルに のこす」を おして ください。', '別のタブ・画面で新しい保存がありました。この画面の変更は保存していません。': 'ほかの がめんでも ひらいて います。この がめんで かいた ことは、まだ のこって いません。', 'まず「今の記録を書き出す」で救出し、他のタブを閉じてから開き直してください。必要なら書き出したファイルから復元します。': 'しえんしゃさんを よんで、「いまの きろくを ファイルに のこす」を おして ください。', '今の記録を書き出す': 'いまの きろくを ファイルに のこす', '保存容量を見る': 'のこせる りょうを みる'
  };
  // 表や画面の名前（各画面の kanaTitle があれば、それを使う）
  function kanaName(t) {
    if (Object.prototype.hasOwnProperty.call(KANA, t)) return KANA[t];
    var k = Object.keys(KD.defs).filter(function (x) { return KD.defs[x].title === t && KD.defs[x].kanaTitle; })[0];
    return k ? KD.defs[k].kanaTitle : { 'ホーム': 'ホーム', 'わたしのくらし': 'わたしの くらし' }[t] || t;
  }
  function toKana(s) {
    var t = s.trim(); if (!t) return s;
    if (Object.prototype.hasOwnProperty.call(KANA, t)) return KANA[t];
    var m = /^(\d+)件／対象(\d+)件$/.exec(t); if (m) return m[1] + 'こ／ぜんぶで ' + m[2] + 'こ';
    m = /^(\d+)件中 (\d+)件を表示$/.exec(t); if (m) return m[1] + 'この うち ' + m[2] + 'こ';
    m = /^福祉施設利用者版｜(\d+)年(\d+)月$/.exec(t); if (m) return m[1] + 'ねん ' + m[2] + 'がつ';
    m = /^(\d+)年(\d+)月(\d+)日（(.)）$/.exec(t); if (m) return m[2] + 'がつ ' + m[3] + 'にち（' + ({ 日: 'にち', 月: 'げつ', 火: 'か', 水: 'すい', 木: 'もく', 金: 'きん', 土: 'ど' })[m[4]] + '）';
    m = /^(\d+)(日|個|時間|回)$/.exec(t); if (m) return m[1] + ({ 日: 'にち', 個: 'こ', 時間: 'じかん', 回: 'かい' })[m[2]];
    m = /^((?:\d{4}\/)?\d+\/\d+)（(.)）$/.exec(t); if (m) return m[1] + '（' + ({ 日: 'にち', 月: 'げつ', 火: 'か', 水: 'すい', 木: 'もく', 金: 'きん', 土: 'ど' })[m[2]] + '）';
    m = /^(\d+)年(?:(\d+)月)?のふりかえり$/.exec(t); if (m) return m[1] + 'ねん ' + (m[2] ? m[2] + 'がつの ' : 'の ') + 'ふりかえり';
    m = /^(\d+)件.*必要な記録だけ選択してください。$/.exec(t); if (m) return m[1] + 'こ みつかりました。' + (Number(m[1]) > 100 ? 'うえから 100こを だして います。' : '');
    m = /^(\d+)件中、先頭(\d+)件を印刷します。/.exec(t); if (m) return m[2] + 'こを いんさつ します。いんさつした かみは、ほかの ひとに みられない ところに おいて ください。';
    if (/^画像には集計の数字だけが入り/.test(t)) return 'えには、かずだけが はいります。なまえや メモは はいりません。';
    m = /^こもれびデスク：(.+)$/.exec(t); if (m) return 'こもれびデスク：' + kanaName(m[1]);
    m = /^最後のバックアップ：(.*)$/.exec(t); if (m) return 'さいごの バックアップ：' + (m[1] === 'まだありません' ? 'まだ ありません' : m[1]);
    m = /^「?(.+?)」?(を開く|に追加)$/.exec(t); if (m) return kanaName(m[1]) + (m[2] === 'を開く' ? 'を ひらく' : 'に ついか');
    m = /^(.+)(を検索|の表|を開いて編集)$/.exec(t); if (m) return kanaName(m[1]) + ({ 'を検索': 'を さがす', 'の表': 'の ひょう', 'を開いて編集': 'を ひらいて なおす' })[m[2]];
    m = /^(.+)：(追加|編集)$/.exec(t); if (m) return m[1] + '：' + (m[2] === '追加' ? 'ついか' : 'なおす');
    if (/^v[\d.]+｜ローカル保存/.test(t)) return 'きろくは この なかだけに のこります。ときどき バックアップを して ください。';
    return s;
  }
  var kanaOld = [], kanaWatch = null;
  function kanaize(el) {
    if (el.nodeType === 3) { var p = el.parentNode; if (!p || /^(SCRIPT|STYLE|TEXTAREA)$/.test(p.tagName)) return; var a = el.nodeValue, b = toKana(a); if (a !== b) { kanaOld.push([el, null, a]); el.nodeValue = b; } return; }
    if (el.nodeType !== 1 || /^(SCRIPT|STYLE|TEXTAREA)$/.test(el.tagName)) return;
    ['placeholder', 'aria-label', 'title'].forEach(function (k) { var a = el.getAttribute(k); if (a) { var b = toKana(a); if (a !== b) { kanaOld.push([el, k, a]); el.setAttribute(k, b); } } });
    Array.prototype.forEach.call(el.childNodes, kanaize);
  }
  function kanaMode() {
    if (kanaWatch) { kanaWatch.disconnect(); kanaWatch = null; }
    // 元の言葉に戻してから、いまの設定に合わせて読みかえる
    kanaOld.forEach(function (x) { if (!x[0].isConnected) return; if (x[1]) x[0].setAttribute(x[1], x[2]); else x[0].nodeValue = x[2]; }); kanaOld = [];
    if (!U.kanaOn() || (St.EDITION !== 'user' && (root.location.hash || '') !== '#client')) return;
    kanaize(doc.body);
    if (root.MutationObserver) { kanaWatch = new root.MutationObserver(function (ms) { ms.forEach(function (m) { Array.prototype.forEach.call(m.addedNodes, kanaize); }); }); kanaWatch.observe(doc.body, { childList: true, subtree: true }); }
  }

  // ---- 描画のあと処理 ----
  var prior = App.render;
  App.render = function () {
    prior();
    var main = doc.getElementById('main'), id = (root.location.hash || '#home').slice(1) || 'home';
    if (modById(id) && modById(id).view) { if (App._lastBump !== id) { App._lastBump = id; bump(id); } applyTabs(main, id); }
    else App._lastBump = id;
    if (id === 'home' || !modById(id)) {
      if (id === 'home') { var intro = main.querySelector('.edition-intro'); if (intro && St.EDITION !== 'user') intro.parentNode.insertBefore(favoritesRow(), intro.nextSibling); }
    }
    if (id === 'settings') main.appendChild(netCard());
    if (App.isSoftLocked && App.isSoftLocked()) return;
    topTools(); refreshUndo(); mobileBar(id);
    doc.body.classList.remove('nav-open');
    root.setTimeout(kanaMode, 0);
  };
  St.onChange(refreshUndo);
  root.Power = { palette: palette, undo: undo, favorites: favorites, kana: toKana };
})(this);

(function(root){var old=root.App.render;root.App.render=function(){old();if(!root.Store.get()||(root.App.isSoftLocked&&root.App.isSoftLocked()))return;if((root.location.hash||'#home')!=='#home')return;var main=root.document.getElementById('main');main.appendChild(root.UI.h('button',{type:'button',class:'btn small ghost',on:{click:function(){root.Store.setSetting('navRank',root.Store.settings().navUsage||'');root.App.render();root.UI.toast('よく使う画面の並びを更新しました');}}},'よく使う画面の並びを更新'));};})(this);
