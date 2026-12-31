/* 計算の試験（Node.jsだけで動く）。数字は国税庁・厚生労働省などの公表資料から写したもの */
const assert = require('assert/strict'), C = require('../src/core/calc.js');
let n = 0; const test = (name, fn) => { try { fn(); n++; } catch (e) { console.error('FAIL ' + name + '\n' + e.message); process.exitCode = 1; } };
test('給与所得：令和8年分の表（境目と端数）', () => {
  [[740999, 0], [741000, 1000], [2190999, 1450999], [2191000, 1451000], [2193000, 1453000], [2196000, 1456000], [2200000, 1460000], [2203999, 1460000], [2204000, 1462800], [3599999, 2437200], [3600000, 2440000], [6599999, 4836800], [6600000, 4840000], [8500000, 6550000]].forEach(x => assert.equal(C.salaryIncomeOf(x[0], 2026), x[1], String(x[0])));
});
test('公的年金等控除：ほかの所得が多いと10万円ずつ小さくなる', () => {
  assert.equal(C.publicPensionDeduction(2000000, true, 0), 1100000); assert.equal(C.publicPensionDeduction(2000000, true, 10000001), 1000000); assert.equal(C.publicPensionDeduction(2000000, true, 20000001), 900000);
  assert.equal(C.publicPensionDeduction(1000000, false, 10000000), 600000); assert.equal(C.publicPensionDeduction(12000000, false, 30000000), 1755000); assert.equal(C.publicPensionDeduction(300000, true, 0), 300000);
});
test('個人事業税の事業主控除：月割り', () => assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(C.businessOwnerDeduction), [242000, 484000, 725000, 967000, 1209000, 1450000, 1692000, 1934000, 2175000, 2417000, 2659000, 2900000]));
test('住民税：所得が少ないときは非課税の見込み', () => {
  const a = C.taxEstimate({ year: 2026, businessSales: 380000 }), b = C.taxEstimate({ year: 2026, businessSales: 450000 }), c = C.taxEstimate({ year: 2026, businessSales: 460000 });
  assert.equal(a.residentExempt, true); assert.equal(a.residentExemptUnsure, false); assert.equal(b.residentExempt, true); assert.equal(b.residentExemptUnsure, true); assert.equal(c.residentExempt, false);
});
test('医療費：補てんは、その治療の医療費まで', () => {
  assert.deepEqual(C.medicalNet([{ paid: 40000, reimbursed: 100000 }, { paid: 150000 }]), { paid: 190000, back: 40000, net: 150000 });
  assert.equal(C.medicalNet([{ paid: 30000, group: 'a' }, { paid: 30000, reimbursed: 50000, group: 'a' }, { paid: 10000 }]).net, 20000);
});
test('高額療養費：2027年8月から', () => {
  assert.equal(C.kogakuLimit('2027-07', 'c', 500000).limit, 87940); assert.equal(C.kogakuLimit('2027-08', 'c1', 500000).limit, 87940); assert.equal(C.kogakuLimit('2027-08', 'c3', 500000).limit, 111720);
  assert.equal(C.kogakuLimit('2027-08', 'd2', 500000).limit, 65400); assert.equal(C.kogakuLimit('2027-08', 'd1', 500000, true).limit, 34500); assert.equal(C.kogakuLimit('2027-08', '', 500000).choose, true);
});
test('減価償却：条件に合わない特例は定額法にする', () => {
  assert.ok(C.depreciationWarning({ cost: 1000000, acquired: '2026-05-01', method: 'small' })); assert.equal(C.depreciation({ cost: 1000000, acquired: '2026-05-01', method: 'small', life: 4 }, 2026).amount, 166667);
  assert.equal(C.depreciationWarning({ cost: 390000, acquired: '2026-04-01', method: 'small' }), ''); assert.ok(C.depreciationWarning({ cost: 390000, acquired: '2026-03-31', method: 'small' })); assert.ok(C.depreciationWarning({ cost: 200000, acquired: '2026-04-01', method: 'lump3' }));
});
test('休憩のマイナスで時間は増えない', () => assert.equal(C.workMinutes('09:00', '17:00', -60), 480));
test('CSV：全角の記号も数式よけにする', () => { assert.notEqual(C.csvCell('＝1+1')[0], '＝'); assert.notEqual(C.csvCell('@SUM(A1)')[0], '@'); });
console.log('logic ' + n + '件通過');
