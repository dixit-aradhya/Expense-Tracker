# Expense Tracker

A personal money tracker for students: record income and expenses, set a monthly budget for each category,
and see where the money goes with charts. Built with HTML, CSS and JavaScript (with Chart.js). It needs no
server, no installation and no internet: open `index.html` in a browser.

## Run it

Double-click `index.html` (Chrome, Edge or Firefox). That's all.

On the first visit the history is empty: click **Load sample data** to see six months of a hostel student's
spending, or start adding your own.

Optional, for a local web address (e.g. to open it from your phone on the same Wi-Fi):

```
python -m http.server 8000
```

then open http://localhost:8000

## How to use it

1. **Add a transaction**: choose Expense or Income, enter the amount, category, date and an optional note, press **Add**.
2. **Month**: the month picker at the top changes the totals, budgets and charts.
3. **Set budgets**: a monthly limit per category. The bar turns amber at 80% and red when you go over.
4. **History**: filter by type, category or note text; tick **All months** to see everything. **Edit** and
   **Delete** on each row.
5. **Export CSV** opens in Excel. **Export backup** saves everything as a JSON file, and **Restore backup**
   loads it again (on another computer or browser, too).

## Where is the data?

In the browser's `localStorage`, under the key `expense-tracker-v1`. It stays after closing the browser, but it
belongs to that browser on that computer, and clearing browsing data deletes it. Export a backup now and then.

## Run the tests

The calculations in `js/ledger.js` have 9 unit tests. With Node.js 18 or newer installed:

```
node --test tests/ledger.test.js
```

## Files

| File | What it does |
|---|---|
| `index.html` | The page layout |
| `style.css` | Colours, layout, phone layout |
| `js/ledger.js` | Validation and every calculation (totals, categories, trend, budgets, filters, CSV, backup) |
| `js/app.js` | Events, saving to localStorage, drawing the page and charts |
| `js/demo.js` | The sample data |
| `lib/chart.umd.min.js` | Chart.js 4.4.6 (MIT licence), kept locally so the app works offline |
| `tests/ledger.test.js` | Unit tests for ledger.js |

## Make it your own

- Recurring entries (rent on the 1st of every month) added automatically
- A login and cloud sync with Firebase
- Split a bill between friends
- A dark theme
- Turn it into an installable app (PWA) with a manifest and service worker
