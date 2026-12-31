/*
 * こもれびデスク — 福祉事業所の運営（管理者・サービス管理責任者向け）
 * 利用者台帳（受給者証・支給量）、個別支援計画の流れとモニタリング期限、サービス提供実績（送迎・食事・施設外・在宅）、
 * 工賃の自動計算、原則の日数の確認、生産活動の収支、職員の常勤換算、委員会・研修・訓練の次回期限、
 * 月次の利用者別集計（CSV）、期間を指定した記録の一括印刷（運営指導の準備）。
 * 正式な記録・請求は、自治体・国保連の定める様式と方法で行う（ここは整理と期限管理のための台帳）。
 * 利用者は氏名ではなくIDで管理する。外部通信なし。サンプルはすべて架空。
 *
 * 期限・頻度の目安（作成時に自治体資料で確認。最終判断は各自治体の基準・手引きで）
 *  ・個別支援計画の見直し：就労移行支援・自立訓練・自立生活援助は少なくとも3か月に1回、
 *    就労継続支援A型・B型・生活介護・就労定着支援・共同生活援助などは少なくとも6か月に1回（秋田市の集団指導資料ほか）
 *  ・原則の日数：各月の日数から8日を引いた日数（北九州市ほか）
 *  ・虐待防止／身体拘束等適正化の委員会と研修：年1回以上（研修は新規採用時も）。感染症対策委員会：おおむね3か月に1回以上、研修と訓練：年2回以上
 *    （就労定着支援・自立生活援助は、委員会が6か月に1回以上、研修と訓練が年1回以上）。業務継続計画の研修・訓練：年1回以上（令和8年度の集団指導資料などで確認。自治体の条例も見る）
 *  ・障害児の通所：安全計画の研修と訓練、それぞれ年1回以上（同上）
 *  ・欠席時対応加算：原則月4回まで（名古屋市の資料ほか）。対象のサービスと例外は自治体の手引きで確認
 *  ・就労継続支援A型：生産活動の収入から必要経費を引いた額が、賃金の総額以上であること（広島市ほか）
 */
