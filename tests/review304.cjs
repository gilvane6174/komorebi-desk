/* 保存・復元の知らせ、年はじめの帳簿、税と福祉の集計、ひらがな表示、印刷、見本のつじつまの試験 */
const assert = require('assert/strict'), path = require('path');
module.exports = async (browser, root) => {
  const results = [], check = async (name, fn) => { try { await fn(); results.push({ name, pass: true }); } catch (e) { results.push({ name, pass: false, error: String(e.message).slice(0, 300) }); } };
  const file = id => 'file://' + path.join(root, 'dist', 'komorebi-' + id + '.html');
  const open = async (id, opt = {}) => {
    const cx = opt.cx || await browser.newContext({ viewport: { width: opt.w || 1280, height: opt.h || 820 }, reducedMotion: 'reduce' }), p = await cx.newPage(); if (opt.now) await p.clock.setFixedTime(new Date(opt.now));
    await p.addInitScript(() => { window.print = () => { window.printed = document.getElementById('print-area').cloneNode(true); }; });
    await p.goto(file(id)); if (opt.raw) return p; await p.locator('dialog .dlg-btns .btn').filter({ hasText: opt.fresh ? '消して始める' : '見てみる' }).click(); await p.waitForTimeout(80); return p;
  };
  const go = async (p, id) => { await p.evaluate(h => { location.hash = h; }, id); await p.waitForTimeout(100); };
  const ALL = ['full', 'freelance', 'life', 'user', 'staff', 'facility', 'salon', 'shop', 'tutor', 'craft', 'service', 'creator'];

  await check('復元：短くなる・丸まる・この版にない項目を、項目名と数で知らせる。変わらないファイルでは知らせない', async () => {
    const p = await open('freelance'), r = await p.evaluate(async () => {
      const same = await Store.inspectBackup(Store.backupText()), o = JSON.parse(Store.backupText());
      o.settings.mod.invoice.note = 'あ'.repeat(5001); o.collections.ledger[0].amount = 5e13; o.collections.ledger[1].nazo = 1; o.collections.ledger[2].date = '2026-02-31';
      const got = await Store.inspectBackup(JSON.stringify(o)); return { same: Object.keys(same.loss), got: got.loss, len: got.state.settings.mod.invoice.note.length };
    });
    assert.deepEqual(r.same, []); assert.equal(r.len, 5000); assert.equal(Object.values(r.got).reduce((a, b) => a + b, 0), 4, JSON.stringify(r.got)); await p.context().close();
  });
  await check('消した知らせは、保存できたときだけ出す', async () => {
    const p = await open('life'); await p.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('x', 'QuotaExceededError'); }; }); await p.locator('.start-banner .btn').click(); await p.locator('dialog .btn', { hasText: '消して始める' }).click(); await p.waitForTimeout(200);
    const t = await p.locator('#toast').innerText(); assert.ok(/保存できていません/.test(t) && !/始めました/.test(t), t); await p.context().close();
  });
  await check('見本だけなら短い窓、自分で入れた行があれば「いっしょに消える」と知らせる', async () => {
    const p = await open('shop'); await p.locator('.start-banner .btn').click(); assert.ok(await p.getByText('サンプルを消して始めますか？').count()); await p.keyboard.press('Escape'); await p.evaluate(() => Store.addRow('products', { code: 'X', name: 'わたしの商品' })); await go(p, 'home'); await p.locator('.start-banner .btn').click(); assert.ok(await p.getByText('自分で入れた行や直した行も、いっしょに消えます', { exact: false }).count()); await p.context().close();
  });
  await check('設定も含めた消去で、この版の保存だけが消える', async () => {
    const p = await open('life', { fresh: true }); await p.evaluate(() => { localStorage.setItem('komorebi-desk:v2:shop', 'keep'); Store.setSetting('ownerName', 'てすと'); }); await go(p, 'settings'); await p.locator('.danger-zone summary').click(); await p.getByRole('button', { name: '設定も含めて全部消す' }).click(); await p.locator('dialog .btn', { hasText: '次へ' }).click(); await p.locator('dialog .btn', { hasText: '全部消す' }).click(); await p.waitForTimeout(400);
    assert.equal(await p.evaluate(() => Store.settings().ownerName), 'オーナー'); assert.equal(await p.evaluate(() => localStorage.getItem('komorebi-desk:v2:shop')), 'keep'); assert.equal(await p.evaluate(() => Store.get().sample), true); await p.context().close();
  });
  await check('色と明るさを変えても、書きかけの文が残る', async () => {
    const p = await open('user'); await go(p, 'client'); await p.locator('.step-dots button').nth(1).click(); await p.locator('.step-body input[type=text]').fill('かきかけ'); await p.locator('#theme-btn').click(); await p.locator('#color-btn').click(); await p.locator('dialog [data-color-name=blue]').click(); await p.locator('dialog .dlg-x').click();
    assert.equal(await p.locator('.step-body input[type=text]').inputValue(), 'かきかけ'); assert.equal(await p.locator('html').getAttribute('data-color'), 'blue'); await p.context().close();
  });
  await check('最初の窓は、小さい画面と横置きでも題から見える', async () => {
    for (const [w, h] of [[844, 390], [667, 375], [320, 568]]) for (const id of ['shop', 'user']) { const p = await open(id, { w, h, raw: true }); await p.waitForTimeout(150); const y = await p.evaluate(() => { const d = document.querySelector('dialog'), r = d.querySelector('h2').getBoundingClientRect(); return [d.scrollTop, r.top, r.bottom, innerHeight]; }); assert.ok(y[0] === 0 && y[1] >= 0 && y[2] < y[3], id + w + JSON.stringify(y)); await p.context().close(); }
  });
  await check('1月に今年の経費を入れたら、件数と「開く」が出る', async () => {
    const p = await open('freelance', { fresh: true, now: '2027-01-05T09:00:00' }); await p.evaluate(() => Store.addRow('ledger', { date: '2027-01-05', kind: '経費', account: '通信費', amount: 100, taxRate: '10', ratio: 100 })); await go(p, 'tax'); assert.ok(await p.getByText('の日付の行は1件あり', { exact: false }).count()); await p.getByRole('button', { name: '令和9年分を開く' }).click(); await p.waitForTimeout(80); assert.equal(await p.locator('#record-ledger .row-open').count(), 1); await p.context().close();
  });
  await check('税：雑収入の消費税・戻る消費税・1円単位の還付・300万円を超えた少額特例・手入力の補てん', async () => {
    const p = await open('full', { fresh: true, now: '2026-12-20T09:00:00' }), r = await p.evaluate(() => {
      Store.setSetting('mod.tax.blue', '65');
      Store.addRows('ledger', [{ date: '2026-05-01', kind: '雑収入・家事消費', amount: 11000, taxRate: '10' }, { date: '2026-05-01', kind: '雑収入・家事消費', amount: 50, taxRate: '対象外' }]);
      Store.addRows('assets', Array.from({ length: 9 }, (_, i) => ({ name: 'A' + i, acquired: '2026-05-0' + (i + 1), cost: 390000, life: 4, method: '少額特例（全額・青色のみ）', businessRatio: 100 })));
      Store.addRow('medical', { date: '2026-05-01', place: 'P', paid: 200000, reimbursed: 0 }); Store.setSetting('mod.tax.medicalManual', 5000); Store.setSetting('mod.tax.medicalReimbursed', 10000);
      const s = KD.tax.summary(2026), e = Calc.taxEstimate({ year: 2026, businessSales: 1041000, businessExpense: 0, blue: '0', withheld: 1000 });
      return { vat: s.vatSales.map(x => [x.rate, x.gross]), misc: s.vatMisc, dep: s.depreciation, normal: Calc.depreciation({ cost: 390000, acquired: '2026-05-08', life: 4, method: 'straight', businessRatio: 100 }, 2026).expense, back: Calc.vatDue('general', [{ rate: 10, gross: 11000 }], { inputTax: 2000, refund: true }), pay: Calc.vatDue('general', [{ rate: 10, gross: 11000 }], { inputTax: 2000 }), tax: e.incomeTax, due: e.incomeTaxDue };
    });
    assert.deepEqual(r.vat, [[10, 11000]]); assert.equal(r.misc, 11000); assert.equal(r.dep, 390000 * 7 + r.normal * 2); assert.equal(r.back, 1000); assert.equal(r.pay, 0); assert.equal(r.tax, 51); assert.equal(r.due, -949);
    await go(p, 'tax'); assert.ok(await p.getByText('この年の合計が300万円を超えます', { exact: false }).count()); assert.ok(await p.getByText('支払った医療費 ¥205,000', { exact: false }).count()); await p.context().close();
  });
  await check('期限を過ぎた少額特例は、定額法で計算する', async () => {
    const p = await open('freelance', { fresh: true }), r = await p.evaluate(() => Calc.depreciation({ cost: 190000, acquired: '2029-04-01', life: 4, method: 'small', businessRatio: 100 }, 2029).expense); assert.ok(r > 0 && r < 190000, String(r)); await p.context().close();
  });
  await check('福祉：0分は0分のまま。振替の日は集計の「確認」に出る', async () => {
    const p = await open('facility', { fresh: true }), r = await p.evaluate(() => { Store.addRows('facilityActuals', [{ date: '2026-12-01', person: 'U1', status: '利用', start: '10:00', end: '10:30', breakMin: 45, hours: 5 }, { date: '2026-12-02', person: 'U1', status: '振替', start: '10:00', end: '12:00' }]); return { min: KD.facility.monthStats('2026-12').by.U1.min, csv: KD.facility.monthCSV ? KD.facility.monthCSV('2026-12') : '' }; });
    assert.equal(r.min, 0); if (r.csv) assert.ok(/振替1日/.test(r.csv)); await p.context().close();
  });
  await check('自立支援医療の上限0円を選べる', async () => {
    const p = await open('life', { fresh: true }); await p.evaluate(() => { Store.addRow('medical', { date: Calc.today(), paid: 500, jiritsu: true }); Store.setSetting('mod.health.jiritsuZero', true); }); await go(p, 'health'); assert.ok(await p.getByText('上限（¥0）超え', { exact: false }).count()); await p.context().close();
  });
  await check('2つのタブで開き、片方で説明を閉じても、もう片方の保存は止まらない', async () => {
    const cx = await browser.newContext(), a = await open('life', { cx, fresh: true }), b = await cx.newPage(); await b.goto(file('life')); await b.waitForTimeout(100); await go(b, 'money'); await b.locator('#tip .dlg-x').click(); await a.waitForTimeout(100); assert.equal(await a.evaluate(() => Store.conflict()), false); await cx.close();
  });
  await check('スマホのメニューは、開いたボタンへ戻り、2つのボタンの状態がそろう', async () => {
    const p = await open('salon', { w: 390, h: 780 }); await p.locator('#mobilebar button[aria-expanded]').click(); assert.equal(await p.locator('#menu-btn').getAttribute('aria-expanded'), 'true'); await p.keyboard.press('Escape'); assert.equal(await p.evaluate(() => document.activeElement.closest('#mobilebar') !== null), true); assert.equal(await p.locator('#mobilebar button[aria-expanded]').getAttribute('aria-expanded'), 'false'); await p.context().close();
  });
  await check('どの画面にも、最上位の見出しが1つある', async () => {
    const p = await open('life'); for (const [id, t] of [['home', 'ホーム'], ['health', '体調・通院'], ['settings', '設定・バックアップ']]) { await go(p, id); assert.equal(await p.locator('h1:not(#print-area h1)').count(), 1); assert.ok((await p.locator('#page-title').innerText()).endsWith(t), id); } await p.context().close();
  });
  await check('ひらがな表示：消す窓・設定・印刷に漢字が残らない（支援者さんが使う設定は別にまとめる）', async () => {
    const p = await open('user'); await p.evaluate(() => { Store.setSetting('kanaMode', true); Store.addRow('myDone', { date: Calc.today(), text: 'できた' }); App.render(); }); const K = /[\u3400-\u9fff]/;
    const left = sel => p.evaluate(sel => { const w = document.createTreeWalker(document.querySelector(sel), NodeFilter.SHOW_TEXT), o = []; let n; while ((n = w.nextNode())) if (/[\u3400-\u9fff]/.test(n.nodeValue) && !n.parentElement.closest('#with-staff')) o.push(n.nodeValue); return o; }, sel);
    await go(p, 'settings'); assert.deepEqual(await left('#main'), []); await p.locator('.danger-zone .btn').first().click(); await p.waitForTimeout(80); assert.deepEqual(await left('dialog'), []); await p.locator('dialog .btn').first().click();
    await go(p, 'client'); for (const k of ['myPlans', 'myFeelings', 'myWishes', 'myWork', 'myMeds', 'myPocket']) { await p.evaluate(k => [...document.querySelectorAll('#record-' + k + ' .card-head .btn')].find(b => b.textContent === 'いんさつ').click(), k); await p.locator('dialog .btn').last().click(); await p.waitForTimeout(80); assert.ok(!K.test(await p.evaluate(() => window.printed.textContent)), k + await p.evaluate(() => window.printed.textContent.slice(0, 200))); await p.evaluate(() => window.dispatchEvent(new Event('afterprint'))); }
    await p.context().close();
  });
  await check('AIへの依頼：利用者版の表の一覧に、使わないAI用の表が出ない', async () => {
    const p = await open('user'); await go(p, 'settings'); assert.equal(await p.locator('select[aria-label="AI依頼の対象表"] option[value^=fleet]').count(), 0); await p.context().close();
  });
  await check('列の多い表は横向きで、日付・時刻・番号を折らずに刷る', async () => {
    const p = await open('salon'); await go(p, 'salon'); await p.locator('[data-table=reservations] .card-head .btn', { hasText: '印刷' }).click({ force: true }).catch(() => p.evaluate(() => [...document.querySelectorAll('[data-table=reservations] .card-head .btn')].find(b => b.textContent === '印刷').click())); await p.locator('dialog .btn').last().click(); await p.waitForTimeout(80);
    assert.deepEqual(await p.evaluate(() => [!!window.printed.querySelector('.wide-print .print-table.many'), window.printed.querySelectorAll('td.tight').length > 0]), [true, true]); await p.context().close();
  });
  await check('見本：先の日付が済になっていない。時刻が逆でない。お店の売上が、入出庫と合う', async () => {
    for (const id of ALL) for (const now of ['2026-12-31T09:00:00', '2027-04-02T09:00:00']) {
      const p = await open(id, { now }), bad = await p.evaluate(() => { const T = Calc.today(), C = Store.get().collections, o = [];
        for (const k in C) C[k].forEach(r => { if (r.date > T && (r.done === true || r.check === true || r.taken === true || /^(完了|来店|利用|話した|入金済)$/.test(r.status || ''))) o.push(k + r.date); if (r.start && r.end && r.end <= r.start && k !== 'shiftTypes') o.push(k + r.start + r.end); });
        const price = {}, day = {}; (C.products || []).forEach(p => { price[p.code] = p; }); (C.moves || []).filter(m => m.kind === '販売').forEach(m => { const q = price[m.code], x = m.date + q.taxRate; day[x] = (day[x] || 0) + m.qty * q.price; }); (C.register || []).forEach(r => { for (const [f, t] of [['sales10', '10'], ['sales8', '8'], ['sales8n', '8n']]) if ((day[r.date + t] || 0) !== (Number(r[f]) || 0)) o.push(f + r.date); });
        return o; }); assert.deepEqual(bad.slice(0, 5), [], id + now); await p.context().close(); }
  });
  return results;
};
