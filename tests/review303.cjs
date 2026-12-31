/* v0.2.0で足した使い方・色・お試し画面と、直した集計の試験 */
const assert = require('assert/strict'), path = require('path'), fs = require('fs');
module.exports = async (browser, root) => {
  const results = [], check = async (name, fn) => { try { await fn(); results.push({ name, pass: true }); } catch (e) { results.push({ name, pass: false, error: String(e.message).slice(0, 300) }); } };
  const eds = JSON.parse(fs.readFileSync(path.join(root, 'dist/editions-list.json'), 'utf8')), file = id => path.join(root, 'dist', 'komorebi-' + id + '.html');
  const open = async (id, opt = {}) => { const cx = await browser.newContext({ viewport: { width: opt.w || 1280, height: opt.h || 820 }, reducedMotion: 'reduce', acceptDownloads: true }), p = await cx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message)); await p.goto('file://' + file(id)); await p.locator('dialog .dlg-btns .btn').filter({ hasText: opt.fresh ? '消して始める' : '見てみる' }).click(); await p.waitForTimeout(80); return p; };
  const go = async (p, id) => { await p.evaluate(h => { location.hash = h; }, id); await p.waitForTimeout(80); };

  await check('どの版にも使い方があり、画面ごとの説明が1つ以上の手順を持つ', async () => {
    for (const e of eds) { const p = await open(e.id); await go(p, 'guide'); assert.ok(await p.locator('#main .flow dt').count() >= 3, e.id); assert.equal(await p.locator('#main details.how').count(), e.modules.length + 3 + (await p.evaluate(() => KD.mods.some(m => m.id === 'desk' && m.view && m.nav !== false) ? 1 : 0)), e.id + ' の画面の数');
      const miss = await p.evaluate(() => KD.mods.filter(m => m.view && m.nav !== false && !(Guide.HELP[m.id] && Guide.HELP[m.id].how.length)).map(m => m.id)); assert.deepEqual(miss, [], e.id); assert.deepEqual(p.errors, []); await p.context().close(); }
  });
  await check('画面の説明は1回だけ出て、×・閉じる・ほかの場所を押すと消え、覚えている', async () => {
    const p = await open('freelance'); assert.equal(await p.locator('#tip').count(), 1); await p.locator('#tip .dlg-x').click(); assert.equal(await p.locator('#tip').count(), 0);
    await go(p, 'money'); await p.locator('#tip .btn').first().click(); await go(p, 'tax'); await p.locator('.view-head h2').click(); assert.equal(await p.locator('#tip').count(), 0);
    await p.reload(); await p.waitForTimeout(80); for (const id of ['home', 'money', 'tax']) { await go(p, id); assert.equal(await p.locator('#tip').count(), 0, id); } await go(p, 'work'); assert.equal(await p.locator('#tip').count(), 1); await p.context().close();
  });
  await check('10色すべてで、明るい・暗いのどちらでも、文字と背景の差が4.5対1以上', async () => {
    const p = await open('freelance'), bad = await p.evaluate(() => {
      const out = [], cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), px = c => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); return cv.getImageData(0, 0, 1, 1).data; };
      const lum = c => { const v = [...px(c)].slice(0, 3).map(x => x / 255).map(x => x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; }, cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
      for (const [c] of Guide.COLORS) for (const t of ['light', 'dark']) { Store.setSetting('color', c); Store.setSetting('theme', t); App.applySettings(); const s = getComputedStyle(document.documentElement), v = k => s.getPropertyValue('--' + k).trim();
        for (const [a, b] of [['ink', 'bg'], ['ink', 'paper'], ['ink', 'soft'], ['muted', 'bg'], ['muted', 'paper'], ['muted', 'soft'], ['accent', 'paper'], ['accent', 'bg'], ['accent', 'soft'], ['on-accent', 'accent'], ['gold-ink', 'paper'], ['red', 'paper']]) if (cr(v(a), v(b)) < 4.5) out.push([c, t, a, b, cr(v(a), v(b)).toFixed(2)]); }
      return out; }); assert.deepEqual(bad, []); await p.context().close();
  });
  await check('色は押すとすぐ変わり、開き直しても残る。明るさは上のボタンで切り替わる', async () => {
    const p = await open('life'); await p.locator('#color-btn').click(); await p.locator('dialog [data-color-name=pink]').click(); assert.equal(await p.locator('html').getAttribute('data-color'), 'pink'); await p.locator('dialog .dlg-x').click();
    const t = await p.locator('html').getAttribute('data-theme'); await p.locator('#theme-btn').click(); assert.notEqual(await p.locator('html').getAttribute('data-theme'), t); await p.reload(); await p.waitForTimeout(80); assert.equal(await p.locator('html').getAttribute('data-color'), 'pink'); assert.notEqual(await p.locator('html').getAttribute('data-theme'), t); await p.context().close();
  });
  await check('スマホの右上のメニューで移動でき、Escと外側で閉じる。戻るで前の画面へ', async () => {
    const p = await open('salon', { w: 390, h: 780 }); assert.equal(await p.locator('#back-btn').isVisible(), false); await p.locator('#menu-btn').click(); assert.equal(await p.locator('#menu-btn').getAttribute('aria-expanded'), 'true'); await p.keyboard.press('Escape'); assert.equal(await p.locator('#nav').isVisible(), false);
    await p.locator('#menu-btn').click(); await p.mouse.click(8, 300); assert.equal(await p.locator('#nav').isVisible(), false); await p.locator('#menu-btn').click(); await p.locator('#nav a[href="#tax"]').click(); await p.waitForTimeout(80); assert.equal(await p.evaluate(() => location.hash), '#tax'); await p.locator('#back-btn').click(); await p.waitForTimeout(120); assert.ok(['', '#home'].includes(await p.evaluate(() => location.hash))); await p.context().close();
  });
  await check('公開サイトのタブはお試し（閉じると消える）。前からの記録がある人は、そのまま端末に残る', async () => {
    const cx = await browser.newContext(), serve = async c => c.route('https://demo.github.io/**', r => r.fulfill({ contentType: 'text/html', body: fs.readFileSync(file('life')) })); await serve(cx); const p = await cx.newPage(), url = 'https://demo.github.io/komorebi-desk/komorebi-life.html';
    await p.goto(url); await p.locator('dialog .dlg-btns .btn').first().click(); assert.equal(await p.evaluate(() => Store.isTrial()), true); assert.equal(await p.evaluate(() => localStorage.length), 0); assert.ok(await p.evaluate(() => sessionStorage.length) > 0); assert.equal(await p.locator('.trial a[download]').getAttribute('href'), 'komorebi-life.html');
    const q = await cx.newPage(); await q.goto(url); await q.waitForTimeout(80); assert.equal(await q.locator('dialog').count(), 1, '別のタブには引き継がない'); await q.evaluate(() => localStorage.setItem(Store.KEY, sessionStorage.getItem(Store.KEY))); await q.reload(); await q.waitForTimeout(80); assert.equal(await q.evaluate(() => Store.isTrial()), false); await cx.close();
    const f = await open('life'); assert.equal(await f.evaluate(() => Store.isTrial()), false); assert.equal(await f.locator('.trial').count(), 0); await f.context().close();
  });
  await check('請求：同じ番号に別の宛先があると印刷しない。種類が違えば別の書類', async () => {
    const p = await open('freelance', { fresh: true }); await p.evaluate(() => { Store.addRows('invoices', [{ no: 'A', doc: '請求書', client: '甲', date: '2026-12-01', qty: 1, price: 100 }, { no: 'A', doc: '請求書', client: '乙', date: '2026-12-01', qty: 1, price: 200 }, { no: 'A', doc: '見積書', client: '甲', date: '2026-12-01', qty: 1, price: 300 }]); window.print = () => { window.printed = 1; }; }); await go(p, 'invoice');
    const rows = p.locator('.card', { hasText: '書類の一覧' }).locator('tbody tr'); assert.equal(await rows.count(), 2); await rows.filter({ hasText: '宛先' }).locator('button').first().click(); assert.ok(await p.getByText('このままでは印刷できません').count()); assert.equal(await p.evaluate(() => window.printed), undefined); await p.context().close();
  });
  await check('福祉：同じ日の2行は1日、来ていない日の送迎は数えない', async () => {
    const p = await open('facility', { fresh: true }), r = await p.evaluate(() => { Store.addRows('facilityActuals', [{ date: '2026-12-01', person: 'U1', status: '利用', start: '10:00', end: '12:00', pickup: true }, { date: '2026-12-01', person: 'U1', status: '利用', start: '13:00', end: '15:00', dropoff: true }, { date: '2026-12-02', person: 'U1', status: '欠席', pickup: true, meal: true }, { date: '2026-12-03', person: '__proto__', status: '利用' }]); const s = KD.facility.monthStats('2026-12'), u = s.by.U1; return [u.att, u.min, u.pick, u.drop, u.meal, u.stray, s.openDays, Object.keys(s.by).length]; });
    assert.deepEqual(r, [1, 240, 1, 1, 0, 1, 2, 2]); await p.context().close();
  });
  await check('保管：確認していない送迎と、お客様の直近4回の来店は残す', async () => {
    const p = await open('full', { fresh: true }), r = await p.evaluate(() => { Store.addRows('transport', [{ date: '2024-01-05', person: 'U1', check: false }, { date: '2024-01-05', person: 'U2', check: true }]); Store.addRows('reservations', [1, 2, 3, 4, 5, 6].map(d => ({ date: '2024-01-0' + d, cid: 'C1', status: '来店' }))); Store.archiveBefore('2025-01', 'x.json'); return [Store.rows('transport').map(x => x.person), Store.rows('reservations').map(x => x.date.slice(-1)).join('')]; });
    assert.deepEqual(r, [['U1'], '3456']); await p.context().close();
  });
  await check('ロックを外すときに保存できなければ、暗号化したままにする', async () => {
    const p = await open('life', { fresh: true }), r = await p.evaluate(async () => { await Store.enableLock('long-pass-phrase'); await Store.flush(); const old = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new DOMException('x', 'QuotaExceededError'); }; const off = Store.disableLock(); Storage.prototype.setItem = old; return [off, Store.lockOn(), Store.isLocked()]; });
    assert.deepEqual(r, [false, true, true]); await p.context().close();
  });
  await check('復元：形が合わない値の数を、置き換える前に知らせる', async () => {
    const p = await open('life', { fresh: true }), r = await p.evaluate(async () => { Store.addRow('health', { date: '2026-12-01', cond: '良い', sleep: 7 }); const o = JSON.parse(Store.backupText()); o.collections.health[0].date = '2026/12/01'; o.collections.health[0].sleep = '七'; const x = await Store.inspectBackup(JSON.stringify(o)); return Object.values(x.loss).reduce((a, b) => a + b, 0); }); assert.equal(r, 2); await p.context().close();
  });
  await check('明細CSV：同じ金額の入金と出金は別。写真は検索のCSVに入らない', async () => {
    const p = await open('salon', { fresh: true }), r = await p.evaluate(() => { const rows = BankCSV.parseCSV('日付,内容,出金,入金\n2026/12/01,5"板,1000,\n2026/12/01,"a,b",,1000\n'); Store.addRow('customers', { cid: 'C1', hairImage: 'data:image/png;base64,iVBORw0KGgo=' }); return [rows[1][1], rows[2][1], Pickup.find('C1', 'all')[0].text.includes('base64')]; }); assert.deepEqual(r, ['5"板', 'a,b', false]);
    await go(p, 'tax'); await p.evaluate(() => Store.addRow('ledger', { date: '2026-12-01', kind: '経費', account: '雑費', amount: 1000, item: '返却', source: 'CSV-' + BankCSV.hashOf('2026-12-01|1000|返却|銀行振込') })); if (await p.locator('#tip').count()) await p.locator('#tip .btn').first().click();
    await p.locator('.import-card button').first().click(); await p.locator('dialog input[type=file]').setInputFiles({ name: 'a.csv', mimeType: 'text/csv', buffer: Buffer.from('日付,内容,出金,入金\n2026/12/01,返却,1000,\n2026/12/01,返却,,1000\n') }); await p.getByRole('button', { name: '次へ', exact: true }).click(); await p.getByRole('button', { name: '次へ', exact: true }).click(); assert.equal(await p.locator('.import-preview tr.dup').count(), 1); await p.context().close();
  });
  await check('利用者版：「つぎへ」で書いた文を残し、「とばす」は確かめる', async () => {
    const p = await open('user', { fresh: true }); if (await p.locator('#tip').count()) await p.locator('#tip .btn').first().click(); await p.locator('.step-dots button').nth(2).click(); await p.locator('.step-body input').fill('皿を洗った'); await p.locator('.step-nav .btn').filter({ hasText: 'つぎへ' }).click(); assert.equal(await p.evaluate(() => Store.rows('myDone').map(r => r.text).join()), '皿を洗った');
    await p.locator('.step-body textarea').fill('席を替えたい'); await p.locator('.step-nav .btn').filter({ hasText: 'もどる' }).click(); assert.ok(await p.getByText('書いた文を残しますか？').count()); await p.getByRole('button', { name: '残して進む' }).click(); assert.equal(await p.evaluate(() => Store.rows('myWishes').length), 1); await p.context().close();
  });
  await check('困った申し出の記録：準備チェックが残る', async () => {
    const p = await open('shop', { fresh: true }); await go(p, 'claims'); await p.locator('#tip .btn').first().click(); await p.locator('.pin-list input').nth(1).check(); await p.waitForTimeout(60); assert.ok(await p.getByText('事業主の準備チェック（1／6）').count()); assert.equal(await p.evaluate(() => Store.modSettings('claims').ready), '1'); assert.deepEqual(p.errors, []); await p.context().close();
  });
  await check('スマホの横置きでも、右上のメニューから移動できる', async () => {
    for (const [w, h] of [[667, 375], [844, 390], [932, 430]]) { const p = await open('facility', { w, h }); assert.equal(await p.locator('#nav').isVisible(), false); await p.locator('#menu-btn').click(); await p.locator('#nav a[href="#shift"]').click(); await p.waitForTimeout(80); assert.equal(await p.evaluate(() => location.hash), '#shift'); assert.equal(await p.locator('#nav').isVisible(), false); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); await p.context().close(); }
  });
  await check('控除と棚卸は年分ごとに別。戻すと前の値が出て、開き直しても残る', async () => {
    const p = await open('shop', { fresh: true }); await p.evaluate(() => { Store.setSetting('mod.tax.year', 2026); KD.tax.year(); Store.setSetting('mod.tax.socialInsurance', 111000); Store.setSetting('mod.tax.inventoryEnd', 5000); Store.setSetting('mod.tax.year', 2027); }); await go(p, 'tax');
    const get = () => p.evaluate(() => { KD.tax.year(); const s = Store.modSettings('tax'); return [s.socialInsurance, s.inventoryStart, s.inventoryEnd, s.yearCopied]; }); assert.deepEqual(await get(), [111000, 5000, 0, true]); assert.ok(await p.getByText('写したものです').count()); await p.getByRole('button', { name: '見直した', exact: true }).click();
    await p.evaluate(() => { Store.setSetting('mod.tax.socialInsurance', 222000); Store.setSetting('mod.tax.year', 2026); }); assert.deepEqual(await get(), [111000, 0, 5000, false]); await p.evaluate(() => Store.setSetting('mod.tax.year', 2027)); await p.reload(); await p.waitForTimeout(100); assert.deepEqual(await get(), [222000, 5000, 0, false]); assert.deepEqual(p.errors, []); await p.context().close();
  });
  const at = async (id, time, fn) => { const cx = await browser.newContext({ viewport: { width: 1280, height: 820 }, reducedMotion: 'reduce' }), p = await cx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message)); await p.clock.setFixedTime(new Date(time)); await p.goto('file://' + file(id)); await fn(p); assert.deepEqual(p.errors, []); await cx.close(); };
  const begin = (p, mode) => p.evaluate(m => { if (m) { const s = document.querySelector('dialog select[aria-label=消費税の税率]'); s.value = m; } [...document.querySelectorAll('dialog .dlg-btns .btn')].find(b => b.textContent.includes('消して始める')).click(); }, mode);
  await check('消費税：国の予定どおりなら、日付で8%→1%→8%に変わり、標準は10%のまま', async () => {
    await at('shop', '2027-04-02T10:00:00', async p => { await begin(p); await p.waitForTimeout(100);
      assert.deepEqual(await p.evaluate(() => ['2027-03-31', '2027-04-01', '2029-03-31', '2029-04-01'].map(d => ['10', '8', '8n'].map(k => VAT.rate(d, k)).join('/'))), ['10/8/8', '10/1/8', '10/1/8', '10/8/8']);
      // 月をまたがず、日ごとの税率で帳簿に分かれる
      const r = await p.evaluate(() => { Store.addRows('products', [{ code: 'A', name: '米', taxRate: '8', cost: 100, price: 1080 }, { code: 'N', name: '新聞', taxRate: '8n', cost: 50, price: 100 }, { code: 'B', name: '皿', taxRate: '10', cost: 200, price: 1100 }]); Store.addRows('moves', [{ date: '2027-03-31', code: 'A', kind: '入荷', qty: 2 }, { date: '2027-04-01', code: 'A', kind: '入荷', qty: 3 }, { date: '2027-04-01', code: 'N', kind: '入荷', qty: 1 }]); Store.addRows('register', [{ date: '2027-03-31', sales10: 1100, sales8: 1080 }, { date: '2027-04-01', sales10: 1100, sales8: 1010, sales8n: 108 }]); return ['2027-03', '2027-04'].map(m => KD.shop.transferRows(m).map(x => x.kind + x.taxRate + ':' + x.amount)); });
      assert.deepEqual(r, [['売上10:1100', '売上8:1080', '仕入8:200'], ['売上10:1100', '売上8:108', '売上1:1010', '仕入8:50', '仕入1:300']]);
      await go(p, 'shop'); await p.getByRole('button', { name: '売値を見直す' }).click(); assert.equal(await p.locator('dialog tbody tr').count(), 1); await p.getByRole('button', { name: '選んだ商品を直す' }).click(); await p.waitForTimeout(80);
      assert.deepEqual(await p.evaluate(() => Store.rows('products').map(x => x.price)), [1010, 100, 1100]); assert.equal(await p.getByRole('button', { name: '売値を見直す' }).count(), 0); });
  });
  await check('消費税：最初に「自分で決める」を選べ、途中で何%にでも変えられ、開き直しても残る', async () => {
    await at('shop', '2027-01-10T10:00:00', async p => { await begin(p, 'custom'); await p.waitForTimeout(100); const d = p.locator('dialog'); assert.equal(await d.locator('.vat-row').count(), 3);
      await d.locator('.vat-row').nth(1).getByLabel('飲食料品（%）', { exact: true }).fill('0'); await d.getByRole('button', { name: '税率の変わり目を足す' }).click(); const n = d.locator('.vat-row').nth(3); await n.getByLabel('標準（%）').fill('12.5'); await d.getByRole('button', { name: 'この税率で使う' }).click(); await p.waitForTimeout(60);
      assert.ok(await p.getByText('の日付を入れてください').count()); await p.locator('dialog .vat-row').nth(3).getByLabel('この税率を始める日').fill('2030-10-01'); await p.locator('dialog').getByRole('button', { name: 'この税率で使う' }).click(); await p.waitForTimeout(80); assert.equal(await p.locator('dialog').count(), 0); await p.evaluate(() => Store.flush()); await p.reload(); await p.waitForTimeout(100);
      assert.deepEqual(await p.evaluate(() => [VAT.custom(), VAT.rate('2027-05-01', '8'), VAT.rate('2029-05-01', '8'), VAT.rate('2030-10-01', '10'), VAT.options().join()]), [true, '0', '8', '12.5', '12.5,10,8,0,対象外']);
      // 途中で国の予定どおりに戻しても、帳簿に入れた税率は消えない
      await p.evaluate(() => { Store.addRow('ledger', { date: '2030-11-01', kind: '売上', account: '売上', amount: 1125, taxRate: '12.5' }); VAT.save(''); }); await p.evaluate(() => Store.flush()); await p.reload(); await p.waitForTimeout(100); assert.equal(await p.evaluate(() => Store.rows('ledger')[0].taxRate), '12.5'); assert.equal(await p.evaluate(() => VAT.rate('2027-05-01', '8')), '1');
      // 壊れた表は使わず、国の予定どおりに戻る
      assert.deepEqual(await p.evaluate(() => ['[]', '{', '[{"std":120,"food":8,"other":8}]', '[{"std":10,"food":8,"other":8},{"from":"2027-02-30","std":10,"food":1,"other":8}]'].map(x => VAT.parse(x))), [null, null, null, null]); });
  });
  await check('消費税：1%の納税額・明細の取り込み・写した行・請求書まで、日付の税率で動く', async () => {
    await at('full', '2027-06-10T10:00:00', async p => { await begin(p); await p.waitForTimeout(100); const r = await p.evaluate(() => { Store.setSetting('mod.tax.year', 2027); KD.tax.year(); Store.addRows('ledger', [{ date: '2027-02-01', kind: '売上', account: '売上', amount: 108000, taxRate: '8' }, { date: '2027-05-01', kind: '売上', account: '売上', amount: 1010000, taxRate: '1' }, { date: '2027-05-01', kind: '売上', account: '売上', amount: 1100000, taxRate: '10' }, { date: '2027-05-02', kind: '経費', account: '新聞図書費', item: '新聞', amount: 4900, taxRate: '8' }, { date: '2027-02-02', kind: '経費', account: '雑費', item: '1月の間違い', amount: 100, taxRate: '1' }]); const s = KD.tax.summary(2027); return { v: s.vatSales.map(x => x.rate + (x.special ? 's' : '') + ':' + x.gross), wrong: s.wrongRate.map(x => x.item), due: Calc.vatDue('3wari', s.vatSales), carry: [VAT.carry('8', '2026-12-01', '2027-06-10'), VAT.carry('8', '2026-12-01', '2027-06-10', '新聞図書費'), VAT.carry('10', '2026-12-01', '2027-06-10'), VAT.carry('1', '2028-01-01', '2029-06-01')] }; });
      assert.deepEqual(r, { v: ['10:1100000', '8:108000', '1s:1010000'], wrong: ['1月の間違い'], due: 32400, carry: ['1', '8', '10', '8'] });
      await p.evaluate(() => { Store.setSetting('mod.tax.vatRegistered', true); Store.addRow('invoices', { no: 'I1', doc: '請求書', date: '2027-06-01', client: 'X', item: 'お茶', qty: 1, price: 1000, taxRate: '1', status: '入金済' }); Store.addRow('invoices', { no: 'I1', doc: '請求書', date: '2027-06-01', client: 'X', item: '急須', qty: 1, price: 1000, taxRate: '10', status: '入金済' }); }); await go(p, 'tax'); assert.ok(await p.getByText('引き下げ期間の飲食料品', { exact: true }).count()); assert.ok(await p.getByText('その日の税率にない%の行が1件').count());
      await go(p, 'invoice'); await p.evaluate(() => { window.print = () => {}; }); await p.getByRole('button', { name: '印刷', exact: true }).first().click(); await p.waitForTimeout(80); const t = await p.evaluate(() => document.body.textContent); for (const w of ['お茶 ※', '1%対象 ¥1,000 の消費税', '10%対象 ¥1,000 の消費税', '軽減税率の対象品目', '¥2,110']) assert.ok(t.includes(w), w); });
  });
  await check('体調：70歳以上の区分を選ぶと、外来だけの上限も出る', async () => {
    await at('life', '2026-12-30T10:00:00', async p => { await begin(p); await p.waitForTimeout(100); await p.evaluate(() => { Store.setSetting('mod.health.kogaku70', true); Store.setSetting('mod.health.kogakuCategory70', 'd'); Store.addRows('medical', [{ date: '2026-12-02', total10: 200000, paid: 30000 }, { date: '2026-12-05', total10: 300000, paid: 30000, stay: true }]); }); await go(p, 'health'); assert.ok(await p.getByText('¥22,000', { exact: true }).count()); assert.ok(await p.getByText('¥61,500', { exact: true }).count()); assert.ok(await p.getByText('外来だけの上限を超えています').count()); });
  });
  await check('仮データ：どの表も空でなく、始めると1件も残らない（設定の例も）', async () => {
    for (const id of ['freelance', 'facility', 'staff', 'user', 'salon', 'shop', 'life', 'tutor', 'craft', 'service', 'creator', 'full']) { const p = await open(id, { w: 1280, h: 800 });
      const r = await p.evaluate(() => { const seen = JSON.stringify(Store.get()); return { empty: Object.keys(KD.defs).filter(k => !Store.rows(k).length && !(Store.EDITION === 'user' && /^fleet/.test(k))), bad: /[\w.+-]+@[\w-]+\.\w+|0\d{1,3}-\d{2,4}-\d{3,4}/.exec(seen) }; }); assert.deepEqual(r, { empty: [], bad: null }, id);
      const left = await p.evaluate(() => { Store.startFresh(); const s = JSON.stringify(Store.get()); return [Object.keys(KD.defs).reduce((a, k) => a + Store.rows(k).length, 0), /架空|サンプル|DEMO|T0000000000000/.test(s)]; }); assert.deepEqual(left, [0, false], id); assert.deepEqual(p.errors, []); await p.context().close(); }
  });
  await check('スクロールしても、上の帯と表のタブが残る', async () => {
    for (const [w, h] of [[390, 844], [844, 390], [1280, 800]]) { const p = await open('shop', { w, h }); await go(p, 'shop'); await p.evaluate(() => { const t = document.querySelector('.table-tabs'); scrollTo(0, t.getBoundingClientRect().top + scrollY + 300); }); await p.waitForTimeout(80);
      const y = await p.evaluate(() => [document.querySelector(innerWidth > 1000 ? '.topbar' : '.sidebar').getBoundingClientRect(), document.querySelector('.table-tabs').getBoundingClientRect()].map(r => [Math.round(r.top), Math.round(r.bottom)])); assert.equal(y[0][0], 0); assert.ok(Math.abs(y[1][0] - y[0][1]) <= 1, JSON.stringify(y)); await p.context().close(); }
  });
  await check('福祉：「更新確認済」でも、期限が過ぎたままなら知らせる', async () => {
    const p = await open('facility', { fresh: true }); await p.evaluate(() => Store.addRow('facilityBenefits', { person: 'U9', status: '利用中', due: Calc.addDays(Calc.today(), -3), done: true })); await go(p, 'facility'); assert.ok(await p.getByText('U9：受給者証の有効期限').count()); await p.context().close();
  });
  return results;
};
