/* 福祉の数え方の設定と、古い月の「繰越」の試験 */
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

  const D = "const act=(d,person,status,start,end,x)=>Object.assign({date:'2026-10-'+d,person,status,start,end,breakMin:0},x||{});";
  await check('数え方：設定が無ければ、今までと同じ。振替は送迎と食事だけ数えて知らせる', async () => {
    const p = await open('facility', { fresh: true });
    const r = await p.evaluate(D + `Store.startFresh();Store.setSetting('mod.facility.hourlyWage',300);Store.addRow('facilityBenefits',{person:'A',service:'就労継続支援B型'});Store.addRows('facilityActuals',[act('01','A','利用','10:00','12:00'),act('02','A','振替','10:00','12:00',{pickup:true,meal:true}),act('05','A','入院','','')]);({u:KD.facility.monthStats('2026-10').by.A,csv:KD.facility.monthCSV('2026-10')})`);
    assert.deepEqual([r.u.att, r.u.min, r.u.wage, r.u.pick, r.u.meal, r.u.trans, r.u.other], [1, 120, 600, 1, 1, 1, 1]); assert.match(r.csv, /振替1日/); assert.match(r.csv, /数え方が未設定/); await p.context().close();
  });
  await check('数え方：振替を「来た日」「何も数えない」に変えられ、サービスごとの決まりが先に効く', async () => {
    const p = await open('facility', { fresh: true });
    const r = await p.evaluate(D + `const run=(m,extra)=>{Store.startFresh();Store.setSetting('mod.facility.hourlyWage',300);Store.addRows('facilityBenefits',[{person:'A',service:'就労継続支援B型'},{person:'B',service:'生活介護'}]);Store.addRows('facilityStatus',KD.facility.presetRows('day',m,'').concat(extra||[]));Store.addRows('facilityActuals',['A','B'].map(x=>act('02',x,'振替','10:00','12:00',{pickup:true})));const s=KD.facility.monthStats('2026-10').by;return ['A','B'].map(x=>[s[x].att,s[x].min,s[x].wage,s[x].pick,s[x].open]);};[run('came'),run('off'),run('part'),run('came',[{service:'生活介護',status:'振替',group:'振替'}])]`);
    assert.deepEqual(r, [[[1, 120, 600, 1, 0], [1, 120, 600, 1, 0]], [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]], [[0, 0, 0, 1, 0], [0, 0, 0, 1, 0]], [[1, 120, 600, 1, 0], [0, 0, 0, 0, 0]]]); await p.context().close();
  });
  await check('工賃：時間の区切り・端数・日額・半日・両方・本人の時給・手入力', async () => {
    const p = await open('facility', { fresh: true });
    const r = await p.evaluate(D + `const run=(pay,rows,u)=>{Store.startFresh();Store.setSetting('mod.facility.hourlyWage',300);Store.addRow('facilityBenefits',Object.assign({person:'A',service:'就労継続支援B型'},u||{}));if(pay)Store.addRow('facilityPay',Object.assign({service:'就労継続支援B型'},pay));Store.addRows('facilityActuals',rows);return KD.facility.monthStats('2026-10').by.A.wage;};const one=[act('01','A','利用','10:00','10:50')],two=[act('01','A','利用','09:00','10:00'),act('01','A','利用','13:00','14:00')];
      [run(null,one),run({how:'時給',hourly:300,unit:'15',round:'切り捨て'},one),run({how:'時給',hourly:300,unit:'15',round:'切り上げ'},one),run({how:'時給',hourly:300,unit:'30',round:'四捨五入'},one),run({how:'日額',daily:500},two),run({how:'日額',daily:500,halfMin:180,halfDaily:250},two),run({how:'時給＋日額',hourly:300,daily:100,unit:'1'},two),run({how:'手入力だけ'},one),run({how:'手入力だけ'},[act('01','A','利用','10:00','11:00',{wage:0}),act('02','A','利用','10:00','11:00',{wage:700})]),run({how:'時給',hourly:300,unit:'1'},two,{wageRate:400})]`);
    assert.deepEqual(r, [250, 225, 300, 300, 500, 250, 700, 0, 700, 800]); await p.context().close();
  });
  await check('日数の目安・上限・支給量：決めた日数、月の回数、欠席時対応を足す設定', async () => {
    const p = await open('facility', { fresh: true });
    const r = await p.evaluate(D + `const run=(pay)=>{Store.startFresh();Store.addRow('facilityBenefits',{person:'A',service:'就労継続支援B型',days:5});if(pay)Store.addRow('facilityPay',Object.assign({service:'就労継続支援B型',how:'時給'},pay));Store.addRows('facilityActuals',['01','02','03','04','05'].map(d=>act(d,'A','利用','10:00','11:00')).concat(['06','07','08','09','10'].map(d=>act(d,'A','欠席時対応','',''))));return KD.facility.monthCSV('2026-10');};[run(),run({limitHow:'決めた日数',limitDays:4,absIn:true}),run({limitHow:'使わない'})]`);
    assert.ok(/欠席時対応5回以上/.test(r[0]) && !/支給量超え/.test(r[0]), r[0]); assert.ok(/支給量超え/.test(r[1]) && /決めた日数超え/.test(r[1]), r[1]); assert.ok(!/日数超え/.test(r[2]), r[2]); await p.context().close();
  });
  await check('画面：施設に合わせて入れるボタンで決まりが入り、足した状況を実績で選べる', async () => {
    const p = await open('facility', { fresh: true }); await go(p, 'facility'); await p.getByRole('button', { name: '施設に合わせて入れる', exact: true }).click();
    await p.locator('dialog').getByLabel('施設の種類', { exact: true }).first().selectOption('live'); await p.locator('dialog').getByRole('button', { name: '入れる', exact: true }).click(); await p.waitForTimeout(150);
    assert.deepEqual(await p.evaluate(() => Store.rows('facilityStatus').map(r => r.status)), ['利用', '入院', '外泊', '体験利用']);
    await p.evaluate(() => { Store.addRow('facilityActuals', { date: Calc.today(), person: 'A', status: '入院' }); App.render(); });
    assert.equal(await p.evaluate(() => KD.defs.facilityActuals.fields.find(f => f.k === 'status').options.includes('入院') && Store.rows('facilityActuals')[0].status), '入院'); await p.context().close();
  });
  await check('繰越：入出庫・預り金・お金は、在庫と残高と年末の在庫を変えずに1行へ。元に戻せる', async () => {
    const p = await open('full', { fresh: true });
    const r = await p.evaluate(() => { Store.startFresh(); Store.addRows('products', [{ code: 'P', cost: 100, price: 200, startStock: 5 }, { code: 'Q', cost: 10, price: 20 }]);
      const mv = []; for (const y of [2024, 2025, 2026]) for (let m = 1; m <= 12; m++) for (const [k, q] of [['入荷', 10], ['販売', 7], ['廃棄', 1], ['調整', -1]]) mv.push({ date: y + '-' + Calc.pad(m) + '-10', code: 'P', kind: k, qty: q }); mv.push({ date: '2025-03-01', code: 'Q', kind: '販売', qty: 3 }, { date: '2025-03-02', code: 'Q', kind: '販売', qty: 1 }); Store.addRows('moves', mv);
      Store.addRows('custodyMoney', [{ date: '2025-01-01', person: 'A', kind: '預入', income: 5000 }, { date: '2025-02-01', person: 'A', kind: '購入', expense: 1200 }, { date: '2025-02-01', person: 'B', kind: '購入', expense: 300 }, { date: '2025-02-02', person: 'B', kind: '購入', expense: 200 }, { date: '2026-11-01', person: 'A', kind: '購入', expense: 100 }]);
      Store.addRows('myPocket', [{ date: '2025-01-01', item: 'a', inAmt: 900 }, { date: '2025-01-02', item: 'b', outAmt: 250 }]);
      Store.addRows('facilityMonitors', [{ date: '2025-01-01', person: 'A' }, { date: '2025-06-01', person: 'A' }, { date: '2025-02-01', person: 'B' }]);
      const st = () => JSON.stringify(['2024-12-31', '2025-12-31', '2026-12-31', undefined].map(d => KD.shop.stockMap(d))), bal = () => { const o = {}; Store.rows('custodyMoney').forEach(r => { o[r.person] = (o[r.person] || 0) + (+r.income || 0) - (+r.expense || 0); }); return o; };
      const a = st(), b = bal(), full = JSON.stringify(Store.get().collections); Store.archiveBefore('2026-10', 't.json');
      const out = { same: a === st(), bal: [b, bal()], moves: Store.rows('moves').filter(x => x.kind === '繰越').map(x => [x.date, x.code, x.qty]), pocket: Store.rows('myPocket').map(x => [x.inAmt, x.outAmt]), mon: Store.rows('facilityMonitors').map(x => x.date).sort() };
      Store.archiveBefore('2026-10', 't2.json'); out.again = Store.rows('moves').filter(x => x.kind === '繰越').length; out.same2 = a === st(); return out; });
    assert.equal(r.same, true); assert.equal(r.same2, true); assert.deepEqual(r.bal[0], r.bal[1]); assert.deepEqual(r.moves.sort(), [['2024-12-31', 'P', 12], ['2025-12-31', 'P', 12], ['2025-12-31', 'Q', -4], ['2026-09-30', 'P', 9]]); assert.deepEqual(r.pocket, [[650, 0]]); assert.deepEqual(r.mon, ['2025-02-01', '2025-06-01']); assert.equal(r.again, 4); await p.context().close();
  });
  await check('繰越：まとめると残りが変わるときは、どの表も変えずに止めて知らせる', async () => {
    const p = await open('full', { fresh: true });
    const r = await p.evaluate(() => { Store.startFresh(); Store.addRows('health', [{ date: '2025-01-01' }]); const max = Store.addRow('custodyMoney', { date: '2025-01-01', person: 'A', kind: '預入', income: 1e15 }).income; Store.addRow('custodyMoney', { date: '2025-01-02', person: 'A', kind: '預入', income: max }); const b = JSON.stringify(Store.get().collections); let m = ''; try { Store.archiveBefore('2026-10', 't.json'); } catch (e) { m = e.message; } return [m, b === JSON.stringify(Store.get().collections)]; });
    assert.match(r[0], /何も変えていません/); assert.equal(r[1], true); await p.context().close();
  });
  await check('繰越：4,990件の入出庫をまとめると、続けて書ける。まとめた月の仕入は帳簿へ転記しない', async () => {
    const p = await open('shop', { fresh: true }); const r = await p.evaluate(() => { Store.startFresh(); Store.addRow('products', { code: 'P', cost: 100, price: 200, taxRate: '10' }); Store.addRows('moves', Array.from({ length: 4990 }, (_, i) => ({ date: Calc.addDays('2026-01-01', i % 240), code: 'P', kind: i % 2 ? '販売' : '入荷', qty: 1 }))); const n = Store.archiveBefore('2026-09', 't.json'); Store.addRow('moves', { date: '2026-10-01', code: 'P', kind: '入荷', qty: 1 }); App.ui.month = '2026-03'; return [n > 4900, Store.rows('moves').length]; });
    assert.deepEqual(r, [true, 2]); await go(p, 'shop'); assert.ok((await p.locator('#main').innerText()).includes('「繰越」にまとめてあるので')); await p.getByRole('button', { name: '帳簿へ転記', exact: true }).click(); assert.equal(await p.locator('dialog[open]').count(), 0); assert.equal(await p.evaluate(() => Store.rows('ledger').length), 0); await p.context().close();
  });
  await check('月の初め：見本は前の月を開き、シフトは今月。消すと今月に戻り、自分で選んだ月は変えない', async () => {
    const p = await open('shop', { now: '2027-01-01T09:00:00+09:00' }), m = () => p.evaluate(() => App.ui.month), day = await p.evaluate(() => Calc.today());
    assert.equal(day.slice(0, 7), '2027-01'); assert.equal(await m(), '2026-12'); await go(p, 'shop'); assert.ok(!/売上（税込）\s*¥0/.test(await p.locator('#main').innerText()));
    await go(p, 'shift'); assert.equal(await m(), '2027-01'); await go(p, 'home'); assert.equal(await m(), '2026-12'); assert.match(await p.locator('#main').textContent(), /12月の売上/);
    await p.evaluate(() => { App.ui.month = '2026-11'; App.render(); }); await go(p, 'shop'); assert.equal(await m(), '2026-11'); await p.context().close();
    const q = await open('shop', { now: '2027-01-01T09:00:00+09:00', fresh: true }); assert.equal(await q.evaluate(() => App.ui.month), '2027-01'); await q.context().close();
  });
  await check('期限超過：終わったもの・休止・前の版・見積書は数えない。ホームと検索で同じ', async () => {
    const p = await open('full', { fresh: true }), r = await p.evaluate(() => { Store.startFresh(); const d = Calc.addDays(Calc.today(), -3);
      Store.addRows('craftOrders', [{ due: d, status: '発送済' }, { due: d, status: '制作中' }]); Store.addRows('lessonSessions', [{ due: d, status: '出席' }, { due: d, status: '振替待ち' }]); Store.addRows('lessonFees', [{ due: d, amount: 5000, paid: 5000 }, { due: d, amount: 5000, paid: 1000 }]);
      Store.addRows('contracts', [{ deadline: d, received: d, payDue: d, paidOn: d }, { deadline: d, payDue: '' }]); Store.addRows('invoices', [{ due: d, doc: '見積書', status: '送付済' }, { due: d, doc: '請求書', status: '入金済' }, { due: d, doc: '請求書', status: '送付済' }]); Store.addRow('deskRevisions', { due: d, status: '進行中' }); Store.addRow('deskCases', { due: d, status: '休止中' });
      return [Workflow.collect().items.filter(x => x.days < 0).map(x => x.table).sort(), Pickup.find('', 'overdue').map(x => x.key).sort()]; });
    assert.deepEqual(r[0], ['contracts', 'craftOrders', 'invoices', 'lessonFees', 'lessonSessions']); assert.deepEqual(r[1], r[0]); await p.context().close();
  });
  await check('「＋ 追加」のあと何も入れずに閉じたら空の行を残さない。「残す」で戻り、書いた行は残る', async () => {
    const p = await open('freelance', { fresh: true }), n = () => p.evaluate(() => Store.rows('clients').length); await go(p, 'invoice'); const sec = p.locator('#record-clients'); await p.locator('.table-tabs .tab').filter({ hasText: '取引先' }).first().click();
    const add = async () => { await sec.getByRole('button', { name: '＋ 追加', exact: true }).click(); assert.equal(await n(), n0 + 1); }; let n0 = 0;
    await add(); await p.locator('dialog').getByRole('button', { name: '閉じる', exact: true }).last().click(); await p.waitForTimeout(100); assert.equal(await n(), 0);
    await p.getByRole('button', { name: '残す', exact: true }).click(); assert.equal(await n(), 1); n0 = 1;
    await add(); await p.locator('dialog .row-form input').first().fill('みほん商店'); await p.locator('dialog .row-form input').first().press('Tab'); await p.keyboard.press('Escape'); await p.waitForTimeout(100); assert.equal(await n(), 2); await p.context().close();
  });
  await check('変更の記録：中身を残さず、続きは1行にまとまり、復元・版をまたいでも形が保たれる', async () => {
    const p = await open('freelance', { fresh: true });
    const r = await p.evaluate(async () => {
      Store.addRow('clients', { name: 'ひみつ商店' }); Store.addRow('clients', { name: 'ひみつ工房' }); const id = Store.rows('clients')[0]._id; Store.updateRow('clients', id, 'name', 'ひみつ堂'); Store.deleteRow('clients', id); Store.undo(); Store.setMeta('lastBackupAt', new Date().toISOString());
      const t = JSON.parse(JSON.stringify(Store.get().trail)), text = Store.backupText(), back = await Store.readBackup(text), bad = JSON.parse(text);
      bad.trail = [{ t: 'x', k: 'clients', a: 'add', n: 1 }, { t: '2026-01-01', k: '__proto__', a: 'add', n: 1 }, { t: '2026-01-01', k: 'clients', a: 'toString', n: 1 }, { t: '2026-01-01', k: 'clients', a: 'add', n: -5, memo: 'm' }, null]; const cleaned = (await Store.readBackup(JSON.stringify(bad))).trail;
      delete bad.trail; const old = (await Store.readBackup(JSON.stringify(bad))).trail; Store.replaceAll(back); return { t, back: Store.get().trail.map(x => x.a), cleaned, old };
    });
    assert.deepEqual(r.t.map(x => [x.k, x.a, x.n]), [['', 'fresh', 1], ['clients', 'add', 2], ['clients', 'edit', 1], ['clients', 'del', 1], ['clients', 'undo', 1], ['', 'backup', 1]]); assert.ok(!JSON.stringify(r.t).includes('ひみつ'));
    assert.deepEqual(r.back.slice(-1), ['restore']); assert.deepEqual(r.cleaned, [{ t: '2026-01-01', k: 'clients', a: 'add', n: 1 }]); assert.deepEqual(r.old, []);
    await go(p, 'settings'); const card = p.locator('.card').filter({ hasText: 'いつ・どの表で・何をしたかの一覧' }).first(); await card.locator('summary').click(); assert.match(await card.innerText(), /「取引先.*」を消した/); await p.context().close();
  });
  await check('設定の書き込みは、プログラムの土台に触れる名前を受けつけず、ふつうの設定は書ける', async () => {
    const p = await open('full', { fresh: true });
    const r = await p.evaluate(() => {
      ['__proto__.x1', 'constructor.prototype.x2', 'mod.__proto__.x3', 'mod.tax.constructor.prototype.x4', 'mod.toString.x5', 'valueOf.x6', '__proto__', 'mod.prototype'].forEach(k => Store.setSetting(k, 'bad'));
      const dirty = [1, 2, 3, 4, 5, 6].filter(i => ({})['x' + i] !== undefined || (() => 0)['x' + i] !== undefined || Object.prototype.toString['x' + i] !== undefined || Object.prototype.valueOf['x' + i] !== undefined);
      Store.setSetting('fontScale', 110); Store.setSetting('mod.tax.year', 2026); Store.setSetting('mod.sample.deep', 'ok'); const s = Store.settings();
      return { dirty, proto: Object.getPrototypeOf(s) === Object.prototype && Object.getPrototypeOf(s.mod) === Object.prototype, font: s.fontScale, year: s.mod.tax.year, deep: s.mod.sample.deep };
    });
    assert.deepEqual(r, { dirty: [], proto: true, font: 110, year: 2026, deep: 'ok' }); await p.context().close();
  });
  return results;
};
