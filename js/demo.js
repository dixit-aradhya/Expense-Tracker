// Sample data for a hostel student's last six months, used by the "Load sample data" button.
function demoData(today) {
  const items = [];
  const end = new Date(today + 'T00:00');
  let n = 0;
  const add = (type, amount, category, d, note) => {
    if (d > end) return;
    items.push({ id: 'demo' + n++, type, amount, category, date: d.toISOString().slice(0, 10), note });
  };
  for (let back = 5; back >= 0; back--) {
    const y = end.getFullYear();
    const m = end.getMonth() - back;
    const day = (dd) => new Date(Date.UTC(y, m, dd));
    add('income', 9000, 'Pocket money', day(1), 'From home');
    if (back % 2 === 0) add('income', 1500 + back * 200, 'Freelance', day(18), 'Poster design work');
    add('expense', 3500, 'Rent', day(2), 'PG rent share');
    add('expense', 650 + back * 40, 'Bills', day(5), 'Mobile recharge and Wi-Fi');
    for (let k = 0; k < 9; k++) add('expense', 90 + ((k * 37 + back * 11) % 160), 'Food', day(3 + k * 3), k % 2 ? 'Canteen' : 'Tea and snacks');
    add('expense', 420 + back * 25, 'Travel', day(8), 'Bus pass');
    add('expense', 300 + (back % 3) * 150, 'Entertainment', day(14), 'Movie');
    add('expense', 250 + back * 60, 'Education', day(10), 'Books and printouts');
    if (back % 2) add('expense', 899, 'Shopping', day(21), 'T-shirt');
    if (back === 1) add('expense', 350, 'Health', day(12), 'Medicines');
  }
  return { transactions: items, budgets: { Food: 1600, Rent: 3500, Travel: 600, Entertainment: 500, Shopping: 1000 } };
}
