import { $, esc, rm, plural, field, input, select, dialog, closeDialog, ask, icon, actions, forms, changes } from './ui.js';
import { app, q, one, models } from './state.js';
import * as D from './dates.js';
import * as R from './rules.js';
import { badge } from './rental.js';

const S = { text: '' };
export const customerFields = (c, short) => `${field('nameCustomer', 'Name', input('nameCustomer', c.nameCustomer, 'maxlength="60" autocomplete="off"'), short ? '' : '')}${field('phoneNo', 'Phone', input('phoneNo', c.phoneNo, 'type="tel" maxlength="20" autocomplete="off"'), 'Please use invented details, for example 555-0199.')}
  ${field('email', 'Email (optional)', input('email', c.email, 'type="email" maxlength="80" autocomplete="off"'))}${short ? '' : `${field('address', 'Address (optional)', input('address', c.address, 'maxlength="200" autocomplete="off"'))}${field('cusGender', 'Gender (optional)', select('cusGender', [['', 'Not given'], ['F', 'Female'], ['M', 'Male']], c.cusGender))}`}
  ${field('carModel', 'Preferred car (optional)', select('carModel', [['', 'No preference'], ...models()], c.carModel))}`;
const FIND = `SELECT c.*, (SELECT group_concat(carModel, ', ') FROM customer_preference WHERE customerID = c.customerID) AS likes, (SELECT COUNT(*) FROM rental WHERE customerID = c.customerID AND status <> 'cancelled') AS n,
  (SELECT COALESCE(SUM(p.amount),0) FROM payment p JOIN rental r USING (rentalID) WHERE r.customerID = c.customerID) AS paid FROM customer c`;

export function customersPage(id) {
  if (id) { one1(Number(id)); return; }
  $('page').innerHTML = `<div class="head"><h1>Customers</h1><button class="b go" data-act="customerForm">${icon('plus')}Add a customer</button></div>
    <div class="tools"><label class="inline grow"><span>Search</span><input id="cText" type="search" value="${esc(S.text)}" placeholder="Name, phone or email" data-live="customers"></label></div><div id="cList"></div>`;
  draw();
}
function draw() {
  const t = S.text.trim().toLowerCase(), rows = q(`${FIND} ORDER BY c.nameCustomer`).filter(c => [c.nameCustomer, c.phoneNo, c.email].some(v => String(v ?? '').toLowerCase().includes(t)));
  $('cList').innerHTML = rows.length ? `<p class="quiet" aria-live="polite">${plural(rows.length, 'customer')}</p><table class="stack"><thead><tr><th>Name</th><th>Phone</th><th>Email</th><th>Prefers</th><th class="n">Rentals</th><th class="n">Paid</th></tr></thead><tbody>${rows.map(c => `<tr><td data-l="Name"><a href="#/customers/${c.customerID}">${esc(c.nameCustomer)}</a></td><td data-l="Phone">${esc(c.phoneNo)}</td><td data-l="Email">${esc(c.email)}</td><td data-l="Prefers">${esc(c.likes)}</td><td data-l="Rentals" class="n">${c.n}</td><td data-l="Paid" class="n">${rm(c.paid)}</td></tr>`).join('')}</tbody></table>` : '<p class="empty">No customers match this search.</p>';
}
// Only while typing: drawing again when the box loses focus would swallow a click on a result.
changes.customers = (el, e) => { if (e.type === 'change') return; S.text = $('cText').value; draw(); };
function one1(id) {
  const c = one(`${FIND} WHERE c.customerID = ?`, [id]);
  if (!c) { $('page').innerHTML = '<div class="head"><h1>This customer was not found</h1></div><a class="b" href="#/customers">See all customers</a>'; return; }
  const rows = q('SELECT r.*, car.carModel FROM rental r JOIN car USING (carID) WHERE customerID = ? ORDER BY pickUpDate DESC', [id]), said = q('SELECT f.*, car.carModel FROM feedback f JOIN rental r USING (rentalID) JOIN car USING (carID) WHERE f.customerID = ?', [id]);
  $('page').innerHTML = `<div class="head"><div><a class="up" href="#/customers">All customers</a><h1>${esc(c.nameCustomer)}</h1></div><div class="row"><button class="b" data-act="customerForm" data-id="${id}">Edit</button><button class="b go" data-act="newBooking" data-customer="${id}">New booking</button></div></div>
    <div class="cols"><section><h2>Details</h2><dl><dt>Phone</dt><dd>${esc(c.phoneNo)}</dd><dt>Email</dt><dd>${esc(c.email) || 'Not given'}</dd><dt>Address</dt><dd>${esc(c.address) || 'Not given'}</dd><dt>Prefers</dt><dd>${esc(c.likes) || 'No preference'}</dd><dt>Paid so far</dt><dd>${rm(c.paid)}</dd></dl>${said.map(s => `<p class="said">“${esc(s.comment)}” About the ${esc(s.carModel)}.</p>`).join('')}</section>
    <section><h2>Rentals</h2>${rows.length ? `<ul class="plain">${rows.map(r => `<li><button class="link" data-act="rental" data-id="${r.rentalID}">${esc(r.carModel)}</button><span>${D.span(r.pickUpDate, r.dropOffDate)}</span>${badge(r)}</li>`).join('')}</ul>` : '<p>No rentals yet.</p>'}</section></div>`;
}
actions.customerForm = el => {
  const id = Number(el.dataset.id) || null, c = id ? { ...one('SELECT * FROM customer WHERE customerID = ?', [id]), carModel: one('SELECT carModel FROM customer_preference WHERE customerID = ?', [id])?.carModel } : {};
  dialog(id ? `Edit ${c.nameCustomer}` : 'Add a customer', `<form data-form="customer" data-id="${id ?? ''}" novalidate><div class="two">${customerFields(c)}</div><p class="msg" role="alert"></p><div class="row end">${id ? `<button type="button" class="b" data-act="removeCustomer" data-id="${id}">Remove customer</button>` : ''}<button class="b go">${id ? 'Save' : 'Add customer'}</button></div></form>`, true);
};
forms.customer = (v, f) => { let id = Number(f.dataset.id) || null; const isNew = !id; app.commit(() => { id = R.saveCustomer(app.db, v, id); }, isNew ? 'Customer added.' : 'Customer saved.'); closeDialog(); if (isNew) location.hash = `#/customers/${id}`; };
actions.removeCustomer = el => { const id = Number(el.dataset.id); if (one('SELECT 1 FROM rental WHERE customerID = ?', [id])) R.removeCustomer(app.db, id); else ask('Remove this customer?', 'They have no rentals, so nothing else is lost.', 'Remove customer', 'removeCustomerNow', id); };
actions.removeCustomerNow = el => { app.commit(() => R.removeCustomer(app.db, Number(el.dataset.id)), 'Customer removed.'); closeDialog(); location.hash = '#/customers'; };
