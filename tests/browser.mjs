// Drives the real app in an installed browser. Usage: npm run test:browser   (CHANNEL=msedge to use Edge, BASE=https://... for a live site)
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const CHANNEL = process.env.CHANNEL || 'chrome', PORT = CHANNEL === 'chrome' ? 4741 : 4742;
const URL_ = process.env.BASE || `http://127.0.0.1:${PORT}/`, OUT = `test-output/${CHANNEL}`;
mkdirSync(OUT, { recursive: true });
const server = spawn(process.execPath, ['tools/serve.mjs'], { env: { ...process.env, PORT } }); await new Promise(r => server.stdout.once('data', r));
const browser = await chromium.launch({ channel: CHANNEL }), failures = [], started = Date.now();
const expected = /wasm|falling back to ArrayBuffer|damaged|could not be opened|Failed to load resource/;

async function open({ w = 1440, h = 900, hash = '#/', at = '2026-12-30T12:00:00', touch = false, init, context, quiet, few } = {}) {
  const c = context ?? await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, reducedMotion: 'reduce', acceptDownloads: true }); c.setDefaultTimeout(8000);
  const p = await c.newPage(); p.on('pageerror', e => !(quiet && expected.test(e.message)) && failures.push(`page error: ${e.message}`)); p.on('console', m => ['error', 'warning'].includes(m.type()) && !(quiet && expected.test(m.text())) && failures.push(`console: ${m.text()}`));
  await p.clock.setFixedTime(new Date(at)); if (init) await p.addInitScript(init);
  await p.goto(URL_ + hash); if (!quiet) await p.waitForSelector('body.ready'); await p.evaluate(() => document.fonts.ready); if (hash === '#/' && !quiet && !few) await p.click('[data-act=calAll]'); return p;
}
const T = (p, s) => p.locator(s).first().innerText(), H = p => T(p, '#page h1');
const go = async (p, hash) => { await p.evaluate(h => { location.hash = h; }, hash); await p.waitForFunction(h => location.hash === h, hash); };
const cell = (p, car, d) => p.locator(`[data-cell="${car}|${d}"]`), bar = (p, who) => p.locator('.bar', { hasText: who });
const said = async (p, words) => { await p.waitForFunction(w => document.querySelector('#toast:popover-open')?.textContent.includes(w), words); };
const job = async (p, kind, who) => { await p.click(`[data-act=jobs][data-id=${kind}]`); await p.locator('#dialog .item', { hasText: who }).click(); }, details = p => p.locator('#dialog .fold summary').click();
const saved = p => p.waitForTimeout(150);
async function drag(p, car, a, b) { const x = await cell(p, car, a).boundingBox(), y = await p.locator('.day').nth(b).boundingBox(); await p.mouse.move(x.x + 9, x.y + 20); await p.mouse.down(); await p.mouse.move(y.x + 20, x.y + 20, { steps: 8 }); await p.mouse.up(); }

const above = p => p.evaluate(() => document.querySelector('.bar.new').getBoundingClientRect().bottom <= document.querySelector('.pickbar').getBoundingClientRect().top);

