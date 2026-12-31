/*
 * こもれびデスク — 架空サンプルの仕上げ
 * 各画面のサンプルで空いている欄・少ない表・空の設定を埋めて、使い方が見て分かるようにする。
 * すべて作り話。実在の人・会社・連絡先・番号は入れない（登録番号は使われない 0 だけの形）。
 * 新しい記録（「サンプルを消して始める」のあと）には、いっさい入らない。
 */
(function (root) {
  'use strict';
  var C = root.Calc, KD = root.KD;
  // 絵はこのツールのために描いた図形（文字・人物の写真・位置情報は入っていない）
  var RECEIPT = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAMgAAAEEBAMAAACfK2bWAAAAJFBMVEX///r//ff//fb//fX9+/Pw7eHp5Nfp5Nbp5NXd2syosaNwhXcWnNwSAAADFklEQVR42u2cv24TQRCHZxKnA26NTG0lNNAEgaFDikTuDYjyCPAItDwDoqHlEfICFBRUkYzSGzsWFtV5QQglBT6Kk53N6f7sjG9jY/3Sza2TL3u3N/t5Vrv8hsL/bBEggAACCCAbDmkVX54q/1xbArlvdJDE+kN+7uq6whFZbwj/eKu7+e8kt4sOrQYyEj14mqogFi8jIID8j6m+NnuL5oV6yGntJ+6apSFx7SdmwyUhPPpQC/n+cYghDAggm5EgzVQrQv6Q9PZxLWS7u2xP+AYSJNEAowsQQAABZJNnxtJZkU2umY0a0quep3qeE1cl5NerspbJyfB68+RkiNG1UgjXXvB/8OVi17e55r7VQmavK33Oba4UvJbum29WNY3ryqhekEEz3of3BBBAAFm1rbhaEsxWXC0JZiuOlsBW1gPCostaW3G0JJytOFoSzlZcLYGtAAIIILCVkvpK4NpKJiiBaytERJP3sJU1g3Dw2goRUZ8C11YyQQlcW8kEBbYCCCCAwFZKyishbWVhJiFtZW4mqK2sDYQpeG3FMZOgK0FzMwm6ErQwE9gKIIAAAlspUZIgtpJXkiC2klMS2MrqIaxqktpKTknC2EpOScLYSl5JYCuAAAIIIIAAcsPrjJWa3NQ6o//mo2oXPvY9VcBOaKjtiffJBeaPXu6+effki17u/M8TWkLunnr3ZKaXuyTBG79uaaVdlmPaogTU8t9R7m4ePxXtLBd8P3HTU9xY7srtKL/aPF6w1bxyZzmGMCCbnFaulz1s1eqN1UJy+7CvJr+CDdr6mZHL0go3l1Yq6hoDDGFAAAEEEEAAAQSQBiHpVBeJIOMXVhUJDJLt0X5ynoojUU/+9h6dx4kRRxJItLNno/FhXxpJbhefHUVEd7rpJyOKRD2ZxftExPZJVxZJIFHnIDs6dNyzRhCJIJ/nvxF1DkZ05hmVjOPt50VXL291HlzM37O9319fekb08PLC/8Hfe7z4p3j8bMc32i0ZRMVV2bZbEWbjGaVbkRVArO5U3pQlD95QM2d+YNICBBBAAAEEkBVB/gHGkWnlZbf6KAAAAABJRU5ErkJggg==';
  var HAIR = 'data:image/png;base64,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';
  var NOREG = 'T0000000000000';
  function cyc(list) { return function (r, i) { return list[i % list.length]; }; }
  function every(n, v) { return function (r, i) { return i % n === 0 ? (typeof v === 'function' ? v(r, i) : v) : undefined; }; }
  function when(test, v) { return function (r, i) { return test(r) ? (typeof v === 'function' ? v(r, i) : v) : undefined; }; }
  function off(field, n) { return function (r) { return r[field] ? C.addDays(r[field], n) : undefined; }; }

  // 帳簿の取引先は、経費の中身に合うものを入れる
  var PARTNER = [[/スマホ|通信/, 'サンプル通信（架空）'], [/家賃/, 'まちの不動産（架空）'], [/電気/, 'サンプル電力（架空）'], [/発送/, 'はなうた運送（架空）'], [/印刷/, 'あさひ印刷（架空）'], [/図面集/, '本屋テスト（架空）'], [/交通/, 'サンプル交通（架空）'], [/研ぎ|ねじ/, '道具の店テスト（架空）']];
  function partnerOf(r) { var hit = PARTNER.filter(function (x) { return x[0].test(r.item || ''); })[0]; return hit ? hit[1] : 'みどり文具（架空）'; }
  function byKind(map) { return function (r, i) { var l = map[r.kind] || map.other; return l ? l[i % l.length] : undefined; }; }

  // 空いている欄の埋め方：表 → 欄 → 値（undefined なら空のまま。例：まだ終わっていない仕事の完了日）
  var FILL = {
    // 材料費は、ふだんはレシピから自動で出る。特注の分だけ手で入れた例を置く
    craftOrders: { material: when(function (r) { return Number(r.price) >= 4000; }, every(4, function (r) { return Math.round(Number(r.price) * 0.03) * 10; })) },
    craftProducts: { memo: cyc(['ギフト箱つき。包む時間も作業時間に入れる', '色ちがいは注文のときに確認', '小さい部品あり。説明カードを同封', '写真は自然光で撮り直す', '在庫3つを切ったら作り足す']) },
    craftRecipes: { memo: cyc(['型紙Aを使う', '切り落としは次の小物に回す', '長めに切ってから合わせる', '失敗分を1割見込む']) },
    craftMaterials: { memo: cyc(['ロットで色が少し違う', '湿気に弱いので箱に入れる', '10個単位で買うと安い', '次は別の店の見積もりも取る']) },
    clients: { regNo: every(2, NOREG), memo: cyc(['請求書はPDFで送る（架空）', '担当の役割：経理', '納品は午前中がよい', '年末は早めに締める', '見積もりの返事は1週間ほど']) },
    contracts: { memo: cyc(['修正は2回まで。3回目から別の見積もり', '納期の変更は、文章で残す', '材料の値上がりは相談と書いてある']), paidAmt: when(function (r) { return r.payDue && r.payDue <= C.today(); }, function (r) { return r.amount; }), paidOn: when(function (r) { return r.payDue && r.payDue <= C.today(); }, function (r) { return r.payDue; }), received: when(function (r) { return r.deadline && r.deadline <= C.today(); }, function (r) { return r.deadline; }) },
    ledger: { partner: partnerOf, source: every(3, '手入力'), evidence: cyc(['領収書フォルダ', 'カード明細', '請求書フォルダ']) },
    invoices: { posted: when(function (r) { return r.status === '入金済' && r.date < C.addDays(C.today(), -45); }, true) },
    deskRevisions: { datePrecision: '月まで', dateNote: '「月の半ばごろ」と聞いた' },
    assets: { memo: cyc(['領収書は設備フォルダ（架空）', '仕事で使う割合は走行記録から']) },
    taxDocs: { memo: cyc(['届いたら封筒ごと「申告」の箱へ', 'オンラインで受け取れるか確認', '去年は11月に届いた', '仕事用のカードの分も忘れない']), done: every(3, true) },
    claimLog: { care: cyc(['担当を代わり、10分休んだ', '終わったあとに2人で話した', '翌日の担当を変えた']), memo: cyc(['同じことが続いたら、入口に案内を貼る', '録音はしていない。気づいた時に書いた', '次に来たときの返事を決めておく']), due: function (r, i) { return r.done || /解決|終了/.test(r.status) ? undefined : C.addDays(C.today(), 3 + i * 4); } },
    shiftPlan: { locked: every(23, true), memo: every(5, cyc(['朝の準備を担当', '研修 14時から', '早めに交代', '鍵の確認を担当', '新しい人につく'])) },
    shiftStaff: { fixedOff: cyc(['日', '土,日', '水', '木,日']) },
    ledgerRules: { partner: function (r) { return { '電話': 'サンプル通信（架空）', 'ホームセンター': '道具の店テスト（架空）', '電力': 'サンプル電力（架空）', '木材店': '木の店テスト（架空）', 'カフェ': 'こもれび食堂（架空）' }[r.keyword] || '取引先テスト（架空）'; }, memo: '工具と消耗品。私用は取り込まない（架空）' },
    creatorWorks: { memo: cyc(['表紙は2案で迷い中', '取材のメモは別のノート', '感想を3人に聞く']) },
    creatorReleases: { memo: cyc(['紹介文は200字と400字の2つ', '入稿の前に1晩おく', '値段は3か月後に見直す']), published: when(function (r) { return r.done; }, function () { return C.addDays(C.today(), -20); }) },
    creatorSales: { memo: cyc(['読み放題の分を含む（架空）', '円で入金（架空）', '2回に分けて入金（架空）', '報告書の番号で照らし合わせた']) },
    creatorRights: { memo: cyc(['奥付に名前をのせる', '独占の約束はなし', 'ストアの申告欄も確認する']), due: function (r, i) { return C.addDays(C.today(), 20 + i * 15); } },
    facilityBenefits: { wageRate: every(6, 350), memo: cyc(['更新の案内を本人に渡した', '面談は午後がよい', '書類のコピーを本人にも渡す', '次の面談で日数を相談', '昼食の希望を確認']), done: every(6, true) },
    facilityActuals: { memo: every(3, cyc(['自分から声をかけていた', '手順書を見ながら1人でできた', '休けいを1回ふやした', '新しい作業を見学', '午後は静かな席で作業', '仲間に道具の場所を教えていた'])), home: function (r, i) { return i % 9 === 0 && r.status === '利用' && !r.pickup && !r.dropoff && !r.meal && !r.outside ? true : undefined; }, wage: when(function (r) { return r.status === '利用' && r.person === 'DEMO-U05'; }, 1500) },
    facilityWageAdj: { memo: byKind({ '皆勤': ['1か月休まず通えた'], '出来高': ['袋詰めの数で計算'], '調整': ['先月の計算の直し'], other: ['即売会の手伝いの分'] }) },
    facilityProduction: { memo: cyc(['新しい取引先が1つ増えた', '箱代が上がった', '祝日が多く作業日が少なめ', '即売会に出店']) },
    facilityTasks: { memo: cyc(['記録は「点検」の棚', '前回の結果と並べて保管', '写しを1部、事務室へ']), done: every(3, true) },
    facilityMonitors: { memo: cyc(['本人と話して確認（架空）', '目標はそのまま続ける']) },
    transport: { memo: cyc(['雨の日は入口の近くで乗り降り', '助手席を希望', '荷物が多い日は先に積む', 'シートベルトを一緒に確認', '到着の5分前に声をかける']), check: every(2, true) },
    supportRecords: { due: every(2, function (r, i) { return C.addDays(C.today(), 1 + i % 14); }) },
    staffChecks: { note: cyc(['笑顔であいさつ', '少し眠そう。朝の作業は座ってできるものに', '昨日の作業の続きを楽しみにしていた', '暑いので水分をすすめた', '荷物が多く、少し疲れた様子', 'いつもどおり']) },
    supportPlans: { memo: cyc(['本人の言葉をそのまま書いた', '写真つきの手順書が合っている', '次は本人が選んだ場所で話す']), done: every(5, true) },
    custodyMoney: { request: byKind({ '預入': ['来月の外出のために残したい', '必要な分だけ預けたい'], other: ['ノートが必要', '好きな飲み物を1本', '自分で選びたい'] }), receipt: function (r, i) { return 'DEMO-R' + (101 + i); }, receiptImage: function (r, i) { return i < 3 && r.kind === '購入' || i === 1 ? RECEIPT : undefined; }, memo: byKind({ '預入': ['本人と金額を数えた（架空）'], other: ['おつりを2人で確認（架空）', '本人と残高を見た（架空）'] }) },
    fixed: { end: every(3, function (r, i) { return C.addDays(C.today(), 120 + i * 40); }) },
    myFeelings: { memo: cyc(['あさは ねむかった', 'さんぽで すっきりした', 'おんがくを きいた', 'すこし つかれた', 'ごはんが おいしかった', 'ゆっくり やすめた', 'ともだちと はなした']) },
    myPlans: { memo: cyc(['ぼうしを もっていく', 'まえの ひに じゅんび', 'むりなら べつの ひ', 'しえんしゃさんと いっしょに']) },
    myDone: { memo: cyc(['じぶんから できた', 'まえより はやく できた']) },
    reservations: { policy: function (r, i) { return i % 4 !== 0; }, memo: every(2, cyc(['静かに過ごしたい', '仕上がりは写真を見ながら相談', '次は1か月後を案内', '飲み物は温かいもの', '前回の長さが好評'])) },
    customers: { patch: off('first', 0), caution: cyc(['首に触れるときは声をかける', '香りの強いものは控えめに', '長い時間は途中で休けい', '特になし（前回確認）']), next: cyc(['2か月後にリタッチ', '前髪だけの予約も案内', '次は明るめの色を相談', '季節のメニューを案内']), hairImage: function (r, i) { return i < 4 ? HAIR : undefined; }, photo: function (r) { return '店の端末のアルバム「' + r.cid + '」（架空）'; } },
    menus: { memo: cyc(['シャンプー込み', '初めての方は10分長め']) },
    moves: { memo: every(3, byKind({ '販売': ['まとめ買い', '予約の分', '近所の集まり用'], '入荷': ['朝の補充', '棚の前列へ', '数も確かめた'] })) },
    products: { memo: cyc(['レジの横に置く', '夏はよく出る', '次は少なめに仕入れる']) },
    register: { memo: cyc(['雨で少なめ', '近くの行事でにぎわった', '小銭を補充', 'レシートの紙を交換', 'いつもどおり']) },
    suppliers: { regNo: NOREG, memo: cyc(['朝9時までの注文で翌々日に届く', '箱単位で注文', '月末にまとめて支払い']) },
    medical: { memo: function (r) { return { '足首のねんざ': '階段で痛むことを伝える', '歯の治療': '次の予約を取る', '健康診断のあとの検査': '次の検査の日を聞く', 'めがねの検査': '夕方に見えにくいことを伝える' }[r.group] || '薬の残りの数を伝える'; } },
    benefits: { scheme: '老齢年金' },
    deadlines: { scheme: cyc(['介護保険', '健康保険', '老齢年金', '住民税', '高額療養費']) },
    supports: { due: function (r, i) { return C.addDays(C.today(), 14 + i * 9); }, official: function (r) { return /税/.test(r.name) ? 'https://www.nta.go.jp/' : 'https://www.mhlw.go.jp/'; }, amount: when(function (r) { return /高額療養費・|高額介護/.test(r.name); }, function (r) { return /介護/.test(r.name) ? 6000 : 18400; }) },
    lessonSessions: { done: every(2, true), due: every(3, function (r) { return C.addDays(r.date, 14); }), memo: cyc(['教科書 24ページまで', '声に出して読めた', '次は小テスト', '発音を2つ直した', '宿題は3問だけ', '道具の片づけまでできた']) },
    lessonStudents: { memo: cyc(['ほめると伸びる', '静かな席がよい', '兄弟割引あり（架空）', '発表会に出る予定', '欠席の連絡は前日まで']), makeup: 2 },
    lessonFees: { memo: cyc(['月初に確認', '振込', '現金・受取書を渡した', '教材費を含む']) },
    serviceJobs: { entrust: every(3, cyc(['玄関の鍵', '入館カード', '駐車の札'])), returned: when(function (r) { return r.entrust && r.status === '完了'; }, true), due: every(2, function (r) { return C.addDays(r.date, 30); }), memo: cyc(['作業の前に写真を撮る', '静かに作業してほしいとのこと', '脚立が必要', '次回は換気扇も見てほしい']) },
    serviceChecks: { memo: cyc(['写真で確認', '2人で確認']) },
    deskCases: { datePrecision: cyc(['日まで分かる', '月まで', '頃', '不明']), dateNote: cyc(['12月の打合せメモより', '「月の半ばごろ」と聞いた', '控えの日付のとおり', 'あとで確かめる']) },
    fleetTasks: { checkpoint: cyc(['一覧の10行目まで確認', '見出しだけ作った', '候補を2つにしぼった']) }
  };

  // 行が少ない表に足す分
  function more(H, cols) {
    var d = H.day, L = {
      assets: [['作業台（架空）', -500, 186000, 8, '定額法', 100, '工房に置いてある'], ['ノートパソコン（架空）', -260, 168000, 4, '一括償却（3年）', 90, '家でも使うので9割'], ['撮影用のライト（架空）', -90, 118000, 5, '少額特例（全額・青色のみ）', 100, '商品の写真に使う']].map(function (x) { return { name: x[0], acquired: d(x[1]), cost: x[2], life: x[3], method: x[4], businessRatio: x[5], memo: x[6] }; }),
      claimLog: [['メール・SNS', '夜中に何度も返事を求められた（架空）', '返事をする時間を決めて伝えた', '社内', '解決'], ['訪問先', '頼まれていない作業を、その場で強く求められた（架空）', '見積もりのやり直しになると伝えて帰った', '労働局・専門家', '相談中'], ['店頭', '大きな声が10分ほど続いた（架空）', '別の場所へ案内し、2人で話を聞いた', '社内', 'その場で終了']].map(function (x, i) { return { date: d(-9 - i * 12), time: H.hm(10 + i * 3, 20), place: x[0], who: 'お客様（特徴は書かない・架空）', fact: x[1], response: x[2], owner: 'DEMO-S0' + (3 + i), consult: x[3], status: x[4], done: x[4] === '解決' }; }),
      tickets: [['C-005', 'カット3回券（例）', -40, 3, 1, 12000], ['C-018', '前髪カット5回券（例）', -15, 5, 0, 5000], ['C-024', 'ヘッドスパ5回券（例）', -120, 5, 4, 19800], ['C-031', 'トリートメント3回券（例）', -70, 3, 2, 8800]].map(function (x) { return { cid: x[0], kind: x[1], bought: d(x[2]), total: x[3], used: x[4], amount: x[5], expires: d(x[2] + 180) }; }),
      suppliers: [['やまびこ農園（架空）', '電話', 1], ['はなうた製パン（架空）', 'メール', 1], ['ことり雑貨卸（架空）', 'Web発注', 5]].map(function (x) { return { name: x[0], how: x[1], lead: x[2] }; }),
      facilityTasks: ['車の点検', '避難の訓練の準備', '保存している書類の見直し', '備蓄の水と食べ物の入れ替え'].map(function (t, i) { return { title: t, owner: 'DEMO-S0' + (i + 3), due: d(9 + i * 17) }; }),
      facilityWageAdj: [['DEMO-U04', '皆勤', 500, 0], ['DEMO-U05', '出来高', 1400, -1], ['DEMO-U06', '調整', -200, 0], ['DEMO-U07', 'その他', 300, -1]].map(function (x) { return { month: H.month(x[3]), person: x[0], kind: x[1], amount: x[2] }; }),
      facilityActuals: ['DEMO-U03', 'DEMO-U07', 'DEMO-U09'].map(function (p, i) { return { date: d(-95 - i), person: p, status: '利用', hours: 3 + i, home: i === 0, memo: '時計を見忘れたので、時間だけ記録' }; }),
      creatorReleases: [['DEMO-B01', 'Web連載サイトB（架空）', 'Web連載', '第1話〜第6話', 0, 12, false], ['DEMO-B04', '印刷所C（架空）', '紙の本', '初刷 50部', 900, 25, false], ['DEMO-B05', '自分のサイト（架空）', 'PDF', '試し読み', 0, -30, true], ['DEMO-B06', '電子書籍ストアD（架空）', '電子書籍', '第2版', 600, -12, true]].map(function (x) { return { work: x[0], channel: x[1], format: x[2], edition: x[3], price: x[4], due: d(x[5]), done: x[6] }; }),
      creatorRights: [['DEMO-B01', '本文の写真 12枚', '自分で撮影。写っている人はいない（架空）', '不使用'], ['DEMO-B04', '挿絵 5点', '友人の作家に依頼。冊子と電子版で使用可（架空）', '不使用'], ['DEMO-B05', '紹介用の画像', '下書きの案出しに使用。仕上げは自分で描いた（架空）', '補助利用'], ['DEMO-B06', '引用した資料', '出どころと範囲を確認中（架空）', '要確認']].map(function (x, i) { return { work: x[0], asset: x[1], basis: x[2], evidence: 'DEMO-L0' + (i + 3), ai: x[3], done: i === 0 }; }),
      creatorStock: [['DEMO-B03', 'A6・64ページ', 30, 21, 10, '残りが少ない。増刷を考える'], ['DEMO-B04', 'B6・140ページ', 50, 8, 10, '本屋に5冊あずけた（架空）'], ['DEMO-B05', '絵はがき 5枚組', 100, 64, 20, '即売会のおまけ']].map(function (x) { return { work: x[0], format: x[1], incoming: x[2], outgoing: x[3], reorder: x[4], memo: x[5] }; }),
      medical: [{ date: d(-34), place: 'さくら総合病院（架空）', kind: '診察', total10: 640000, paid: 57600, jiritsu: false, stay: true, transport: 1200, reimbursed: 20000, group: 'ひざの手術', memo: '退院後の運動の量を聞く' }, { date: d(-12), place: 'さくら総合病院（架空）', kind: '検査', total10: 18000, paid: 1800, jiritsu: true, stay: false, transport: 620, reimbursed: 0, group: 'ひざの手術', memo: '自立支援医療（更生医療）の例。歩ける距離を伝える' }, { date: d(-5), place: 'けやき歯科（架空）', kind: '歯科', total10: 6200, paid: 1860, stay: false, transport: 0, reimbursed: 0, group: '歯の治療', memo: '次の予約を取る' }],
      deskRevisions: (cols.deskCases || []).slice(0, 4).map(function (c, i) { var o = Object.assign({}, c, { caseId: c._id, savedAt: d(-3 - i) + 'T10:00:00.000Z', status: '進行中', next: 'ひとつ前の版：先に控えの数を数える', revision: 1 }); delete o._id; return o; }),
      fleetLog: (cols.fleetRoles || []).slice(0, 3).map(function (r, i) { return { kind: '過去の復旧確認', roleKey: r.key || 'ledger', packetId: 'DEMO-PACK-0' + (i + 1), fingerprint: 'demo-' + (i + 1), data: '{"memo":"架空の例。設定文を読み込めたことを確かめた"}', at: d(-4 - i * 6) + 'T09:00:00.000Z', closed: true }; }),
      rowTemplates: [
        ['household', '週末の買い物', { kind: '食費', amount: 4500, memo: '1週間分' }], ['ledger', '毎月の通信費', { kind: '経費', account: '通信費', partner: 'サンプル通信（架空）', item: 'スマホ代', amount: 6400, taxRate: '10', ratio: 50 }], ['invoices', '撮影1日の請求', { doc: '請求書', client: 'サンプル商事株式会社（架空）', item: '商品の撮影（1日）', qty: 1, price: 30000, taxRate: '10' }],
        ['workdays', '午前だけの作業', { start: '09:00', end: '12:00', breakMin: 0, task: '編集' }], ['medical', '月1回の通院', { place: 'けやき整形外科（架空）', kind: '診察', paid: 1200, transport: 380 }], ['reservations', 'カット（1時間）', { menu: 'カット', minutes: 60, price: 5500, status: '予約' }], ['moves', '朝の補充', { kind: '入荷', qty: 10, memo: '朝の補充' }],
        ['lessonSessions', '英会話 1時間', { subject: '英会話・初級', start: '16:00', end: '17:00', room: '教室A', status: '予定' }], ['craftOrders', '通販サイトの注文', { memo: 'ギフト箱つき' }], ['serviceJobs', '換気扇の清掃', { title: '換気扇清掃', start: '10:00', end: '12:00', quote: 14000 }], ['creatorLog', '夜の執筆1時間', { minutes: 60, memo: '下書き' }],
        ['supportRecords', '午前の作業の様子', {}], ['staffHandover', '明日の持ち物', {}], ['facilityActuals', '通常の1日', { status: '利用', start: '09:30', end: '15:00', breakMin: 45 }], ['myPlans', 'つうしょの日', { title: 'つうしょする（ごぜん）', memo: 'おべんとうを もっていく' }]
      ].filter(function (x) { return KD.defs[x[0]]; }).map(function (x) { return { table: x[0], name: x[1], data: JSON.stringify(x[2]) }; })
    };
    return L;
  }
  // 空の設定に入れる例
  function sets(H) {
    return {
      invoice: { sellerName: 'こかげ木工所（サンプル屋号）', invoiceRegNo: NOREG, note: 'お振込の手数料は、当方で負担します。ご不明な点はお知らせください。（架空）' },
      facility: { name: 'サンプル事業所（架空）' }, shop: { shopName: 'こもれび商店（架空）' }, service: { company: 'ひだまり清掃（架空）' },
      salon: { salonName: 'サロンこもれび（架空）', msgTemplate: '{名前}さん、こんにちは。{店名}です。前回から{日数}日ほどたちました。{おすすめ}ご都合のよい日があれば、ご予約をお待ちしています。' },
      tutor: { school: 'こもれび教室（架空）', tpl_makeup: '{受講者}さんの振替のご案内です。{日付}のお休みの分、残り{残り}回です。ご希望の日をお知らせください。{教室名}', tpl_fee: '{受講者}さんの{月}のお月謝は{金額}です。よろしくお願いします。{教室名}', tpl_absent: '{受講者}さんは、{日付}お休みとうかがいました。振替の日は、またご相談しましょう。{教室名}' },
      claims: { ready: '0,1,3' }, shift: { place: 'こもれび店（架空）', holidayDates: H.day(40) },
      health: { kogakuCategory27: 'c1', kogakuCategory70: 'd', jiritsuCap: 5000 },
      tax: { blue: '65', salary: 240000, socialInsurance: 203000, otherDeductions: 40000, medicalReimbursed: 20000, withheldManual: 3000, inputTax: 48000, inventoryStart: 62000, inventoryEnd: 58000 }
    };
  }
  // 日々のメモ：仕事の版と、利用者版（ひらがな多め）で分ける
  var NOTES = ['納品の箱が足りない。あす買う', '電話の折り返しは15時から', '棚の右から2番目に控えを移した', '写真は午前の光がきれい', '次の打ち合わせまでに見積もりを3案', '新しいペンが書きやすい', 'お昼に外を10分歩いた', '請求書の宛名を1件直した', '雨の日は客足がゆっくり', '読みたい本：道具の手入れの本', '机の左に置く物を減らした', '来月の休みを先に決める', '同じ質問が2回。説明の紙を作る', 'きょうはここまで。次は表紙から'];
  var NOTES_USER = ['きょうは てんきが よかった', 'おひるは カレーだった', 'あした おかねを わすれない', 'ほんを 2ページ よんだ', 'せんたくを した', 'すきな うたを きいた', 'ねるまえに くすりを かくにん', 'にちようびは さんぽに いく', 'はなに みずを あげた', 'しえんしゃさんに ききたい ことを かいた'];
  // 利用者版の見本は、ひらがな中心にする（どちらの表示でも読めるように）。ほかの版では漢字のまま
  var EASY = {"通所する（午前）": "つうしょする（ごぜん）", "午後に買い物リストを作る": "ごごに かいものの メモを つくる", "薬を飲む（夜）": "くすりを のむ（よる）", "散歩を15分": "さんぽを 15ふん", "通院の予約を確認する": "びょういんの よやくを たしかめる", "書類を事業所に渡す": "しょるいを しせつに わたす", "部屋の片づけ（机の上だけ）": "へやの かたづけ（つくえの うえだけ）", "洗濯": "せんたく", "翌週の持ち物を確認": "らいしゅうの もちものを たしかめる", "図書館へ本を返す": "としょかんへ ほんを かえす", "作業用のノートを買う": "さぎょうの ノートを かう", "面談で次の目標を相談": "めんだんで つぎの もくひょうを そうだん", "休憩時間に水分を取れた": "やすみじかんに みずを のめた", "買い物メモを作った": "かいものの メモを つくった", "声をかけてほしい": "こえを かけてほしい", "一緒に確認してほしい": "いっしょに みてほしい", "朝、時間どおりに起きた": "あさ、じかんどおりに おきた", "作業を最後までやった": "さぎょうを さいごまで やった", "あいさつができた": "あいさつが できた", "部屋を片づけた": "へやを かたづけた", "自分でごはんを作った": "じぶんで ごはんを つくった", "困ったことを伝えられた": "こまったことを つたえられた", "架空の朝の服薬確認": "あさの くすり（つくりばなし）", "架空の夜の服薬確認": "よるの くすり（つくりばなし）", "架空サンプル（処方の指示ではありません）": "つくりものの れいです", "おやつ": "おやつ", "飲み物": "のみもの", "電車": "でんしゃ", "ノート": "ノート", "本": "ほん", "袋づめ": "ふくろづめ", "部品の組み立て": "ぶひんの くみたて", "清掃": "そうじ", "シール貼り": "シールはり", "パン工房の手伝い": "パンづくりの てつだい", "少し疲れた": "すこし つかれた", "ていねいにできた": "ていねいに できた", "休憩を2回とった": "2かい やすんだ", "工賃": "こうちん", "午後は静かな席で作業したい": "ごごは しずかな せきで さぎょうしたい", "窓ぎわの席": "まどの ちかくの せき", "紙に書いて渡す": "かみに かいて わたす", "席を空けておいてほしい": "せきを あけておいて ほしい", "新しい作業を試してみたい": "あたらしい さぎょうを やってみたい", "袋づめ作業": "ふくろづめ", "口で伝える": "くちで いう", "最初の1回は見本を見せてほしい": "さいしょの 1かいは おてほんを みせて ほしい", "来月は週4日にしたい": "らいげつは しゅう4にちに したい", "火曜を休みにする": "かようびを やすみに する", "面談で話す": "めんだんで はなす", "面談の日を決めてほしい": "めんだんの ひを きめて ほしい", "体調を見ながら": "からだの ちょうしを みながら",'作業の見本を一緒に確認する（架空）':'さぎょうの おてほんを いっしょに みる','休憩の前に道具を片付ける（架空）':'やすむ まえに どうぐを かたづける','図書室で借りる本を選ぶ（架空）':'としょしつで かりる ほんを えらぶ','面談で伝えたいことをメモする（架空）':'めんだんで つたえたいことを メモする','予定の動きを見るための架空データ。本人の実際の予定ではない。':'つくりものの れいです','静かな席を選びたい':'しずかな せきを えらびたい','新しい作業を見てみたい':'あたらしい さぎょうを みてみたい','説明を紙で受け取りたい':'せつめいを かみで もらいたい','休憩の時間を相談したい':'やすむ じかんを そうだんしたい','候補を見てから決めたい':'みてから きめたい','今日はまだ決めない':'きょうは まだ きめない','短い文を見せる':'みじかい ぶんを みせる','選択肢を2つにして説明してもらう':'2つに しぼって せつめいして もらう','完全架空の意思表示例。':'つくりものの れいです'};
  function blank(v) { return v === '' || v === undefined || v === null || v === false; }
  // store.js の sampleState から、画面ごとのサンプルを作り終えたあとに1回だけ呼ばれる
  KD.finishSample = function (H, st) {
    var cols = st.collections, extra = more(H, cols);
    Object.keys(extra).forEach(function (k) { if (KD.defs[k]) cols[k] = cols[k].concat(extra[k]); });
    Object.keys(FILL).forEach(function (k) {
      if (!cols[k] || !KD.defs[k]) return;
      var known = KD.defs[k].fields.map(function (f) { return f.k; });
      cols[k].forEach(function (r, i) { Object.keys(FILL[k]).forEach(function (f) { if (known.indexOf(f) < 0 || !blank(r[f])) return; var v = FILL[k][f]; v = typeof v === 'function' ? v(r, i) : v; if (v !== undefined) r[f] = v; }); });
    });
    // 預り金：買い物が先に来て残高がマイナスにならないよう、最初に預かった記録を置く
    if (cols.custodyMoney) {
      var bal = Object.create(null), low = Object.create(null), first = Object.create(null);
      cols.custodyMoney.slice().sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }).forEach(function (r) { var p = r.person; first[p] = first[p] || r.date; bal[p] = (bal[p] || 0) + (Number(r.income) || 0) - (Number(r.expense) || 0); low[p] = Math.min(low[p] || 0, bal[p]); });
      Object.keys(low).forEach(function (p, i) { if (low[p] < 0) cols.custodyMoney.push({ date: C.addDays(first[p], -2), person: p, kind: '預入', item: '生活費の預かり（架空例）', request: '必要な分だけ預けたい', income: 5000 + (i % 3) * 5000, expense: 0, storage: '施錠保管庫A（架空）', receipt: 'DEMO-A' + (i + 1), staff: 'DEMO-S01', memo: '本人と金額を数えた（架空）' }); });
    }
    if (st.edition === 'user') ['myPlans', 'myFeelings', 'myDone', 'myWishes', 'myWork', 'myMeds', 'myPocket'].forEach(function (k) { (cols[k] || []).forEach(function (r) { Object.keys(r).forEach(function (f) { if (Object.prototype.hasOwnProperty.call(EASY, r[f])) r[f] = EASY[r[f]]; }); }); });
    // まだ来ていない日の行は、済・確認・話した、などにしない
    var today = C.today();
    Object.keys(cols).forEach(function (k) { cols[k].forEach(function (r) { if (!r.date || r.date <= today) return; ['done', 'check', 'taken', 'returned'].forEach(function (f) { if (r[f] === true) r[f] = false; }); if (r.status === '話した') r.status = 'まだ'; }); });
    (cols.monthlyIncome || []).forEach(function (r, i) { if (i % 4 === 1 && !Number(r.other)) r.other = 1500; }); // 使わなくなった物を売った、など
    // まだ来ていない日の帳簿は入れない。パッチテストの日は、初回の来店より前にしない
    if (cols.ledger) cols.ledger = cols.ledger.filter(function (r) { return !r.date || r.date <= C.today(); });
    (cols.customers || []).forEach(function (r) { if (r.patch && r.first && r.patch < r.first) r.patch = r.first; });
    var notes = st.edition === 'user' ? NOTES_USER : NOTES; (cols.quickNotes || []).forEach(function (r, i) { r.text = notes[i % notes.length]; });
    var mod = st.settings.mod, want = sets(H);
    Object.keys(want).forEach(function (m) { if (mod[m]) Object.keys(want[m]).forEach(function (k) { if (k in mod[m] && (mod[m][k] === '' || mod[m][k] === 0 || mod[m][k] === '0')) mod[m][k] = want[m][k]; }); });
  };
})(this);
