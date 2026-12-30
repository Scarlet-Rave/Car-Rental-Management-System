// The main page: every car in a row, every day in a column.
import { $, esc, rm, icon, options, dialog, actions, changes } from './ui.js';
import { app, q, CAR, branches } from './state.js';
import * as D from './dates.js';
import * as R from './rules.js';
import { drawCar } from './cars.js';
import { bookingDialog, rentalRow } from './rental.js';

const S = { start: null, branch: '', pick: null, cols: 0, focus: null, all: false };
let list = [], every = [], taken = [], drag = null, made = null;

const FEW = 7;
function measure() {
  const st = getComputedStyle($('page')), w = $('page').clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight) - (innerWidth >= 600 ? 48 : 24), first = w >= 1000 ? 220 : w >= 600 ? 180 : 104;
  return { first, cols: Math.max(4, Math.min(14, Math.floor((w - first) / (w >= 1000 ? 88 : w >= 600 ? 62 : 44)))) };
}
const startDay = () => S.start ?? app.today;
const lateBooking = r => r.status === 'booked' && r.pickUpDate < app.today;

// What needs doing today, in up to three short groups.
const GROUPS = [['late', 'late'], ['back', 'back today'], ['going', 'going out today']];
const todayJobs = () => q(`SELECT r.*, c.nameCustomer, car.carModel, car.color, car.bodyType FROM rental r JOIN customer c USING (customerID) JOIN car USING (carID)
  WHERE ((r.status = 'booked' AND r.pickUpDate <= ?1) OR (r.status = 'out' AND r.dropOffDate <= ?1)) AND (?2 = '' OR car.locationID = ?2)
  ORDER BY CASE WHEN r.status = 'out' THEN r.dropOffDate ELSE r.pickUpDate END, r.rentalID`, [app.today, S.branch]).map(r => ({ ...r, group: r.status === 'out' ? (r.dropOffDate < app.today ? 'late' : 'back') : lateBooking(r) ? 'late' : 'going' }));
function jobs() {
  const rows = todayJobs(), some = GROUPS.map(([k, t]) => [k, t, rows.filter(r => r.group === k).length]).filter(x => x[2]);
  return some.length ? `<ul class="jobs">${some.map(([k, t, n]) => `<li><button class="job ${k}" data-act="jobs" data-id="${k}"><b>${n}</b> ${t}</button></li>`).join('')}</ul>` : '<p class="soft">Nothing to pick up or return today.</p>';
}
actions.jobs = el => {
  const rows = todayJobs().filter(r => r.group === el.dataset.id), title = { late: 'Late', back: 'Coming back today', going: 'Going out today' }[el.dataset.id];
  dialog(title, `<ul class="list">${rows.map(r => rentalRow(r, r.nameCustomer, r.group === 'late' ? `${r.carModel}, ${r.status === 'out' ? `due back ${D.short(r.dropOffDate)}` : `not picked up on ${D.short(r.pickUpDate)}`}` : r.carModel)).join('')}</ul>`);
};

