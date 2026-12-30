import { $, esc, rm, num, plural, options, changes, actions, icon } from './ui.js';
import { app, q } from './state.js';
import * as D from './dates.js';
import * as R from './rules.js';
import { badge, STATUS } from './rental.js';

const S = { text: '', status: '', shown: 40 };
const PAID = '(SELECT COALESCE(SUM(amount),0) FROM payment WHERE rentalID = r.rentalID)';
export function rentalsPage() {
  $('page').innerHTML = `<div class="head"><h1>Rentals</h1><button class="b go" data-act="newBooking">${icon('plus')}New booking</button></div>
    <div class="tools"><label class="inline grow"><span>Search</span><input id="rText" type="search" value="${esc(S.text)}" placeholder="Name, car or rental number" data-live="rentals"></label>
    <label class="inline"><span>Status</span><select id="rStatus" data-live="rentals">${options([['', 'All'], ...Object.entries(STATUS), ['late', 'Late']], S.status)}</select></label></div><div id="rList"></div>`;
  draw();
}
function draw() {
  const words = `%${S.text.trim().replace(/[\\%_]/g, m => '\\' + m)}%`;
  const rows = q(`SELECT r.*, c.nameCustomer, car.carModel, ${PAID} AS paid FROM rental r JOIN customer c USING (customerID) JOIN car USING (carID)
    WHERE (c.nameCustomer LIKE ?1 ESCAPE '\\' OR car.carModel LIKE ?1 ESCAPE '\\' OR r.rentalID LIKE ?1 ESCAPE '\\')
    AND (?2 = '' OR r.status = ?2 OR (?2 = 'late' AND ((r.status = 'out' AND r.dropOffDate < ?3) OR (r.status = 'booked' AND r.pickUpDate < ?3)))) ORDER BY r.pickUpDate DESC, r.rentalID DESC`, [words, S.status, app.today]);
  $('rList').innerHTML = rows.length ? `<p class="quiet" aria-live="polite">${plural(rows.length, 'rental')}. ${rm(rows.reduce((n, r) => n + r.paid, 0))} paid.</p>
    <table class="stack"><thead><tr><th>Rental</th><th>Customer</th><th>Car</th><th>Dates</th><th>Status</th><th class="n">Total</th></tr></thead><tbody>${rows.slice(0, S.shown).map(r => `<tr><td data-l="Rental"><button class="link" data-act="rental" data-id="${r.rentalID}">${r.rentalID}</button></td><td data-l="Customer"><a href="#/customers/${r.customerID}">${esc(r.nameCustomer)}</a></td><td data-l="Car">${esc(r.carModel)}</td><td data-l="Dates">${D.span(r.pickUpDate, r.dropOffDate)}</td><td data-l="Status">${badge(r)}</td><td data-l="Total" class="n">${r.status === 'booked' ? rm(R.price(r.dailyRate, r.pickUpDate, r.dropOffDate, r.discount).total) : r.status === 'cancelled' ? '' : rm(r.paid)}</td></tr>`).join('')}</tbody></table>
    ${rows.length > S.shown ? `<button class="b more" data-act="moreRentals">Show more (${num(rows.length - S.shown)} left)</button>` : ''}` : `<p class="empty">No rentals match. <button class="link" data-act="clearRentals">Clear the filters</button></p>`;
}
changes.rentals = (el, e) => { if (el.id === 'rText' && e.type === 'change') return; S.text = $('rText').value; S.status = $('rStatus').value; S.shown = 40; draw(); };
actions.moreRentals = () => { const n = S.shown; S.shown += 40; draw(); $('rList').querySelectorAll('tbody .link')[n]?.focus(); };
actions.clearRentals = () => { S.text = S.status = ''; app.render(); $('rText').focus(); };
