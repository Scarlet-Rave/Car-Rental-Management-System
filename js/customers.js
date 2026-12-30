import { $, esc, fold, field, input, select, dialog, closeDialog, ask, icon, actions, forms, changes } from './ui.js';
import { app, q, one, models } from './state.js';
import * as D from './dates.js';
import * as R from './rules.js';
import { badge, rentalRow } from './rental.js';

const S = { text: '', shown: 12 };
export const customerFields = (c, short) => `${field('nameCustomer', 'Name', input('nameCustomer', c.nameCustomer, 'maxlength="60" autocomplete="off"'))}${field('phoneNo', 'Phone', input('phoneNo', c.phoneNo, 'type="tel" maxlength="20" autocomplete="off"'), 'Please use invented details, for example 555-0199.')}
  ${field('email', 'Email (optional)', input('email', c.email, 'type="email" maxlength="80" autocomplete="off"'))}${short ? '' : `${field('address', 'Address (optional)', input('address', c.address, 'maxlength="200" autocomplete="off"'))}${field('cusGender', 'Gender (optional)', select('cusGender', [['', 'Not given'], ['F', 'Female'], ['M', 'Male']], c.cusGender))}`}
  ${field('carModel', 'Preferred car (optional)', select('carModel', [['', 'No preference'], ...models()], c.carModel))}`;
const FIND = `SELECT c.*, (SELECT group_concat(carModel, ', ') FROM customer_preference WHERE customerID = c.customerID) AS likes FROM customer c`;
const face = n => `<span class="face" aria-hidden="true">${esc(n.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase())}</span>`;

export function customersPage(id) {
  if (id) { person(Number(id)); return; }
  $('page').innerHTML = `<div class="head"><h1>Customers</h1><div class="row"><input id="cText" class="find" type="search" value="${esc(S.text)}" placeholder="Search customers" aria-label="Search customers" data-live="customers"><button class="b flat" data-act="customerForm">${icon('plus')}Add</button></div></div><section class="panel" id="cList"></section>`;
  draw();
}
function draw() {
  const t = S.text.trim().toLowerCase(), rows = q(`${FIND} ORDER BY c.nameCustomer`).filter(c => [c.nameCustomer, c.phoneNo, c.email].some(v => String(v ?? '').toLowerCase().includes(t)));
  $('cList').innerHTML = rows.length ? `<ul class="list pairs">${rows.slice(0, S.shown).map(c => `<li><a class="item" href="#/customers/${c.customerID}">${face(c.nameCustomer)}<span><b>${esc(c.nameCustomer)}</b><small>${esc(c.phoneNo)}</small></span></a></li>`).join('')}</ul>${rows.length > S.shown ? `<button class="b soft-b more" data-act="moreCustomers">Show all ${rows.length}</button>` : ''}` : '<p class="empty">No customers match this search.</p>';
}
// Only while typing: drawing again when the box loses focus would swallow a click on a result.
changes.customers = (el, e) => { if (e.type === 'change') return; S.text = el.value; draw(); };
actions.moreCustomers = () => { const n = S.shown; S.shown = Infinity; draw(); $('cList').querySelectorAll('.item')[n]?.focus(); };
function person(id) {
  const c = one(`${FIND} WHERE c.customerID = ?`, [id]);
  if (!c) { $('page').innerHTML = '<div class="head"><h1>This customer was not found</h1></div><a class="b" href="#/customers">See all customers</a>'; return; }
  const rows = q('SELECT r.*, car.carModel, car.color, car.bodyType FROM rental r JOIN car USING (carID) WHERE customerID = ? ORDER BY pickUpDate DESC', [id]).map(r => rentalRow(r, r.carModel, D.span(r.pickUpDate, r.dropOffDate), badge(r)));
  $('page').innerHTML = `<a class="up" href="#/customers">${icon('left')}Customers</a><div class="head"><div class="who">${face(c.nameCustomer)}<h1>${esc(c.nameCustomer)}</h1></div><div class="row"><button class="b flat" data-act="customerForm" data-id="${id}">Edit</button><button class="b go" data-act="newBooking" data-customer="${id}">Book a car</button></div></div>
    <div class="cols slim"><section class="panel"><h2>Contact</h2><dl><dt>Phone</dt><dd>${esc(c.phoneNo)}</dd>${c.email ? `<dt>Email</dt><dd>${esc(c.email)}</dd>` : ''}${c.address ? `<dt>Address</dt><dd>${esc(c.address)}</dd>` : ''}${c.likes ? `<dt>Prefers</dt><dd>${esc(c.likes)}</dd>` : ''}</dl></section>
    <section class="panel"><h2>Rentals</h2>${rows.length ? `<ul class="list">${rows.slice(0, 4).join('')}</ul>${rows.length > 4 ? fold(`${rows.length - 4} earlier`, `<ul class="list">${rows.slice(4).join('')}</ul>`) : ''}` : '<p class="soft">No rentals yet.</p>'}</section></div>`;
}
actions.customerForm = el => {
  const id = Number(el.dataset.id) || null, c = id ? { ...one('SELECT * FROM customer WHERE customerID = ?', [id]), carModel: one('SELECT carModel FROM customer_preference WHERE customerID = ?', [id])?.carModel } : {};
  dialog(id ? `Edit ${c.nameCustomer}` : 'Add a customer', `<form data-form="customer" data-id="${id ?? ''}" novalidate><div class="two">${customerFields(c)}</div><p class="msg" role="alert"></p><div class="row end">${id ? `<button type="button" class="b" data-act="removeCustomer" data-id="${id}">Remove customer</button>` : ''}<button class="b go">${id ? 'Save' : 'Add customer'}</button></div></form>`, true);
};
forms.customer = (v, f) => { let id = Number(f.dataset.id) || null; const isNew = !id; app.commit(() => { id = R.saveCustomer(app.db, v, id); }, isNew ? 'Customer added.' : 'Customer saved.'); closeDialog(); if (isNew) location.hash = `#/customers/${id}`; };
actions.removeCustomer = el => { const id = Number(el.dataset.id); if (one('SELECT 1 FROM rental WHERE customerID = ?', [id])) R.removeCustomer(app.db, id); else ask('Remove this customer?', 'They have no rentals, so nothing else is lost.', 'Remove customer', 'removeCustomerNow', id); };
actions.removeCustomerNow = el => { app.commit(() => R.removeCustomer(app.db, Number(el.dataset.id)), 'Customer removed.'); closeDialog(); location.hash = '#/customers'; };
