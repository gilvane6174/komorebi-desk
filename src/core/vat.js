/*
 * こもれびデスク — 消費税の税率（いつから・何%か）を1か所で決める
 * ・「国の予定どおり」：calc.js の表で、日付から自動で切り替える
 * ・「自分で決める」：始める日と税率を利用者が入れる。何%でもよく、12段まで持てる
 * 商品・仕分けルールは「種類」（標準／飲食料品／そのほかの軽減）で持ち、帳簿・請求書はその日の%を持つ。
 * 種類の記号は前の版の値に合わせてある：'10'＝標準、'8'＝飲食料品、'8n'＝そのほかの軽減。
 */
(function (root) {
  'use strict';
  var C = root.Calc, U = root.UI, h = U.h, St = root.Store, KD = root.KD, FIRST = '0000-01-01', MAX = 12;
  var KEYS = ['10', '8', '8n', '0', '対象外'], NAMES = { '10': '標準', '8': '飲食料品（軽減）', '8n': 'そのほかの軽減（新聞・8%のままの定期便など）', '0': '0%・非課税', '対象外': '対象外' };
  var USES = ['shop', 'tax', 'invoice'], memo = { raw: null, list: null };

  function okRate(v) { return v !== '' && v !== null && /^\d{1,2}(\.\d{1,2})?$/.test(String(v)); }
  // 保存してある表を確かめて読む。形が違えば null（自動に戻る）
  function parse(raw) {
    var l; try { l = JSON.parse(raw || 'null'); } catch (e) { return null; }
    if (!Array.isArray(l) || !l.length || l.length > MAX) return null;
    var out = [], seen = Object.create(null);
    for (var i = 0; i < l.length; i++) {
      var p = l[i] || {}, from = i ? String(p.from) : FIRST;
      if (![p.std, p.food, p.other].every(okRate) || seen[from] || (i && (!/^\d{4}-\d{2}-\d{2}$/.test(from) || C.addDays(from, 0) !== from))) return null;
      seen[from] = 1; out.push({ from: from, std: Number(p.std), food: Number(p.food), other: Number(p.other), special: p.special === true });
    }
    return out.sort(function (a, b) { return a.from < b.from ? -1 : 1; });
  }
  function settings() { return St.get() ? St.settings() : { vatPlan: '' }; }
  function periods() { var raw = settings().vatPlan || ''; if (memo.raw !== raw) { memo.raw = raw; memo.list = parse(raw); } return memo.list || C.VAT_PERIODS; }
  function custom() { periods(); return !!memo.list; }
  function at(d) { var l = periods(), p = l[0]; d = d || C.today(); l.forEach(function (x) { if (x.from <= d) p = x; }); return p; }
  function rate(d, key) { var p = at(d); return key === '10' ? String(p.std) : key === '8' ? String(p.food) : key === '8n' ? String(p.other) : key || '対象外'; }
  function pct(d, key) { var r = rate(d, key); return okRate(r) ? r + '%' : r; }
  // 帳簿・請求書で選べる税率。今の表に出てくる%を大きい順に並べる
  function options() { var s = Object.create(null); periods().forEach(function (p) { [p.std, p.food, p.other].forEach(function (r) { if (r) s[r] = 1; }); }); return Object.keys(s).sort(function (a, b) { return b - a; }).concat(['0', '対象外']); }
  // 前の記録の税率を、別の日の税率に直す（8%の飲食料品を4月以後に写すと1%になる）
  function carry(r, from, to, account) { var p = at(from), q = at(to); r = String(r || ''); if (r === String(p.std)) return String(q.std); if (r !== String(p.food)) return r; return account === '新聞図書費' ? String(q.other) : String(q.food); }
  function valid(d, r) { if (!okRate(r) || Number(r) === 0 || !d) return true; var p = at(d); return [p.std, p.food, p.other].indexOf(Number(r)) >= 0; }
  // 引き下げ期間中の飲食料品の売上（簡易課税・2割・3割特例で、別の計算をする）
  function special(d, r) { var p = at(d); return !!(p.special && Number(r) === p.food && p.food !== p.std && p.food !== p.other && okRate(r)); }
  function change(d) { var l = periods(), cur = l.indexOf(at(d)); return { last: cur > 0 ? l[cur] : null, before: cur > 0 ? l[cur - 1] : null, next: l[cur + 1] || null }; }
  function field(label) { var f = { k: 'taxRate', label: label || '税率', type: 'select', rate: true }; Object.defineProperty(f, 'options', { enumerable: true, get: options }); return f; }
  function kindField(blank) { return { k: 'taxRate', label: '税率の種類', type: 'select', options: (blank ? [''] : []).concat(blank ? KEYS : KEYS.slice(0, 4)), optLabel: function (o) { return o === '' ? '—' : NAMES[o] ? NAMES[o] + (o === '0' || o === '対象外' ? '' : '：今は' + pct(C.today(), o)) : o; } }; }

  // ---- 画面 ----
  function dayName(d) { return d === FIRST ? 'はじめから' : d + ' から'; }
  function table() { return U.miniTable(['いつから', '標準', '飲食料品', 'そのほかの軽減'], periods().map(function (p) { return [dayName(p.from), p.std + '%', p.food + '%', p.other + '%']; }), [1, 2, 3]); }
  function save(plan) { St.setSetting('vatPlan', plan); St.setSetting('vatAsked', true); memo.raw = null; }
  function editor(draft, message, own) {
    draft = draft || { mode: own || custom() ? 'custom' : 'auto', rows: periods().map(function (p) { return Object.assign({}, p); }) };
    var box = h('div'), mode = h('select', { 'aria-label': '税率の決め方', on: { change: function (e) { draft.mode = e.target.value; draw(); } } }, [['auto', '国の予定どおり（日付で自動）'], ['custom', '自分で決める（何%でも）']].map(function (o) { return h('option', { value: o[0], selected: o[0] === draft.mode }, o[1]); }));
    function numIn(r, k, label) { var i = h('input', { type: 'number', class: 'num', min: '0', max: '99', step: '0.01', inputmode: 'decimal', 'aria-label': label, on: { input: function (e) { r[k] = e.target.value; } } }); i.value = r[k]; return root.App.field(label, i); }
    function draw() {
      U.clear(box);
      if (draft.mode === 'auto') { box.appendChild(U.miniTable(['いつから', '標準', '飲食料品', 'そのほかの軽減'], C.VAT_PERIODS.map(function (p) { return [dayName(p.from), p.std + '%', p.food + '%', p.other + '%']; }), [1, 2, 3])); box.appendChild(h('p', { class: 'small muted' }, '法律で決まっている分だけを入れています。この先また変わったときは、「自分で決める」で日付と%を足せば、新しい版を待たずに使えます。')); return; }
      draft.rows.forEach(function (r, i) {
        var d = null; if (i) { d = h('input', { type: 'date', 'aria-label': 'この税率を始める日', on: { change: function (e) { r.from = e.target.value; } } }); d.value = r.from; }
        var c = h('input', { type: 'checkbox', checked: !!r.special, on: { change: function (e) { r.special = e.target.checked; } } });
        box.appendChild(h('fieldset', { class: 'vat-row' }, h('legend', null, i ? (i + 1) + 'つ目の税率' : 'はじめの税率'), h('div', { class: 'form' }, i ? root.App.field('この日から', d) : null, numIn(r, 'std', '標準（%）'), numIn(r, 'food', '飲食料品（%）'), numIn(r, 'other', 'そのほかの軽減（%）'),
          h('div', { class: 'vat-cut' }, h('label', { class: 'field check' }, c, h('span', null, '飲食料品の一時的な引き下げの期間')), h('small', { class: 'muted' }, '簡易課税・2割・3割特例で、飲食料品の分の納める税を0円にして計算します（2027年4月からの1%はこの扱い）'))),
          i ? h('button', { type: 'button', class: 'btn small ghost', on: { click: function () { draft.rows.splice(i, 1); draw(); } } }, 'この税率を消す') : null));
      });
      if (draft.rows.length < MAX) box.appendChild(h('button', { type: 'button', class: 'btn small', on: { click: function () { var l = draft.rows[draft.rows.length - 1]; draft.rows.push({ from: '', std: l.std, food: l.food, other: l.other, special: false }); draw(); } } }, '税率の変わり目を足す'));
    }
    draw();
    return U.ask('消費税の税率', h('div', null, message ? h('p', { class: 'warn', role: 'alert' }, message) : null, root.App.field('決め方', mode), box,
      h('p', { class: 'small muted' }, '帳簿と請求書に入れてある税率は、ここを変えても変わりません。お店の商品とレジ締めは、日付ごとにこの表の税率で計算し直します。')), [{ label: 'やめる', value: false, tone: 'ghost' }, { label: 'この税率で使う', value: true }], { cls: 'form-dlg', focus: mode }).then(function (ok) {
      if (!ok) return false;
      if (draft.mode === 'auto') { save(''); root.App.render(); U.toast('消費税は、国の予定どおりに日付で切り替えます'); return true; }
      if (draft.rows.some(function (r) { return ![r.std, r.food, r.other].every(okRate); })) return editor(draft, '税率は、0から99までの数字（小数は2けたまで）で入れてください。');
      if (draft.rows.some(function (r, i) { return i && !r.from; })) return editor(draft, '「この日から」の日付を入れてください。');
      var raw = JSON.stringify(draft.rows.map(function (r, i) { return { from: i ? r.from : FIRST, std: Number(r.std), food: Number(r.food), other: Number(r.other), special: !!r.special }; }));
      if (!parse(raw)) return editor(draft, '同じ日付が2つあるか、日付が正しくありません。');
      save(raw); root.App.render(); U.toast('消費税の税率を保存しました'); return true;
    });
  }
  function used() { return USES.some(function (id) { return KD.has(id); }); }
  // まだ選んでいない人への案内と、今の税率の1行
  function line() {
    var t = C.today(), n = change(t).next;
    if (!settings().vatAsked) return h('div', { class: 'notice vat-line' }, h('strong', null, '消費税の税率を選んでください'), h('p', { class: 'small' }, '何もしなければ、国の予定どおりに日付で切り替わります。あとからいつでも変えられます。'), h('div', { class: 'btn-row tight' },
      h('button', { type: 'button', class: 'btn small', on: { click: function () { save(''); root.App.render(); } } }, '国の予定どおり'), h('button', { type: 'button', class: 'btn small ghost', on: { click: function () { editor(null, '', true); } } }, '自分で決める')));
    return h('p', { class: 'notice small vat-line' }, '消費税：標準' + pct(t, '10') + '・飲食料品' + pct(t, '8') + (n ? '。' + n.from + 'から、標準' + n.std + '%・飲食料品' + n.food + '%' : '') + (custom() ? '（自分で決めた税率）' : '（国の予定どおり）') + ' ', h('button', { type: 'button', class: 'btn tiny ghost', on: { click: function () { editor(); } } }, '税率を変える'));
  }
  function card() { return U.card('消費税の税率', { desc: 'お店・請求書・帳簿・明細の取り込みで、同じ税率を使います。' }, h('p', null, custom() ? '自分で決めた税率を使っています。' : '国の予定どおりに、日付で切り替えています。'), table(), h('div', { class: 'btn-row' }, h('button', { type: 'button', class: 'btn', on: { click: function () { editor(); } } }, '税率を変える'))); }
  // 最初の窓に置く選択欄
  function choice() { return h('select', { 'aria-label': '消費税の税率' }, h('option', { value: 'auto' }, '国の予定どおり（日付で自動）'), h('option', { value: 'custom' }, '自分で決める（何%でも）')); }

  root.VAT = { KEYS: KEYS, NAMES: NAMES, periods: periods, custom: custom, at: at, rate: rate, pct: pct, options: options, carry: carry, valid: valid, special: special, change: change, field: field, kindField: kindField, okRate: okRate, parse: parse, used: used, editor: editor, line: line, card: card, choice: choice, save: save };
})(this);
