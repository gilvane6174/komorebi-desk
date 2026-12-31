/* こもれびデスク — 困った申し出（カスタマーハラスメントなど）の記録と、事業主の準備チェック。外部通信なし。サンプルはすべて架空。 */
(function (root) {
  'use strict';
  var KD = root.KD, U = root.UI, St = root.Store, h = U.h, R = KD.rec, f = R.f, date = R.date, note = R.note;
  // 2026年10月1日から、雇っている人がいる事業主に義務づけられた措置の大きな項目（厚生労働省の指針の項目を、短く言いかえたもの）
  var READY = ['守る方針を決めて、働く人に伝えた', '困った申し出の例と、対応のしかたを決めて伝えた', '相談する人（窓口）を決めて伝えた', '起きたあとの手順（事実の確認・本人への配慮・再発防止）を決めた', '相談した人の秘密を守り、不利にあつかわないと伝えた', '特に悪質な行為への対処（警告・取引や入店のお断り・警察への通報など）を決め、できる体制にした'];
  function done() { return String(St.modSettings('claims').ready || '').split(','); }
  function readyCard() {
    var d = done(), n = READY.filter(function (_, i) { return d.indexOf(String(i)) >= 0; }).length;
    return U.card('事業主の準備チェック（' + n + '／' + READY.length + '）', { wide: true, desc: '2026年10月1日から、パート・アルバイトを1人でも雇っている事業主は、お客様などからの迷惑行為に備える措置が義務になりました。ひとりで営んでいる人は、自分を守るための参考に。' },
      h('div', { class: 'pin-list one' }, READY.map(function (t, i) {
        return h('label', { class: 'field check' }, h('input', { type: 'checkbox', checked: d.indexOf(String(i)) >= 0, on: { change: function (e) { var x = done().filter(function (v) { return v && v !== String(i); }); if (e.target.checked) x.push(String(i)); St.setSetting('mod.claims.ready', x.join(',')); root.App.render(); } } }), h('span', null, t));
      })),
      h('p', { class: 'small muted' }, READY.length + 'つは、指針の項目を短くまとめたものです。全部にチェックが付いても、法律の義務を果たしたことの証明にはなりません。くわしい内容は、厚生労働省の「職場におけるハラスメントの防止のために」や都道府県労働局で確認してください。同じ日から、仕事を探している人（採用の面接や職場体験など）へのセクハラを防ぐ措置も義務になりました。危険を感じたときは、記録より先に、その場を離れて警察へ。'));
  }
  R.register({
    id: 'claims', title: '困った申し出の記録', order: 66,
    lead: '無理な要求や迷惑行為があったとき、事実と対応をその日のうちに残します。相手を決めつけず、見たこと・聞いたことだけを書きます。',
    defaults: { ready: '' }, cards: function () { return [readyCard()]; },
    sample: function (H) {
      var x = [['店頭', '閉店後も20分ほど、値引きを求められた', '店長が代わり、できないことを2回伝えて終了', 'その場で終了', true], ['電話', '同じ内容の電話が1日に4回あった', '要件を聞き取り、折り返しの時間を決めた', '対応中', false], ['メール・SNS', '名札の写真を載せると書かれた', '画面を保存し、名札を名字の表記から番号へ変更', '相談中', false], ['訪問先', '約束にない作業を強く求められた', '作業を止め、責任者へ電話して見積りを出すことにした', 'その場で終了', true]];
      return { claimLog: x.map(function (r, i) { return { date: H.day(-3 - i * 9), time: ['19:20', '11:05', '08:40', '14:15'][i], place: r[0], who: 'お客様（特徴は書かない・架空）', fact: r[1] + '（架空）', response: r[2], owner: 'DEMO-S0' + (i + 1), consult: i === 2 ? '警察・弁護士など外部' : '社内', care: i % 2 ? '担当を交代し、本人に様子を聞いた' : '', status: r[3], due: r[4] ? '' : H.day(2 + i), done: r[4], memo: '' }; }) };
    },
    tables: [{ key: 'claimLog', title: '記録', sensitive: true, desc: '相手の名前・電話番号・写真は入れません。録音や画面の控えは、別の場所に保管して「メモ」に場所だけ書きます。', sort: function (a, b) { return String(b.date).localeCompare(String(a.date)); },
      fields: [date(), f('time', '時刻', 'time'), f('place', 'どこで', 'select', ['店頭', '電話', 'メール・SNS', '訪問先', 'その他']), f('who', '相手（呼び名・IDで）'), f('fact', '言われたこと・されたこと（事実）', 'textarea'), f('response', 'その場の対応', 'textarea'), f('owner', '対応した人（ID）'),
        f('consult', '相談した先', 'select', ['', '社内', '労働局・専門家', '警察・弁護士など外部']), f('care', '働く人への配慮', 'textarea'), f('status', '状態', 'select', ['対応中', '相談中', 'その場で終了', '解決']), f('due', '次に確認する日', 'date'), f('done', '終わった', 'check'), note()] }]
  });
})(this);
