(() => {
// The page: reads the form, saves to localStorage, draws the summary, budgets, charts and history.
// Uses the Ledger object from ledger.js (loaded first by index.html).
const {
  EXPENSE_CATEGORIES, INCOME_CATEGORIES, budgetStatus, byCategory, filter, inMonth, monthlyTrend,
  parseBackup, rupees, toCSV, totals, validate,
} = Ledger;

const KEY = 'expense-tracker-v1';
const $ = (sel) => document.querySelector(sel);
const today = () => new Date().toISOString().slice(0, 10);

let state = load();
let editingId = null;
let pieChart = null;
let trendChart = null;

// ---- Storage ------------------------------------------------------------------

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && Array.isArray(saved.transactions)) return { transactions: saved.transactions, budgets: saved.budgets || {} };
  } catch { /* first run, or storage blocked */ }
  return { transactions: [], budgets: {} };
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    toast('Could not save: your browser is blocking storage.', true);
  }
}

// ---- Form ---------------------------------------------------------------------

function fillCategories() {
  const type = $('#type').value;
  const list = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  $('#category').innerHTML = list.map((c) => `<option>${c}</option>`).join('');
}

function resetForm() {
  editingId = null;
  $('#entry').reset();
  $('#date').value = today();
  $('#date').max = today();
  fillCategories();
  $('#save').textContent = 'Add';
  $('#cancel').hidden = true;
}

$('#type').addEventListener('change', fillCategories);
$('#cancel').addEventListener('click', resetForm);

$('#entry').addEventListener('submit', (event) => {
  event.preventDefault();
  try {
    const t = validate({
      id: editingId, type: $('#type').value, amount: $('#amount').value,
      category: $('#category').value, date: $('#date').value, note: $('#note').value,
    }, today());
    if (editingId) state.transactions = state.transactions.map((x) => (x.id === editingId ? t : x));
    else state.transactions.push(t);
    save();
    toast(editingId ? 'Updated.' : `${t.type === 'income' ? 'Income' : 'Expense'} of ${rupees(t.amount)} added.`);
    resetForm();
    render();
  } catch (err) {
    toast(err.message, true);
  }
});

// ---- Budgets ------------------------------------------------------------------

function renderBudgetForm() {
  $('#budget-fields').innerHTML = EXPENSE_CATEGORIES.map((c) => `
    <label>${c}<input type="number" min="0" step="100" data-cat="${c}" value="${state.budgets[c] || ''}" placeholder="No limit"></label>`).join('');
}

$('#budget-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const budgets = {};
  for (const input of document.querySelectorAll('#budget-fields input')) {
    const v = Number(input.value);
    if (v > 0) budgets[input.dataset.cat] = v;
  }
  state.budgets = budgets;
  save();
  $('#budget-dialog').close();
  toast('Budgets saved.');
  render();
});
$('#edit-budgets').addEventListener('click', () => { renderBudgetForm(); $('#budget-dialog').showModal(); });
$('#close-budgets').addEventListener('click', () => $('#budget-dialog').close());

// ---- Drawing ------------------------------------------------------------------

function render() {
  const month = $('#month').value;
  const thisMonth = inMonth(state.transactions, month);
  const t = totals(thisMonth);
  $('#income').textContent = rupees(t.income);
  $('#expense').textContent = rupees(t.expense);
  $('#balance').textContent = rupees(t.balance);
  $('#balance').className = t.balance < 0 ? 'neg' : '';

  // Budgets
  const status = budgetStatus(state.transactions, state.budgets, month);
  $('#budgets').innerHTML = status.length ? status.map((b) => `
    <div class="budget ${b.status}">
      <div class="row"><strong>${b.category}</strong><span>${rupees(b.spent)} of ${rupees(b.limit)}</span></div>
      <div class="bar"><span style="width:${Math.min(b.percent, 100)}%"></span></div>
      <small>${b.status === 'over' ? `Over by ${rupees(-b.left)}` : `${rupees(b.left)} left · ${b.percent}% used`}</small>
    </div>`).join('') : '<p class="muted">No budgets yet. Set a monthly limit for any category.</p>';

  drawCharts(thisMonth, month);

  // History
  const rows = filter(state.transactions, {
    month: $('#show-all').checked ? '' : month, type: $('#f-type').value,
    category: $('#f-category').value, text: $('#f-text').value,
  });
  $('#history').innerHTML = rows.length ? rows.map((x) => `
    <tr>
      <td>${x.date.split('-').reverse().join('-')}</td>
      <td><span class="chip ${x.type}">${x.category}</span></td>
      <td>${escapeHtml(x.note)}</td>
      <td class="amt ${x.type}">${x.type === 'income' ? '+' : '−'}${rupees(x.amount)}</td>
      <td class="actions"><button data-edit="${x.id}">Edit</button><button data-del="${x.id}">Delete</button></td>
    </tr>`).join('') : (state.transactions.length ? '<tr><td colspan="5" class="muted">Nothing matches these filters.</td></tr>'
      : '<tr><td colspan="5" class="muted">Nothing here yet. Add your first entry, or <button id="demo">Load sample data</button></td></tr>');
  const demo = $('#demo');
  if (demo) demo.addEventListener('click', () => { state = demoData(today()); save(); render(); toast('Sample data loaded.'); });
}

