// Unit tests for js/ledger.js. Run from the expense_tracker folder:  node --test tests/
const test = require('node:test');
const assert = require('node:assert');
const L = require('../js/ledger.js');

const TODAY = '2026-11-08';
const t = (type, amount, category, date, note = '') => L.validate({ type, amount, category, date, note }, TODAY);
const sample = [
  t('income', 8000, 'Pocket money', '2026-11-01'),
  t('expense', 2500, 'Rent', '2026-11-02', 'PG rent share'),
  t('expense', 120.5, 'Food', '2026-11-03', 'Canteen'),
  t('expense', 380, 'Food', '2026-11-05', 'Dinner, friends'),
  t('expense', 600, 'Travel', '2026-10-20'),
  t('income', 7000, 'Pocket money', '2026-10-01'),
];

test('validate rejects bad input', () => {
  assert.throws(() => t('expense', 0, 'Food', TODAY), /greater than zero/);
  assert.throws(() => t('expense', -5, 'Food', TODAY), /greater than zero/);
  assert.throws(() => t('expense', 'abc', 'Food', TODAY), /greater than zero/);
  assert.throws(() => t('expense', 10, 'Salary', TODAY), /category/);
  assert.throws(() => t('expense', 10, 'Food', '2026-11-09'), /future/);
  assert.throws(() => t('expense', 10, 'Food', '08/11/2026'), /valid date/);
  assert.throws(() => L.validate({ type: 'gift', amount: 1, category: 'Food', date: TODAY }, TODAY), /income or expense/);
});

test('validate rounds to paise and trims the note', () => {
  const x = L.validate({ type: 'expense', amount: '99.999', category: 'Food', date: TODAY, note: '  tea  ' }, TODAY);
  assert.equal(x.amount, 100);
  assert.equal(x.note, 'tea');
  assert.ok(x.id);
});

test('totals for a month', () => {
  assert.deepEqual(L.totals(L.inMonth(sample, '2026-11')), { income: 8000, expense: 3000.5, balance: 4999.5 });
});

test('spending by category, largest first', () => {
  assert.deepEqual(L.byCategory(L.inMonth(sample, '2026-11')), { Rent: 2500, Food: 500.5 });
});

test('six-month trend crosses the year boundary', () => {
  const trend = L.monthlyTrend(sample, '2027-02', 6);
  assert.deepEqual(trend.map((r) => r.month), ['2026-09', '2026-10', '2026-11', '2026-12', '2027-01', '2027-02']);
  assert.equal(trend[1].expense, 600);
});

test('budget status: ok, warn, over', () => {
  const s = L.budgetStatus(sample, { Food: 600, Rent: 2000, Travel: 3000 }, '2026-11');
  const by = Object.fromEntries(s.map((b) => [b.category, b]));
  assert.equal(by.Food.status, 'warn');   // 500.5 of 600 = 83%
  assert.equal(by.Rent.status, 'over');   // 2500 of 2000
  assert.equal(by.Rent.left, -500);
  assert.equal(by.Travel.status, 'ok');   // nothing spent in November
});

test('filter by type, category and note, newest first', () => {
  assert.equal(L.filter(sample, { month: '2026-11', type: 'expense' }).length, 3);
  assert.equal(L.filter(sample, { category: 'Food', text: 'friends' }).length, 1);
  assert.equal(L.filter(sample)[0].date, '2026-11-05');
});

test('CSV quotes commas and quotes in notes', () => {
  const csv = L.toCSV([t('expense', 50, 'Food', TODAY, 'Tea, "special"')]);
  assert.equal(csv.split('\r\n')[1], '"2026-11-08","expense","Food","50.00","Tea, ""special"""');
});

test('backup round trip, and a bad file is refused', () => {
  const back = L.parseBackup(JSON.stringify({ transactions: sample, budgets: { Food: 600, Nonsense: 5 } }));
  assert.equal(back.transactions.length, 6);
  assert.deepEqual(back.budgets, { Food: 600 });
  assert.throws(() => L.parseBackup('hello'), /not a backup/);
  assert.throws(() => L.parseBackup('{"x":1}'), /not a backup/);
});