export function calendarPage() {
  const { first, cols } = measure(); S.cols = cols;
  if (S.branch && !branches().some(b => String(b[0]) === String(S.branch))) S.branch = '';
  const from = startDay(), days = Array.from({ length: cols }, (_, i) => D.add(from, i)), to = days.at(-1), { today } = app;
  every = q(`${CAR} WHERE ?1 = '' OR car.locationID = ?1 ORDER BY car.locationID, car.carID`, [S.branch]); list = S.all ? every : every.slice(0, FEW);
  taken = R.blocks(app.db, today);
  if (S.pick && !list.some(c => c.carID === S.pick.car)) S.pick = null;
  const free = new Set(R.freeCars(app.db, today, today, today)), n = every.filter(c => free.has(c.carID)).length;
  const past = q(`SELECT r.*, c.nameCustomer, r.returnedDate AS until FROM rental r JOIN customer c USING (customerID) WHERE r.status = 'returned' AND r.pickUpDate <= ? AND r.returnedDate >= ?`, [to, from]);
  const all = [...past, ...taken.filter(r => r.pickUpDate <= to && r.until >= from)];
  const col = d => D.diff(from, d) + 2;

  let g = `<div class="corner" style="grid-area:1/1"></div>${days.map((d, i) => `<div class="day${d === today ? ' now' : ''}" style="grid-area:1/${i + 2}">${D.dayName(d)}<b>${Number(d.slice(8))}</b></div>`).join('')}`;
  list.forEach((c, r) => {
    const row = r + 2, mine = all.filter(b => b.carID === c.carID).sort((a, b) => (a.pickUpDate < b.pickUpDate ? -1 : 1)), shop = c.status === 'workshop', blocks = taken.filter(b => b.carID === c.carID);
    g += `<a class="carhead" href="#/cars/${c.carID}" style="grid-area:${row}/1">${drawCar(c)}<b>${esc(c.carModel)}</b></a>`;
    days.forEach((d, i) => {
      const we = [0, 6].includes(D.weekday(d)) ? ' we' : '', can = !shop && d >= today && !R.clash(blocks, d, d);
      g += can ? `<button class="cell${we}" tabindex="-1" data-cell="${c.carID}|${d}" data-r="${r}" data-c="${i}" data-c2="${i}" style="grid-area:${row}/${i + 2}" aria-label="${esc(c.carModel)}, ${D.full(d)}, free"></button>` : `<div class="cell${we}" style="grid-area:${row}/${i + 2}"></div>`;
    });
    if (shop) { const a = Math.max(0, D.diff(from, today)); if (a < cols) g += `<div class="bar shop" style="grid-area:${row}/${a + 2}/auto/${cols + 2}">In the workshop</div>`; }
    mine.forEach((b, i) => {
      // A car returned today can go out again today, so the old bar gives way to the new one.
      let end = b.until; const next = mine[i + 1]; if (next && next.pickUpDate <= end) end = D.add(next.pickUpDate, -1);
      if (end < b.pickUpDate || end < from) return;
      const c1 = Math.max(0, D.diff(from, b.pickUpDate)), c2 = Math.min(cols - 1, D.diff(from, end)), late = (b.status === 'out' && b.dropOffDate < today) || lateBooking(b), words = late ? 'late' : { returned: 'returned', out: 'with the customer', booked: 'booked' }[b.status];
      g += `<button class="bar ${late ? 'late' : b.status}${made === b.rentalID ? ' made' : ''}" tabindex="-1" data-act="rental" data-id="${b.rentalID}" data-r="${r}" data-c="${c1}" data-c2="${c2}" style="grid-area:${row}/${c1 + 2}/auto/${c2 + 3}" title="${esc(b.nameCustomer)}, ${D.span(b.pickUpDate, b.until)}" aria-label="${esc(b.nameCustomer)}, ${esc(c.carModel)}, ${D.span(b.pickUpDate, b.until)}, ${words}"><span>${late && b.status === 'out' && c2 - c1 > 1 ? 'Late: ' : ''}${esc(b.nameCustomer)}</span></button>`;
    });
    if (S.pick?.car === c.carID && S.pick.to >= from && S.pick.from <= to) g += `<div class="bar new" style="grid-area:${row}/${col(D.max(S.pick.from, from))}/auto/${Math.min(cols + 2, col(S.pick.to) + 1)}"></div>`;
  });
  made = null;
  const hidden = every.length - list.length, first7 = every.length > FEW;
  $('page').innerHTML = `<div class="head"><h1>${n ? `${n} ${n === 1 ? 'car' : 'cars'} free today` : 'No cars free today'}</h1>${jobs()}</div>
    <section class="panel" aria-label="Booking calendar"><div class="tools"><h2>${D.span(from, to)}</h2>
    <div class="pager"><select id="calBranch" data-live="calBranch" aria-label="Branch">${options([['', 'All branches'], ...branches()], S.branch)}</select><span class="pair"><button class="ib" data-act="calBack" aria-label="Earlier days">${icon('left')}</button><button class="b flat" data-act="calToday">Today</button><button class="ib" data-act="calNext" aria-label="Later days">${icon('right')}</button></span></div></div>
    ${list.length ? `<div class="cal" id="cal" role="group" aria-label="Use the arrow keys to move." style="grid-template-columns:${first}px repeat(${cols},minmax(0,1fr))">${g}</div>
    <div class="under">${first7 ? `<button class="b soft-b" data-act="calAll" aria-expanded="${S.all}">${hidden ? `Show all ${every.length} cars` : 'Show fewer cars'}</button>` : ''}<p class="soft">Drag across free days to book.</p>
    <p class="key soft"><span><i class="out"></i>With a customer</span><span><i class="booked"></i>Booked</span>${from < today ? '<span><i class="returned"></i>Returned</span>' : ''}</p></div>` : '<p class="empty">This branch has no cars. Add one on the Cars page.</p>'}</section>
    <div class="pickbar${S.pick ? ' on' : ''}" aria-live="polite">${pickWords()}</div>`;
  const cal = $('cal'); if (!cal) return;
  const f = (S.focus && cal.querySelector(`[data-cell="${S.focus}"]`)) || cal.querySelector('.cell[data-cell]') || cal.querySelector('.bar[data-id]'); if (f) f.tabIndex = 0;
  cal.onpointerdown = down; cal.onclick = click; cal.onkeydown = keys;
  cal.onfocusin = e => { if (e.target.dataset.r) { cal.querySelectorAll('[tabindex="0"]').forEach(x => { x.tabIndex = -1; }); e.target.tabIndex = 0; S.focus = e.target.dataset.cell ?? null; } };
}
function pickWords() {
  if (!S.pick) return '';
  const c = list.find(x => x.carID === S.pick.car), p = R.price(c.dailyRate, S.pick.from, S.pick.to);
  return `${drawCar(c)}<span><b>${esc(c.carModel)}</b>${D.span(S.pick.from, S.pick.to)}, ${rm(p.total)}${S.pick.hit ? `. ${esc(S.pick.hit)} has it next to these days.` : ''}</span><span class="row"><button class="b ghost" data-act="calClear">Clear</button><button class="b light" data-act="calBook">Book it</button></span>`;
}
// Keeps the days inside the gap where the car is free.
function choose(car, a, z) {
  let from = a < z ? a : z, to = a < z ? z : a, hit = null, r; const mine = taken.filter(b => b.carID === car);
  if (from < app.today) from = app.today;
  while ((r = R.clash(mine, from, to))) { hit = r.nameCustomer; if (z >= a) to = D.add(r.pickUpDate, -1); else from = D.add(r.until, 1); }
  if (D.length(from, to) > R.MAX_DAYS) to = D.add(from, R.MAX_DAYS - 1);
  S.pick = { car, from, to, hit }; app.render();
}
const read = t => { const [car, d] = t.dataset.cell.split('|'); return { car: Number(car), d }; };
let dragged = false;
function down(e) { const t = e.target.closest('[data-cell]'); dragged = false; if (t && e.pointerType === 'mouse' && e.button === 0) { drag = read(t); e.preventDefault(); } }
addEventListener('pointermove', e => {
  if (!drag || !$('cal')) return;
  const head = $('cal').querySelectorAll('.day'), a = head[0].getBoundingClientRect(), i = Math.max(0, Math.min(S.cols - 1, Math.floor((e.clientX - a.left) / a.width))), d = D.add(startDay(), i);
  if (d !== (drag.last ?? drag.d)) { drag.last = d; dragged = true; choose(drag.car, drag.d, d); }
});
// The booking bar sits over the bottom of the window, so move the chosen days above it.
const show = () => $('cal')?.querySelector('.bar.new')?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
addEventListener('pointerup', () => { if (drag && dragged) show(); drag = null; }); addEventListener('pointercancel', () => { drag = null; });
function click(e) {
  const t = e.target.closest('[data-cell]'); if (!t || dragged) return;
  const { car, d } = read(t), p = S.pick; S.focus = t.dataset.cell;
  if (p?.car === car && p.from === p.to && d !== p.from) choose(car, p.from, d); else choose(car, d, d);
  $('cal').querySelector(`[data-cell="${S.focus}"]`)?.focus({ preventScroll: true }); show();
}
function keys(e) {
  const step = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key], t = e.target;
  if (e.key === 'Escape' && S.pick) { actions.calClear(); return; }
  if (!step || !t.dataset.r) return; e.preventDefault();
  const items = [...$('cal').querySelectorAll('[data-r]')]; let r = Number(t.dataset.r) + step[0], c = step[1] < 0 ? Number(t.dataset.c) - 1 : step[1] > 0 ? Number(t.dataset.c2) + 1 : Number(t.dataset.c);
  for (; r >= 0 && r < list.length && c >= 0 && c < S.cols; r += step[0], c += step[1]) { const x = items.find(i => Number(i.dataset.r) === r && Number(i.dataset.c) <= c && Number(i.dataset.c2) >= c); if (x) { x.focus(); return; } }
}
const move = n => { S.start = D.add(startDay(), n); app.render(); };
actions.calBack = () => move(-Math.max(3, S.cols - 3)); actions.calNext = () => move(Math.max(3, S.cols - 3)); actions.calToday = () => { S.start = null; app.render(); };
actions.calAll = () => { S.all = !S.all; app.render(); document.querySelector('[data-act=calAll]')?.focus(); };
actions.calClear = () => { S.pick = null; app.render(); };
actions.calBook = () => bookingDialog({ carID: S.pick.car, pickUpDate: S.pick.from, dropOffDate: S.pick.to });
changes.calBranch = el => { S.branch = el.value; S.pick = null; app.render(); $('calBranch').focus(); };
export const booked = id => { S.pick = null; made = id; };
let was = 0; addEventListener('resize', () => { if (!$('cal') || $('dialog').open) return; const m = measure(); if (m.cols !== S.cols || m.first !== was) { was = m.first; app.render(); } });