const flows = {
  async 'drag to book, price, saved after reload'() {
    const p = await open(); assert.equal(await H(p), '4 cars free today'); await drag(p, 4003, '2026-12-30', 10);
    assert.match(await T(p, '.pickbar'), /Ford Mustang\s*30 Dec to 2 Jan, RM2,480\.00\. Arjun Ong has it next to these days/); assert.ok(await above(p)); await p.screenshot({ path: `${OUT}/drag.png` });
    await p.click('[data-act=calBook]'); await p.click('#dialog .go'); assert.match(await T(p, '#dialog .msg'), /Choose a customer/); assert.equal(await p.evaluate(() => document.activeElement.name), 'customerID');
    await p.selectOption('[name=customerID]', '1001'); assert.match(await T(p, '#sum'), /Loyalty Discount[\s\S]*RM1,860\.00/); await details(p); await p.selectOption('[name=promotionID]', ''); assert.match(await T(p, '#sum'), /RM2,480\.00$|RM2,480\.00[\s\S]*prefers/);
    await p.click('#dialog .go'); await said(p, 'Ford Mustang is booked from 30 Dec to 2 Jan'); assert.equal(await H(p), '3 cars free today'); assert.equal(await bar(p, 'Aina Rahman').count(), 3); await saved(p); await p.reload(); await p.waitForSelector('.bar'); assert.equal(await H(p), '3 cars free today');
  },
  async 'click two days, clear, and the calendar pages and filters'() {
    const p = await open(); await cell(p, 4004, '2027-01-07').click(); await cell(p, 4004, '2027-01-08').click(); assert.match(await T(p, '.pickbar'), /7 Jan to 8 Jan, RM300/); await p.click('[data-act=calClear]'); assert.equal(await p.locator('.pickbar.on').count(), 0);
    await p.click('[data-act=calNext]'); assert.equal(await p.locator('.day.now').count(), 0); await p.click('[data-act=calBack]'); await p.click('[data-act=calBack]'); assert.match(await T(p, '.key'), /Returned/); assert.ok(await p.locator('.bar.returned').count() > 10); await p.click('[data-act=calToday]'); assert.equal(await p.locator('.day.now').count(), 1);
    await p.selectOption('#calBranch', '3003'); assert.equal(await p.locator('.carhead').count(), 2); assert.equal(await H(p), '1 car free today');
  },
  async 'a clash is explained and a free date is offered'() {
    const p = await open(); await cell(p, 4006, '2026-12-30').click(); await p.click('[data-act=calBook]'); await p.fill('[name=dropOffDate]', '2027-01-02'); assert.match(await T(p, '#sum'), /Priya Nair has the Perodua Myvi from 1 Jan to 3 Jan[\s\S]*Free for 4 days from 4 Jan/);
    await p.selectOption('[name=customerID]', '1002'); await p.click('#dialog .go'); assert.match(await T(p, '#dialog .msg'), /Priya Nair/); await p.click('[data-act=useDate]'); assert.equal(await p.inputValue('[name=dropOffDate]'), '2027-01-07'); await p.click('#dialog .go'); await said(p, 'booked from 4 Jan to 7 Jan');
    await p.click('[data-act=calNext]'); await p.click('[data-act=calToday]'); await cell(p, 4004, '2027-01-07').click(); await p.click('[data-act=calBook]'); await p.selectOption('[name=carID]', '4012'); assert.match(await T(p, '#sum'), /in the workshop/); await p.fill('[name=pickUpDate]', ''); assert.match(await T(p, '#sum'), /both dates/);
  },
  async 'new customer while booking, with unusual text'() {
    const p = await open(); await cell(p, 4013, '2026-12-30').click(); await p.click('[data-act=calBook]'); await p.selectOption('[name=customerID]', 'new'); await p.click('#dialog .go'); assert.match(await T(p, '#dialog .msg'), /name/);
    await p.fill('[name=nameCustomer]', '<img src=x onerror=alert(1)>'); await p.fill('[name=phoneNo]', '1'); await p.click('#dialog .go'); assert.match(await T(p, '#dialog .msg'), /phone/); await p.fill('[name=phoneNo]', '555-0199'); await p.click('#dialog .go'); await said(p, 'Honda City is booked for 30 Dec');
    assert.equal(await p.locator('main img').count(), 0); await go(p, '#/customers'); await p.fill('#cText', '<img'); assert.equal(await p.locator('#cList .item').count(), 1); await p.click('#cList .item'); await p.waitForFunction(() => document.querySelector('h1').textContent.startsWith('<img src=x'));
  },
  async 'hand over, return, late charge, feedback, support'() {
    const p = await open(); await job(p, 'going', 'Siti Yusof'); const pay = (await T(p, '#dialog .amount b')); await p.click('#dialog .go'); await said(p, 'handed over'); assert.match(await T(p, '.gist'), /With customer/); await details(p); assert.match(await T(p, '#dialog dl'), new RegExp(pay.replace('.', '\\.'))); await p.click('[data-act=closeDialog]');
    await job(p, 'late', 'Mei Tan'); for (const v of ['', '-1', 'abc', '999999']) { await p.fill('[name=kmDriven]', v); await p.click('#dialog .go'); assert.ok(await T(p, '#dialog .msg')); } await p.fill('[name=kmDriven]', '420'); await p.click('#dialog .go'); await said(p, 'The car is back'); await details(p); assert.match(await T(p, '#dialog dl'), /1 late day[\s\S]*RM200\.00/); assert.match(await T(p, '#dialog dl'), /420 km, about 29 litres/); assert.match(await T(p, '.gist'), /RM1,000/);
    await p.click('[data-mode=feedback]'); await p.click('#dialog .go'); assert.match(await T(p, '#dialog .msg'), /comment/); await p.fill('[name=comment]', 'Sorry for the delay.'); await p.click('#dialog .go'); await said(p, 'Feedback saved'); assert.equal(await p.locator('[data-mode=feedback]').count(), 0);
    await p.click('[data-mode=help]'); await p.fill('[name=words]', 'Left a bag in the car'); await p.click('#dialog .go'); await p.keyboard.press('Escape'); assert.equal(await H(p), '5 cars free today'); await go(p, '#/support'); assert.equal(await H(p), '5 requests to answer'); assert.match(await T(p, '#page'), /Left a bag in the car/);
    await p.locator('#page select').first().selectOption('Resolved'); assert.equal(await H(p), '4 requests to answer'); await p.click('[data-id=said]'); assert.equal(await p.evaluate(() => document.activeElement.dataset.id), 'said'); assert.match(await T(p, '#page'), /Sorry for the delay/); await p.click('[data-id=done]'); assert.equal(await p.locator('.list .item').count(), 2);
  },
  async 'extend, change and cancel'() {
    const p = await open(); await bar(p, 'Aina Rahman').first().click(); await p.click('[data-mode=extend]'); await p.fill('[name=dropOffDate]', '2027-01-05'); await p.click('#dialog .go'); assert.match(await T(p, '#dialog .msg'), /Jason Lim/); await p.fill('[name=dropOffDate]', '2027-01-02'); await p.click('#dialog .go'); await said(p, 'extended'); await details(p); assert.match(await T(p, '#dialog dl'), /Extended by 2 days[\s\S]*RM360/); await p.keyboard.press('Escape');
    await bar(p, 'Lina Chong').last().click(); assert.match(await T(p, '#dialog'), /Pick-up is on 31 Dec/); await p.click('[data-mode=change]'); await p.selectOption('[name=carID]', '4003'); assert.match(await T(p, '#sum'), /Arjun Ong/); await p.fill('[name=pickUpDate]', '2027-01-06'); await p.fill('[name=dropOffDate]', '2027-01-07'); await p.click('#dialog .go'); await said(p, 'Booking changed'); assert.match(await T(p, '.gist'), /Ford Mustang/);
    await p.click('[data-act=cancelRental]'); await p.click('text=Keep it'); await bar(p, 'Lina Chong').last().click(); await p.click('[data-act=cancelRental]'); await p.click('[data-act=cancelNow]'); await said(p, 'cancelled'); await go(p, '#/rentals'); await p.click('[data-id=cancelled]'); assert.equal(await p.locator('#rList .item').count(), 1);
  },
  async 'showroom: dates, booking, add, edit, workshop, remove'() {
    const p = await open({ hash: '#/cars/4009' }); await p.screenshot({ path: `${OUT}/showroom.png` }); await p.click('[data-act=showDate]'); assert.equal(await p.inputValue('[name=from]'), '2026-12-31'); await p.click('.deal .go'); await p.selectOption('[name=customerID]', '1004'); await p.click('#dialog .go'); await said(p, 'Proton X50 is booked from 31 Dec to 2 Jan'); assert.match(await T(p, '.deal'), /Taken/);
    await p.fill('.dates [name=to]', '2026-12-31'); await p.locator('.dates [name=to]').blur(); assert.match(await T(p, '.deal'), /Taken|for 1 day/); await p.click('[data-act=lotOnly][data-id=all]'); assert.equal(await p.locator('.lot li').count(), 14); await p.click('main > .fold summary');
    await p.click('.strip [data-act=carForm]'); await p.keyboard.press('Escape'); await p.click('.strip [data-act=carForm]'); await p.click('#dialog .go'); assert.match(await T(p, '#dialog .msg'), /model/); await p.fill('[name=carModel]', 'Test Car'); await p.fill('[name=dailyRate]', '-5'); await p.click('#dialog .go'); assert.match(await T(p, '#dialog .msg'), /daily price/); await p.fill('[name=dailyRate]', '99.90'); await p.fill('[name=fuelEfficiency]', '7'); await p.click('#dialog .go'); await said(p, 'Car added'); await p.waitForFunction(() => document.querySelector('.name h1')?.textContent === 'Test Car'); await p.click('main > .fold summary'); assert.match(await T(p, 'main > .fold'), /164 g per km/);
    await p.click('main > .fold [data-act=carForm]'); await p.selectOption('[name=status]', 'workshop'); await p.click('#dialog .go'); await said(p, 'Car saved'); assert.match(await T(p, '.deal'), /In the workshop/); await p.click('main > .fold [data-act=carForm]'); await p.click('[data-act=removeCar]'); await p.click('[data-act=removeCarNow]'); await said(p, 'Car removed'); assert.equal(await p.locator('.lot li').count(), 14);
    await go(p, '#/cars/4001'); await p.click('main > .fold summary'); await p.click('main > .fold [data-act=carForm]'); await p.click('[data-act=removeCar]'); assert.match(await T(p, '#dialog .msg'), /record is kept/); await p.selectOption('[name=status]', 'workshop'); await p.click('#dialog .go'); assert.match(await T(p, '#dialog .msg'), /with a customer/); await p.keyboard.press('Escape'); await go(p, '#/cars/999'); assert.match(await H(p), /not found/);
  },
  async 'lists: search, filters, customers'() {
    const p = await open({ hash: '#/rentals' }), n = () => p.locator('main .item').count(); assert.equal(await n(), 7); assert.match(await T(p, '#rList .item'), /Mei Tan[\s\S]*Late/); await p.click('[data-id=returned]'); assert.equal(await p.evaluate(() => document.activeElement.dataset.id), 'returned'); assert.equal(await n(), 8); await p.click('[data-act=moreRentals]'); assert.equal(await n(), 28); await p.fill('#rText', 'mustang'); assert.equal(await n(), 8);
    await p.fill('#rText', "100%'_"); assert.match(await T(p, '#rList'), /No rentals here/); await p.click('[data-act=clearRentals]'); await p.fill('#rText', 'mustang'); await p.click('#rList .item'); assert.ok(await p.locator('#dialog').isVisible()); await p.keyboard.press('Escape');
    await go(p, '#/customers'); assert.equal(await n(), 12); await p.click('[data-act=moreCustomers]'); assert.equal(await n(), 24); await p.click('[data-act=customerForm]'); await p.fill('[name=nameCustomer]', 'Test Person'); await p.fill('[name=phoneNo]', '555-0188'); await p.fill('[name=email]', 'aina.rahman@example.com'); await p.click('#dialog .go'); assert.match(await T(p, '#dialog .msg'), /already uses/); await p.fill('[name=email]', ''); await p.selectOption('#dialog [name=carModel]', 'Mazda 3'); await p.click('#dialog .go'); await said(p, 'Customer added'); await p.waitForFunction(() => document.querySelector('h1').textContent === 'Test Person'); assert.match(await T(p, '.cols'), /Mazda 3/);
    await p.click('[data-act=customerForm]'); await p.click('[data-act=removeCustomer]'); await p.click('[data-act=removeCustomerNow]'); await said(p, 'removed'); await go(p, '#/customers/1001'); await p.click('[data-act=customerForm]'); await p.click('[data-act=removeCustomer]'); assert.match(await T(p, '#dialog .msg'), /record is kept/);
  },
  async 'emissions and promotions'() {
    const p = await open({ hash: '#/emissions' }); const n = async () => Number((await H(p)).replace(/\D+/g, '').slice(0, -1)); const a = await n(); await p.selectOption('#ePeriod', '90'); const b = await n(); assert.ok(b > a && a > 0);
    assert.equal(await p.locator('.emi .item').count(), 5); await p.click('[data-act=allEmissions]'); const rows = await p.locator('.emi .amt').allInnerTexts(); assert.equal(rows.length, 14); assert.ok(Math.abs(rows.reduce((s, r) => s + Number(r.replace(/[^\d]/g, '')), 0) - b) < 10);
    await go(p, '#/promotions'); const f = p.locator('[data-form=promo]', { hasText: 'Summer Sale' }); await f.locator('.switch').click(); await said(p, 'Promotion saved'); assert.ok(await f.locator('[name=active]').isChecked()); await f.locator('[name=discount]').fill('200'); await f.locator('[name=discount]').blur(); assert.match(await T(p, '.promos .msg'), /1 to 90/); await f.locator('[name=discount]').fill('40'); await f.locator('[name=discount]').blur(); await go(p, '#/'); await p.click('[data-act=calAll]'); await cell(p, 4004, '2026-12-30').click(); await p.click('[data-act=calBook]'); assert.match(await T(p, '#sum'), /Summer Sale[\s\S]*RM90\.00/);
  },
  async 'database: every original query, safe copy, errors, slow query, download'() {
    const p = await open({ hash: '#/database' }); const done = () => p.waitForFunction(() => !document.getElementById('runSql').disabled, null, { timeout: 12000 }); assert.equal(await p.locator('.tables > li').count(), 13); await p.click('main > .fold summary'); await p.click('.tables button >> nth=0'); await done(); assert.ok(await p.locator('.result tbody tr').count() > 0); assert.equal(await p.inputValue('#pick'), '');
    for (let i = 0; i < 10; i++) { await p.selectOption('#pick', String(i)); if (i === 5) await p.click('#runSql'); await done(); assert.ok(await p.locator('.result tbody tr').count() > 0, `query ${i}`); } await p.screenshot({ path: `${OUT}/database.png` });
    await p.selectOption('#pick', '10'); await done(); assert.match(await T(p, '#out'), /1 row changed in the copy/); await p.selectOption('#pick', '11'); await done(); assert.match(await T(p, '#out'), /refused this: FOREIGN KEY/);
    const run = async s => { await p.fill('#sql', s); await p.click('#runSql'); await done(); return T(p, '#out'); };
    assert.match(await run('DELETE FROM feedback; SELECT COUNT(*) AS n FROM feedback;'), /14 rows changed[\s\S]*\b0\b/); assert.match(await run('SELECT COUNT(*) AS n FROM feedback'), /\b14\b/); assert.match(await run('SELEC 1'), /syntax error/); assert.match(await run('   '), /Write a query/); assert.match(await run("SELECT '<b>x</b>' AS a, NULL AS b"), /<b>x<\/b>/); assert.match(await run('SELECT * FROM rental, car'), /200 rows shown\. There are more/);
    assert.match(await run("INSERT INTO rental SELECT 9999, 1002, 4001, 2001, '2026-12-30', '2026-12-30', NULL, 1, 0, 'booked', '2026-12-30', NULL, NULL"), /already booked/); assert.match(await run('WITH RECURSIVE x(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM x) SELECT COUNT(*) FROM x'), /Stopped after 5 seconds/);
    const [d] = await Promise.all([p.waitForEvent('download'), p.click('[data-act=downloadDb]')]); assert.equal(d.suggestedFilename(), 'car-rental-2026-12-30.sqlite'); await go(p, '#/customers/1003'); assert.match(await T(p, '.cols'), /priya\.nair@example\.com/);
  },
  async 'keyboard only'() {
    const p = await open({ few: true }); await p.keyboard.press('Tab'); assert.equal(await p.evaluate(() => document.activeElement.className), 'skip'); await p.keyboard.press('Enter'); assert.equal(await p.evaluate(() => document.activeElement.id), 'page');
    await p.click('[data-act=calAll]'); await p.locator('#cal [tabindex="0"]').focus(); assert.equal(await p.locator('#cal [tabindex="0"]').count(), 1); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowDown'); assert.ok(await p.evaluate(() => document.activeElement.closest('#cal') !== null));
    await cell(p, 4003, '2026-12-30').focus(); await p.keyboard.press('Enter'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight'); await p.screenshot({ path: `${OUT}/keyboard.png` }); await p.keyboard.press('Enter'); assert.match(await T(p, '.pickbar'), /30 Dec to 1 Jan/); await p.locator('[data-act=calBook]').focus(); await p.keyboard.press('Enter'); await p.keyboard.press('Escape'); assert.equal(await p.evaluate(() => document.activeElement.dataset.act), 'calBook'); await cell(p, 4003, '2026-12-30').focus(); await p.keyboard.press('Escape'); assert.equal(await p.locator('.pickbar.on').count(), 0);
  },
  async 'more menu, today groups, short calendar'() {
    const p = await open({ few: true }); assert.equal(await p.locator('.carhead').count(), 7); await p.click('[data-act=calAll]'); assert.equal(await p.locator('.carhead').count(), 14); await p.click('[data-act=calAll]'); assert.equal(await p.locator('.carhead').count(), 7);
    await p.click('[data-act=more]'); assert.ok(await p.locator('#extra').isVisible()); await p.keyboard.press('Escape'); assert.ok(await p.locator('#extra').isHidden()); await p.click('[data-act=more]'); await p.click('h1'); assert.ok(await p.locator('#extra').isHidden()); await p.click('[data-act=more]'); await p.click('#extra a >> nth=1'); assert.match(await H(p), /CO2/); assert.equal(await T(p, '[data-act=more]'), 'Emissions');
    await go(p, '#/'); assert.deepEqual(await p.locator('.job').allInnerTexts(), ['1 late', '2 back today', '2 going out today']); await p.click('#add'); assert.equal(await T(p, '#dialogTitle'), 'New booking');
  },
  async 'two tabs, reset, blocked storage, damaged save, new day'() {
    const p = await open(), q = await open({ context: p.context() }); await cell(p, 4004, '2026-12-30').click(); await p.click('[data-act=calBook]'); await p.selectOption('[name=customerID]', '1001'); await p.click('#dialog .go'); await q.waitForFunction(() => document.querySelector('h1').textContent === '3 cars free today'); await q.click('footer [data-act=reset]'); await q.click('[data-act=resetNow]'); await p.waitForFunction(() => document.querySelector('h1').textContent === '4 cars free today');
    await saved(p); await p.evaluate(() => new Promise(ok => { const r = indexedDB.open('car-rental'); r.onsuccess = () => { const t = r.result.transaction('files', 'readwrite'); t.objectStore('files').put({ bytes: new Uint8Array(5000).fill(7), touched: true, day: '2026-12-30' }, 'database'); t.oncomplete = ok; }; })); const d = await open({ context: p.context(), quiet: true }); await said(d, 'could not be opened'); assert.equal(await H(d), '4 cars free today');
    const b = await open({ init: () => { Object.defineProperty(window, 'indexedDB', { get() { throw new Error('blocked'); } }); } }); await b.waitForSelector('#note:not([hidden])'); await cell(b, 4004, '2026-12-30').click(); assert.ok(await b.locator('.pickbar.on').isVisible());
    const n = await open(); await n.clock.setFixedTime(new Date('2026-12-31T08:00:00')); await n.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); assert.match(await T(n, '.day.now'), /31/);
    const f = await open({ quiet: true, init: () => { WebAssembly.instantiate = WebAssembly.instantiateStreaming = () => Promise.reject(new Error('no wasm')); } }); await f.waitForSelector('h1:has-text("did not open")');
  },
  async 'phone: tap two days, book, menu'() {
    const p = await open({ w: 390, h: 844, touch: true }); await cell(p, 4003, '2026-12-30').tap(); await cell(p, 4003, '2027-01-01').tap(); assert.match(await T(p, '.pickbar'), /30 Dec to 1 Jan/); assert.ok(await above(p)); await p.screenshot({ path: `${OUT}/phone-pick.png` }); await p.locator('[data-act=calClear]').tap(); await p.locator('button.cell').last().tap(); assert.ok(await above(p), 'last row'); await p.locator('[data-act=calClear]').tap(); await cell(p, 4003, '2026-12-30').tap(); await cell(p, 4003, '2027-01-01').tap(); await p.locator('[data-act=calBook]').tap(); await p.selectOption('[name=customerID]', '1005'); await p.locator('#dialog .go').tap(); await said(p, 'is booked');
    await p.locator('#menu').tap(); assert.ok(await p.locator('#links').isVisible()); await p.screenshot({ path: `${OUT}/phone-menu.png` }); await p.locator('#links a', { hasText: 'Emissions' }).tap(); assert.match(await H(p), /CO2/); assert.ok(await p.locator('#links').isHidden());
  },
};
const sizes = [[390, 844], [844, 390], [768, 1024], [1280, 720], [1440, 900], [1920, 1080], [320, 640], [1080, 800], [2560, 1440]], pages = { calendar: '#/', cars: '#/cars/4003', rentals: '#/rentals', customer: '#/customers/1001', support: '#/support', emissions: '#/emissions', promotions: '#/promotions', database: '#/database' };
for (const [w, h] of sizes) flows[`fits ${w}x${h}`] = async () => {
  const p = await open({ w, h, few: true });
  for (const [name, hash] of Object.entries(pages)) {
    await go(p, hash); if (name === 'database') { await p.click('#runSql'); await p.waitForSelector('.result'); }
    const bad = await p.evaluate(() => { const out = []; if (document.documentElement.scrollWidth > innerWidth) out.push('sideways scroll'); for (const e of document.querySelectorAll('button,a,h1,h2,h3,p,small,b,td,dd,label>span,summary,.amt,.badge')) { const r = e.getBoundingClientRect(); if (!r.width || e.closest('.scroll,.sr,.bar,.skip,.chips')) continue; if (r.right > innerWidth + 1 || r.left < -1) out.push('off screen: ' + e.textContent.trim().slice(0, 30)); if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') out.push('cut off: ' + e.textContent.trim().slice(0, 30)); } return out; });
    assert.deepEqual(bad, [], name); await p.screenshot({ path: `${OUT}/${w}-${name}.png`, fullPage: true });
  }
  await go(p, '#/'); await p.click('.job.late'); await p.click('#dialog .item'); assert.ok(await p.evaluate(() => { const r = document.getElementById('dialog').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; })); await p.screenshot({ path: `${OUT}/${w}-dialog.png` });
};
let good = 0; const queue = Object.entries(flows), total = queue.length;
await Promise.all([1, 2, 3, 4].map(async () => { while (queue.length) { const [name, fn] = queue.shift(); try { await fn(); good++; console.log(`✔ ${name}`); } catch (e) { console.log(`✖ ${name}`); failures.push(`${name}: ${e.message.split('\n').slice(0, 6).join(' | ')} ${e.stack.match(/browser\.mjs:\d+:\d+/)?.[0] ?? ''}`); } } }));
failures.forEach(f => console.log('PROBLEM', f)); console.log(`${good} of ${total} passed in ${Math.round((Date.now() - started) / 1000)}s`);
await browser.close(); server.kill(); process.exit(failures.length ? 1 : 0);
