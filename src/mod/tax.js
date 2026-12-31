/*
 * こもれびデスク — 帳簿・確定申告
 * 帳簿（税込経理）→ 年のまとめ → 収支内訳書・青色申告決算書に写す金額 → 税額の概算、までを1画面で。
 * 計算は概算。最終的な申告内容は国税庁の「確定申告書等作成コーナー」や会計ソフト・専門家で確認する。
 */
(function (root) {
  'use strict';
  var U = root.UI, h = U.h, C = root.Calc, St = root.Store, num = C.num, yen = C.yen, KD = root.KD;
  function A() { return root.App; }

  var EXPENSES = ['租税公課', '荷造運賃', '水道光熱費', '旅費交通費', '通信費', '広告宣伝費', '接待交際費', '損害保険料', '修繕費', '消耗品費', '減価償却費', '福利厚生費',
    '給料賃金', '外注工賃', '利子割引料', '地代家賃', '貸倒金', '支払手数料', '研修費', '新聞図書費', '会議費', '車両費', '雑費'];
  var INCOMES = ['売上', '雑収入', '家事消費'];
  var KINDS = ['売上', '経費', '仕入', '雑収入・家事消費'];
  var JOBS = {
    writer: ['ライター・編集', '通信費、新聞図書費、消耗品費（PC周辺）、自宅の家賃・光熱費の按分', '原稿料・講演料は源泉徴収の対象。入金が請求額より少ないときは、差額を「源泉徴収税額」に入れる。'],
    designer: ['デザイナー・イラストレーター', '消耗品費（画材・素材）、支払手数料（素材サイト・ソフト）、減価償却費（PC・タブレット）', 'デザイン料・挿絵の報酬は源泉徴収の対象になることが多い。'],
    engineer: ['エンジニア・開発', '通信費（サーバー・ドメイン）、減価償却費（PC）、研修費、新聞図書費', 'システム開発の報酬は原則として源泉徴収の対象外（契約内容で異なる）。'],
    media: ['動画編集・写真', '減価償却費（カメラ・PC）、消耗品費、支払手数料（ソフト）、旅費交通費', '雑誌・広告などの印刷物に載せる写真の報酬は、源泉徴収の対象。'],
    translator: ['翻訳・通訳', '新聞図書費（辞書）、通信費、研修費', '翻訳料・通訳料は源泉徴収の対象。'],
    teacher: ['講師・コーチ', '旅費交通費、会議費、広告宣伝費、地代家賃（会場）', '講演料・講師謝金は源泉徴収の対象。'],
    beauty: ['美容師・ネイル（業務委託・面貸し）', '消耗品費（ハサミ・道具）、研修費、旅費交通費、支払手数料', '源泉徴収されているかは支払明細で確認し、されていれば帳簿の「源泉徴収税額」に入れる。'],
    handmade: ['ハンドメイド・物販', '仕入（材料・商品）、荷造運賃、支払手数料（販売サイト）、広告宣伝費', '年末に在庫を数えて「期末棚卸」に入れると、売上原価が正しく出る。'],
    therapist: ['セラピスト・整体・ヨガ', '地代家賃（施術室）、消耗品費（タオル・オイル）、広告宣伝費、研修費', '自宅開業は家賃・光熱費を面積や使用時間で按分する。'],
    delivery: ['配達・運送（軽貨物など）', '車両費（燃料）、修繕費、損害保険料、減価償却費（車両）、通信費', '車を私用でも使うなら、走行距離などで按分する。'],
    office: ['事務代行・データ入力', '通信費、消耗品費、減価償却費（PC）', '在宅の作業スペースは按分する。'],
    shop: ['小売店・飲食店', '仕入、給料賃金、地代家賃、水道光熱費、消耗品費、支払手数料（キャッシュレス）', '軽減税率（飲食料品など）と標準税率の売上を分けて記録する。'],
    other: ['その他・個人経営', '業種に合わせて科目を選ぶ', '必要経費に該当するか確認し、証拠と按分根拠を保存してください。']
  };
  var thisYear = new Date().getFullYear(), defaultYear = new Date().getMonth() < 3 ? thisYear - 1 : thisYear;

  var cols = {
    ledger: {
      title: '帳簿（売上・経費）', desc: '金額は税込で入力（税込経理）。自宅と兼用の出費は「事業割合」を入れると、その分だけ経費になります。証憑（領収書・請求書・電子データ）の保管場所も書いておくと、税務調査や見直しのときに困りません。',
      fields: [
        { k: 'date', label: '日付', type: 'date' }, { k: 'kind', label: '区分', type: 'select', options: KINDS },
        { k: 'account', label: '科目', type: 'select', options: [''].concat(INCOMES, ['仕入'], EXPENSES) }, { k: 'partner', label: '取引先' },
        { k: 'item', label: '内容' }, { k: 'amount', label: '金額（税込）', type: 'yen' }, root.VAT.field(),
        { k: 'ratio', label: '事業割合%', type: 'pct' }, { k: 'withheld', label: '源泉徴収税額', type: 'yen' },
        { k: 'pay', label: '支払・受取', type: 'select', options: ['銀行振込', '現金', 'カード', '電子マネー', '未収', '未払'] }, { k: 'evidence', label: '証憑の保管場所' }, { k: 'source', label: '転記元' }
      ]
    },
    assets: {
      title: '固定資産（減価償却）', desc: '10万円以上のパソコン・カメラ・車など。定額法の概算と、その年の必要経費を出します。少額特例は、2026年4月1日以後に買ったものは40万円未満、それより前は30万円未満で、青色申告の人が1年に合計300万円まで使えます（2029年3月31日まで）。条件に合わない方法を選んだとき、合計が300万円を超えたとき、青色申告の区分が「なし」の年は、定額法で計算して知らせます（年の途中で始めた・やめた年は、300万円も月割りになります）。',
      fields: [
        { k: 'name', label: '名称' }, { k: 'acquired', label: '使い始めた日', type: 'date' }, { k: 'cost', label: '取得価額', type: 'yen' },
        { k: 'life', label: '耐用年数', type: 'number' }, { k: 'method', label: '方法', type: 'select', options: ['定額法', '一括償却（3年）', '少額特例（全額・青色のみ）'] },
        { k: 'businessRatio', label: '事業割合%', type: 'pct' }, { k: 'memo', label: 'メモ' }
      ]
    },
    taxDocs: {
      title: '申告の準備チェック', desc: '集める書類と期限。終わったらチェック。',
      fields: [{ k: 'item', label: '項目' }, { k: 'due', label: '期限', type: 'date' }, { k: 'done', label: '済', type: 'check' }, { k: 'memo', label: 'メモ' }]
    }
  };
  var METHOD = { '定額法': 'straight', '一括償却（3年）': 'lump3', '少額特例（全額・青色のみ）': 'small' };

  // 控除・棚卸・消費税などの手入力は、年分ごとに別々に持つ。年分が変わったら今までの分をしまい、その年の分を出す
  var PER_YEAR = ['blue', 'salary', 'pensionKind', 'pensionAnnual', 'over65', 'socialInsurance', 'otherDeductions', 'medicalManual', 'medicalReimbursed', 'disabilityKind', 'dependentsDisabled', 'businessTaxRate', 'businessMonths', 'withheldManual', 'vatRegistered', 'vatMethod', 'simpleKind', 'inputTax', 'inventoryStart', 'inventoryEnd'];
  function ts() { var s = St.modSettings('tax'), y = num(s.year) || defaultYear; if (s.valuesYear !== y) switchYear(s, y); return s; }
  function switchYear(s, y) {
    var old = num(s.valuesYear), kept; s.valuesYear = y; if (!old) return;
    try { kept = JSON.parse(s.byYear || '{}') || {}; } catch (e) { kept = {}; }
    kept[old] = PER_YEAR.map(function (k) { return s[k]; }).concat(!!s.yearCopied); // 最後の1つは「まだ見直していない」印
    var mine = kept[y], base = KD.modDefaults.tax;
    if (Array.isArray(mine)) { PER_YEAR.forEach(function (k, i) { if (typeof mine[i] === typeof base[k]) s[k] = mine[i]; }); s.yearCopied = mine[PER_YEAR.length] === true; }
    else { if (y === old + 1) { s.inventoryStart = s.inventoryEnd; s.inventoryEnd = 0; } s.yearCopied = true; }
    var years = Object.keys(kept).filter(function (k) { return /^\d{4}$/.test(k); }).sort().slice(-6), out = {}; years.forEach(function (k) { out[k] = kept[k]; }); s.byYear = JSON.stringify(out);
  }
  function yearOf(r) { return String(r.date || '').slice(0, 4); }
  function ratioOf(r) { var x = r.ratio === '' || r.ratio === undefined ? 100 : num(r.ratio); return Math.min(100, Math.max(0, x)) / 100; }
  // 事業割合をかけた額（1円未満は切り捨て。返金のマイナスも、もとの経費と同じ額になるようにする）
  function partOf(r) { var x = r.ratio === '' || r.ratio === undefined ? 100 : Math.min(100, Math.max(0, num(r.ratio))); return Math.trunc(Math.round(num(r.amount) * x * 100) / 10000); }
  // 少額特例は、その年に買った分の合計300万円まで。超える分と、青色申告でない年の分は、定額法で計算して知らせる
  function yearValue(y, key) { var s = ts(), kept; if (num(s.valuesYear) === num(y)) return s[key]; try { kept = JSON.parse(s.byYear || '{}')[y]; } catch (e) { kept = null; } return Array.isArray(kept) ? kept[PER_YEAR.indexOf(key)] : undefined; }
  function smallOver() {
    var sum = Object.create(null), out = Object.create(null);
    St.rows('assets').filter(function (a) { return METHOD[a.method] === 'small' && num(a.cost) && a.acquired && !/対象外/.test(C.depreciationWarning({ cost: a.cost, acquired: a.acquired, method: 'small' })); })
      .sort(function (a, b) { return a.acquired < b.acquired ? -1 : a.acquired > b.acquired ? 1 : 0; }).forEach(function (a) {
        var y = yearOf({ date: a.acquired });
        if (yearValue(y, 'blue') === '0') { out[a._id] = '青色申告の年だけ使えます。定額法で計算しています'; return; }
        if ((sum[y] || 0) + num(a.cost) > 3000000) { out[a._id] = 'この年の合計が300万円を超えます。定額法で計算しています'; return; }
        sum[y] = (sum[y] || 0) + num(a.cost);
      });
    return out;
  }
  function depOf(a, y, over) { return C.depreciation({ cost: a.cost, acquired: a.acquired, life: a.life, method: (over || smallOver())[a._id] ? 'straight' : METHOD[a.method] || 'straight', businessRatio: a.businessRatio === '' ? 100 : a.businessRatio }, y); }
  function medicalOfYear(y) {
    if (!KD.has('health')) return { paid: num(ts().medicalManual), fromHealth: false };
    var list = St.rows('medical').filter(function (r) { return String(r.date).slice(0, 4) === String(y); });
    var n = C.medicalNet(list);
    var mine = num(ts().medicalManual), left = Math.max(0, mine - num(ts().medicalReimbursed)); // 手入力の補てんは、手入力の医療費からだけ引く
    return { paid: n.paid + mine, net: n.net + left, back: n.back, fromHealth: true, rows: list };
  }
  function summary(y) {
    var list = St.rows('ledger').filter(function (r) { return yearOf(r) === String(y); }), s = ts();
    var out = { sales: 0, misc: 0, purchases: 0, exp: Object.create(null), withheld: 0, byPartner: Object.create(null), monthly: [], vatSales: [], vatMisc: 0, vatPaid: 0, wrongRate: [], count: list.length }, V = root.VAT, vat = Object.create(null);
    for (var i = 0; i < 12; i++) out.monthly.push({ sales: 0, purchases: 0 });
    list.forEach(function (r) {
      var amt = num(r.amount), m = +String(r.date).slice(5, 7) - 1;
      if (!V.valid(r.date, r.taxRate)) out.wrongRate.push(r);
      if ((r.kind === '仕入' || r.kind === '経費') && V.okRate(r.taxRate)) out.vatPaid += C.taxIn(amt * ratioOf(r), r.taxRate);
      // 雑収入・家事消費も、税率を入れた行は課税の売上に数える（利息・還付金などは「対象外」にしてもらう）
      if ((r.kind === '売上' || r.kind === '雑収入・家事消費') && V.okRate(r.taxRate) && Number(r.taxRate) > 0) { var sp = V.special(r.date, r.taxRate), vk = r.taxRate + (sp ? 's' : ''); (vat[vk] = vat[vk] || { rate: Number(r.taxRate), special: sp, gross: 0 }).gross += amt; if (r.kind !== '売上') out.vatMisc += amt; }
      if (r.kind === '売上') {
        out.sales += amt; if (m >= 0) out.monthly[m].sales += amt;
        var w = num(r.withheld); if (w) { out.withheld += w; out.byPartner[r.partner || '（未記入）'] = (out.byPartner[r.partner || '（未記入）'] || 0) + w; }
      } else if (r.kind === '雑収入・家事消費') { out.misc += amt; }
      else if (r.kind === '仕入') { var p = partOf(r); out.purchases += p; if (m >= 0) out.monthly[m].purchases += p; }
      else if (r.kind === '経費') { var a = r.account && EXPENSES.indexOf(r.account) >= 0 ? r.account : '雑費'; out.exp[a] = (out.exp[a] || 0) + partOf(r); }
    });
    out.vatSales = Object.keys(vat).map(function (k) { return vat[k]; }).sort(function (a, b) { return b.rate - a.rate; }); out.vatPaid = Math.floor(out.vatPaid);
    var dep = 0;
    var over = smallOver(); St.rows('assets').forEach(function (a) { dep += depOf(a, y, over).expense; });
    if (dep) out.exp['減価償却費'] = (out.exp['減価償却費'] || 0) + dep;
    out.depreciation = dep;
    out.cogs = Math.max(0, num(s.inventoryStart) + out.purchases - num(s.inventoryEnd));
    out.expTotal = Object.keys(out.exp).reduce(function (a, k) { return a + out.exp[k]; }, 0);
    out.revenue = out.sales + out.misc;
    out.profit = out.revenue - out.cogs - out.expTotal;
    return out;
  }
  function vatMethod(y) { var s = ts(); if (s.vatMethod !== 'auto') return s.vatMethod; var r = C.taxYearRule(y); return r.exact ? r.rule.vat.kind : (y >= 2027 && y <= 2028 ? '3wari' : 'simple'); }
  function estimate(y) {
    var s = ts(), sm = summary(y), med = medicalOfYear(y);
    return C.taxEstimate({ year: y, businessSales: sm.revenue, businessExpense: sm.cogs + sm.expTotal, blue: s.blue, salary: s.salary, pensionKind: s.pensionKind, pensionAnnual: s.pensionAnnual,
      over65: s.over65, socialInsurance: s.socialInsurance, otherDeductions: s.otherDeductions, medicalPaid: med.net === undefined ? med.paid : med.net, medicalReimbursed: med.net === undefined ? s.medicalReimbursed : 0,
      disabilityKind: s.disabilityKind, dependentsDisabled: s.dependentsDisabled, businessTaxRate: s.businessTaxRate, businessMonths: s.businessMonths, withheld: sm.withheld + num(s.withheldManual) }, St.rates());
  }

  function sample(H) {
    var y = String(new Date().getFullYear()), rows = [], partners = ['サンプル商事（架空）', 'こもれび食堂（架空）', 'ひだまり工房（架空）', 'みどり公民館（架空）'];
    // 1〜3月は前の年の申告の時期。前の年の1年分も入れて、申告の画面が0円にならないようにする
    var start = new Date().getMonth(), months = [], ty = String(defaultYear);
    if (ty !== y) for (var q = 0; q < 12; q++) months.push([ty, q]);
    for (q = 0; q <= start; q++) months.push([y, q]);
    months.forEach(function (ym) {
      var m = ym[1], mm = ym[0] + '-' + C.pad(m + 1);
      partners.slice(0, H.int(2, 4)).forEach(function (p, i) {
        var amt = H.round(H.int(90000, 260000), 1000), w = i % 2 === 0 ? C.withholding(Math.round(amt / 1.1)) : 0;
        rows.push({ date: mm + '-' + C.pad(H.int(20, 28)), kind: '売上', account: '売上', partner: p, item: (i % 2 === 0 ? '木工教室の講師料' : H.pick(['展示台の製作', '棚の取付', '椅子の張り替え'])) + '（' + (m + 1) + '月分）', amount: amt, taxRate: '10', ratio: 100, withheld: w, pay: '銀行振込', evidence: '請求書フォルダ', source: '' });
      });
      [['通信費', 'スマホ料金', 6400, 60], ['消耗品費', '刃物の研ぎ直し', 3000, 100], ['地代家賃', '工房の家賃', 68000, 100], ['水道光熱費', '工房の電気代', H.int(9000, 15000), 100], ['荷造運賃','見本商品の発送',H.int(600,1500),100], ['広告宣伝費','架空の展示案内の印刷',H.int(2000,4500),100], ['消耗品費','梱包材の補充',H.int(900,2200),100], ['新聞図書費', '図面集', H.int(1500, 4000), 100], ['消耗品費', 'ねじ・接着剤', H.int(800, 3500), 100]].forEach(function (e) {
        if (e[0] === '新聞図書費' && H.chance(0.5)) return;
        rows.push({ date: mm + '-' + C.pad(H.int(1, 27)), kind: '経費', account: e[0], partner: '', item: e[1], amount: e[2], taxRate: '10', ratio: e[3], withheld: 0, pay: e[0] === '地代家賃' ? '銀行振込' : 'カード', evidence: 'レシート箱・カード明細', source: '' });
      });
      if (H.chance(0.35)) rows.push({ date: mm + '-' + C.pad(H.int(1, 27)), kind: '経費', account: '旅費交通費', partner: '', item: '下見の交通費', amount: H.int(400, 1600), taxRate: '10', ratio: 100, withheld: 0, pay: '電子マネー', evidence: '交通系ICの履歴', source: '' });
    });
    y = ty; var ny = +y + 1;
    return {
      ledger: rows,
      assets: [{ name: '軽トラック（例）', acquired: y + '-02-10', cost: 1150000, life: 4, method: '定額法', businessRatio: 80, memo: '' }, { name: '電動の測定器（例）', acquired: y + '-05-20', cost: 128000, life: 5, method: '少額特例（全額・青色のみ）', businessRatio: 100, memo: '特例の適用期限・取得価額・対象者・年間上限を公式情報で確認' }],
      taxDocs: [
        { item: '国民年金保険料の控除証明書（11月ごろ届く）', due: y + '-12-31', done: false, memo: '' }, { item: '生命保険料・地震保険料の控除証明書', due: y + '-12-31', done: false, memo: '' },
        { item: '年末の在庫を数える（物販がある場合）', due: y + '-12-31', done: false, memo: '期末棚卸' }, { item: '医療費の領収書をまとめる', due: ny + '-02-10', done: false, memo: '体調・通院の画面からCSV' },
        { item: 'ふるさと納税の受領書（寄附金受領証明書）', due: ny + '-02-10', done: false, memo: '' }, { item: '給与の源泉徴収票', due: ny + '-02-10', done: false, memo: '' },
        { item: 'e-Taxの準備（マイナンバーカード・読み取りできるスマホ）', due: ny + '-02-15', done: false, memo: '' },
        { item: '所得税の確定申告（提出・納付）', due: ny + '-03-15', done: false, memo: '期限が土日なら翌平日' }, { item: '消費税の確定申告（課税事業者だけ）', due: ny + '-03-31', done: false, memo: '' }
      ]
    };
  }

  // ---- 画面 ----
  function yearSelect() {
    var opts = [[0, '自動（今は' + C.warekiYear(defaultYear) + '年分）']]; for (var y = Math.max(2027, thisYear); y >= 2025; y--) opts.push([y, C.warekiYear(y) + '年分（' + y + '）']);
    return A().set('mod.tax.year', 'select', { options: opts, numeric: true, render: true });
  }
  function blueSelect(y) { return A().set('mod.tax.blue', 'select', { options: (function () { var o = C.taxYearRule(y).rule.blue.map(function (b) { return [b[0], b[2]]; }); if (!o.some(function (b) { return b[0] === String(ts().blue); })) o.unshift([String(ts().blue), 'この年分にはない区分（控除なしで計算中）']); return o; })() }); }
  function lineItems(sm) {
    var rows = [['売上（収入）金額', sm.sales], ['家事消費・雑収入', sm.misc], ['期首商品棚卸高', num(ts().inventoryStart)], ['仕入金額', sm.purchases], ['期末商品棚卸高', num(ts().inventoryEnd)], ['売上原価', sm.cogs]];
    EXPENSES.forEach(function (k) { if (sm.exp[k]) rows.push([k, sm.exp[k]]); });
    rows.push(['経費の合計', sm.expTotal], ['差引金額（青色申告特別控除前の所得）', sm.profit]);
    return rows;
  }
  function taxName(y) { return y >= 2027 ? '所得税（特別税込・概算）' : '所得税（復興税込・概算）'; }
  function view() {
    var s = ts(), y = num(s.year) || defaultYear, v = h('div'), live = A().live, rule = C.taxYearRule(y);
    v.appendChild(A().viewHead('帳簿・確定申告', '日々の帳簿から、申告書に写す金額まで。税込経理・概算です。', h('label', { class: 'month-pick' }, '年分 ', yearSelect())));
    if (!rule.exact) v.appendChild(h('p', { class: 'warn' }, C.warekiYear(y) + '年分のルールはまだ入っていません。' + rule.rule.label + 'のルールで計算しています。計算のしかたは、新しい版のファイルに替えると変わります。正しい額は国税庁のサイトで確認してください。'));
    var job = JOBS[s.job] || JOBS.other;
    v.appendChild(A().grid(
      U.card(C.warekiYear(y) + '年分のまとめ', { wide: true, cls: 'accent' }, live(function () {
        var sm = summary(y), e = estimate(y);
        return h('div', null, h('div', { class: 'stats' },
          U.stat('収入（売上＋雑収入）', yen(sm.revenue), sm.count + '件の記帳'), U.stat('売上原価＋経費', yen(sm.cogs + sm.expTotal), '按分後'),
          U.stat('所得（青色控除後）', yen(e.businessIncome), '青色申告特別控除 ' + yen(e.blueDeduction)),
          U.stat('源泉徴収された税額', yen(sm.withheld + num(s.withheldManual)), '申告で精算される'),
          U.stat(taxName(y), yen(e.incomeTax), e.incomeTaxDue < 0 ? '還付の見込み ' + yen(-e.incomeTaxDue) : '納付の見込み ' + yen(e.incomeTaxDue), e.incomeTaxDue < 0 ? 'good' : ''),
          U.stat('住民税（概算）', e.residentExempt ? '非課税の見込み' : yen(e.residentTax), e.residentExemptUnsure ? '市区町村によっては均等割がかかります。扶養がいる人は目安が上がります' : '翌年度に課税')),
          h('p', { class: 'warn small' }, 'このツールは複式簿記・貸借対照表・優良な電子帳簿の要件を満たす会計ソフトではありません。青色申告控除は他の帳簿を含め適用要件を満たす場合だけ選択してください。令和9年分の10万円控除には前々年の収入要件等があります。税額は配偶者・扶養・住宅ローン・税額控除等を自動反映しない概算です。'), h('p', { class: 'small' }, '給与と、税金がかかる年金（老齢年金など）の両方がある人は、給与の所得から最大10万円を引ける「所得金額調整控除」が使えることがあります。この計算には入れていません。くわしくは ', U.extLink('https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1411.htm', '国税庁：所得金額調整控除'), '。'), h('p', { class: 'muted small' }, e.yearLabel + 'のルール（基礎控除 ' + yen(e.basicDeduction) + '）で計算。国民健康保険料は市区町村ごとに違うため計算しません。'));
      })),
      U.card('申告のしかた', null, A().form([
        A().field('青色申告特別控除', blueSelect(y), y >= 2027 ? '令和9年分から75万・65万・10万円の区分に変わります' : '65万円はe-Tax（または優良な電子帳簿）が条件'),
        A().field('職種', A().set('mod.tax.job', 'select', { render: true, options: Object.keys(JOBS).map(function (k) { return [k, JOBS[k][0]]; }) }))]),
        h('p', { class: 'small' }, h('strong', null, 'よく使う経費：'), job[1]), h('p', { class: 'small' }, h('strong', null, '注意：'), job[2])),
      U.card('収支内訳書・青色申告決算書に写す金額', { wide: true, action: h('button', { type: 'button', class: 'btn small ghost', on: { click: function () {
        var sm = summary(y), rows = [['項目', '金額']].concat(lineItems(sm));
        sm.monthly.forEach(function (x, i) { rows.push([(i + 1) + '月 売上', x.sales], [(i + 1) + '月 仕入', x.purchases]); });
        Object.keys(sm.byPartner).forEach(function (p) { rows.push(['源泉徴収税額：' + p, sm.byPartner[p]]); });
        U.saveFile('確定申告まとめ_' + y + '.csv', C.toCSV(rows), 'text/csv').then(function (ok) { if (ok) U.toast(ok === true ? 'まとめをCSVで保存しました' : 'まとめCSVのダウンロードを開始しました（保存先はブラウザで確認）'); });
      } } }, 'まとめをCSV') }, live(function () {
        var sm = summary(y);
        return h('div', { class: 'two-col' },
          U.miniTable(['項目', '金額'], lineItems(sm).map(function (r) { return [r[0], yen(r[1])]; }), [1]),
          h('div', null, h('h4', null, '月別の売上・仕入'), U.miniTable(['月', '売上', '仕入'], sm.monthly.map(function (x, i) { return [(i + 1) + '月', yen(x.sales), yen(x.purchases)]; }), [1, 2]),
            h('h4', null, '取引先別の源泉徴収税額'), Object.keys(sm.byPartner).length ? U.miniTable(['取引先', '源泉徴収税額'], Object.keys(sm.byPartner).map(function (p) { return [p, yen(sm.byPartner[p])]; }), [1]) : U.empty('源泉徴収された売上はありません。')));
      }), h('p', { class: 'muted small' }, '確定申告書等作成コーナーや会計ソフトに、この表の金額を写してください。決算書の欄の並びに合わせています。'))));

    // 控除と税額
    if (s.yearCopied) v.appendChild(h('div', { class: 'notice warn-line' }, h('span', null, C.warekiYear(y) + '年分の控除・棚卸・消費税の設定は、前に使っていた年分の値を写したものです。この年の書類を見て直してください。'), ' ', h('button', { type: 'button', class: 'btn small', on: { click: function () { St.setSetting('mod.tax.yearCopied', false); A().render(); } } }, '見直した')));
    var p = 'mod.tax.', F = A().field, S = A().set;
    v.appendChild(U.card('所得控除と税額の概算', { wide: true, desc: '障害年金・遺族年金は非課税なので所得に入れません。障害者控除・医療費控除にも対応。ここに入れた値は、年分ごとに別々に覚えます。' }, A().form([
      F('給与収入（雇用契約・額面年間）', S(p + 'salary', 'number'), 'A型の給与など。B型工賃・事業収入はここに入れず所得区分を確認してください。'),
      F('受け取っている年金', S(p + 'pensionKind', 'select', { options: [['none', 'なし'], ['disability', '障害年金（非課税）'], ['survivor', '遺族年金（非課税）'], ['old', '老齢年金（課税）']] })),
      F('年金の年額', S(p + 'pensionAnnual', 'number')), F('65歳以上', S(p + 'over65', 'check')),
      F('社会保険料（実際に払った額）', S(p + 'socialInsurance', 'number'), '国民年金が免除ならその分は0'),
      F('その他の所得控除', S(p + 'otherDeductions', 'number'), '生命保険料・小規模企業共済・寄附金など'),
      F('医療費（体調・通院の記録以外の分）', S(p + 'medicalManual', 'number'), KD.has('health') ? '通院の記録の「支払った額＋交通費」は自動で合算' : '1年間に支払った医療費'),
      F('保険などで補てんされた額', S(p + 'medicalReimbursed', 'number'), KD.has('health') ? '通院の記録に入れた分はそちらで引いています。ここには、記録に入れていない分だけ' : '治療ごとに、その治療の医療費まで（超えた分は、ほかの医療費から引かない）'),
      F('本人の障害者控除', S(p + 'disabilityKind', 'select', { options: [['none', 'なし'], ['normal', '障害者（27万円）'], ['special', '特別障害者（40万円）']] })),
      F('障害がある扶養親族（人数）', S(p + 'dependentsDisabled', 'number', { min: 0 })),
      F('個人事業税の税率(%)', S(p + 'businessTaxRate', 'select', { numeric: true, options: [[0, '対象外・0%'], [3, '3%'], [4, '4%'], [5, '5%']] }), '業種で異なる'),
      F('この年に事業をした月数', S(p + 'businessMonths', 'number', { min: 1, max: 12 }), '1年を通していれば12。年の途中で始めた・やめた年は、事業税の控除290万円が月割りになります'),
      F('帳簿以外の源泉徴収税額', S(p + 'withheldManual', 'number'), '給与の源泉徴収票の分など'),
      F('期首の在庫（棚卸高）', S(p + 'inventoryStart', 'number')), F('期末の在庫（棚卸高）', S(p + 'inventoryEnd', 'number'), KD.has('shop') ? '小売店の画面から反映できます' : '年末に数えた在庫の原価')
    ]), live(function () {
      var e = estimate(y), med = medicalOfYear(y);
      return h('div', null, h('div', { class: 'stats' },
        U.stat('合計所得金額', yen(e.totalIncome), '事業' + yen(e.businessIncome) + '＋給与' + yen(e.salaryIncome) + '＋雑' + yen(e.miscIncome)),
        U.stat('医療費控除', yen(e.medicalDeduction), '支払った医療費 ' + yen(med.paid) + (med.back ? '／治療ごとに引いた補てん ' + yen(med.back) : '')),
        U.stat('課税される所得', yen(e.taxableIncome)), U.stat(taxName(y), yen(e.incomeTax)),
        U.stat('個人事業税', yen(e.businessTax), '（事業所得−' + yen(e.ownerDeduction) + '）×税率'), U.stat('非課税の年金', yen(e.nonTaxablePension), '所得に含めていません')));
    })));
    // 消費税
    v.appendChild(U.card('消費税（課税事業者の人）', { wide: true }, A().form([
      F('消費税の課税事業者', S(p + 'vatRegistered', 'check', { render: true }), 'インボイスの登録をした人は、みな課税事業者です。登録していなくても、売上や届出で課税事業者になることがあります。2割・3割特例は、登録したために課税事業者になった人などが対象です'),
      F('計算方法', S(p + 'vatMethod', 'select', { options: [['auto', '年分から自動（' + (rule.rule.vat.label) + '）'], ['2wari', '2割特例'], ['3wari', '3割特例'], ['simple', '簡易課税'], ['general', '一般課税']] })),
      F('簡易課税の事業区分', S(p + 'simpleKind', 'select', { numeric: true, options: [[1, '第1種 卸売（90%）'], [2, '第2種 小売（80%）'], [3, '第3種 製造など（70%）'], [4, '第4種 飲食など（60%）'], [5, '第5種 サービス（50%）'], [6, '第6種 不動産（40%）']] })),
      F('一般課税の仕入税額', S(p + 'inputTax', 'number'), 'インボイスのない仕入れは、引ける割合が決まっています（2026年10月から70%、2028年10月から50%、2030年10月から30%、2031年10月からは引けません）')]), root.VAT.line(),
      live(function () {
        if (!ts().vatRegistered) return h('p', { class: 'muted' }, '免税事業者は消費税の申告はありません（基準期間と特定期間の課税売上などが1,000万円以下で、インボイスの登録も課税事業者の届出もしていない場合）。登録していなくても、課税売上が1,000万円を超えた2年後などは申告が必要です。2割・3割特例にも条件があるので、国税庁の案内で確かめてください。');
        var sm = summary(y), m = vatMethod(y), t = C.vatDue(m, sm.vatSales, { kind: ts().simpleKind, inputTax: ts().inputTax }), back = C.vatDue(m, sm.vatSales, { inputTax: ts().inputTax, refund: true }), sp = sm.vatSales.some(function (x) { return x.special; });
        return h('div', null, h('div', { class: 'stats' }, sm.vatSales.length ? sm.vatSales.map(function (x) { return U.stat(x.rate + '%の売上（税込）', yen(x.gross), x.special ? '引き下げ期間の飲食料品' : ''); }) : U.stat('課税の売上（税込）', yen(0)),
          U.stat('納める消費税（概算）', yen(t), { '2wari': '2割特例', '3wari': '3割特例', simple: '簡易課税', general: '一般課税' }[m] || m),
          m === 'general' && back > 0 ? U.stat('戻る見込みの消費税（概算）', yen(back), '還付には申告が必要です。地方消費税も含めた目安') : null,
          sm.vatMisc ? U.stat('うち雑収入・家事消費', yen(sm.vatMisc), '税率を入れた行だけ。利息・還付金・保険金などは、税率を「対象外」にすると入りません') : null,
          m === 'general' ? U.stat('帳簿から出した仕入・経費の消費税', yen(sm.vatPaid), 'インボイスのない分を減らす前の目安。確かめて「仕入税額」に入れてください') : null),
          sp && m !== 'general' ? h('p', { class: 'small muted' }, '引き下げ期間の飲食料品の売上は、簡易課税・2割特例・3割特例では納める税が0円になる計算です（国税庁のQ&A 問3-6）。仕入れで払った税のほうが多い人は、一般課税のほうが得なことがあります。飲食料品を売る人は、2027年4月1日を含む課税期間（個人は令和9年分）のうちに届け出れば、その期間から一般課税や課税事業者に変えられる特例があります。戻せない期間もあるので、国税庁の案内か税務署で確かめてください。') : null);
      }), h('p', { class: 'muted small' }, '2割特例は令和8年9月30日を含む課税期間まで（個人は令和8年分まで）。令和9・10年分は、基準期間の課税売上1,000万円以下の個人に3割特例（令和8年度税制改正）。')));

    v.appendChild(live(function () { var w = summary(y).wrongRate; return w.length ? h('p', { class: 'warn small' }, 'その日の税率にない%の行が' + w.length + '件あります：' + w.slice(0, 5).map(function (r) { return r.date + ' ' + (r.item || r.partner || '（内容なし）') + '（' + r.taxRate + '%）'; }).join('、') + (w.length > 5 ? ' ほか' : '') + '。日付か税率を確かめてください。') : null; }));
    // 1〜3月は前の年の申告が初めに出る。別の年の行が「消えた」と思われないように、件数とボタンを出す
    v.appendChild(live(function () {
      var ty = Number(C.today().slice(0, 4)), n = St.rows('ledger').filter(function (r) { return yearOf(r) === String(ty); }).length; if (y === ty) return null;
      return h('div', { class: 'notice' }, h('span', null, '下の帳簿は' + C.warekiYear(y) + '年分だけを表示中です。' + (n ? '今年（' + C.warekiYear(ty) + '年）の日付の行は' + n + '件あり、消えてはいません。' : '今年（' + C.warekiYear(ty) + '年）の分を入れるときは、年分を切り替えてください。')), ' ', h('button', { type: 'button', class: 'btn small', on: { click: function () { St.setSetting('mod.tax.year', ty); A().render(); } } }, C.warekiYear(ty) + '年分を開く'));
    }));
    v.appendChild(U.table('ledger', {
      filter: function (r) { return !r.date || yearOf(r) === String(y); },
      sort: function (a, b) { return String(b.date).localeCompare(String(a.date)); }, csvName: '帳簿_' + y,
      newRow: function () { return { date: String(y) === C.today().slice(0, 4) ? C.today() : '', kind: '経費', taxRate: root.VAT.rate(String(y) === C.today().slice(0, 4) ? C.today() : y + '-12-31', '10'), ratio: 100, pay: 'カード' }; },
      extraCols: [{ label: '経費になる額', value: function (r) { return r.kind === '経費' || r.kind === '仕入' ? yen(partOf(r)) : '—'; } }]
    }));
    v.appendChild(U.table('assets', { newRow: function () { return { acquired: C.today(), life: 4, method: '定額法', businessRatio: 100 }; }, extraCols: [
      { label: '方法の確認', value: function (a) { return C.depreciationWarning({ cost: a.cost, acquired: a.acquired, method: METHOD[a.method] }) || smallOver()[a._id] || '—'; } },
      { label: y + '年の償却費', value: function (a) { return yen(depOf(a, y).amount); } },
      { label: '必要経費', value: function (a) { return yen(depOf(a, y).expense); } },
      { label: '年末の未償却残高', value: function (a) { return yen(depOf(a, y).bookEnd); } }] }));
    v.appendChild(U.table('taxDocs', { sort: function (a, b) { return String(a.due).localeCompare(String(b.due)); }, extraCols: [{ label: '残り', value: function (r) { var d = C.daysUntil(r.due); return r.done ? '済' : d === null ? '—' : d < 0 ? (-d) + '日超過' : 'あと' + d + '日'; } }] }));
    if (KD.has('health')) v.appendChild(U.card('医療費控除の明細', { desc: '体調・通院の記録から、医療費控除の明細書に写す一覧をCSVで作ります。' }, h('button', { type: 'button', class: 'btn', on: { click: function () {
      var med = medicalOfYear(y), rows = [['日付', '医療機関・薬局', '区分', '支払った医療費', '通院交通費', '補てんされる金額']];
      (med.rows || []).forEach(function (r) { rows.push([r.date, r.place, r.kind, num(r.paid), num(r.transport), num(r.reimbursed)]); });
      U.saveFile('医療費の明細_' + y + '.csv', C.toCSV(rows), 'text/csv').then(function (ok) { if (ok) U.toast(ok === true ? '医療費の明細を保存しました' : '医療費の明細のダウンロードを開始しました（保存先はブラウザで確認）'); });
    } } }, '医療費の明細をCSVで保存')));
    return v;
  }
  function home() {
    var y = num(ts().year) || defaultYear;
    return [A().homeCard('確定申告の準備（' + C.warekiYear(y) + '年分）', { action: A().navBtn('tax', '帳簿を開く'), easy: true }, A().live(function () {
      var sm = summary(y), e = estimate(y), docs = St.rows('taxDocs').filter(function (r) { return !r.done; }).sort(function (a, b) { return String(a.due).localeCompare(String(b.due)); });
      return h('div', null, h('div', { class: 'stats' }, U.stat('所得の見込み', yen(e.businessIncome)), U.stat('所得税の見込み', yen(e.incomeTaxDue), e.incomeTaxDue < 0 ? '還付' : '納付', e.incomeTaxDue < 0 ? 'good' : '')),
        docs.length ? h('p', { class: 'small' }, '次の準備：' + docs[0].item + '（' + docs[0].due + '）') : null, h('p', { class: 'muted small' }, sm.count + '件の記帳から計算'));
    }))];
  }
  // 他の画面から帳簿へ転記する
  KD.toLedger = function (values) { if (!KD.has('tax')) return false; St.addRow('ledger', values); return true; };
  KD.tax = { summary: summary, year: function () { return num(ts().year) || defaultYear; } };
  KD.mod({ id: 'tax', title: '帳簿・確定申告', order: 40, usesRates: true, collections: cols, sample: sample, view: view, home: home,
    defaults: { year: 0, yearAuto: true, valuesYear: 0, byYear: '', yearCopied: false, blue: '0', job: 'other', salary: 0, pensionKind: 'none', pensionAnnual: 0, over65: false, socialInsurance: 0, otherDeductions: 0, medicalManual: 0, medicalReimbursed: 0,
      disabilityKind: 'none', dependentsDisabled: 0, businessTaxRate: 0, businessMonths: 12, withheldManual: 0, vatRegistered: false, vatMethod: 'auto', simpleKind: 5, inputTax: 0, inventoryStart: 0, inventoryEnd: 0 } });
})(this);
