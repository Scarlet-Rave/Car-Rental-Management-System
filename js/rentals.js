import { $, esc, rm0, num, chips, refocus, changes, actions } from './ui.js';
import { app, q } from './state.js';
import * as D from './dates.js';
import * as R from './rules.js';
import { badge, statusOf, rentalRow } from './rental.js';

const S = { text: '', status: 'out', shown: 8 };
const KINDS = [['out', 'With customers'], ['booked', 'Booked'], ['returned', 'Returned'], ['cancelled', 'Cancelled'], ['', 'All']];
export function rentalsPage() {
  $('page').innerHTML = `<div class="head"><h1>Rentals</h1><input id="rText" class="find" type="search" value="${esc(S.text)}" placeholder="Search name or car" aria-label="Search name or car" data-live="rentals"></div>${chips('rentalKind', 'Status', KINDS, S.status)}<section class="panel" id="rList"></section>`;
  draw();
}
function draw() {
  const words = `%${S.text.trim().replace(/[\\%_]/g, m => '\\' + m)}%`;
  // Cars that are due back first come first; everything else starts with the newest.
  const rows = q(`SELECT r.*, c.nameCustomer, car.carModel, car.color, car.bodyType, (SELECT COALESCE(SUM(amount),0) FROM payment WHERE rentalID = r.rentalID) AS paid FROM rental r JOIN customer c USING (customerID) JOIN car USING (carID)
    WHERE (c.nameCustomer LIKE ?1 ESCAPE '\\' OR car.carModel LIKE ?1 ESCAPE '\\' OR r.rentalID LIKE ?1 ESCAPE '\\') AND (?2 = '' OR r.status = ?2)
    ORDER BY CASE ?2 WHEN 'out' THEN r.dropOffDate WHEN 'booked' THEN r.pickUpDate END, r.pickUpDate DESC, r.rentalID DESC`, [words, S.status]);
  const total = r => (r.status === 'cancelled' ? '' : `<span class="amt">${rm0(r.status === 'booked' ? R.price(r.dailyRate, r.pickUpDate, r.dropOffDate, r.discount).total : r.paid)}</span>`);
  $('rList').innerHTML = rows.length ? `<ul class="list">${rows.slice(0, S.shown).map(r => rentalRow(r, r.nameCustomer, `${r.carModel}, ${D.span(r.pickUpDate, r.dropOffDate).replaceAll(' ', '\u00a0')}`, (S.status === '' || statusOf(r)[0] === 'late' ? badge(r) : '') + total(r))).join('')}</ul>
    ${rows.length > S.shown ? `<button class="b soft-b more" data-act="moreRentals">Show more (${num(rows.length - S.shown)})</button>` : ''}` : `<p class="empty">No rentals here. ${S.text ? '<button class="link" data-act="clearRentals">Clear the search</button>' : ''}</p>`;
}
changes.rentals = (el, e) => { if (e.type === 'change') return; S.text = el.value; S.shown = 8; draw(); };
actions.rentalKind = el => { S.status = el.dataset.id; S.shown = 8; app.render(); refocus(el); };
actions.moreRentals = () => { const n = S.shown; S.shown += 20; draw(); $('rList').querySelectorAll('.item')[n]?.focus(); };
actions.clearRentals = () => { S.text = ''; app.render(); $('rText').focus(); };
