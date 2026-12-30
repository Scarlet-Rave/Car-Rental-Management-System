// Opens the database, shows the right page and saves every change.
import { $, esc, toast, dialog, closeDialog, showProblem, listen, ask, actions, icon } from './ui.js';
import { app } from './state.js';
import { open } from './db.js';
import { build } from './sample.js';
import { today } from './dates.js';
import * as store from './store.js';
import { calendarPage } from './calendar.js';
import { showroomPage } from './showroom.js';
import { rentalsPage } from './rentals.js';
import { customersPage } from './customers.js';
import { supportPage, emissionsPage, promotionsPage } from './more.js';
import { databasePage } from './database.js';

const PAGES = { '': ['Calendar', calendarPage], cars: ['Cars', showroomPage], rentals: ['Rentals', rentalsPage], customers: ['Customers', customersPage], support: ['Support', supportPage], emissions: ['Emissions', emissionsPage], promotions: ['Promotions', promotionsPage], database: ['Database', databasePage] };
let SQL = null, last = null;
const route = () => { const [, page = '', id = ''] = location.hash.split('/'); return PAGES[page] ? [page, id] : ['', '']; };

app.render = () => {
  const [page, id] = route(), key = `${page}/${id}`, moved = last !== null && last !== key;
  document.body.dataset.page = page || 'calendar';
  const link = ([p, [name]]) => `<a href="#/${p}"${p === page ? ' aria-current="page"' : ''}>${name}</a>`, all = Object.entries(PAGES), extra = all.findIndex(([p]) => p === page) > 3;
  $('links').innerHTML = `${all.slice(0, 4).map(link).join('')}<div class="extra"><button data-act="more" aria-expanded="false" aria-controls="extra"${extra ? ' class="here"' : ''}>${extra ? PAGES[page][0] : 'More'}${icon('down')}</button><div id="extra">${all.slice(4).map(link).join('')}</div></div>`;
  PAGES[page][1](id);
  document.title = `${$('page').querySelector('h1')?.textContent ?? PAGES[page][0]} | Car Rental`;
  $('note').hidden = !store.isBlocked(); $('note').textContent = 'Your browser is blocking storage, so changes will be lost when you close this page.';
  if (moved) { scrollTo(0, 0); const h = $('page').querySelector('h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
  last = key;
};
const saveNow = () => store.save({ bytes: app.db.bytes(), touched: app.touched, day: app.today }).then(ok => { if (!ok) $('note').hidden = false; });
app.commit = (fn, words) => { app.db.tx(fn); app.touched = true; saveNow(); app.render(); if (words) toast(words); };

function problem(error, form) {
  if (error.name !== 'Error' && !(error.constructor.name === 'Problem')) { console.error(error); error = new Error('Something went wrong. Nothing was changed.'); }
  const box = form?.isConnected ? form : $('dialog').open ? $('dialogBody').querySelector('form') : null;
  if (box?.querySelector('.msg')) showProblem(box, error); else toast(error.message);
}
const startSample = () => { app.db?.close(); app.db = build(open(SQL), app.today); app.touched = false; };
async function useSaved() {
  const saved = await store.load(); if (!saved) return false;
  try {
    const db = open(SQL, saved.bytes); if (db.value('PRAGMA user_version') !== 1 || db.value('PRAGMA quick_check') !== 'ok') throw new Error('old');
    if (!saved.touched && saved.day !== app.today) { db.close(); return false; } // an unused sample is made again for today
    app.db?.close(); app.db = db; app.touched = saved.touched; return true;
  } catch (e) { console.warn('The saved database could not be opened.', e); return 'damaged'; }
}
actions.reset = () => ask('Reset the sample data?', 'All your changes will be removed and the sample will start again from today.', 'Reset sample data', 'resetNow');
actions.resetNow = () => { closeDialog(); startSample(); saveNow(); app.render(); toast('The sample data is back.'); };
actions.about = () => dialog('About this project', `<p>Improved version, built in 2026. The original, an Undergraduate group project completed in July 2024, was a database without an interface.</p>
  <p>It had 13 tables, a small set of sample records and 10 example queries. All of them are still here, on the <a href="#/database" data-act="closeDialog">Database page</a>.</p>
  <h3>New in this version</h3><ul><li>Screens for the whole rental desk, from booking to return.</li><li>The same car can’t be booked twice on the same dates.</li><li>Prices, discounts and late days are worked out for you.</li><li>Customers with rentals can’t be deleted by accident.</li><li>Fuel use and CO2 have clear units.</li></ul>
  <h3>Please note</h3><p>All customers, staff, prices and rentals are invented. No real payment is taken. Your changes are saved only in this browser.</p>`);
actions.menu = el => { const on = el.getAttribute('aria-expanded') !== 'true'; el.setAttribute('aria-expanded', String(on)); $('links').classList.toggle('open', on); };
actions.more = el => el.setAttribute('aria-expanded', String(el.getAttribute('aria-expanded') !== 'true'));
const fewer = () => document.querySelector('[data-act=more]')?.setAttribute('aria-expanded', 'false');
addEventListener('click', e => { if (!e.target.closest('.extra')) fewer(); });
const shut = () => { fewer(); $('menu').setAttribute('aria-expanded', 'false'); $('links').classList.remove('open'); };

addEventListener('hashchange', () => { shut(); closeDialog(); app.render(); });
addEventListener('keydown', e => { const m = document.querySelector('[data-act=more][aria-expanded=true]'); if (e.key === 'Escape' && m) { fewer(); m.focus(); return; } if (e.key === 'Escape' && $('links').classList.contains('open')) { shut(); $('menu').focus(); } });
// A page left open overnight moves on to the new day.
document.addEventListener('visibilitychange', () => { if (!document.hidden && app.db && today() !== app.today && !$('dialog').open) { app.today = today(); if (!app.touched) { startSample(); saveNow(); } app.render(); } });

async function start() {
  $('menu').innerHTML = icon('menu'); $('add').innerHTML = `${icon('plus')}<span>New booking</span>`; app.today = today();
  try {
    SQL = await globalThis.initSqlJs({ locateFile: f => `vendor/${f}` });
    const saved = await useSaved(); if (saved !== true) { startSample(); saveNow(); }
    listen(problem); app.render(); document.body.classList.add('ready');
    if (saved === 'damaged') toast('The saved data could not be opened, so the sample was started again.');
    store.onOtherTab(async () => { if ($('dialog').open) { stale = true; return; } if (await useSaved() === true) app.render(); });
  } catch (e) { console.error(e); $('page').innerHTML = `<div class="head"><h1>The database did not open</h1></div><p>Check your connection, then <a href="">try again</a>. If you opened the file directly, run <code>npm start</code> first.</p><p class="quiet">${esc(e.message)}</p>`; }
}
let stale = false; $('dialog').addEventListener('close', async () => { if (stale) { stale = false; if (await useSaved() === true) app.render(); } });
start();
