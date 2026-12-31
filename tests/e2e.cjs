// Drives the built web app the way a person would. Run `npm run build:web` first.
const { chromium } = require('playwright');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const root = path.join(__dirname, '..', 'dist');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm', '.ttf': 'font/ttf', '.ico': 'image/x-icon', '.png': 'image/png', '.json': 'application/json' };
if (!fs.existsSync(path.join(root, 'index.html'))) { console.error('Build first: npm run build:web'); process.exit(1); }
const server = http.createServer((q, r) => {
  let f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(root, 'index.html');
  r.setHeader('content-type', types[path.extname(f)] ?? 'application/octet-stream');
  fs.createReadStream(f).pipe(r);
});

const problems = [];
let failed = 0;
(async () => {
  await new Promise((ok) => server.listen(0, ok));
  const url = `http://localhost:${server.address().port}`;
  const browser = await chromium.launch();
  const open = async (opts = {}) => {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-PH', timezoneId: 'Asia/Manila', acceptDownloads: true, ...opts });
    const p = await c.newPage();
    p.setDefaultTimeout(8000);
    p.on('requestfailed', (r) => process.env.WHY && console.log('request failed', r.url(), r.failure()?.errorText));
    p.on('pageerror', (e) => problems.push(String(e)));
    p.on('console', (m) => { if (m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED/.test(m.text())) problems.push(m.text()); });
    return p;
  };
  // ONLY and SKIP take part of a name, to run some of the tests. Those up to 'the tab bar, theme' share one page and need each other.
  const { ONLY, SKIP } = process.env;
  const test = async (name, fn) => {
    if ((ONLY && !new RegExp(ONLY).test(name)) || (SKIP && new RegExp(SKIP).test(name))) return;
    try { await fn(); console.log(`ok    ${name}`); } catch (e) { failed += 1; console.log(`FAIL  ${name}\n      ${String(e.message).split('\n').slice(0, 6).join('\n      ')}`); if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/fail-${failed}.png` }); }
  };
  const page = await open();
  const btn = (n, exact = true) => page.getByRole('button', { name: n, exact }).filter({ visible: true }).last();
  const chip = (n) => page.getByRole('radio', { name: n, exact: true }).filter({ visible: true }).last();
  const see = (t, exact = false) => page.getByText(t, { exact }).filter({ visible: true }).last().waitFor();
  const gone = async (t) => { await page.waitForTimeout(300); assert.equal(await page.getByText(t).filter({ visible: true }).count(), 0, `"${t}" should not be visible`); };
  const box = (l) => page.getByLabel(l, { exact: true }).filter({ visible: true }).last();
  const keys = async (s) => { for (const k of s) await page.getByTestId(`key-${k}`).last().click(); };
  const go = async (to) => { await page.goto(url + to); };
  const pick = async (id, option) => { await page.getByTestId(id).filter({ visible: true }).last().click(); await page.getByRole('radio', { name: option }).filter({ visible: true }).last().click(); };
  const balance = async (name) => (await page.getByTestId('account-card').filter({ hasText: name }).last().innerText()).match(/₱[\d,.]+/)[0];

  await test('onboarding checks input, then creates accounts and a budget', async () => {
    await go('/');
    await btn('Get started').click();
    await box('What should we call you?').fill('Sam');
    await btn('Continue').click();
    await chip('Bank account').click();
    await box('Cash balance (₱)').fill('1000');
    await box('Bank account balance (₱)').fill('20000.50');
    await btn('Continue').click();
    await box('Monthly spending limit (₱)').fill('abc');
    await btn('Finish without a budget').click();
    await see('Sam');
  });
  await test('a new profile shows helpful empty states', async () => {
    await see('Log your first expense');
    await go('/budgets'); await see('No budgets yet');
    await go('/goals'); await see('No goals yet');
    await go('/reports'); await see('Nothing to report yet');
    await go('/forecast'); await see('Nothing to forecast yet');
  });
  await test('the speech bubble sits beside the face, with its pointer attached', async () => {
    await go('/'); await see('Log your first expense'); await page.waitForTimeout(1500);
    const at = (l) => l.filter({ visible: true }).last().boundingBox();
    const words = await at(page.getByRole('button', { name: /^Log your first expense/ }));
    const tip = await at(page.getByTestId('pointer'));
    const bird = await at(page.getByRole('button', { name: 'Dress up the mascot' }));
    const mid = tip.y + tip.height / 2;
    assert.ok(tip.x + tip.width >= words.x && tip.x < words.x, 'the pointer touches the bubble');
    assert.ok(mid > words.y + 20 && mid < words.y + words.height - 20, 'the pointer is clear of the rounded corners');
    assert.ok(words.y + words.height / 2 < bird.y + bird.height * 0.62, 'the bubble is level with the face');
  });
  await test('the bubble keeps clear of the mascot, whose feet fade into the card', async () => {
    const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }); const p = await c.newPage();
    await p.goto(url); await p.getByText('Explore with sample').click(); await p.getByText('Last 7 days', { exact: true }).waitFor();
    await p.getByRole('tab', { name: 'Accounts' }).click(); await p.getByText('Net worth', { exact: true }).waitFor(); await p.waitForTimeout(600);
    const at = (l) => l.filter({ visible: true }).last().boundingBox();
    const bird = await at(p.getByRole('button', { name: 'Dress up the mascot' })), tip = await at(p.getByTestId('pointer')), fade = await at(p.getByTestId('fade-bottom'));
    assert.ok(tip.x >= bird.x + bird.width + 8, 'a gap between the mascot and the bubble');
    assert.ok(fade.y + fade.height >= bird.y + bird.height && fade.x <= bird.x && fade.height >= 40, 'the fade covers the cut');
    await c.close();
  });
  await test('the mascot only blinks, and keeps still when the device asks for less motion', async () => {
    const watch = async (reducedMotion) => {
      const p = await open({ reducedMotion });
      await p.goto(url); await p.getByText('Get started').waitFor(); await p.waitForTimeout(1000);
      const seen = await p.evaluate(() => new Promise((done) => {
        const lids = document.querySelector('[data-testid=blink]'), places = new Set(), eyes = new Set(), end = Date.now() + 5000;
        const look = () => { const b = lids.getBoundingClientRect(); places.add([b.x, b.y, b.width, b.height].join()); eyes.add(getComputedStyle(lids).opacity); if (Date.now() < end) requestAnimationFrame(look); else done([places.size, [...eyes].sort().join()]); };
        look();
      }));
      await p.context().close();
      return seen;
    };
    assert.deepEqual(await Promise.all([watch('no-preference'), watch('reduce')]), [[1, '0,1'], [1, '0']]);
  });
  await test('an entry needs an amount', async () => {
    await go('/entry');
    await page.getByTestId('save-entry').click();
    await see(/enter an amount/i);
  });
  await test('an expense from the keypad does the sum and moves the balance', async () => {
    await keys('120+45.5');
    await see('₱165.50');
    await chip('Food').click();
    await box('Note').fill('Lunch');
    await pick('account', /^Cash/);
    await page.getByTestId('save-entry').click();
    await see('₱165.50 spent');
    await go('/accounts');
    await see('₱834.50');
  });
  await test('editing an entry corrects the balance', async () => {
    await go('/activity');
    await page.getByTestId('tx-row').first().click();
    await see('Edit entry');
    await page.getByTestId('key-back').last().click();
    await keys('9');
    await page.getByTestId('save-entry').click();
    await see('Saved');
    await go('/accounts');
    assert.notEqual(await balance('Cash'), '₱834.50');
  });
  await test('deleting asks first, and undo brings the entry back', async () => {
    const before = await balance('Cash');
    await go('/activity');
    await page.getByTestId('tx-row').first().click();
    await btn('Delete entry').click();
    await see('Delete this entry?');
    await btn('Delete entry').click();
    await see('Entry deleted');
    await gone('Lunch');
    await btn('Undo').click();
    await see('Lunch');
    await go('/accounts');
    await see(before);
  });
  await test('income and transfers', async () => {
    await go('/entry?type=income');
    await keys('30000');
    await chip('Salary').click();
    await pick('account', /^Bank account/);
    await page.getByTestId('save-entry').click(); await see('received');
    await go('/accounts'); await see('₱50,000.50');
    await go('/entry?type=transfer');
    await keys('5000');
    await pick('account', /^Bank account/);
    await page.getByTestId('save-entry').click();
    await see('Choose where it goes');
    await pick('to-account', /^Cash/);
    await page.getByTestId('save-entry').click(); await see('moved');
    await go('/accounts'); await see('₱45,000.50');
    await go('/reports'); await see('₱30,000'); // the transfer is not income
  });
  await test('accounts sit in one grid that can be dragged, listed and reordered from the menu', async () => {
    await go('/accounts'); await see('Net worth');
    const names = async () => { await page.waitForTimeout(700); const c = await page.getByTestId('account-card').filter({ visible: true }).all(); const l = await Promise.all(c.map(async (x) => ({ b: await x.boundingBox(), n: (await x.getAttribute('aria-label')).split(',')[0] }))); return l.sort((a, b) => a.b.y - b.b.y || a.b.x - b.b.x).map((x) => x.n); };
    // Waits for the cards to stop moving. A wrong final order still fails.
    const inOrder = async (want) => { let got; for (let i = 0; i < 8; i++) { got = await names(); if (got.join() === want.join()) return; } assert.deepEqual(got, want); };
    await inOrder(['Cash', 'Bank account']);
    await gone('Bank accounts');
    const a = await page.getByTestId('account-card').first().boundingBox();
    await page.mouse.move(a.x + 60, a.y + 90); await page.mouse.down(); await page.waitForTimeout(700);
    await page.mouse.move(a.x + 120, a.y + 95, { steps: 4 }); await page.mouse.move(a.x + 260, a.y + 95, { steps: 8 }); await page.mouse.up();
    await inOrder(['Bank account', 'Cash']);
    assert.match(page.url(), /accounts$/); // letting go must not open the card
    await page.reload(); await see('Net worth');
    await inOrder(['Bank account', 'Cash']);
    await btn('Options for Cash').click(); await btn('Move earlier', false).click();
    await inOrder(['Cash', 'Bank account']);
    await page.getByRole('radio', { name: 'List view' }).click();
    await page.waitForTimeout(700);
    assert.ok((await page.getByTestId('account-card').first().boundingBox()).width > 300);
    await page.getByRole('radio', { name: 'Grid view' }).click();
    await btn('Options for Cash').click(); await btn('Archive', false).click();
    await see('balance to zero');
    await page.getByTestId('account-card').first().click({ position: { x: 40, y: 100 } });
    await see('Net balance');
    await gone('Previous account');
    await btn('Next account').click(); await see('Maintaining balance');
    await btn('Statistics').click(); await see('Money in'); await btn('Close').last().click();
    await btn('Maintaining balance. Edit').click(); await box('Maintaining balance (₱)').fill('100'); await btn('Save changes').click();
    await see('₱100.00');
    const nums = async () => page.evaluate(() => document.body.innerText);
    assert.match(await nums(), /Spendable/i);
    const pick = page.waitForEvent('filechooser');
    await btn('QR code').click(); await btn('Choose a picture').click();
    await (await pick).setFiles(path.join(__dirname, '../assets/favicon.png'));
    await page.getByLabel('QR code for Bank account').waitFor();
    await btn('Remove picture').click(); await see('Choose a picture'); await btn('Close').last().click();
    await btn('Delete account').click(); await see('Delete Bank account?'); await btn('Cancel').click();
  });
  await test('quick entry reads several lines and saves them together', async () => {
    await go('/quick');
    await page.getByRole('textbox').last().fill('coffee 120\nnonsense\ngroceries 1,450 yesterday');
    await see('nonsense');
    assert.equal(await page.getByTestId('quick-save').last().getAttribute('aria-disabled'), 'true');
    await page.getByRole('textbox').last().fill('coffee 120\ngroceries 1,450 yesterday');
    await btn('Save 2 entries').click(); await see('Saved 2 entries');
    // On the first of a month, yesterday is in the month before.
    await go('/activity'); await see(/coffee/i); await box('Search').fill('groceries'); await see(/groceries/i);
  });
  await test('a budget warns when it is over', async () => {
    await go('/budget-edit');
    await page.getByTestId('save-budget').click();
    await see(/enter an amount/i);
    await page.getByTestId('limit').last().fill('100');
    await page.getByTestId('save-budget').click(); await see('Budget created');
    await go('/budgets'); await see('Over by');
    await page.getByTestId('budget-card').first().click();
    await page.getByTestId('limit').last().fill('10000');
    await page.getByTestId('save-budget').click(); await see('Budget saved');
    await go('/budgets'); await see('left this month'); await gone('Over by');
  });
  await test('planned items can be paid once, undone and skipped', async () => {
    await go('/planned-edit');
    await box('Name').fill('Internet');
    await page.getByTestId('amount').last().fill('1699');
    await page.getByTestId('save-rule').click(); await see('Planned item added');
    await go('/planned');
    await btn('Mark as paid').click();
    await see('Internet added');
    await gone('Needs your attention');
    await btn('Undo').click();
    await see('Needs your attention');
    await btn('Skip').click();
    await gone('Needs your attention');
    await go('/activity'); await gone('Internet');
  });
  await test('goals and debts keep their own totals', async () => {
    await go('/goals');
    await btn('Create a goal').click();
    await box('What are you saving for?').fill('Trip');
    await box('Target (₱)').fill('10000');
    await btn('Create goal').click();
    await btn('Add or take out').click();
    await box('Amount (₱)').fill('2500');
    await btn('Add to goal').click();
    await see('25%');
    await go('/debts');
    await btn('Add what I owe').click();
    await box('Who?').fill('Alex');
    await box('Full amount (₱)').fill('500');
    await btn('Add debt').click();
    await btn('Record a payment').click();
    await page.getByTestId('debt-amount').last().fill('900');
    await btn('Record payment').click();
    await see(/more than/i);
    await page.getByTestId('debt-amount').last().fill('200');
    await btn('Record payment').click();
    await see('₱300');
  });
  let backup;
  await test('data survives a reload, a backup, an erase and a restore', async () => {
    await go('/accounts');
    const before = await balance('Bank account');
    await page.reload(); await see(before);
    await go('/settings');
    const down = page.waitForEvent('download');
    await btn('Save a full backup', false).click();
    backup = await (await down).path();
    const csvDown = page.waitForEvent('download');
    await btn('Export all entries', false).click();
    const csv = fs.readFileSync(await (await csvDown).path(), 'utf8');
    assert.match(csv, /Lunch/); assert.match(csv, /30000\.00/);
    await btn('Erase everything').click();
    await box('Type ERASE to confirm').fill('erase');
    await btn('Erase everything').click();
    await see('Get started');
    const chooser = page.waitForEvent('filechooser');
    await btn('Restore a backup').click();
    await (await chooser).setFiles(backup);
    await see('Sam');
    await go('/accounts'); await see(before);
  });
  await test('a damaged backup is refused and changes nothing', async () => {
    const bad = path.join(require('node:os').tmpdir(), `chirp-bad-${process.pid}.json`);
    fs.writeFileSync(bad, '{"app":"chirp","tables":{}}');
    await go('/settings');
    const chooser = page.waitForEvent('filechooser');
    await btn('Restore from a file', false).click();
    await (await chooser).setFiles(bad);
    await see(/backup/i);
    fs.unlinkSync(bad);
    await gone('Replace what is here?');
    await go('/accounts'); await see('Bank account');
  });
  await test('entries can be added with no connection', async () => {
    await go('/'); await see('Sam');
    await page.waitForFunction(async () => (await (await caches.open('chirp-files-v1')).keys()).length > 5);
    await page.context().setOffline(true);
    await page.reload(); await see('Sam');
    await page.getByTestId('add-entry').last().click();
    await keys('77');
    await page.getByTestId('save-entry').click();
    await see('₱77 spent');
    await page.context().setOffline(false);
    await go('/activity'); await see('−₱77');
  });
  await test('the mascot wears accessories and changes its background, and keeps them', async () => {
    await go('/'); await see('Sam');
    await btn('Dress up the mascot').click(); await see('Rice fields');
    for (const n of ['Beach', 'Salakot', 'Sunglasses']) { await chip(n).click(); await page.waitForFunction((x) => [...document.querySelectorAll('[role=radio]')].some((e) => e.getAttribute('aria-label') === x && e.getAttribute('aria-checked') === 'true'), n); }
    assert.equal(await page.getByText('Around the neck').count(), 0);
    await page.reload(); await see('Rice fields');
    for (const n of ['Beach', 'Salakot', 'Sunglasses']) assert.equal(await chip(n).getAttribute('aria-checked'), 'true', n);
    await btn('Back to the original look').click();
    await page.waitForFunction(() => [...document.querySelectorAll('[role=radio]')].some((e) => e.getAttribute('aria-label') === 'Rice fields' && e.getAttribute('aria-checked') === 'true'));
    assert.equal(await btn('Back to the original look').count(), 0);
  });
  await test('the tab bar, theme and hidden amounts work', async () => {
    await page.context().setOffline(false);
    await go('/'); await see('Sam');
    for (const [tab, text] of [['Accounts', 'Net worth'], ['Plan', 'Forecast'], ['Activity', 'Calendar'], ['Home', 'Sam']]) { await page.getByRole('tab', { name: tab }).last().click(); await see(text); }
    await btn('Hide amounts').click(); await see('••••'); await btn('Show amounts').click();
    await go('/settings');
    await page.getByText('Dark', { exact: true }).last().click();
    const light = () => page.waitForFunction(() => { const e = [...document.querySelectorAll('[role=heading]')].find((x) => x.textContent === 'Look and feel'); return e && /rgb\(2\d\d/.test(getComputedStyle(e).color); });
    await light();
    await page.reload();
    await light(); // light text means the dark theme was remembered
  });
  await test('tapping the words beside a switch flips it, once', async () => {
    await go('/planned-edit'); const it = page.getByRole('switch', { name: 'Add it automatically' }).last(); const words = page.getByText('Add it automatically', { exact: true }).last();
    assert.equal(await it.isChecked(), false); await words.click(); await page.waitForTimeout(200); assert.equal(await it.isChecked(), true);
    await it.click(); await page.waitForTimeout(200); assert.equal(await it.isChecked(), false);
  });
  await test('the mascot says something new on each visit, and wallets are shaded rectangles', async () => {
    const p = await open();
    await p.goto(url); await p.getByText('Explore with sample').click(); await p.getByText('Last 7 days', { exact: true }).waitFor();
    const words = async () => { await p.waitForTimeout(700); return (await p.getByTestId('bubble').filter({ visible: true }).last().innerText()).trim(); };
    const heard = [await words()];
    const tab = (n) => p.getByRole('tab', { name: n }).filter({ visible: true }).last().click();
    for (let i = 0; i < 4; i++) { await tab('Accounts'); await p.getByText('Net worth', { exact: true }).waitFor(); await tab('Home'); heard.push(await words()); }
    await p.reload(); await p.getByText('Last 7 days', { exact: true }).waitFor(); heard.push(await words());
    // Any pose may come up next, so all of them must be saved for a visit with no connection.
    await p.waitForFunction(async () => (await (await caches.open('chirp-files-v1')).keys()).filter((r) => r.url.includes('/mascot/')).length === 11);
    assert.equal(new Set(heard).size, heard.length, heard.join(' / '));
    await tab('Accounts'); await p.getByText('Net worth', { exact: true }).waitFor();
    await p.getByTestId('account-fill').nth(4).waitFor();
    const fills = await p.getByTestId('account-fill').evaluateAll((all) => all.map((e) => { const s = getComputedStyle(e); const r = e.getBoundingClientRect(); return { stops: new Set([...e.querySelectorAll('stop')].map((x) => x.getAttribute('stop-color'))).size, shape: r.width / r.height }; }));
    assert.ok(fills.length >= 5);
    for (const f of fills) assert.ok(f.stops === 2 && f.shape > 1.3 && f.shape < 1.45, JSON.stringify(f));
    await p.context().close();
  });
  await test('the forecast adds up planned items, and an account can be any type', async () => {
    const p = await open();
    await p.goto(url); await p.getByText('Explore with sample').click(); await p.getByText('Last 7 days', { exact: true }).waitFor();
    await p.goto(url + '/accounts'); await p.getByLabel('Forecast cash flow').click();
    const text = async () => (await p.locator('body').innerText()).replace(/\s+/g, ' ');
    const money = (s) => Number(s.replace(/[^\d.]/g, ''));
    for (const n of ['7 days', '30 days', '90 days']) {
      await p.getByRole('radio', { name: n }).click(); await p.waitForTimeout(300);
      const s = await text(), m = s.match(/By \w+ \d+, you’ll be (ahead|behind) by [+−-]?(₱[\d,.]+)/);
      const inn = money(s.match(/Coming in (₱[\d,.]+)/)[1]), out = money(s.match(/Going out (₱[\d,.]+)/)[1]);
      assert.equal(money(m[2]).toFixed(2), Math.abs(inn - out).toFixed(2), n); assert.equal(m[1], inn > out ? 'ahead' : 'behind');
      assert.match(s, /Money is tightest (today|on \w+ \d+), when you/);
    }
    await p.getByText('BPI · Planned').first().waitFor();
    const c = await p.getByTestId('flow-chart').boundingBox(); await p.mouse.move(c.x + 60, c.y + 60); await p.getByTestId('flow-reading').waitFor();
    await p.getByRole('radio', { name: 'Custom' }).click(); await p.getByLabel(/^Forecast until/).first().waitFor();
    // Paying an item today moves it from planned to logged, and changes no total.
    const before = (await text()).match(/Going out (₱[\d,.]+)/)[1];
    await p.goto(url + '/planned'); await p.getByRole('button', { name: 'Mark as paid' }).first().click(); await p.getByText('Internet added to activity').waitFor();
    await p.goto(url + '/forecast'); await p.getByText('BPI · Logged').waitFor(); await p.getByRole('radio', { name: 'Custom' }).click(); await p.waitForTimeout(300);
    assert.equal((await text()).match(/Going out (₱[\d,.]+)/)[1], before);
    for (const [kind, name] of [['Asset', 'House'], ['Stocks', 'Shares'], ['Crypto', 'Coins']]) {
      await p.goto(url + '/account-edit'); await p.getByTestId('account-type').click(); await p.getByRole('radio', { name: kind, exact: true }).click();
      await p.getByLabel('Name', { exact: true }).fill(name); await p.getByTestId('account-preview').getByText(name, { exact: true }).waitFor();
      await p.getByRole('button', { name: 'Add account' }).last().click(); await p.getByText('Account added').waitFor();
      await p.goto(url + '/accounts'); await p.getByTestId('account-card').filter({ hasText: name }).getByText(`${kind} • PHP`).waitFor();
    }
    await p.context().close();
  });
  await test('every entry has its own card and menu, and no scroll bar shows', async () => {
    const p = await open({ viewport: { width: 1440, height: 900 } });
    await p.goto(url); await p.getByText('Explore with sample').click(); await p.getByText('Last 7 days', { exact: true }).waitFor();
    const bars = () => p.evaluate(() => [...document.querySelectorAll('*')].filter((e) => e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)).map((e) => getComputedStyle(e).scrollbarWidth));
    for (const at of ['/accounts', '/activity']) {
      await p.goto(url + at); const rows = p.getByTestId('tx-row').filter({ visible: true }); await rows.nth(2).waitFor(); await p.waitForTimeout(500);
      const b = await Promise.all([0, 1, 2].map((i) => rows.nth(i).boundingBox()));
      for (const i of [1, 2]) assert.ok(b[i].y - b[i - 1].y - b[i - 1].height > 20, 'a gap with the time in it');
      const all = await bars(); assert.ok(all.length && all.every((x) => x === 'none'), all.join());
    }
    await p.goto(url + '/accounts'); const first = p.getByTestId('tx-row').filter({ visible: true }).first(); await first.waitFor(); const was = await first.innerText();
    await first.locator('xpath=following-sibling::*[1]').click(); await p.getByText('Delete', { exact: true }).click(); await p.getByText('Entry deleted').waitFor();
    await p.getByText('Undo').click(); await p.waitForFunction((x) => [...document.querySelectorAll('[data-testid=tx-row]')].find((e) => e.offsetParent)?.innerText === x, was);
    await p.context().close();
  });
  await test('activity scrolls from anywhere on a wide screen and keeps its filters in view', async () => {
    const p = await open({ viewport: { width: 1440, height: 800 } });
    await p.goto(url); await p.getByText('Explore with sample').click(); await p.getByText('Last 7 days', { exact: true }).waitFor();
    await p.goto(url + '/activity'); await p.getByTestId('tx-row').filter({ visible: true }).first().waitFor();
    // This month can be nearly empty on its first days.
    await p.getByLabel('Previous month').filter({ visible: true }).first().click(); await p.getByTestId('tx-row').filter({ visible: true }).nth(20).waitFor(); await p.waitForTimeout(500);
    const page = p.getByTestId('page-scroll').filter({ visible: true }).last(); const top = () => page.evaluate((e) => e.scrollTop);
    for (const x of [600, 200, 20, 1420, 1200]) { await page.evaluate((e) => { e.scrollTop = 1000; }); await p.mouse.move(x, 500); await p.mouse.wheel(0, 300); await p.waitForTimeout(250); assert.equal(await top(), 1300, 'pointer at ' + x); }
    for (const height of [1100, 800, 500]) {
      await p.setViewportSize({ width: 1440, height }); await page.evaluate((e) => { e.scrollTop = 2000; }); await p.waitForTimeout(300);
      const b = await p.getByTestId('activity-side').boundingBox();
      assert.ok(b.height < height - 80 ? Math.abs(b.y - 40) < 2 : Math.abs(b.y + b.height - (height - 40)) < 2, `the filters stay in view at ${height}: ${JSON.stringify(b)}`);
    }
    await p.context().close();
  });
  await test('Chirp opens and saves in a second tab, even when the first one is frozen in the background', async () => {
    const a = await open(); const ready = (p) => p.getByText('Last 7 days', { exact: true }).waitFor();
    const add = async (p, note) => { await p.goto(url + '/quick'); await p.getByRole('textbox').filter({ visible: true }).first().fill(note + ' 45'); await p.getByText(/^Save/).filter({ visible: true }).last().click(); await p.getByText(/^Saved 1 entry/).waitFor(); };
    await a.goto(url); await a.getByText('Explore with sample').click(); await ready(a);
    const b = await a.context().newPage(); b.setDefaultTimeout(8000); await b.goto(url); await ready(b);
    await add(b, 'Pancit'); await add(a, 'Halo halo'); await add(b, 'Turon');
    await a.goto(url + '/activity'); for (const n of ['Pancit', 'Halo halo', 'Turon']) await a.getByText(n, { exact: true }).first().waitFor();
    await a.context().close();
    // With no way to ask the first tab, it must have let go by itself when it went to the background.
    const c = await open(); await c.context().addInitScript(() => { delete globalThis.BroadcastChannel; });
    await c.goto(url); await c.getByText('Explore with sample').click(); await ready(c); await c.waitForTimeout(500);
    await c.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    const d = await c.context().newPage(); d.setDefaultTimeout(8000); await d.goto(url); await ready(d);
    await c.context().close();
  });
  await test('the history folds days, filters, selects, and brings back what was deleted', async () => {
    for (const width of [1440, 393]) {
      const p = await open({ viewport: { width, height: 900 } }); const wide = width > 1000;
      const rows = p.getByTestId('tx-row').filter({ visible: true }), btn = (name) => p.getByLabel(name, { exact: true }).filter({ visible: true }).last();
      await p.goto(url); await p.getByText('Explore with sample').click(); await p.getByText('Last 7 days', { exact: true }).waitFor();
      await p.goto(url + '/activity'); await rows.first().waitFor();
      const now = await rows.count();
      await p.getByLabel(/^Today, .* hide entries$/).click(); await p.getByLabel(/^Today, .* show entries$/).click(); await p.waitForTimeout(300); assert.equal(await rows.count(), now);
      // A whole month has income in it, whatever today's date is.
      await btn('Previous month').click(); await rows.nth(20).waitFor(); await p.waitForTimeout(400); const all = await rows.count();
      await btn('Select items').click(); await rows.nth(0).click(); await rows.nth(1).click(); await p.getByText('2 selected').waitFor();
      await btn('Delete selected').click(); await p.getByText('2 entries deleted').waitFor(); await p.waitForTimeout(400); assert.equal(await rows.count(), all - 2);
      await btn('Recently deleted').click(); await p.getByText('Restore', { exact: true }).first().click(); await p.getByText('Entry restored').waitFor();
      await btn('Close').click(); await p.waitForTimeout(500); assert.equal(await rows.count(), all - 1);
      if (!wide) await btn('Filters').click();
      await p.getByRole('radio', { name: 'Income', exact: true }).filter({ visible: true }).click(); await p.getByText(/^\d+ incomes?$/).waitFor();
      if (!wide) await p.getByText('Show results').click();
      await p.waitForTimeout(400); assert.ok((await rows.count()) < 6);
      await btn('Clear filters').click(); await p.waitForTimeout(400); assert.equal(await rows.count(), all - 1);
      await btn('Calendar').click(); await btn('Previous month').click(); await p.locator('[aria-modal=true]').getByText('15', { exact: true }).click();
      await p.waitForTimeout(500); assert.equal(await p.getByLabel(/hide entries$/).filter({ visible: true }).count() <= 1, true);
      await p.context().close();
    }
  });
  await test('Plan gives each part its own card, and each one opens', async () => {
    const p = await open();
    await p.goto(url); await p.getByText('Explore with sample').click(); await p.getByText('Last 7 days', { exact: true }).waitFor();
    for (const [name, to, words] of [[/^Category budgets\. 6 budgets/, '/budgets', 'Budgets'], [/^Personal goals\. 2 goals/, '/goals', 'Goals'], [/^Debt\. 1 debt/, '/debts', 'Tita Rosa'], [/^Money owed to you\. 1 debt/, '/debts', 'Marco'], [/^Planned payments\. 5 planned/, '/planned', 'Planned'], ['Forecast', '/forecast', 'Forecasted cash flow'], ['Categories', '/categories', 'Categories'], ['Reports', '/reports', 'Reports'], ['Settings', '/settings', 'Settings']]) {
      await p.goto(url + '/plan'); await p.getByRole('button', { name, exact: true }).filter({ visible: true }).last().click();
      await p.waitForURL((u) => u.pathname === to); await p.getByText(words, { exact: true }).filter({ visible: true }).last().waitFor();
    }
    await p.context().close();
  });
  await test('any color can be picked from the wheel, the bar or a code', async () => {
    const p = await open({ hasTouch: true });
    await p.goto(url); await p.getByText('Explore with sample').click(); await p.getByText('Last 7 days', { exact: true }).waitFor();
    const fill = async (n) => { await p.goto(url + '/accounts'); const c = p.getByTestId('account-card').filter({ has: p.getByText(n, { exact: true }) }); await c.waitFor(); return c.evaluate((e) => getComputedStyle(e.parentElement.querySelector('[data-testid=account-fill]')).backgroundColor); };
    const save = async (n) => { await p.getByRole('button', { name: n }).last().click(); await p.getByText(/^Account (added|saved)$/).waitFor(); };
    const code = () => p.getByLabel('Color code', { exact: true });
    assert.equal(await fill('Cash'), 'rgb(8, 131, 58)', 'cash is green');
    await p.goto(url + '/account-edit'); await p.getByLabel('Name', { exact: true }).fill('Travel');
    const wheel = p.getByTestId('color-wheel'); await wheel.scrollIntoViewIfNeeded();
    const w = await wheel.boundingBox();
    // To the right edge is full red. Dragging on, past the edge, to straight down turns it to 90 degrees.
    await p.mouse.move(w.x + w.width / 2, w.y + w.height / 2); await p.mouse.down(); await p.mouse.move(w.x + w.width + 20, w.y + w.height / 2, { steps: 4 });
    assert.match(await code().inputValue(), /^#(..)0000$/);
    await p.mouse.move(w.x + w.width / 2, w.y + w.height + 20, { steps: 4 }); await p.mouse.up();
    const down = await code().inputValue(); assert.match(down, /^#....00$/);
    const b = await p.getByTestId('color-light').boundingBox(); await p.mouse.click(b.x + b.width - 2, b.y + b.height / 2);
    assert.equal(await code().inputValue(), '#80FF00');
    await save('Add account'); assert.equal(await fill('Travel'), 'rgb(128, 255, 0)');
    // A bank keeps its own color until another is picked, and can have it back.
    await p.goto(url + '/account-edit'); await p.getByLabel('Name', { exact: true }).fill('PNB'); await save('Add account'); assert.equal(await fill('PNB'), 'rgb(114, 118, 124)');
    const edit = async () => { await p.getByLabel('Options for PNB', { exact: true }).click(); await p.getByText('Edit account', { exact: true }).filter({ visible: true }).click(); await p.getByLabel(/^Color, #/).waitFor(); };
    await edit(); await p.getByLabel(/^Color, #/).click(); await code().fill('#8a3fd1'); await save('Save changes'); assert.equal(await fill('PNB'), 'rgb(138, 63, 209)');
    await edit(); await p.getByText('Use PNB’s color').click(); await save('Save changes'); assert.equal(await fill('PNB'), 'rgb(114, 118, 124)');
    await p.context().close();
  });
  await test('a wallet takes the color and logo of its bank, which can be chosen or turned off', async () => {
    const p = await open();
    await p.goto(url); await p.getByText('Explore with sample').click(); await p.getByText('Last 7 days', { exact: true }).waitFor();
    const add = async (fill) => { await p.goto(url + '/account-edit'); await p.getByLabel('Name', { exact: true }).waitFor(); await fill(); await p.getByRole('button', { name: 'Add account' }).last().click(); await p.getByText('Account added').waitFor(); };
    const picker = () => p.getByLabel(/^Bank or e-wallet: /);
    // GCash is already in the sample.
    await add(async () => {
      await picker().click(); await p.getByPlaceholder('Search banks').fill('metro'); await p.getByRole('radio', { name: 'Metrobank' }).click();
      assert.equal(await p.getByLabel('Name', { exact: true }).inputValue(), 'Metrobank 2'); await p.getByLabel('Name', { exact: true }).fill('Payroll');
    });
    // A second wallet with the same company, from the button on the page, then a typed name that is taken.
    await p.goto(url + '/accounts'); await p.getByLabel('Add account', { exact: true }).click();
    await picker().click(); await p.getByRole('radio', { name: 'GCash', exact: true }).click();
    const field = p.getByLabel('Name', { exact: true });
    assert.equal(await field.inputValue(), 'GCash 2');
    const save = p.getByRole('button', { name: 'Add account' }).last();
    await field.fill('Payroll'); await save.click(); await p.getByText('Not saved. You already have an account with this name.').waitFor();
    await field.fill('GCash family'); await save.click(); await p.getByText('Account added').waitFor();
    await p.goto(url + '/accounts');
    const card = (n) => p.getByTestId('account-card').filter({ has: p.getByText(n, { exact: true }) });
    const fill = (n) => card(n).evaluate((e) => getComputedStyle(e.parentElement.querySelector('[data-testid=account-fill]')).backgroundColor);
    await card('Payroll').waitFor();
    assert.equal(await fill('GCash'), 'rgb(10, 107, 224)'); assert.equal(await fill('Payroll'), 'rgb(90, 74, 174)');
    assert.equal(await card('GCash').getByTestId('brand-logo').locator('img').evaluate((i) => i.naturalWidth), 132);
    await card('GCash').getByText('E-wallet • PHP').waitFor();
    assert.equal(await card('Cash').getByTestId('brand-logo').count(), 0);
    await p.getByLabel('Options for GCash', { exact: true }).click(); await p.getByText('Edit account', { exact: true }).filter({ visible: true }).click();
    await picker().click(); await p.getByRole('radio', { name: 'None' }).click(); await p.getByText('Save changes').click(); await p.getByText('Account saved').waitFor();
    await p.goto(url + '/accounts'); await card('GCash').waitFor();
    assert.equal(await card('GCash').getByTestId('brand-logo').count(), 0);
    await p.context().close();
  });
  await test('a wide window gets a sidebar, columns and shortcut keys', async () => {
    const p = await open({ viewport: { width: 1440, height: 900 } });
    await p.goto(url); assert.equal(await p.getByTestId('sidebar').count(), 0, 'no sidebar before setup');
    await p.getByText('Explore with sample').click(); await p.getByText('Recent entries').waitFor();
    const side = p.getByTestId('sidebar');
    const on = async (n) => { await p.waitForFunction((x) => document.querySelector('[data-testid=sidebar] [role=tab][aria-selected=true]')?.getAttribute('aria-label') === x, n); };
    const at = async (path) => { await p.waitForFunction((x) => location.pathname === x, path); };
    assert.equal(await p.getByTestId('add-entry').count(), 0, 'the bottom bar is gone');
    await on('Home');
    await side.getByRole('tab', { name: 'Accounts' }).click(); await at('/accounts'); await on('Accounts');
    await p.getByTestId('balance-insight').waitFor();
    const days = p.getByTestId('daily-balance').getByRole('radio');
    assert.equal(await days.count(), 7);
    await p.waitForTimeout(1200);
    assert.match(await days.last().getAttribute('aria-label'), new RegExp((await p.getByTestId('net-worth').filter({ visible: true }).innerText()).match(/₱[\d,.]+/)[0].replace(/\./g, '\\.')), 'today matches net worth');
    // Nothing may lie over the buttons above the scene.
    for (const n of ['Add account', 'Hide amounts']) assert.ok(await p.getByLabel(n, { exact: true }).filter({ visible: true }).last().evaluate((e) => { const r = e.getBoundingClientRect(); return [0.15, 0.5, 0.85].every((y) => e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height * y))); }), n + ' is covered');
    await days.first().click(); await p.waitForFunction(() => document.querySelector('[data-testid=daily-balance] [role=radio]').getAttribute('aria-checked') === 'true');
    await p.keyboard.press('e'); await at('/plan'); await on('Plan');
    await p.getByText('Category budgets').filter({ visible: true }).last().click(); await at('/budgets'); await on('Plan');
    await side.getByRole('tab', { name: 'Home' }).click(); await at('/'); await on('Home');
    await p.keyboard.press('p'); await at('/settings');
    await p.keyboard.press('r'); await at('/activity'); await on('Activity');
    // Letters typed into a search box or a form stay there.
    await p.getByRole('textbox').filter({ visible: true }).first().fill(''); await p.keyboard.type('quiet'); await at('/activity');
    await p.locator(':focus').blur();
    await p.keyboard.press('u'); await at('/entry'); await p.getByRole('radio', { name: 'Income', checked: true }).filter({ visible: true }).waitFor();
    await p.getByTestId('key-5').last().click(); await p.keyboard.press('q'); await p.waitForTimeout(300); await at('/entry');
    await side.getByRole('button', { name: 'Transfer' }).click(); await p.getByRole('radio', { name: 'Transfer', checked: true }).filter({ visible: true }).waitFor();
    await side.getByRole('tab', { name: 'Home' }).click(); await at('/');
    await p.keyboard.press('o'); await p.getByRole('button', { name: 'Show amounts' }).waitFor();
    await p.setViewportSize({ width: 390, height: 844 }); await p.getByTestId('add-entry').waitFor(); assert.equal(await side.count(), 0);
    await p.context().close();
  });
  await test('changing tabs in the dark theme never flashes a light page', async () => {
    const p = await open({ colorScheme: 'dark' });
    await p.goto(url); await p.getByText('Explore with sample data').click(); await p.getByText('Last 7 days').waitFor();
    // Every full size layer, because the page itself is still see-through while it fades in.
    const light = await p.evaluate(async () => {
      const found = new Set();
      for (const name of ['Accounts', 'Plan', 'Activity', 'Home']) {
        [...document.querySelectorAll('[role=tab]')].find((e) => e.textContent.includes(name)).click();
        for (let i = 0; i < 20; i++) {
          await new Promise(requestAnimationFrame);
          for (const e of document.querySelectorAll('div')) if (e.clientWidth >= innerWidth && e.clientHeight >= innerHeight && /^rgb\(2\d\d, 2/.test(getComputedStyle(e).backgroundColor)) found.add(name + ' ' + getComputedStyle(e).backgroundColor);
        }
      }
      return [...found];
    });
    assert.deepEqual(light, []);
    await p.context().close();
  });
  const paths = ['/', '/accounts', '/plan', '/activity', '/entry', '/quick', '/budgets', '/budget-edit', '/planned', '/planned-edit', '/goals', '/debts', '/reports', '/forecast', '/categories', '/settings', '/account-edit', '/mascot'];
  // Each size gets its own browser profile, so they can run side by side.
  await Promise.all([[390, 844], [320, 568], [820, 1180]].map(([w, h]) => test(`Accounts has the same parts, in the same order, at ${w} by ${h}`, async () => {
    const p = await open({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
    await p.goto(url); await p.getByText('Explore with sample').click(); await p.getByText('Last 7 days', { exact: true }).waitFor();
    await p.goto(url + '/accounts'); await p.getByText('Recent income').waitFor(); await p.waitForTimeout(500);
    const at = async (l) => { const b = await l.filter({ visible: true }).last().boundingBox(); assert.ok(b); return b; };
    const add = await at(p.getByLabel('Add account', { exact: true })), title = await at(p.getByRole('heading', { name: 'Accounts' })), net = await at(p.getByTestId('net-worth'));
    const say = await at(p.getByTestId('balance-insight')), days = await at(p.getByTestId('daily-balance')), cards = await at(p.getByRole('radio', { name: 'Grid view' })), income = await at(p.getByRole('heading', { name: 'Recent income' }));
    const tops = [add, title, net, days, cards, income].map((b) => b.y);
    assert.deepEqual(tops, [...tops].sort((x, y) => x - y));
    assert.ok(say.x + say.width < days.x && say.y > days.y && say.y + say.height <= days.y + days.height, 'the insight is beside the daily balance');
    await p.getByLabel('Hide amounts', { exact: true }).filter({ visible: true }).last().click(); await p.getByTestId('net-worth').getByText('••••').waitFor(); await p.getByLabel('Show amounts', { exact: true }).filter({ visible: true }).last().click();
    await p.getByRole('button', { name: 'View all: Recent income' }).click(); await p.getByText('All time').waitFor();
    await p.getByText('Showing Income').waitFor();
    await p.context().close();
  })));
  await test('the site can be added to a home screen, and an iPhone saves files through the share sheet', async () => {
    const p = await open({ isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 Version/26.0 Mobile/15E148 Safari/604.1' });
    await p.addInitScript(() => { navigator.canShare = () => true; navigator.share = async ({ files }) => { window.shared = [files[0].name, (await files[0].text()).length]; }; });
    await p.goto(url); await p.getByText('Explore with sample').click(); await p.getByText('Last 7 days', { exact: true }).waitFor();
    const icons = await p.evaluate(async () => {
      const m = await (await fetch(document.querySelector('link[rel=manifest]').href)).json();
      const size = async (src) => { const i = new Image(); i.src = src; await i.decode(); return i.naturalWidth; };
      return { full: m.display, ios: await size(document.querySelector('link[rel=apple-touch-icon]').href), all: await Promise.all(m.icons.map(async (i) => `${await size(i.src)}x${await size(i.src)}` === i.sizes)) };
    });
    assert.deepEqual(icons, { full: 'standalone', ios: 180, all: [true, true, true] });
    await p.goto(url + '/settings'); await p.getByText('Save a full backup').click();
    await p.waitForFunction(() => window.shared);
    const [name, size] = await p.evaluate(() => window.shared);
    assert.match(name, /\.json$/); assert.ok(size > 1000);
    await p.context().close();
  });
  // Heights are what is left between the bars of a phone's browser.
  await Promise.all([[393, 681], [390, 664], [375, 553], [320, 568]].map(([w, h]) => test(`the welcome page fits without scrolling at ${w} by ${h}`, async () => {
    const p = await open({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
    await p.goto(url); await p.getByText('Restore a backup').waitFor(); await p.waitForTimeout(400);
    const over = await p.evaluate(() => { const s = [...document.querySelectorAll('div')].find((e) => /auto|scroll/.test(getComputedStyle(e).overflowY) && e.innerText.includes('No sign-up')); return s.scrollHeight - s.clientHeight; });
    assert.equal(over, 0);
    await p.context().close();
  })));
  await test('text fields on a phone are large enough that the browser does not zoom in', async () => {
    const p = await open({ isMobile: true, hasTouch: true });
    await p.goto(url); await p.getByText('Explore with sample').click(); await p.getByText('Last 7 days', { exact: true }).waitFor();
    for (const to of ['/activity', '/quick', '/entry', '/account-edit', '/budget-edit', '/planned-edit']) {
      await p.goto(url + to); await p.locator('input:visible, textarea:visible').first().waitFor();
      const sizes = await p.locator('input:visible:not([type=checkbox]), textarea:visible').evaluateAll((all) => all.map((e) => parseFloat(getComputedStyle(e).fontSize)));
      assert.ok(sizes.length && Math.min(...sizes) >= 16, `${to}: ${sizes}`);
    }
    await p.context().close();
  });
  await Promise.all([[320, 568], [390, 844], [820, 1180], [1280, 800]].map(([w, h]) => test(`no screen overflows sideways at ${w} by ${h}`, async () => {
    const p = await open({ viewport: { width: w, height: h } });
    await p.goto(url);
    await p.getByText('Explore with sample data').click();
    await p.getByText('Last 7 days').waitFor();
    for (const to of paths) {
      await p.goto(url + to); await p.waitForTimeout(900);
      const wide = await p.evaluate(() => [...document.querySelectorAll('[role=button],[role=radio],[role=tab],input')].filter((e) => { const r = e.getBoundingClientRect(); if (!r.width || r.right <= innerWidth + 1) return false; for (let n = e.parentElement; n; n = n.parentElement) if (/auto|scroll/.test(getComputedStyle(n).overflowX) && n.scrollWidth > n.clientWidth) return false; return true; }).map((e) => e.getAttribute('aria-label') || e.textContent));
      assert.deepEqual(wide, [], to);
    }
    await p.context().close();
  })));
  await test('no errors were logged by the app', async () => assert.deepEqual(problems, []));
  await browser.close(); server.close();
  console.log(failed ? `\n${failed} failed` : '\nAll passed');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