function drawCharts(thisMonth, month) {
  if (typeof Chart === 'undefined') return;
  const cats = byCategory(thisMonth);
  const colors = ['#1d4ed8', '#f59e0b', '#10b981', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899', '#84cc16', '#64748b'];
  if (pieChart) pieChart.destroy();
  pieChart = new Chart($('#pie'), {
    type: 'doughnut',
    data: { labels: Object.keys(cats), datasets: [{ data: Object.values(cats), backgroundColor: colors, borderWidth: 2 }] },
    options: { animation: false, plugins: { legend: { position: 'right' }, title: { display: true, text: 'Where the money went' } } },
  });
  const trend = monthlyTrend(state.transactions, month, 6);
  const label = (m) => new Date(m + '-01T00:00').toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
  if (trendChart) trendChart.destroy();
  trendChart = new Chart($('#trend'), {
    type: 'bar',
    data: {
      labels: trend.map((r) => label(r.month)),
      datasets: [
        { label: 'Income', data: trend.map((r) => r.income), backgroundColor: '#10b981' },
        { label: 'Expense', data: trend.map((r) => r.expense), backgroundColor: '#ef4444' },
      ],
    },
    options: { animation: false, plugins: { title: { display: true, text: 'Last 6 months' } }, scales: { y: { beginAtZero: true } } },
  });
}

$('#history').addEventListener('click', (event) => {
  const editId = event.target.dataset.edit;
  const delId = event.target.dataset.del;
  if (editId) {
    const x = state.transactions.find((t) => t.id === editId);
    editingId = x.id;
    $('#type').value = x.type;
    fillCategories();
    $('#amount').value = x.amount;
    $('#category').value = x.category;
    $('#date').value = x.date;
    $('#note').value = x.note;
    $('#save').textContent = 'Save changes';
    $('#cancel').hidden = false;
    $('#amount').focus();
  } else if (delId && confirm('Delete this entry?')) {
    state.transactions = state.transactions.filter((t) => t.id !== delId);
    save();
    render();
  }
});

for (const id of ['#month', '#f-type', '#f-category', '#f-text', '#show-all']) {
  $(id).addEventListener('input', render);
}

// ---- Export and import --------------------------------------------------------

function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

$('#export-csv').addEventListener('click', () => download(`expenses-${today()}.csv`, '﻿' + toCSV(state.transactions), 'text/csv'));
$('#export-json').addEventListener('click', () => download(`expense-backup-${today()}.json`, JSON.stringify(state, null, 1), 'application/json'));
$('#import-json').addEventListener('change', async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const data = parseBackup(await file.text());
    if (confirm(`Replace your data with ${data.transactions.length} entries from the backup?`)) {
      state = data;
      save();
      render();
      toast('Backup restored.');
    }
  } catch (err) {
    toast(err.message, true);
  }
  event.target.value = '';
});

// ---- Helpers ------------------------------------------------------------------

function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

let toastTimer;
function toast(message, error = false) {
  const box = $('#toast');
  box.textContent = message;
  box.className = error ? 'show err' : 'show';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (box.className = ''), 3000);
}

// ---- Start --------------------------------------------------------------------

$('#month').value = today().slice(0, 7);
$('#f-category').innerHTML = '<option value="">All categories</option>'
  + [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES].map((c) => `<option>${c}</option>`).join('');
resetForm();
render();
})();
