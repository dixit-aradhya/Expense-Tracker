// All calculations for the Expense Tracker, with no page or storage code, so they can be tested with Node.
// It is a plain script (not an ES module) so index.html also works when opened by double-clicking.
// A transaction is { id, type: 'income' | 'expense', amount (rupees), category, date: 'YYYY-MM-DD', note }.

const Ledger = (() => {
const EXPENSE_CATEGORIES = ['Food', 'Travel', 'Rent', 'Shopping', 'Bills', 'Education', 'Health', 'Entertainment', 'Other'];
const INCOME_CATEGORIES = ['Pocket money', 'Salary', 'Scholarship', 'Freelance', 'Other income'];

// Checks a transaction from the form. Returns a clean copy, or throws an Error with a message for the user.
function validate(input, today = new Date().toISOString().slice(0, 10)) {
  const type = input.type === 'income' ? 'income' : input.type === 'expense' ? 'expense' : null;
  if (!type) throw new Error('Choose income or expense.');
  const amount = Math.round(Number(input.amount) * 100) / 100;
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('Enter an amount greater than zero.');
  if (amount > 10000000) throw new Error('That amount looks too large. Check the number.');
  const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  if (!categories.includes(input.category)) throw new Error('Choose a category.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date || '') || Number.isNaN(Date.parse(input.date))) {
    throw new Error('Choose a valid date.');
  }
  if (input.date > today) throw new Error("The date can't be in the future.");
  const note = String(input.note || '').trim().slice(0, 120);
  return { id: input.id || newId(), type, amount, category: input.category, date: input.date, note };
}

function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

const monthOf = (date) => date.slice(0, 7); // '2026-11-05' -> '2026-11'

function inMonth(transactions, month) {
  return transactions.filter((t) => monthOf(t.date) === month);
}

// Income, expense and balance of a list of transactions
function totals(transactions) {
  let income = 0;
  let expense = 0;
  for (const t of transactions) {
    if (t.type === 'income') income += t.amount;
    else expense += t.amount;
  }
  return { income: round(income), expense: round(expense), balance: round(income - expense) };
}

// { Food: 2450, Travel: 600, ... } for the expenses of a list, largest first
function byCategory(transactions) {
  const sums = {};
  for (const t of transactions) {
    if (t.type === 'expense') sums[t.category] = round((sums[t.category] || 0) + t.amount);
  }
  return Object.fromEntries(Object.entries(sums).sort((a, b) => b[1] - a[1]));
}

// Income and expense for each of the n months ending with `month`, oldest first
function monthlyTrend(transactions, month, n = 6) {
  const months = [];
  let [y, m] = month.split('-').map(Number);
  for (let i = 0; i < n; i++) {
    months.unshift(`${y}-${String(m).padStart(2, '0')}`);
    m -= 1;
    if (m === 0) { m = 12; y -= 1; }
  }
  return months.map((mo) => ({ month: mo, ...totals(inMonth(transactions, mo)) }));
}

// Compares this month's spending in each category with its budget.
// status: 'ok' below 80%, 'warn' from 80% to 100%, 'over' above 100%
function budgetStatus(transactions, budgets, month) {
  const spent = byCategory(inMonth(transactions, month));
  return Object.entries(budgets)
    .filter(([, limit]) => limit > 0)
    .map(([category, limit]) => {
      const used = spent[category] || 0;
      const percent = Math.round((used / limit) * 100);
      return { category, limit, spent: used, left: round(limit - used), percent,
               status: percent > 100 ? 'over' : percent >= 80 ? 'warn' : 'ok' };
    });
}

// Filters for the history list: month ('' = all), type ('' = both), category ('' = all), text in the note
function filter(transactions, { month = '', type = '', category = '', text = '' } = {}) {
  const q = text.trim().toLowerCase();
  return transactions
    .filter((t) => (!month || monthOf(t.date) === month) && (!type || t.type === type)
      && (!category || t.category === category) && (!q || t.note.toLowerCase().includes(q)))
    .sort((a, b) => (a.date === b.date ? (a.id < b.id ? 1 : -1) : a.date < b.date ? 1 : -1));
}

// CSV text that Excel opens; notes are quoted so commas inside them are safe
function toCSV(transactions) {
  const quote = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const rows = [['Date', 'Type', 'Category', 'Amount', 'Note']];
  for (const t of filter(transactions)) rows.push([t.date, t.type, t.category, t.amount.toFixed(2), t.note]);
  return rows.map((r) => r.map(quote).join(',')).join('\r\n');
}

// Reads a backup made by "Export backup". Throws if the file isn't one.
function parseBackup(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('That file is not a backup from this app.');
  }
  if (!data || !Array.isArray(data.transactions)) throw new Error('That file is not a backup from this app.');
  const transactions = data.transactions.map((t) => validate(t, '9999-12-31'));
  const budgets = {};
  for (const [k, v] of Object.entries(data.budgets || {})) {
    if (EXPENSE_CATEGORIES.includes(k) && Number(v) >= 0) budgets[k] = Number(v);
  }
  return { transactions, budgets };
}

function rupees(n) {
  return '₹' + Number(n).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

function round(n) {
  return Math.round(n * 100) / 100;
}

return { EXPENSE_CATEGORIES, INCOME_CATEGORIES, validate, newId, monthOf, inMonth, totals, byCategory, monthlyTrend, budgetStatus, filter, toCSV, parseBackup, rupees };
})();

if (typeof module !== 'undefined') module.exports = Ledger; // for the Node tests