(function (root) {
  'use strict';
  var U = root.UI, h = U.h, C = root.Calc, St = root.Store, num = C.num, yen = C.yen, KD = root.KD;
  function A() { return root.App; }
  var SERVICES = ['就労継続支援B型', '就労継続支援A型', '就労移行支援', '就労選択支援', '就労定着支援', '生活介護', '自立訓練（機能訓練）', '自立訓練（生活訓練）', '自立生活援助', '共同生活援助（グループホーム）', '短期入所', '放課後等デイサービス', '児童発達支援'];
  var THREE = { '就労移行支援': 1, '自立訓練（機能訓練）': 1, '自立訓練（生活訓練）': 1, '自立生活援助': 1 };
  var ROLES = ['管理者', 'サービス管理責任者', '児童発達支援管理責任者', '職業指導員', '生活支援員', '就労支援員', '目標工賃達成指導員', '看護職員', '世話人', '児童指導員・保育士', '送迎', '事務'];
  var TRAININGS = [
    ['虐待防止委員会', 12, '年1回以上'], ['虐待防止研修', 12, '年1回以上（新規採用時も）'], ['身体拘束等適正化委員会', 12, '年1回以上'], ['身体拘束等適正化研修', 12, '年1回以上（新規採用時も）'],
    ['感染症対策委員会', 3, 'おおむね3か月に1回以上'], ['感染症対策研修', 6, '年2回以上（新規採用時も）'], ['感染症対策訓練', 6, '年2回以上'],
    ['業務継続計画（BCP）研修', 12, '年1回以上'], ['業務継続計画（BCP）訓練', 12, '年1回以上'], ['避難訓練（消防計画による）', 6, '消防計画で定めた回数（目安：半年ごと）']
  ];
  var CHILD_TRAININGS = [['安全計画の研修', 12, '年1回以上'], ['安全計画の訓練', 12, '年1回以上']];
  function f(k, label, type, extra) { var o = { k: k, label: label, type: type || 'text' }; if (extra) Object.keys(extra).forEach(function (x) { o[x] = extra[x]; }); return o; }
  var ID = f('person', '利用者ID');
  var GROUPS = ['利用', '欠席', '欠席時対応', '振替', '入院・外泊', 'そのほか'], PAY_HOW = ['時給', '日額', '時給＋日額', '手入力だけ'], LIMIT_HOW = ['サービスに合わせる', '月の日数−8日', '決めた日数', '使わない'];
  var STATUS = ['利用', '欠席', '欠席時対応', '振替'];

  var cols = {
    facilityBenefits: { title: '利用者台帳・受給者証', sensitive: true, desc: '受給者証・支給決定・計画の期限を一元管理。氏名や受給者証番号は入れず、IDで。期限が近いものは「気をつけること」に出ます。',
      fields: [ID, f('service', 'サービス', 'select', { options: SERVICES, free: true }), f('status', '状態', 'select', { options: ['利用中', '体験', '休止', '退所'], free: true }), f('days', '支給量（日/月）', 'number'),
        f('due', '受給者証の有効期限', 'date'), f('decisionEnd', '支給決定期間の終了', 'date'), f('capMonthly', '負担上限月額', 'yen'), f('wageRate', '本人の時給（空なら決まりの時給）', 'yen'), f('planDate', '計画の作成日', 'date'),
        f('transportUse', '送迎あり', 'check'), f('mealUse', '食事提供あり', 'check'), f('staffId', '担当（職員ID）'), f('done', '更新確認済', 'check'), f('memo', 'メモ', 'textarea')] },
    facilityPlans: { title: '個別支援計画', sensitive: true, desc: 'アセスメント → 原案 → 担当者会議（本人参加）→ 説明・同意 → 交付 → 支援 → モニタリング の流れを記録します。',
      fields: [ID, f('made', '作成日', 'date'), f('start', '計画の開始', 'date'), f('end', '計画の終了', 'date'), f('wish', '本人の希望（本人の言葉）', 'textarea'),
        f('longGoal', '長期目標', 'textarea'), f('shortGoal', '短期目標', 'textarea'), f('support', '支援の内容', 'textarea'), f('meeting', '担当者会議', 'date'), f('consent', '説明・同意・交付', 'date'),
        f('status', '状態', 'select', { options: ['アセスメント', '原案', '会議済', '同意・交付済', '見直し中'] })] },
    facilityMonitors: { title: 'モニタリング記録', sensitive: true, desc: '計画の見直し：就労移行・自立訓練・自立生活援助は少なくとも3か月に1回、それ以外の多くは6か月に1回（目安）。',
      fields: [ID, f('date', '実施日', 'date'), f('progress', '目標の達成', 'select', { options: ['達成', '一部達成', '未達成', '目標を見直す'] }), f('voice', '本人の意見', 'textarea'),
        f('staffView', '支援者の見立て', 'textarea'), f('change', '計画の変更', 'select', { options: ['不要', '要'] }), f('next', '次回の期限', 'date')] },
    facilityStatus: { title: '状況ごとの数え方', desc: '「利用」「振替」「入院」などの状況を、何に数えるかを決めます。空なら、はじめの決まりで数えます。サービスの欄を空にすると、全部のサービスに使います。',
      fields: [f('service', 'サービス（空なら全部）', 'select', { options: [''].concat(SERVICES), free: true }), f('status', '状況の名前'), f('day', '利用日数・開所日に数える', 'check'), f('time', '時間に数える', 'check'), f('pay', '工賃に数える', 'check'), f('extra', '送迎・食事・施設外・在宅を数える', 'check'),
        f('group', '集計の欄', 'select', { options: GROUPS }), f('cap', '1か月の上限（回。空なら無し）', 'number'), f('memo', '決めた理由・確認した資料')] },
    facilityPay: { title: 'サービスごとの工賃と日数の決まり', desc: '多機能型など、サービスで決まりが違うときに。行が無いサービスは「事業所の設定」の時給で計算します。',
      fields: [f('service', 'サービス（空なら全部）', 'select', { options: [''].concat(SERVICES), free: true }), f('how', '工賃の決め方', 'select', { options: PAY_HOW }), f('hourly', '時給', 'yen'), f('daily', '日額', 'yen'), f('halfMin', '半日とみなす時間（分未満）', 'number', { hint: '例：180。空なら半日の区別なし' }), f('halfDaily', '半日の額', 'yen'),
        f('unit', '時間の区切り（分）', 'select', { options: ['1', '5', '10', '15', '30', '60'] }), f('round', '区切りの端数', 'select', { options: ['切り捨て', '四捨五入', '切り上げ'] }), f('limitHow', '利用日数の目安', 'select', { options: LIMIT_HOW }), f('limitDays', '決めた日数', 'number'), f('absIn', '支給量の確認に欠席時対応も足す', 'check'), f('memo', '決めた理由・確認した資料')] },
    facilityActuals: { title: 'サービス提供の実績', sensitive: true, desc: '1日1人1行。開始・終了から時間を出し、送迎・食事・施設外・在宅もチェック。実績の確認票（簡易）印刷と工賃の計算に使います。',
      fields: [f('date', '日付', 'date'), ID, f('status', '状況', 'select', { options: STATUS.slice(), free: true, hint: '何に数えるかは「状況ごとの数え方」で決められます。「入院」「外泊」なども足せます' }), f('start', '開始', 'time'), f('end', '終了', 'time'), f('breakMin', '休憩(分)', 'number'),
        f('hours', '時間（開始・終了がないとき）', 'number'), f('pickup', '送迎（往）', 'check'), f('dropoff', '送迎（復）', 'check'), f('meal', '食事', 'check'), f('outside', '施設外', 'check'), f('home', '在宅', 'check'),
        f('wage', '工賃（手入力。空なら時給×時間）', 'yen'), f('memo', '備考')] },
    facilityWageAdj: { title: '工賃の調整（出来高・手当など）', desc: '時給×時間で計算した工賃に足し引きする分。',
      fields: [f('month', '対象月', 'month'), ID, f('kind', '種類', 'select', { options: ['出来高', '皆勤', '調整', 'その他'] }), f('amount', '金額', 'yen'), f('memo', 'メモ')] },
    facilityProduction: { title: '生産活動の収支', desc: '作業の種類ごとの売上と経費。就労継続支援では、生産活動の収支と工賃・賃金の総額の関係を確認します。',
      fields: [f('month', '対象月', 'month'), f('work', '作業の種類'), f('sales', '売上', 'yen'), f('expense', '必要経費', 'yen'), f('memo', 'メモ')] },
    facilityWorkers: { title: '職員の勤務（常勤換算の目安）', desc: '職員はIDで。対象月の勤務時間から常勤換算を出します。',
      fields: [f('code', '職員ID'), f('role', '職種', 'select', { options: ROLES, free: true }), f('month', '対象月', 'month'), f('hours', '対象月の勤務時間', 'number'), f('memo', '算入の根拠')] },
    facilityTrainings: { title: '委員会・研修・訓練の記録', desc: '実施日を記録すると、種類ごとに次の期限を自動で出します。',
      fields: [f('date', '実施日', 'date'), f('kind', '種類', 'select', { options: TRAININGS.concat(CHILD_TRAININGS).map(function (t) { return t[0]; }).concat(['その他']), free: true }), f('people', '参加人数', 'number'),
        f('content', '内容', 'textarea'), f('record', '議事録・資料の保管場所')] },
    facilityTasks: { title: 'そのほかの点検・期限', desc: '設備点検・書類の提出・契約の更新など。',
      fields: [f('title', '項目'), f('owner', '担当（職員ID）'), f('due', '期限', 'date'), f('done', '済', 'check'), f('memo', '記録の保管先', 'textarea')] },
    transport: { title: '送迎の確認', sensitive: true, desc: '便ごとの運転者と乗降の確認。住所は入れないでください。',
      fields: [f('date', '日付', 'date'), ID, f('route', '便', 'select', { options: ['迎え1便', '迎え2便', '送り1便', '送り2便'], free: true }), f('driver', '運転者（職員ID）'), f('check', '乗降・所在を確認', 'check'), f('memo', '配慮事項（住所は入れない）')] }
  };

  function fs() { return St.modSettings('facility'); }
  function monitorMonths(service) { return service === '就労選択支援' ? 0 : THREE[service] ? 3 : 6; }
  // 「月の日数−8日」が当てはまるのは日中活動のサービスだけ（グループホーム・短期入所・訪問系などは対象外）
  function hasDayRule(service) { return /^(就労継続支援|就労移行支援|就労選択支援|生活介護|自立訓練)/.test(service || fs().service || ''); }
  function lastPlan(person) { return St.rows('facilityPlans').filter(function (p) { return p.person === person; }).sort(function (a, b) { return String(b.made || b.start).localeCompare(String(a.made || a.start)); })[0]; }
  function lastMonitor(person) { return St.rows('facilityMonitors').filter(function (p) { return p.person === person && p.date; }).sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); })[0]; }
  function nextMonitorOf(u) {
    var m = lastMonitor(u.person); if (m && m.next) return m.next;
    var base = (m && m.date) || (lastPlan(u.person) || {}).start || u.planDate;
    return base && monitorMonths(u.service) ? C.addMonths(base, monitorMonths(u.service)) : '';
  }
  // ---- 数え方の決まり ----
  // はじめの決まり。「振替」は、送迎と食事だけを数えて「確認」に印を出す（来た日か休んだ日かは、施設で決めてもらう）
  var BASE = { '利用': { day: true, time: true, pay: true, extra: true, group: '利用' }, '欠席': { group: '欠席' }, '欠席時対応': { group: '欠席時対応', cap: 4 }, '振替': { extra: true, group: '振替', open: true } };
  function pick(key, service, test) { var l = St.rows(key).filter(test || function () { return true; }); return l.filter(function (r) { return r.service && r.service === service; })[0] || l.filter(function (r) { return !r.service; })[0] || null; }
  function serviceOf(person, led) { return ((led || ledger())[person] || {}).service || fs().service || ''; }
  function ruleOf(status, service) {
    var own = pick('facilityStatus', service, function (r) { return r.status === status; });
    if (own) return { day: !!own.day, time: !!own.time, pay: !!own.pay, extra: !!own.extra, group: own.group || 'そのほか', cap: own.cap === '' || own.cap === undefined ? 0 : num(own.cap) };
    return BASE[status] || { group: 'そのほか', unknown: true };
  }
  function payOf(service) { return pick('facilityPay', service) || { how: '時給', hourly: fs().hourlyWage, unit: '1', round: '切り捨て' }; }
  function rateOf(u, p) { return u && u.wageRate !== '' && u.wageRate !== undefined && u.wageRate !== null ? num(u.wageRate) : p.hourly === '' || p.hourly === undefined ? num(fs().hourlyWage) : num(p.hourly); }
  // その月に利用してよい日数の目安。0は「目安なし」
  function dayLimit(service, m) {
    var p = pick('facilityPay', service), how = p ? p.limitHow : '';
    if (how === '使わない') return 0; if (how === '決めた日数') return num(p.limitDays); if (how === '月の日数−8日') return C.daysInMonth(m) - 8;
    return hasDayRule(service) ? C.daysInMonth(m) - 8 : 0;
  }
  function rawMinutes(r) {
    // 開始と終了があれば、その計算を使う（0分なら0分）。時間だけの行は、開始・終了が空のときだけ使う
    return r.start && r.end ? Math.max(0, C.workMinutes(r.start, r.end, r.breakMin)) : Math.round(num(r.hours) * 60);
  }
  function minutesOf(r, service) { return ruleOf(r.status, service === undefined ? serviceOf(r.person) : service).time ? rawMinutes(r) : 0; }
  function unitMinutes(min, p) { var u = num(p.unit) || 1, x = min / u; return (p.round === '切り上げ' ? Math.ceil(x) : p.round === '四捨五入' ? Math.round(x) : Math.floor(x)) * u; }
  // 工賃を行ごとに出す。日額は、同じ人・同じ日の最初の行に1回だけ付ける
  function wages(rows, led) {
    var out = Object.create(null), day = Object.create(null);
    rows.forEach(function (r) { var k = (r.person || '') + '\n' + r.date, s = serviceOf(r.person, led); if (!ruleOf(r.status, s).pay) return; var d = day[k] = day[k] || { min: 0, first: r._id }; d.min += rawMinutes(r); });
    rows.forEach(function (r) {
      var s = serviceOf(r.person, led); if (!ruleOf(r.status, s).pay) { out[r._id] = 0; return; }
      if (r.wage !== '' && r.wage !== undefined && r.wage !== null) { out[r._id] = num(r.wage); return; }
      var p = payOf(s), d = day[(r.person || '') + '\n' + r.date], v = 0;
      if (p.how === '手入力だけ') { out[r._id] = 0; return; }
      if (p.how !== '日額') v += Math.floor(unitMinutes(rawMinutes(r), p) * rateOf(led[r.person], p) / 60);
      if ((p.how === '日額' || p.how === '時給＋日額') && d.first === r._id) v += num(p.halfMin) && d.min < num(p.halfMin) ? num(p.halfDaily) : num(p.daily);
      out[r._id] = v;
    });
    return out;
  }
  function wageOf(r) { return wages(St.rows('facilityActuals').filter(function (x) { return x.person === r.person && x.date === r.date; }), ledger())[r._id] || 0; }
  function monthStats(m) {
    var rows = St.rows('facilityActuals').filter(function (r) { return A().inMonth(r.date, m); }), led = ledger(), pay = wages(rows, led), by = Object.create(null), days = Object.create(null), seen = Object.create(null);
    function of(person) { var k = person || 'ID未入力'; return by[k] = by[k] || { att: 0, abs: 0, absSup: 0, trans: 0, stay: 0, other: 0, n: Object.create(null), over: [], unknown: 0, open: 0, min: 0, pick: 0, drop: 0, meal: 0, outside: 0, home: 0, wage: 0, twice: 0, stray: 0 }; }
    // 日数は「人・日付・種類」ごとに1回だけ数える（午前と午後の2行に分けても、利用は1日）。時間と工賃は行ごとに足す
    function first(r, what) { var k = (r.person || '') + '\n' + r.date + '\n' + what; if (seen[k]) return false; seen[k] = 1; return true; }
    var COL = { '欠席': 'abs', '欠席時対応': 'absSup', '振替': 'trans', '入院・外泊': 'stay', 'そのほか': 'other' };
    rows.forEach(function (r) {
      var u = of(r.person), name = r.status || '状況が空欄', q = ruleOf(r.status, serviceOf(r.person, led));
      if (first(r, '状況' + name)) { u.n[name] = (u.n[name] || 0) + 1; if (COL[q.group]) u[COL[q.group]]++; if (q.cap && u.n[name] === q.cap + 1) u.over.push(name + (q.cap + 1) + '回以上'); if (q.unknown) u.unknown++; if (q.open) u.open++; }
      else if (q.day) u.twice++;
      if (q.day && first(r, '日数')) { u.att++; days[r.date] = (days[r.date] || 0) + 1; }
      if (q.time) u.min += rawMinutes(r);
      u.wage += pay[r._id] || 0;
      // 数えない日の送迎・食事などは数えず、確認の印を出す
      if (!q.extra) { if (r.pickup || r.dropoff || r.meal || r.outside || r.home) u.stray++; return; }
      if (r.pickup) u.pick++; if (r.dropoff) u.drop++; if (r.meal && first(r, '食事')) u.meal++; if (r.outside && first(r, '施設外')) u.outside++; if (r.home && first(r, '在宅')) u.home++;
    });
    St.rows('facilityWageAdj').filter(function (r) { return r.month === m; }).forEach(function (r) { of(r.person).wage += num(r.amount); });
    var openDays = Object.keys(days).length, total = Object.keys(days).reduce(function (a, d) { return a + days[d]; }, 0);
    var wageTotal = Object.keys(by).reduce(function (a, k) { return a + by[k].wage; }, 0);
    return { by: by, openDays: openDays, avgUsers: openDays ? total / openDays : 0, wageTotal: wageTotal, rule: dayLimit(fs().service, m) };
  }
  // 支給量・目安の日数・回数の上限などの確認。長い文は「気をつけること」、短い文は集計の「確認」に使う
  function checks(u, service, cap, m) {
    var out = [], p = pick('facilityPay', service), limit = dayLimit(service, m), used = u.att + (p && p.absIn ? u.absSup : 0);
    if (cap && used > cap) out.push(['支給量超え', '利用日数' + (p && p.absIn ? '（欠席時対応を含む）' : '') + 'が支給量（' + cap + '日）を超えています']);
    if (limit && u.att > limit) out.push([p && p.limitHow === '決めた日数' ? '決めた日数超え' : '原則日数超え', '利用日数が' + (p && p.limitHow === '決めた日数' ? '決めた日数' : '原則の日数') + '（' + limit + '日）を超えています。特例の届出を確認']);
    u.over.forEach(function (x) { out.push([x, x + 'です。上限と例外は、自治体の手引きで確認してください']); });
    if (u.stray) out.push(['欠席日に送迎など', '来ていない日に、送迎・食事などの印があります（集計には入れていません）']);
    if (u.twice) out.push(['同じ日に2行', '同じ日・同じ状況の行が2つ以上あります（日数は1日で数えています）']);
    if (u.unknown) out.push(['数え方が未設定', '数え方の決まっていない状況が' + u.unknown + '日あります。「状況ごとの数え方」に足してください']);
    if (u.open) out.push(['振替' + u.open + '日（数え方が未設定）', '「振替」が' + u.open + '日あります。今は送迎と食事だけを数えています。「状況ごとの数え方」で決めてください']);
    return out;
  }
  function ledger() { var o = Object.create(null); St.rows('facilityBenefits').forEach(function (u) { if (u.person) o[u.person] = u; }); return o; }
  // 感染症の委員会・研修・訓練の回数は、サービスによって違う（就労定着支援・自立生活援助は少なめ。児童系と就労選択支援は自治体の基準で確認）
  function trainingRule(t) {
    if (!/^感染症/.test(t[0])) return t;
    if (/^(就労定着支援|自立生活援助)/.test(fs().service || '')) return t[0] === '感染症対策委員会' ? [t[0], 6, 'おおむね6か月に1回以上'] : [t[0], 12, '年1回以上'];
    return /^(児童|放課後|就労選択)/.test(fs().service || '') ? [t[0], t[1], t[2] + '（自治体の基準で確認）'] : t;
  }
  // 障害児の通所（放課後等デイ・児童発達支援）には、安全計画の研修と訓練もある
  function trainingList() { return /^(児童|放課後)/.test(fs().service || '') ? TRAININGS.concat(CHILD_TRAININGS) : TRAININGS; }
  function trainingDue() {
    var last = Object.create(null); St.rows('facilityTrainings').forEach(function (r) { if (r.date && (!last[r.kind] || r.date > last[r.kind])) last[r.kind] = r.date; });
    return trainingList().map(trainingRule).map(function (t) { var l = last[t[0]] || '', next = l ? C.addMonths(l, t[1]) : ''; return { kind: t[0], rule: t[2], last: l, next: next, d: next ? C.daysUntil(next) : null }; });
  }
  function alerts() {
    var out = [], blank = { due: 0, decisionEnd: 0, plan: 0 };
    St.rows('facilityBenefits').forEach(function (u) {
      if (u.status === '退所') return;
      if (u.person && u.status !== '体験') { if (!u.due) blank.due++; if (!u.decisionEnd) blank.decisionEnd++; if (monitorMonths(u.service) && !nextMonitorOf(u)) blank.plan++; }
      [['受給者証の有効期限', u.due, 60, u.done], ['支給決定期間の終了', u.decisionEnd, 60, false], ['計画の見直し（モニタリング）', nextMonitorOf(u), 30, false]].forEach(function (x) {
        var d = C.daysUntil(x[1]); if (x[3] && !(d !== null && d < 0)) return; // 「更新確認済」でも、古い期限のままなら知らせる
        if (d !== null && d <= x[2]) out.push({ d: d, due: true, text: (u.person || 'ID未入力') + '：' + x[0] + '（' + x[1] + '）' });
      });
    });
    [['due', '受給者証の有効期限'], ['decisionEnd', '支給決定期間の終了'], ['plan', '計画の作成日（見直しの期限を出せません）']].forEach(function (x) { if (blank[x[0]]) out.push({ d: 400, text: x[1] + 'が空欄の利用者：' + blank[x[0]] + '人（期限のお知らせが出ません）' }); });
    St.rows('facilityPlans').forEach(function (p) { if (p.status === '同意・交付済' && !p.consent) out.push({ d: 450, text: (p.person || 'ID未入力') + '：計画が「同意・交付済」ですが、その日付が空欄です' }); if (p.status && p.status !== '同意・交付済' && p.status !== '見直し中') out.push({ d: 500, text: (p.person || 'ID未入力') + '：個別支援計画が「' + p.status + '」（同意・交付がまだ）' }); });
    trainingDue().forEach(function (t) { if (t.d === null) out.push({ d: 600, text: t.kind + '：記録がありません（' + t.rule + '）' }); else if (t.d <= 30) out.push({ d: t.d, due: true, text: t.kind + '：次の期限 ' + t.next }); });
    if (KD.defs.incidents) St.rows('incidents').forEach(function (r) { 
      var what = (r.date || '日付なし') + ' の' + (r.level || 'ヒヤリハット・事故') + '：';
      if (r.reported === '未') out.push({ d: -1, top: true, text: what + '報告が「未」' });
      else if (!r.reported || r.reported === '未確認') out.push({ d: -1, top: true, text: what + '報告が必要か、まだ確かめていません' });
      else if (r.reported === '不要' && r.level && r.level !== 'ヒヤリハット') out.push({ d: 0, text: what + '報告が「不要」になっています。報告先の基準を確認' });
    });
    var s = monthStats(A().ui.month), led = ledger();
    Object.keys(s.by).forEach(function (k) { checks(s.by[k], serviceOf(k, led), led[k] ? num(led[k].days) : 0, A().ui.month).forEach(function (x) { out.push({ d: 0, text: k + '：' + x[1] }); }); });
    // 事故の報告もれは、期限切れがたくさんあっても先頭に出す
    return out.sort(function (a, b) { return (b.top ? 1 : 0) - (a.top ? 1 : 0) || a.d - b.d; });
  }
  function alertList(max) {
    var a = alerts(); if (!a.length) return U.empty('期限が近いものはありません。');
    return h('div', null, h('ul', { class: 'list' }, a.slice(0, max).map(function (x) { return h('li', null, badge(x), ' ', x.text); })), a.length > max ? h('p', { class: 'small muted' }, 'ほか' + (a.length - max) + '件') : null);
  }
  function badge(x) { return !x.due ? U.badge('要確認', 'warn') : x.d < 0 ? U.badge((-x.d) + '日超過', 'bad') : U.badge('あと' + x.d + '日', x.d <= 14 ? 'warn' : ''); }

  // ---- 月次の利用者別集計（請求ソフトへ転記する前の確認用。請求はしない） ----
  function monthRows(m, onlyPerson) {
    var s = monthStats(m), led = ledger();
    return Object.keys(s.by).filter(function (k) { return !onlyPerson || k === onlyPerson; }).sort().map(function (k) {
      var u = s.by[k], cap = led[k] ? num(led[k].days) : 0, service = serviceOf(k, led), list = checks(u, service, cap, m).map(function (x) { return x[0]; });
      return { id: k, service: led[k] ? led[k].service : '', att: u.att, abs: u.abs, absSup: u.absSup, trans: u.trans, stay: u.stay, other: u.other, names: Object.keys(u.n).filter(function (x) { return !BASE[x]; }).map(function (x) { return x + u.n[x]; }).join('・'), pick: u.pick, drop: u.drop, meal: u.meal, outside: u.outside, home: u.home, min: u.min, wage: u.wage, cap: cap, rule: dayLimit(service, m) || '', warn: list.join('／') };
    });
  }
  function monthCSV(m) {
    var rows = monthRows(m);
    var head = ['対象月', '利用者ID', 'サービス', '利用日数', '欠席', '欠席時対応', '振替', '送迎（往）', '送迎（復）', '食事', '施設外', '在宅', '時間（分）', '工賃（円）', '支給量', '日数の目安', '入院・外泊', 'そのほか', '足した状況の内訳', '確認'];
    return C.toCSV([head].concat(rows.map(function (r) { return [m, r.id, r.service, r.att, r.abs, r.absSup, r.trans, r.pick, r.drop, r.meal, r.outside, r.home, r.min, r.wage, r.cap || '', r.rule, r.stay, r.other, r.names, r.warn || 'OK']; })));
  }
  function printRecord(person, m) {
    var f0 = fs(), rows = St.rows('facilityActuals').filter(function (r) { return r.person === person && A().inMonth(r.date, m); }).sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
    var u = ledger()[person] || {};
    U.printDoc(h('div', { class: 'invoice' }, h('h1', { class: 'small-title' }, 'サービス提供実績の確認票（' + A().ymLabel(m) + '）'),
      h('p', null, '事業所：' + (f0.name || '') + '　サービス：' + (u.service || f0.service || '') + '　利用者ID：' + person),
      h('table', null, h('thead', null, h('tr', null, ['日付', '曜日', '状況', '開始', '終了', '送迎往', '送迎復', '食事', '施設外', '在宅', '備考', '確認'].map(function (x) { return h('th', null, x); }))),
        h('tbody', null, rows.map(function (r) { return h('tr', null, h('td', null, r.date.slice(5)), h('td', null, '日月火水木金土'[new Date(r.date + 'T00:00:00').getDay()]), h('td', null, r.status), h('td', null, r.start), h('td', null, r.end),
          ['pickup', 'dropoff', 'meal', 'outside', 'home'].map(function (k) { return h('td', null, r[k] ? '○' : ''); }), h('td', null, r.memo), h('td', null, '')); }))),
      h('p', { class: 'small' }, '※確認用の簡易版です。正式な実績記録票は、自治体・国保連の指定様式で作成してください。')));
  }
  // ---- 期間を指定して記録をまとめて印刷（運営指導・監査の準備） ----
  var PERIOD_KEYS = [['facilityPlans', '個別支援計画', 'made'], ['facilityMonitors', 'モニタリング記録', 'date'], ['facilityActuals', 'サービス提供の実績', 'date'], ['facilityTrainings', '委員会・研修・訓練', 'date'],
    ['supportRecords', '支援記録', 'date'], ['incidents', 'ヒヤリハット・事故', 'date'], ['staffHandover', '申し送り', 'date'], ['transport', '送迎の確認', 'date']];
  function periodPrint() {
    var from = h('input', { type: 'date', 'aria-label': '開始日' }), to = h('input', { type: 'date', 'aria-label': '終了日' }), who = h('input', { type: 'text', maxlength: '40', 'aria-label': '利用者ID（空ならすべて）', placeholder: '利用者ID（空ならすべて）' });
    from.value = C.addMonths(C.today(), -6); to.value = C.today();
    var boxes = PERIOD_KEYS.filter(function (x) { return KD.defs[x[0]]; }).map(function (x) { return h('label', { class: 'field check' }, h('input', { type: 'checkbox', value: x[0], checked: true }), h('span', null, x[1])); });
    U.ask('期間を指定して印刷', h('div', null, h('p', null, '運営指導（実地指導）や監査の準備用に、期間内の記録を種類ごとにまとめて印刷します。要配慮情報を含むため、印刷物の保管に注意してください。'),
      h('div', { class: 'form' }, A().field('開始日', from), A().field('終了日', to), A().field('利用者ID', who)), h('div', { class: 'pin-list' }, boxes)),
      [{ label: 'やめる', value: false, tone: 'ghost' }, { label: '内容を確認して印刷', value: true }]).then(function (ok) {
      if (!ok) return;
      var a = from.value || '0000-01-01', b = to.value || '9999-12-31', p = who.value.trim(), parts = [h('h1', null, '記録のまとめ（' + a + '〜' + b + (p ? '／' + p : '') + '）'), h('p', null, '作成日：' + C.today())];
      boxes.forEach(function (bx) {
        var inp = bx.querySelector('input'); if (!inp.checked) return;
        var meta = PERIOD_KEYS.filter(function (x) { return x[0] === inp.value; })[0], def = St.def(meta[0]);
        var list = St.rows(meta[0]).filter(function (r) { var d = r[meta[2]] || ''; return d >= a && d <= b && (!p || r.person === p); }).sort(function (x, y) { return String(x[meta[2]]).localeCompare(String(y[meta[2]])); });
        parts.push(h('h2', null, meta[1] + '（' + list.length + '件）'));
        if (list.length) parts.push(U.printTable(def, list));
      });
      U.printDoc(h('div', { class: 'period-print wide-print' }, parts));
    });
  }

  function sample(H) {
    var ids = [], svc = [];
    for (var i = 1; i <= 18; i++) { ids.push('DEMO-U' + C.pad(i)); svc.push(i <= 8 ? '就労継続支援B型' : i <= 10 ? '生活介護' : '就労移行支援'); }
    var tr = [], plans = [], mons = [], act = [], adj = [], prod = [], workers = [], trn = [], tasks = [], tp = [];
    var wishes = ['週4日通えるようになりたい', 'パソコンの作業に挑戦したい', '一人暮らしの練習をしたい', '工賃を上げて趣味に使いたい', '人と話すのに慣れたい', '自分のペースで続けたい'];
    var users = ids.map(function (id, i) {
      var plan = H.day(-H.int(20, 160));
      plans.push({ person: id, made: plan, start: plan, end: C.addMonths(plan, monitorMonths(svc[i])), wish: '「' + H.pick(wishes) + '」', longGoal: H.pick(['生活リズムを整えて通所を続ける', '一般就労を目指す', '自分に合う作業を見つける']), shortGoal: H.pick(['休まず午前の作業を終える', '困ったときに職員へ伝える', '検品の手順を一人でできる']),
        support: H.pick(['作業手順を写真付きで示す', '休憩のタイミングを一緒に決める', '週1回の振り返り面談']), meeting: C.addDays(plan, -3), consent: i === 4 ? '' : plan, status: i === 4 ? '原案' : '同意・交付済' });
      if (i % 3 !== 2) mons.push({ person: id, date: C.addDays(plan, -H.int(1, 5)), progress: H.pick(['達成', '一部達成', '一部達成', '未達成']), voice: H.pick(['「作業に慣れてきた」', '「朝がつらい日がある」', '「もっと難しい作業もしたい」']), staffView: H.pick(['集中が続く時間が伸びている', '体調の波に合わせて休憩を調整', '次の目標に進めそう']), change: H.pick(['不要', '要']), next: C.addMonths(plan, monitorMonths(svc[i])) });
      return { person: id, service: svc[i], status: i === 17 ? '休止' : '利用中', days: C.daysInMonth(H.month(0)) - 8, due: H.day([18, 45, 70, 95, 120, 150, 180, 210, 250, 280, 300, 330][i % 12]), decisionEnd: H.day(H.int(40, 360)), capMonthly: H.pick([0, 0, 0, 9300]), planDate: plan,
        transportUse: i % 2 === 0, mealUse: i % 3 !== 0, staffId: 'DEMO-S0' + (2 + i % 3), done: false, memo: i === 0 ? '更新申請の案内を本人に渡す' : '' };
    });
    for (var d = -59; d <= 0; d++) {
      var date = H.day(d), wd = H.weekday(date); if (wd === 0 || wd === 6) continue;
      users.forEach(function (u, i) {
        if (u.status !== '利用中' || H.chance(0.08)) return;
        var st = d === 0 ? '利用' : H.chance(0.86) ? '利用' : H.chance(0.5) ? '欠席時対応' : '欠席', on = st === '利用', from = on ? H.pick(['09:30', '10:00', '10:00', '13:00']) : '', half = from === '13:00';
        act.push({ date: date, person: u.person, status: st, start: from, end: on ? H.pick(half ? ['15:00', '15:30', '16:00', '16:00'] : ['12:00', '15:00', '15:30', '15:30']) : '', breakMin: on ? (half ? 15 : 45) : '', hours: '',
          pickup: on && u.transportUse, dropoff: on && u.transportUse && d < 0, meal: on && u.mealUse, outside: on && H.chance(0.08), home: false, wage: '', memo: st === '欠席時対応' ? '電話で体調を確認し、次回の予定を相談' : '' });
      });
    }
    ids.slice(0, 8).forEach(function (id) { [0, -1].forEach(function (k) { if (H.chance(0.5)) adj.push({ month: H.month(k), person: id, kind: '出来高', amount: H.round(H.int(300, 2000), 100), memo: '' }); }); });
    ['軽作業（検品・袋詰め）', 'パン・焼き菓子', 'データ入力', '清掃用品セット', '季節のカード'].forEach(function (w) { for (var m = -2; m <= 0; m++) prod.push({ month: H.month(m), work: w, sales: H.round(H.int(60000, 180000), 1000), expense: H.round(H.int(15000, 50000), 1000), memo: '' }); });
    [['DEMO-S01', '管理者', 80], ['DEMO-S02', 'サービス管理責任者', 160], ['DEMO-S03', '職業指導員', 160], ['DEMO-S04', '生活支援員', 160], ['DEMO-S05', '生活支援員', 96], ['DEMO-S06', '目標工賃達成指導員', 80], ['DEMO-S07', '看護職員', 40], ['DEMO-S08','生活支援員',160], ['DEMO-S09','生活支援員',96], ['DEMO-S10','世話人',80]].forEach(function (w) { [0, -1].forEach(function (k) { workers.push({ code: w[0], role: w[1], month: H.month(k), hours: w[2], memo: '勤務表から算入（架空）' }); }); });
    TRAININGS.forEach(function (t, k) { if (k === 6) return; trn.push({ date: H.day(-H.int(20, t[1] * 30 - 5)), kind: t[0], people: H.int(5, 9), content: t[0] + 'を実施（架空の記録）', record: '事業所の共有フォルダ「委員会・研修」' }); });
    tasks.push({ title: '消防設備の点検', owner: 'DEMO-S01', due: H.day(12), done: false, memo: '' }, { title: '運営規程の見直し', owner: 'DEMO-S02', due: H.day(40), done: false, memo: '' }, { title: '車両の法定点検', owner: 'DEMO-S03', due: H.day(-2), done: false, memo: '' });
    for (var t2 = 0; t2 <= 10; t2++) { var td = H.day(t2); if (H.weekday(td) === 0 || H.weekday(td) === 6) continue; users.filter(function (u) { return u.transportUse; }).slice(0, 5).forEach(function (u, i) { tp.push({ date: td, person: u.person, route: i < 3 ? '迎え1便' : '迎え2便', driver: i < 3 ? 'DEMO-S03' : 'DEMO-S04', check: t2 === 0 && i < 3, memo: i === 1 ? '乗降時に手すりを使う' : '' }); }); }
    act.push({ date: H.day(-3), person: 'DEMO-U02', status: '振替', start: '10:00', end: '15:00', breakMin: 45, hours: '', pickup: true, dropoff: true, meal: true, outside: false, home: false, wage: '', memo: '水曜のお休みを、この日に振り替えて来た' }, { date: H.day(-4), person: 'DEMO-U11', status: '体験利用', start: '10:00', end: '12:00', breakMin: 0, hours: '', pickup: false, dropoff: false, meal: false, outside: false, home: false, wage: '', memo: '別の作業を体験した' });
    var pays = [{ service: '就労継続支援B型', how: '時給', hourly: 300, daily: '', halfMin: '', halfDaily: '', unit: '15', round: '切り捨て', limitHow: 'サービスに合わせる', limitDays: '', absIn: true, memo: '工賃規程の例（架空）' }, { service: '生活介護', how: '日額', hourly: '', daily: 500, halfMin: 180, halfDaily: 250, unit: '1', round: '切り捨て', limitHow: '月の日数−8日', limitDays: '', absIn: false, memo: '半日は3時間未満（架空）' }, { service: '就労移行支援', how: '時給＋日額', hourly: 200, daily: 100, halfMin: '', halfDaily: '', unit: '30', round: '四捨五入', limitHow: '決めた日数', limitDays: 22, absIn: false, memo: '通所の手当として日額を足す例（架空）' }];
    return { facilityStatus: presetRows('day', 'came', '').concat([{ service: '就労移行支援', status: '在宅支援', day: true, time: true, pay: false, extra: true, group: 'そのほか', cap: '', memo: 'サービスを決めて、別の状況を足す例（架空）' }]), facilityPay: pays, facilityBenefits: users, facilityPlans: plans, facilityMonitors: mons, facilityActuals: act, facilityWageAdj: adj, facilityProduction: prod, facilityWorkers: workers, facilityTrainings: trn, facilityTasks: tasks, transport: tp };
  }

  // ---- 施設の種類に合わせた、はじめの決まり ----
  var KINDS = [
    ['day', '通所（就労継続・就労移行・生活介護・自立訓練など）', [['利用', 1, 1, 1, 1, '利用'], ['欠席', 0, 0, 0, 0, '欠席'], ['欠席時対応', 0, 0, 0, 0, '欠席時対応', 4, '月4回までが原則。対象と例外は自治体の手引きで'], ['体験利用', 0, 1, 0, 1, 'そのほか', '', '日数に入れるかは契約の前後で違う。施設で決める']]],
    ['live', '入居（グループホームなど）', [['利用', 1, 0, 0, 1, '利用', '', '入院・外泊を始めた日と戻った日も「利用」'], ['入院', 0, 0, 0, 0, '入院・外泊', '', '始めた日と戻った日は入れない'], ['外泊', 0, 0, 0, 0, '入院・外泊', '', '始めた日と戻った日は入れない'], ['体験利用', 1, 0, 0, 1, 'そのほか']]],
    ['short', '短期入所', [['利用', 1, 0, 0, 1, '利用'], ['キャンセル', 0, 0, 0, 0, '欠席']]],
    ['visit', '訪問・相談（就労定着支援・自立生活援助など）', [['訪問', 1, 1, 0, 0, '利用'], ['来所', 1, 1, 0, 0, '利用'], ['電話・オンライン', 0, 1, 0, 0, 'そのほか'], ['キャンセル', 0, 0, 0, 0, '欠席']]],
    ['child', '障害児の通所（放課後等デイ・児童発達支援）', [['利用', 1, 1, 0, 1, '利用'], ['長期休みの利用', 1, 1, 0, 1, '利用'], ['欠席', 0, 0, 0, 0, '欠席'], ['欠席時対応', 0, 0, 0, 0, '欠席時対応', 4, '回数の例外は自治体の手引きで']]]
  ];
  var MOVED = { came: ['振替で来た日（全部数える）', [1, 1, 1, 1]], off: ['振替で休んだ日の印（何も数えない）', [0, 0, 0, 0]], part: ['送迎と食事だけ数える', [0, 0, 0, 1]] };
  function presetRows(kind, moved, service) {
    var k = KINDS.filter(function (x) { return x[0] === kind; })[0], l = k[2].slice(), w = MOVED[moved];
    if (kind === 'day' || kind === 'child') l.push(['振替'].concat(w[1], ['振替', '', w[0]]));
    return l.map(function (x) { return { service: service || '', status: x[0], day: !!x[1], time: !!x[2], pay: !!x[3] && kind !== 'child', extra: !!x[4], group: x[5], cap: x[6] || '', memo: x[7] || '' }; });
  }
  function presetFlow() {
    var kind = h('select', { 'aria-label': '施設の種類' }, KINDS.map(function (x) { return h('option', { value: x[0] }, x[1]); })), moved = h('select', { 'aria-label': '振替の数え方' }, Object.keys(MOVED).map(function (x) { return h('option', { value: x }, MOVED[x][0]); })), svc = h('select', { 'aria-label': '使うサービス' }, h('option', { value: '' }, '全部のサービス'), SERVICES.map(function (x) { return h('option', { value: x }, x); }));
    U.ask('施設に合わせた数え方を入れる', h('div', null, h('div', { class: 'form' }, A().field('施設の種類', kind), A().field('「振替」の数え方', moved, '通所と障害児の通所だけ'), A().field('使うサービス', svc, '多機能型は、サービスごとに分けて入れられます')), h('p', { class: 'small' }, 'もう決めてある状況は変えません。入れたあと、下の表で1つずつ直せます。事業所の運営規程と、自治体の手引きに合わせてください。')),
      [{ label: 'やめる', value: false, tone: 'ghost' }, { label: '入れる', value: true }]).then(function (ok) {
      if (!ok) return;
      var have = Object.create(null); St.rows('facilityStatus').forEach(function (r) { have[r.service + '\n' + r.status] = 1; });
      var add = presetRows(kind.value, moved.value, svc.value).filter(function (r) { return !have[r.service + '\n' + r.status]; });
      if (!add.length) { U.toast('全部もう決めてあります。下の表で直してください'); return; }
      St.addRows('facilityStatus', add); A().render(); U.toast(add.length + '個の数え方を入れました', { label: '元に戻す', fn: function () { St.undo(); A().render(); } });
    });
  }
  // 実績の「状況」の選択肢に、足した状況を出す
  function syncStatus() {
    var fd = cols.facilityActuals.fields.filter(function (x) { return x.k === 'status'; })[0], l = STATUS.slice(); St.rows('facilityStatus').forEach(function (r) { if (r.status && l.indexOf(r.status) < 0) l.push(r.status); });
    fd.options.length = 0; l.forEach(function (x) { fd.options.push(x); }); return l;
  }
  function ruleCard() {
    return U.card('数え方の決まり（主なサービス）', { action: h('button', { type: 'button', class: 'btn small', on: { click: presetFlow } }, '施設に合わせて入れる'), desc: '実績の「状況」を何に数えるか。直すときは、下の「状況ごとの数え方」と「サービスごとの工賃と日数の決まり」で。' }, A().live(function () {
      var s = fs().service, p = payOf(s), mark = function (x) { return x ? '○' : '—'; };
      return h('div', null, U.miniTable(['状況', '日数', '時間', '工賃', '送迎・食事', '上限'], syncStatus().filter(function (x) { return !ruleOf(x, s).unknown; }).map(function (x) { var q = ruleOf(x, s); return [x, mark(q.day), mark(q.time), mark(q.pay), mark(q.extra), q.cap ? '月' + q.cap + '回' : '—']; })),
        h('p', { class: 'small' }, '工賃：' + (p.how || '時給') + (p.how === '手入力だけ' ? '' : (p.how !== '日額' ? '　時給' + yen(rateOf(null, p)) + '（' + (p.unit || '1') + '分ごと・' + (p.round || '切り捨て') + '）' : '') + (/日額/.test(p.how || '') ? '　日額' + yen(p.daily) + (num(p.halfMin) ? '（' + p.halfMin + '分未満は' + yen(p.halfDaily) + '）' : '') : ''))));
    }));
  }

  function view() {
    syncStatus();
    var m = A().ui.month, v = h('div'), live = A().live, F = A().field, S = A().set, fu = A().ui.fUid || '';
    var uidSel = h('select', { 'aria-label': '利用者で絞り込み', on: { change: function (e) { A().ui.fUid = e.target.value; A().render(); } } }, h('option', { value: '' }, 'すべての利用者'),
      St.rows('facilityBenefits').map(function (u) { return h('option', { value: u.person, selected: fu === u.person }, u.person); }));
    function byP(r) { return !fu || r.person === fu; }
    v.appendChild(A().viewHead('福祉事業所の運営', '期限・実績・工賃・職員配置・委員会と研修を、管理者とサービス管理責任者の目線でまとめます。請求や配置基準の適合判定はしません。', h('div', { class: 'btn-row tight' }, A().monthPicker(), uidSel)));
    v.appendChild(A().grid(
      U.card('気をつけること', { cls: 'accent', desc: '期限が近いもの・未対応のもの。' }, live(function () {
        return alertList(14);
      })),
      U.card('事業所の設定', null, A().form([F('事業所名（印刷用）', S('mod.facility.name', 'text')), F('主なサービス', S('mod.facility.service', 'select', { options: SERVICES.map(function (s) { return [s, s]; }) })),
        F('工賃の時給（円）', S('mod.facility.hourlyWage', 'number', { min: 0 }), 'A型は最低賃金以上'), F('常勤の月の勤務時間', S('mod.facility.standardHours', 'number', { min: 1 }), '常勤換算に使用'), F('定員', S('mod.facility.capacity', 'number', { min: 1 }))])),
      ruleCard(),
      U.card(A().ymLabel(m) + 'の利用と工賃', { wide: true, action: h('div', { class: 'btn-row tight' },
        h('button', { type: 'button', class: 'btn small ghost', on: { click: function () { U.ask('月次集計をCSVで保存しますか', h('p', null, '利用者ID別の利用日数・送迎・食事・工賃などを保存します。要配慮情報のため、保存先に注意してください。請求データではありません。'), [{ label: '中止', value: false, tone: 'ghost' }, { label: '保存', value: true }]).then(function (ok) { if (ok) U.saveFile('komorebi-monthly-' + m + '.csv', monthCSV(m), 'text/csv'); }); } } }, '月次集計CSV'),
        h('button', { type: 'button', class: 'btn small ghost', on: { click: periodPrint } }, '期間を指定して印刷')) }, live(function () {
        var s = monthStats(m), rows = monthRows(m, fu);
        var prodNet = A().sum(St.rows('facilityProduction').filter(function (r) { return r.month === m; }), function (r) { return num(r.sales) - num(r.expense); });
        return h('div', null, h('div', { class: 'stats' }, U.stat('開所日数', s.openDays + '日'), U.stat('1日の平均利用者', (Math.round(s.avgUsers * 10) / 10) + '人', '定員 ' + (fs().capacity || '—') + '人'),
          U.stat('工賃の合計', yen(s.wageTotal), St.rows('facilityPay').length ? 'サービスごとの決まり＋調整' : '時給 ' + yen(fs().hourlyWage) + '×時間＋調整'), U.stat('生産活動の収支', yen(prodNet), prodNet < s.wageTotal ? '工賃の合計を下回っています' : '工賃の合計以上', prodNet < s.wageTotal ? 'warn' : 'good'),
          U.stat('利用日数の目安', s.rule ? s.rule + '日' : '使わない', '主なサービスの分。原則は、その月の日数−8日（日中活動）')),
          rows.length ? U.miniTable(['利用者ID', '利用日数', '欠席', '欠席時対応', '振替', '入院・外泊／ほか', '送迎往/復', '食事', '施設外', '時間', '工賃', '確認', '確認票'], rows.map(function (r) {
            return [r.id, r.att, r.abs, r.absSup, r.trans, r.names || (r.stay + r.other) || 0, r.pick + '/' + r.drop, r.meal, r.outside, C.hoursLabel(r.min), yen(r.wage), r.warn ? U.badge(r.warn, 'warn') : 'OK',
              h('button', { type: 'button', class: 'btn tiny ghost', on: { click: function () { printRecord(r.id, m); } } }, '印刷')];
          }), [1, 2, 3, 4, 7, 8, 10]) : U.empty('表示月の実績がありません。'),
          h('p', { class: 'muted small' }, '原則の日数・支給量・欠席時対応加算（原則月4回まで。例外あり）などの扱いは、サービスと自治体の決まりで確認してください。'));
      })),
      U.card('職員配置（常勤換算の目安）', null, live(function () {
        var rows = St.rows('facilityWorkers').filter(function (r) { return r.month === m; }), by = Object.create(null);
        rows.forEach(function (r) { by[r.role || '職種未入力'] = (by[r.role || '職種未入力'] || 0) + num(r.hours); });
        var fth = num(fs().standardHours) || 160, direct = ((by['職業指導員'] || 0) + (by['生活支援員'] || 0)) / fth, s = monthStats(m);
        return h('div', null, rows.length ? U.miniTable(['職種', '時間', '常勤換算'], Object.keys(by).map(function (k) { return [k, by[k] + 'h', (Math.round(by[k] / fth * 100) / 100)]; }), [1, 2]) : U.empty('表示月の勤務がありません。'),
          h('p', null, '職業指導員＋生活支援員：常勤換算 ', h('strong', null, Math.round(direct * 100) / 100), direct ? '（平均利用者 ' + (Math.round(s.avgUsers / direct * 10) / 10) + '：1）' : ''),
          h('p', { class: 'muted small' }, '配置基準は前年度の平均利用者数などで判定します。ここは月の途中経過の目安です。'));
      })),
      U.card('委員会・研修・訓練の期限', null, live(function () {
        return U.miniTable(['種類', '前回', '次の期限', '目安'], trainingDue().map(function (t) { return [t.kind, t.last || '—', t.next ? (t.d < 0 ? U.badge(t.next + '（超過）', 'bad') : t.d <= 30 ? U.badge(t.next, 'warn') : t.next) : U.badge('記録なし', 'bad'), t.rule]; }));
      }))));
    v.appendChild(h('p', { class: 'small muted' }, '制度の確認先：', U.extLink('https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/0000202214_00013.html', '厚生労働省：令和8年度障害福祉サービス等報酬改定について'), '。加算の条件と様式は、自治体の手引きも確認してください。2027年4月からは、就労継続支援A型を新しく使う人も、原則として先に就労選択支援を受けます（特別支援学校を卒業する人などに例外あり）。2027年度の報酬改定は、国の発表では2027年6月などに始まります。単位数や細かい決まりはまだ出ていないので、告示と自治体の案内を確かめてください（2026年12月31日時点。', U.extLink('https://www.mhlw.go.jp/stf/newpage_78346.html', '厚生労働省：介護報酬・障害福祉報酬改定について'), '）。'));
    v.appendChild(U.table('facilityBenefits', { filter: byP, sort: function (a, b) { return String(a.person).localeCompare(String(b.person)); }, newRow: function () { return { status: '利用中', service: fs().service, days: hasDayRule(fs().service) ? C.daysInMonth(m) - 8 : '' }; },
      extraCols: [{ label: '次の見直し（自動）', value: function (u) { var n = nextMonitorOf(u), d = C.daysUntil(n); return n ? n + (d < 0 ? '（超過）' : '') : '計画の作成日を入力'; } }] }));
    v.appendChild(U.table('facilityPlans', { filter: byP, sort: function (a, b) { return String(b.made).localeCompare(String(a.made)); }, newRow: function () { return { person: fu, made: C.today(), start: C.today(), status: 'アセスメント' }; },
      extraCols: [{ label: '流れ', value: function (p) { return ['アセスメント', '原案', '会議済', '同意・交付済'].map(function (s, i, all) { return all.indexOf(p.status) >= i ? '●' : '○'; }).join(''); } }] }));
    v.appendChild(U.table('facilityMonitors', { filter: byP, sort: function (a, b) { return String(b.date).localeCompare(String(a.date)); }, newRow: function () { var u = ledger()[fu]; return { person: fu, date: C.today(), change: '不要', next: monitorMonths(u && u.service) ? C.addMonths(C.today(), monitorMonths(u && u.service)) : '' }; } }));
    v.appendChild(U.table('facilityStatus', { sort: function (a, b) { return String(a.service).localeCompare(String(b.service)); }, newRow: function () { return { day: true, time: true, pay: false, extra: true, group: 'そのほか' }; } }));
    v.appendChild(U.table('facilityPay', { newRow: function () { return { service: fs().service, how: '時給', hourly: fs().hourlyWage, unit: '1', round: '切り捨て', limitHow: 'サービスに合わせる' }; } }));
    v.appendChild(U.table('facilityActuals', { filter: function (r) { return (!r.date || A().inMonth(r.date, m)) && byP(r); }, sort: function (a, b) { return String(b.date).localeCompare(String(a.date)) || String(a.person).localeCompare(String(b.person)); }, limit: 60,
      newRow: function () { var u = ledger()[fu] || {}; return { date: C.today(), person: fu, status: '利用', start: '10:00', end: '15:00', breakMin: 45, pickup: !!u.transportUse, dropoff: !!u.transportUse, meal: !!u.mealUse }; },
      header: h('div', { class: 'btn-row tight' }, h('button', { type: 'button', class: 'btn small', on: { click: function () {
        var t = C.today(), done = Object.create(null); St.rows('facilityActuals').forEach(function (r) { if (r.date === t) done[r.person] = 1; });
        var add = St.rows('facilityBenefits').filter(function (u) { return u.status === '利用中' && u.person && !done[u.person]; }).map(function (u) { return { date: t, person: u.person, status: '利用', start: '10:00', end: '15:00', breakMin: 45, pickup: u.transportUse, dropoff: u.transportUse, meal: u.mealUse }; });
        if (!add.length) { U.toast('今日の行はすべてあります'); return; }
        St.addRows('facilityActuals', add); U.toast(add.length + '人分の下書きを追加しました。時間・送迎・食事は台帳からの予定です。来所した人の実績に必ず直してください', { label: '元に戻す', fn: function () { St.undo(); } });
      } } }, '今日の行を利用者全員分つくる（予定の下書き）')),
      extraCols: [{ label: '時間', value: function (r) { return C.hoursLabel(minutesOf(r)); } }, { label: '工賃', value: function (r) { return ruleOf(r.status, serviceOf(r.person)).pay ? yen(wageOf(r)) + (r.wage === '' || r.wage === undefined ? '（自動）' : '') : '—'; } }] }));
    v.appendChild(U.table('facilityWageAdj', { filter: function (r) { return (!r.month || r.month === m) && byP(r); }, newRow: function () { return { month: m, person: fu, kind: '出来高' }; } }));
    v.appendChild(U.table('facilityProduction', { filter: function (r) { return !r.month || r.month === m; }, newRow: function () { return { month: m }; }, extraCols: [{ label: '収支', value: function (r) { return yen(num(r.sales) - num(r.expense)); } }] }));
    v.appendChild(U.table('facilityWorkers', { filter: function (r) { return !r.month || r.month === m; }, newRow: function () { return { month: m }; } }));
    v.appendChild(U.table('facilityTrainings', { sort: function (a, b) { return String(b.date).localeCompare(String(a.date)); }, newRow: function () { return { date: C.today() }; } }));
    v.appendChild(U.table('facilityTasks', { sort: function (a, b) { return String(a.due).localeCompare(String(b.due)); } }));
    v.appendChild(U.table('transport', { filter: function (r) { return (!r.date || C.daysUntil(r.date) >= -7) && byP(r); }, sort: function (a, b) { return String(a.date).localeCompare(String(b.date)) || String(a.route).localeCompare(String(b.route)); }, newRow: function () { return { date: C.today(), route: '迎え1便', person: fu }; } }));
    return v;
  }
  function home() {
    var t = C.today();
    return [A().homeCard('事業所：気をつけること', { action: A().navBtn('facility', '運営を開く'), easy: true }, A().live(function () {
      return alertList(6);
    })), A().homeCard('今日の出欠', null, A().live(function () {
      var rows = St.rows('facilityActuals').filter(function (r) { return r.date === t; });
      if (!rows.length) return U.empty('今日の実績はまだありません。');
      var att = rows.filter(came).length;
      return h('div', { class: 'stats' }, U.stat('利用', att + '人'), U.stat('欠席など', (rows.length - att) + '人'), U.stat('送迎（往）', rows.filter(function (r) { return r.pickup; }).length + '人'));
    }))];
  }
  function came(r) { return ruleOf(r.status, serviceOf(r.person)).day; }
  KD.facility = { came: came, ruleOf: ruleOf, wageOf: wageOf, presetRows: presetRows, users: function () { return St.rows('facilityBenefits').filter(function (u) { return u.status !== '退所' && u.person; }).map(function (u) { return u.person; }); }, monthStats: monthStats, monthCSV: monthCSV, nextMonitorOf: nextMonitorOf, trainingDue: trainingDue };
  KD.mod({ id: 'facility', title: '福祉事業所', order: 7, collections: cols, sample: sample, view: view, home: home,
    defaults: { name: '', service: '就労継続支援B型', hourlyWage: 300, standardHours: 160, capacity: 20 } });
})(this);
