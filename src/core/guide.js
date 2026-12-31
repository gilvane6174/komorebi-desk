/*
 * こもれびデスク — 使い方・色・上の帯・お試し画面の案内
 * ・画面ごとの短い説明（はじめて開いたときに1回だけ出る。×か「閉じる」で消える）
 * ・版ごとの使い方（#guide）
 * ・全体の色、明るい／暗いの切り替え、戻るボタン、スマホのメニュー
 * ・公開サイトで開いたときの「お試し画面」の案内とダウンロード
 * どれも通信はしない。
 */
(function (root) {
  'use strict';
  var U = root.UI, h = U.h, St = root.Store, KD = root.KD, App = root.App, doc = root.document;

  // ---- 画面ごとの説明：s＝最初に出す短い文、k＝ひらがな、how＝使い方 ----
  var HELP = {
    home: { s: 'その日にやることをまとめた画面です。下の「' + (St.EDITION === 'user' ? '使うものを選ぶ' : '使う機能を選ぶ') + '」から、ほかの画面を開けます。', k: 'きょう やることの いりぐちです。したの えから、つかう ものを えらべます。', how: ['まず架空のサンプルを眺め、「サンプルを消して始める」を押します。', St.EDITION === 'user' ? '「ひとつずつ記録する」から、書けるところだけ書きます。' : 'よく使う画面は「固定する」で上に並べられます。', '1日の終わりに、上の帯が「端末内に保存」になっているか見ます。'] },
    desk: { s: '途中の仕事と「次の一手」を1枚のカードに残す場所です。休む前に書いておくと、続きから始められます。', k: 'とちゅうの しごとを カードに のこします。やすむ まえに かくと、つづきから できます。', how: ['「ひな形」から、今いる1枚だけ選びます。', '終わったところと「次の一手」を書いて、保存します。', '再開するときは「今日の机」からカードを開きます。'] },
    quicknotes: { s: '日付つきのひとことメモです。あとで言葉や日付で探せます。', k: 'きょうの ひとことを のこします。あとで さがせます。', how: ['思いついたことを1行書いて保存します。', '検索で、言葉や日付から見つけます。'] },
    work: { s: '案件ごとの作業時間と売上を残す画面です。先に案件を登録し、毎日の作業を1行ずつ足します。', how: ['「案件」に名前と、単価か時給を入れます。', '作業した日に、開始・終了・休憩・内容を1行入れます。', '月末に合計を見て、「請求・取引」で請求書を作ります。'] },
    invoice: { s: '請求書・見積書・領収書を作り、入金まで追う画面です。同じ番号の行が1枚にまとまります。', how: ['先に「発行元の情報」と取引先を入れます。', '明細を1行ずつ足し、「印刷」でPDFや紙にします。', '入金を確かめたら「入金済」にして「帳簿へ」。報酬が約束より少ないときは「取引条件の記録」に印が出ます。'] },
    money: { s: '月ごとの収入と支出を見る画面です。固定費は1回登録すると、毎月の予定に入ります。', how: ['「固定費」に、金額・何か月ごとか・支払日を入れます。', '「月別の収入」と「家計簿」を、月に1回入れます。', '上の「収支」で差引を見ます。'] },
    tax: { s: '日々の売上と経費から、申告書に写す金額の目安を出す画面です。税額は概算です。', how: ['売上と経費を、税込の金額で1行ずつ入れます（明細CSVの取り込みもできます）。', '自宅と兼用の出費は「事業割合」を入れます。', '年が明けたら年分を選び、「写す金額」を国税庁の作成コーナーで確かめます。'] },
    health: { s: '体調・睡眠・通院を残し、働き方と重ねて見る画面です。診断や治療の判断はしません。', how: ['「良い・普通・悪い」を押すだけで今日の記録ができます。', '医療費は、保険などで戻った額も同じ行に入れます。', '受診の前に「まとめを印刷」で1枚にできます。'] },
    pension: { s: '年金・手当の受取と、書類の期限をまとめる画面です。受け取れるかどうかの判定はしません。', how: ['期限のある手続きを「書類・更新の期限」に入れます。', '振り込まれた額を記録します。', '金額が古いときは「設定・バックアップ」の「最新情報に更新」を使います。'] },
    client: { s: '予定・気持ち・できたこと・伝えたいことを、自分の言葉で残す画面です。書けるところだけで大丈夫。', k: 'よてい・きもち・できたこと・つたえたいことを のこします。かける ところだけで だいじょうぶ。', how: ['「ひとつずつ記録する」で、上から順に答えます。いつでも飛ばせます。', '「伝えたいこと」は、支援者さんに画面を見せて使えます。', '表は、あとから見返すときに使います。'], howk: ['「ひとつずつ」を うえから やります。とばしても いいです。', '「つたえたいこと」は、しえんしゃさんに みせられます。', 'したの ひょうは、あとで みるときに つかいます。'] },
    facility: { s: '受給者証の期限、毎日の実績、工賃をまとめる管理者の画面です。請求データは作りません。', how: ['「利用者台帳」に、IDと期限を入れます（空欄だと期限のお知らせが出ません）。', '毎日「今日の行を利用者全員分つくる」で下書きを作り、来た人の実績に直します。', '月末に「確認」の列を見て、請求ソフトへ写す前に見直します。'] },
    staff: { s: '本人の言葉・見た事実・支援者の見立てを分けて残す画面です。申し送りもここです。', how: ['支援記録は、本人の言葉と、見た事実を分けて書きます。', '申し送りは、読んだら「既読」にします。', 'ヒヤリハット・事故は、報告が必要かまで選びます。'] },
    custody: { s: '預かったお金と買い物を、利用者ごとに残す画面です。残高は自動で出ます。', how: ['預かった日と金額を入れます。', '買い物は、本人の希望と領収書の番号も書きます。', '月に1回、実物の現金と残高を2人で合わせます。'] },
    medlist: { s: '服薬を確認したことを残すメモです。薬の指示や変更には使いません。', how: ['時間帯ごとに、確認のしかたを選びます。', 'いつもと違うときは、決められた連絡先へ伝えてから記録します。'] },
    shift: { s: '休み希望と必要な人数から、シフトの案を作る画面です。できあがりは必ず人が見直します。', how: ['「職員」と「勤務の種類」、曜日ごとの必要人数を入れます。', '休み希望を入れて「シフト案を作る」を押します。', '直したいマスを押して変え、動かしたくないマスは「固定」にします。'] },
    salon: { s: '予約・来店・店販・材料をまとめる画面です。お客様は本名ではなく、呼び名とIDで。', how: ['予約表の空いている時間を押して、予約を入れます。', '来店したら「来店にする」、帰りに「次回予約へ」。', '無断キャンセルは状態を選ぶと、次の予約のときに回数が出ます。'] },
    shop: { s: '商品・入出庫・棚卸・レジ締めの画面です。残りの数は入出庫から計算します。', how: ['商品に、原価・売値・最初の在庫・発注点を入れます。', '入荷・販売・廃棄を「入出庫」に入れます。', '棚卸で数えた数と違う商品を探します。'] },
    tutor: { s: '授業・出欠・振替・月謝をまとめる画面です。生徒は呼び名やIDで。', how: ['生徒と月謝を登録します。', '授業のあとに、出席・欠席・振替待ちを選びます。', '月末に、月謝の入金がまだの人を見ます。'] },
    craft: { s: '注文・材料・手数料から、1点あたりの利益を見る画面です。', how: ['作品と材料、1点に使う量を入れます。', '注文を入れると、手数料と送料を引いた額が出ます。', '残りが少ない材料を確かめて買い足します。'] },
    make: { s: '制作の工程と納期を、1件1行で追う画面です。', how: ['作るものと納期を入れます。', '進んだら工程を変えます。', '納品したら「完了」にします。'] },
    service: { s: '訪問の予定・確認項目・報告書の画面です。住所・鍵の番号・暗証番号は入れません。', how: ['空いている時間を押して、訪問を入れます。', '「チェックリストを作る」で確認項目を出します。', '終わったら「報告書を印刷」。鍵などを預かったら、返した日も入れます。'] },
    creator: { s: '作品の進み具合・公開先・売上・権利を残す画面です。原稿の本文は入れません。', how: ['作品IDを決めて「作品台帳」に入れます。', '書いた日に、文字数と時間を1行入れます。', '売上の報告と、実際の入金を分けて入れます。'] },
    team: { s: '誰が・いつまでに・何をするかの一覧です。端末どうしの自動同期はありません。', how: ['仕事・担当・期限を1行で入れます。', '終わったら「完了」にします。'] },
    claims: { s: '無理な要求や迷惑行為の、事実と対応を残す画面です。相手の名前や写真は入れません。', how: ['その日のうちに、言われたこと・されたことを、そのまま書きます。', '相談した先と、次に確認する日を入れます。', '上の「準備チェック」で、決めごとがそろっているか見ます。'] },
    settings: { s: 'バックアップ・色・文字の大きさ・ロックの画面です。使い始めたら、まずバックアップを1回。', k: 'もじの おおきさや いろを かえられます。バックアップは、しえんしゃさんと いっしょに しましょう。', how: ['「ボタン1つで全体バックアップ」を月に1回。', '人の情報を入れるなら「ロック」をオンにします。', '「色と見やすさ」で、好きな色と文字の大きさにします。'] },
    guide: null, info: null
  };
  // 版ごとの、1日・1か月・はじめの一歩
  var FLOW = {
    full: [['はじめに', '使う画面を2つか3つだけ決め、ホームの「固定する」で上に並べます。全部を使う必要はありません。'], ['毎日', '仕事は「業務・工数」、お金は「お金」、体調は「体調・通院」に1行ずつ。'], ['毎月', '「今月のふりかえり」を見て、全体バックアップを保存します。']],
    freelance: [['はじめに', '「請求・取引」に自分の屋号と取引先、「業務・工数」に案件を入れます。'], ['毎日', '作業時間を1行。依頼を受けたら「取引条件の記録」に、金額・納期・支払日を写します。'], ['毎月', '請求書を印刷し、入金を確かめて帳簿へ。月末にバックアップ。'], ['年に1回', '「帳簿・確定申告」で年分を選び、写す金額を国税庁の作成コーナーで確かめます。']],
    facility: [['はじめに', '管理する端末と保存場所を決め、ロックをオンにします。利用者は氏名ではなくIDで登録します。'], ['毎日', '「今日の行を利用者全員分つくる」→来た人の実績に直す→「気をつけること」を見る。'], ['毎月', '集計の「確認」の列を見て、CSVを保存。請求ソフトと自治体の様式で正式な手続きをします。'], ['決まった時期', '個別支援計画の見直し、委員会・研修・訓練の期限を確かめます。']],
    staff: [['はじめに', 'IDの付け方と、書いてよいことを施設で決め、ロックをオンにします。'], ['毎日', '申し送りを読む→支援記録に、本人の言葉と見た事実を書く→次の人へ申し送る。'], ['毎月', '預り金を2人で合わせ、バックアップを決めた場所へ保存します。']],
    user: [['はじめに', '文字の大きさと色を選びます。ひらがなにもできます。', 'もじの おおきさと いろを えらびます。ひらがなにも できます。'], ['毎日', '「ひとつずつ記録する」を開き、書けるところだけ書きます。', '「ひとつずつ」を ひらいて、かける ところだけ かきます。'], ['話すとき', '「伝えたいこと」を支援者さんに見せます。', '「つたえたいこと」を しえんしゃさんに みせます。']],
    salon: [['はじめに', 'メニュー表と、お客様の呼び名・IDを入れます。写真は同意をもらってから。'], ['毎日', '予約表を見る→来店にする→次回予約を作る。無断キャンセルも状態を選んで残します。'], ['毎月', '売上と材料の残りを見て、帳簿へ。バックアップを保存します。']],
    shop: [['はじめに', '商品・原価・売値・最初の在庫を入れます。'], ['毎日', '入出庫を入れ、レジ締めで現金を合わせます。'], ['毎月', '棚卸で数を数え、違う商品を探します。売上を税率別に帳簿へ。']],
    life: [['はじめに', '「書類・更新の期限」に、忘れると困る手続きを入れます。'], ['毎日', '体調を1回押すだけ。通院した日は、支払った額と戻った額を入れます。'], ['毎月', '「お金」で収支を見ます。バックアップを保存します。']],
    tutor: [['はじめに', '生徒の呼び名・曜日・月謝を入れます。'], ['授業のたび', '出欠と、次に用意するものを残します。'], ['毎月', '月謝の入金と振替の残りを見て、帳簿へ。']],
    craft: [['はじめに', '材料と作品、1点に使う量、販売先の手数料を入れます。'], ['注文のたび', '注文を入れ、工程を進めます。残りの材料も見ます。'], ['毎月', '利益の少ない作品を見直し、売上を帳簿へ。']],
    service: [['はじめに', '現場はIDで登録し、確認項目のひな形を作ります。'], ['訪問のたび', '予定を見る→チェックリスト→報告書を印刷。預かり物は返した日まで残します。'], ['毎月', '請求書を作り、作業時間と実費を見直します。']],
    creator: [['はじめに', '作品IDを決め、作品台帳と公開先を入れます。'], ['作業した日', '文字数と時間を1行。素材を使ったら、権利の確認も残します。'], ['毎月', '売上の報告と入金を合わせ、経費を帳簿へ。']]
  };
  function kana() { return U.kanaOn() && KD.has('client'); }

  // ---- 全体の色 ----
  var COLORS = [['green', '緑', '#1f5f45'], ['red', '赤', '#a8322f'], ['pink', 'ピンク', '#b03a72'], ['orange', 'オレンジ', '#a04d10'], ['brown', '茶', '#76512f'], ['blue', '青', '#1f5a94'], ['navy', '紺', '#2f3f86'], ['purple', '紫', '#6b429a'], ['black', '黒', '#111111'], ['white', '白', '#ffffff']];
  function colorOf() { var c = St.settings().color; return COLORS.some(function (x) { return x[0] === c; }) ? c : 'green'; }
  // 黒は暗い画面、白は明るい画面と組にする（あとから明るさだけ変えてもよい）
  function setColor(c) { St.setSetting('color', c); if (c === 'black') St.setSetting('theme', 'dark'); if (c === 'white') St.setSetting('theme', 'light'); paint(); }
  // 色と明るさは、画面を作り直さずに塗り替える（まだ保存していない書きかけを消さない）
  function paint() {
    App.applySettings(); bar();
    var c = colorOf(), t = St.settings().theme;
    Array.prototype.forEach.call(doc.querySelectorAll('[data-color-name]'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-color-name') === c ? 'true' : 'false'); });
    var s = doc.querySelector('select[data-setting="theme"]'); if (s) s.value = t;
    if (App.repaint) App.repaint();
  }
  function swatches() {
    var cur = colorOf();
    return h('div', { class: 'swatches', role: 'group', 'aria-label': '全体の色' }, COLORS.map(function (c) {
      var dot = h('span', { class: 'swatch', 'aria-hidden': 'true' }); dot.style.background = c[2];
      return h('button', { type: 'button', class: 'btn ghost swatch-btn', 'data-color-name': c[0], 'aria-pressed': c[0] === cur ? 'true' : 'false', on: { click: function () { setColor(c[0]); } } }, dot, c[1]);
    }));
  }
  function isDark() { return doc.documentElement.getAttribute('data-theme') === 'dark'; }
  function flipTheme() { St.setSetting('theme', isDark() ? 'light' : 'dark'); paint(); }
  function colorDialog() {
    var box = h('div');
    function draw() { U.clear(box); box.appendChild(h('div', null, h('p', null, '好きな色を押すと、すぐに変わります。'), swatches(), h('h4', null, '明るさ'), h('div', { class: 'btn-row' }, [['light', '明るい'], ['dark', '暗い'], ['auto', '端末に合わせる']].map(function (t) { return h('button', { type: 'button', class: 'btn ghost', 'aria-pressed': St.settings().theme === t[0] ? 'true' : 'false', on: { click: function () { St.setSetting('theme', t[0]); paint(); } } }, t[1]); })))); }
    box.addEventListener('click', function () { root.setTimeout(draw, 0); }); draw();
    U.ask('色と明るさ', box, [{ label: '閉じる', value: true }]);
  }
  var apply = App.applySettings;
  App.applySettings = function () { apply(); if (St.get()) doc.documentElement.setAttribute('data-color', colorOf()); };

  // ---- 上の帯：戻る・明るさ・色／スマホのメニュー ----
  var trail = [root.location.hash || '#home'];
  root.addEventListener('hashchange', function () { var n = root.location.hash || '#home'; if (trail[trail.length - 2] === n) trail.pop(); else if (trail[trail.length - 1] !== n) trail.push(n); if (trail.length > 60) trail.shift(); });
  function back() { if (trail.length > 1) root.history.back(); else root.location.hash = '#home'; }
  var menuFrom = '#menu-btn';
  function closeMenu(focus) { doc.body.classList.remove('nav-open'); menuState(); if (focus) { var b = doc.querySelector(menuFrom) || doc.getElementById('menu-btn'); if (b) b.focus(); } }
  App.toggleMenu = function (from) { menuFrom = from; var on = doc.body.classList.toggle('nav-open'); menuState(); if (on) { var a = doc.querySelector('#nav a'); if (a) a.focus(); } };
  doc.addEventListener('focusin', function (e) { if (doc.body.classList.contains('nav-open') && !e.target.closest('#nav,#menu-btn,#mobilebar')) closeMenu(false); });
  function menuState() { var on = doc.body.classList.contains('nav-open'); Array.prototype.forEach.call(doc.querySelectorAll('#menu-btn,#mobilebar button[aria-expanded]'), function (b) { b.setAttribute('aria-expanded', on ? 'true' : 'false'); }); }
  function bar() {
    var top = doc.querySelector('.topbar'), brand = doc.querySelector('.sidebar .brand'), tools = doc.getElementById('top-tools');
    if (top && !doc.getElementById('back-btn')) top.insertBefore(h('button', { type: 'button', id: 'back-btn', class: 'btn small ghost', title: 'ひとつ前の画面へ', on: { click: back } }, '← 戻る'), top.firstChild);
    if (tools && !doc.getElementById('theme-btn')) {
      tools.appendChild(h('button', { type: 'button', id: 'theme-btn', class: 'btn small ghost', on: { click: flipTheme } }));
      tools.appendChild(h('button', { type: 'button', id: 'color-btn', class: 'btn small ghost', title: '全体の色を変える', on: { click: colorDialog } }, h('span', { class: 'swatch', 'aria-hidden': 'true' }), '色'));
    }
    if (brand && !doc.getElementById('menu-btn')) {
      brand.appendChild(h('button', { type: 'button', id: 'menu-btn', class: 'menu-btn', 'aria-label': 'メニュー（画面の一覧）', 'aria-controls': 'nav', 'aria-expanded': 'false', on: { click: function () { App.toggleMenu('#menu-btn'); } } }, h('span', { 'aria-hidden': 'true' }, root.KDIcons.svg('menu'))));
    }
    var b = doc.getElementById('back-btn'); if (b) b.hidden = trail.length < 2 && (root.location.hash || '#home') === '#home';
    var t = doc.getElementById('theme-btn'); if (t) { t.textContent = isDark() ? '明るくする' : '暗くする'; t.title = '画面の明るさを切り替える'; }
    var nav = doc.getElementById('nav');
    if (nav && !doc.getElementById('nav-close')) nav.insertBefore(h('button', { type: 'button', id: 'nav-close', class: 'btn small ghost', on: { click: function () { closeMenu(true); } } }, '× メニューを閉じる'), nav.firstChild);
    menuState();
  }
  doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && doc.body.classList.contains('nav-open') && !doc.querySelector('dialog[open]')) closeMenu(true); });
  doc.addEventListener('click', function (e) { if (doc.body.classList.contains('nav-open') && !e.target.closest('#nav,#menu-btn,#mobilebar')) closeMenu(false); });

  // 上に残る帯の高さを測り、表のタブと移動先がその下に来るようにする
  function stick() {
    var on = ['.topbar', '.sidebar'].map(function (q) { return doc.querySelector(q); }).filter(function (e) { return e && root.getComputedStyle(e).position === 'sticky' && e.offsetHeight < root.innerHeight / 2; })[0];
    doc.documentElement.style.setProperty('--stick', (on ? Math.floor(on.getBoundingClientRect().height) : 0) + 'px');
  }
  root.addEventListener('resize', stick);

  // ---- はじめて開いた画面の短い説明 ----
  function seen() { return (String(St.settings().tipsSeen || '') + ',' + St.mark('tips')).split(','); }
  function markSeen(id) { var s = seen(); if (s.indexOf(id) < 0) { s.push(id); St.mark('tips', s.filter(Boolean).join(',')); } }
  var closedNow = Object.create(null);
  // 説明の外を押したら、読み終えたものとして消す（下のボタンの邪魔をしない。もう一度見るときは「この画面の使い方」）
  var closeTip = null;
  doc.addEventListener('pointerdown', function (e) { if (closeTip && doc.getElementById('tip') && !e.target.closest('#tip,.topbar,dialog')) closeTip(); });
  function dropTip() { var o = doc.getElementById('tip'); if (o) o.remove(); }
  function tip(id) {
    dropTip(); var g = HELP[id];
    if (!g || St.settings().tips === false || !St.get().introSeen || closedNow[id] || seen().indexOf(id) >= 0) return;
    var m = KD.mods.filter(function (x) { return x.id === id; })[0], name = id === 'home' ? 'ホーム' : id === 'settings' ? '設定・バックアップ' : m ? m.title : '';
    function close() { closedNow[id] = 1; markSeen(id); dropTip(); }
    closeTip = close;
    doc.body.appendChild(h('aside', { id: 'tip', class: 'tip', role: 'note', 'aria-label': '画面の説明' },
      h('div', { class: 'tip-head' }, h('strong', null, kana() ? 'ここは' : name), h('button', { type: 'button', class: 'dlg-x', 'aria-label': '説明を消す', on: { click: close } }, '×')),
      h('p', null, U.k(g.s, g.k)),
      h('div', { class: 'btn-row tight' }, h('button', { type: 'button', class: 'btn small', on: { click: close } }, '閉じる'), h('a', { class: 'btn small ghost', href: '#guide', on: { click: close } }, U.k('使い方を見る', 'つかいかた')))));
  }

  // ---- 公開サイトで開いたとき ----
  function trialBar(main) {
    if (!St.webPage()) return;
    var file = root.location.pathname.split('/').pop() || '', ok = /^komorebi-[a-z]{2,20}\.html$/.test(file), trial = St.isTrial();
    main.insertBefore(h('div', { class: 'notice trial', role: 'note' },
      h('div', null, h('strong', null, trial ? 'ここは、お試し用の画面です。' : '公開サイトで開いています。'),
        h('p', { class: 'small' }, trial ? '入れた内容は外へ送らず、このタブの中にだけ置いています。タブを閉じると消えます。実際に使うときは、ダウンロードしたファイルを開いてください。お試し中は、ほんとうの名前や金額を入れないでください。' : '記録はこの端末のブラウザの中だけにあり、外へは送っていません。続けて使うなら、全体バックアップを保存し、ダウンロードしたファイルで復元するのがおすすめです。')),
      ok ? h('a', { class: 'btn small', href: file, download: file }, 'この版をダウンロード') : null), main.firstChild);
  }

  // 「この画面の使い方」ボタンの中身
  function help(id) {
    var g = HELP[id] || HELP.home, on = kana();
    return h('div', null, h('p', null, U.k(g.s, g.k)), on && g.k && !g.howk ? null : list(on && g.howk ? g.howk : g.how), h('p', { class: 'small muted' }, U.k('入れたら、上の帯の保存の表示を確かめてください。ほかの画面の説明は「使い方」にまとめてあります。', 'こまったら、しえんしゃさんに きいてください。')));
  }

  // ---- 使い方の画面 ----
  function list(items, cls) { return h('ol', { class: 'list ' + (cls || '') }, items.map(function (x) { return h('li', null, x); })); }
  function view() {
    var v = h('div'), K = U.k, on = kana();
    v.appendChild(App.viewHead(K('使い方', 'つかいかた'), K(App.editionLabel + 'の使い方です。上から3つだけ読めば始められます。', 'うえから よめば、すぐに つかえます。')));
    v.appendChild(U.card(K('この版の1日と1か月', 'まいにちの つかいかた'), { wide: true, cls: 'accent' }, h('dl', { class: 'flow' }, (FLOW[St.EDITION] || FLOW.full).map(function (x) { return [h('dt', null, on ? ({ 'はじめに': 'はじめに', '毎日': 'まいにち', '話すとき': 'はなす とき' }[x[0]] || x[0]) : x[0]), h('dd', null, on && x[2] ? x[2] : x[1])]; }))));
    v.appendChild(U.card(K('どの版でも同じ操作', 'ボタンの つかいかた'), { wide: true }, U.miniTable([K('したいこと', 'したいこと'), K('やり方', 'やりかた')], on ? [['まえに もどる', 'うえの「← もどる」'], ['ほかの がめんを ひらく', 'ひだりの いちらんか「メニュー」'], ['まちがえた', '「もとに もどす」'], ['いろを かえる', 'うえの「いろ」'], ['もじを おおきく する', '「せってい」']] : [
      ['前の画面へ戻る', '上の「← 戻る」（ブラウザの戻るボタンでも同じ）'], ['ほかの画面へ移る', 'パソコンは左の一覧、スマホは右上か右下の「メニュー」'], ['記録を足す・直す', '表の「＋ 追加」、または行を押して開く'], ['まちがえた', '「元に戻す」（Ctrl+Z）。直前の20回まで。画面を閉じると戻せません'],
      ['探す', '「探す・操作」（Ctrl+K）で、画面名や記録の言葉を入れる'], ['色を変える', '上の「色」。明るさは「暗くする／明るくする」'], ['印刷・PDF', '各画面の「印刷」。印刷の画面で「PDFに保存」を選ぶとPDFに'], ['ほかの端末へ移す', '「設定・バックアップ」で保存し、移す先で「復元」']])));
    var ids = ['home', 'desk', 'quicknotes'].concat(KD.mods.filter(function (m) { return m.view && m.nav !== false && ['desk', 'quicknotes'].indexOf(m.id) < 0; }).map(function (m) { return m.id; }), ['settings']);
    v.appendChild(U.card(K('画面ごとの使い方', 'がめんの つかいかた'), { wide: true, desc: K('見たい画面の名前を押すと開きます。', 'なまえを おすと、せつめいが でます。') }, ids.filter(function (id) { return HELP[id]; }).map(function (id) {
      var g = HELP[id], m = KD.mods.filter(function (x) { return x.id === id; })[0], name = id === 'home' ? 'ホーム' : id === 'settings' ? K('設定・バックアップ', 'せってい・バックアップ') : m ? m.title : ''; if (!name) return null;
      return h('details', { class: 'how' }, h('summary', null, name), h('p', null, K(g.s, g.k)), on && !g.howk && g.k ? null : list(on && g.howk ? g.howk : g.how), h('a', { class: 'btn small ghost', href: '#' + id }, K('この画面を開く', 'この がめんを ひらく')));
    })));
    if (!on) {
      v.appendChild(U.card('困ったとき', { wide: true }, h('dl', { class: 'flow' }, [
        ['記録が消えた', 'ファイルの場所や名前を変えると、別のファイルとして扱われて見えなくなることがあります。元の場所・元のブラウザで開き直すか、バックアップから復元してください。'],
        ['「保存できません」と出た', 'すぐに閉じず、全体バックアップを保存します。「設定・バックアップ」の保存容量を見て、古い月を保管ファイルへ移してください。'],
        ['ほかのタブと競合と出た', '同じ版を2つのタブで開いています。今のタブの内容をバックアップしてから閉じ、もう一方で続けます。'],
        ['ロックのパスフレーズを忘れた', '作者にも開けません。暗号化していないバックアップか、覚えているパスフレーズのバックアップから復元します。'],
        ['停電・故障・災害に備えたい', '全体バックアップを、パソコンとは別のUSBメモリなどにも1つ置きます。連絡先・期限・受け取っている制度など、画面が開けないと困るものは、印刷して紙でも持っておきます。印刷した紙とバックアップは、人に見られない場所へ。'],
        ['消費税の税率が変わる', '「設定・バックアップ」の「消費税の税率」で決めます。はじめは国の予定どおりに日付で切り替わり、「自分で決める」にすると、始める日と%を12段まで入れられます。入れ終わった帳簿と請求書の税率は変わりません。'],
        ['金額が古い', '年金・手当などは「最新情報に更新」。計算のしかたは、新しい版のファイルに替えると変わります（先にバックアップ）。']].map(function (x) { return [h('dt', null, x[0]), h('dd', null, x[1])]; }))));
      v.appendChild(U.card('AIを使うときの見直し（3か月に1回）', { wide: true, desc: 'このツールはAIにつながっていません。書き出した依頼文やファイルを、自分でAIに渡して使います。AIの料金・上限・学習の設定は、よく変わります。' }, list([
        '使っているAIの公式ページで、料金・使える回数・データの扱い（学習に使うか、切る方法）を見直す。', '渡してよい情報を決め直す。氏名・診断名・取引先名・口座・パスワードは渡さない。', 'AIの答えに出た金額・制度・法律は、公式ページで1つずつ確かめてから使う。', '使っていない連携や、長く開いていないAIのアカウントを片づける。']),
        h('p', { class: 'small muted' }, St.settings().aiReviewed ? '前回の見直し：' + St.settings().aiReviewed : 'まだ見直しの記録がありません。'),
        h('button', { type: 'button', class: 'btn small ghost', on: { click: function () { St.setSetting('aiReviewed', root.Calc.today()); App.render(); U.toast('見直した日を記録しました。3か月たつと、ホームでお知らせします'); } } }, '今日、見直した')));
      v.appendChild(U.card('画面の説明', null, App.form([App.field('はじめて開いた画面で、短い説明を出す', App.set('tips', 'check'))]), h('button', { type: 'button', class: 'btn small ghost', on: { click: function () { closedNow = Object.create(null); St.setSetting('tipsSeen', ''); St.mark('tips', ''); U.toast('もう一度、画面ごとに説明が出ます'); } } }, '説明をもう一度出す')));
    }
    v.appendChild(h('p', null, h('a', { href: '#info' }, K('注意事項・免責・プライバシー', 'たいせつな おしらせ'))));
    return v;
  }
  App.extra.guide = { title: '使い方', view: view };

  // 設定の画面：色と見やすさ
  App.colorField = function () { return h('div', { class: 'field' }, h('span', null, '全体の色'), swatches()); };

  var prior = App.render;
  App.render = function () {
    prior();
    if (!St.get() || (App.isSoftLocked && App.isSoftLocked())) return;
    var id = (root.location.hash || '#home').slice(1) || 'home', main = doc.getElementById('main'); if (!main.firstChild) return;
    bar(); trialBar(main); if (!U.kanaOn()) root.JaWrap.apply(main); stick();
    var r = St.settings().aiReviewed;
    if (id === 'home' && r && root.Calc.daysUntil(r) <= -90) { var a = main.querySelector('.view-head'); if (a) a.parentNode.insertBefore(h('div', { class: 'notice warn-line' }, 'AIの料金・データの扱いを見直してから3か月たちました。', ' ', h('a', { class: 'btn small', href: '#guide' }, '見直す')), a.nextSibling); }
    if (id === 'info' && kana()) main.querySelector('.view-head').after(U.card('さきに よんで ください', { wide: true, cls: 'accent' }, h('ul', { class: 'list' }, ['かいた ことは、この なかだけに のこります。インターネットには おくりません。', 'けいさんや ひづけは、めやすです。だいじな ことは、しえんしゃさんや まどぐちに きいてください。', 'ほんとうの なまえ・じゅうしょ・でんわ・あいことばは、かかないで ください。', 'したの ながい ぶんは、しえんしゃさんと いっしょに よんで ください。'].map(function (x) { return h('li', null, x); }))));
    if (id === 'settings' && kana() && St.EDITION === 'user') main.querySelector('.view-head').after(U.card('ここは、しえんしゃさんと いっしょに', { wide: true, cls: 'accent' }, h('ul', { class: 'list' }, ['じぶんで かえて いいのは、「いろ」と「もじの おおきさ」です。', '「バックアップ」は、きろくの うつしを つくる ことです。しえんしゃさんと いっしょに して ください。', '「ぜんぶ けす」ボタンは、ひとりで おさないで ください。'].map(function (x) { return h('li', null, x); }))));
    if (id === 'settings' && kana() && St.EDITION === 'user') {
      var rest = h('details', { class: 'card wide', id: 'with-staff' }, h('summary', null, 'しえんしゃさんが つかう せってい（かんじが あります）'));
      Array.prototype.slice.call(main.querySelectorAll('section.card')).forEach(function (c) { if (['ここは、しえんしゃさんと いっしょに', '全体バックアップ', '色と見やすさ', 'データの削除'].indexOf(c.getAttribute('aria-label')) < 0) rest.appendChild(c); });
      main.appendChild(rest);
    }
    tip(id);
  };
  root.Guide = { help: help, HELP: HELP, FLOW: FLOW, COLORS: COLORS };
})(this);
