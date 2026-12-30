// Everything about one rental: booking, changing, handing over, extending and returning.
import { $, esc, rm, num, plural, field, input, select, dialog, closeDialog, ask, actions, forms, changes } from './ui.js';
import { app, q, one, desk, CAR } from './state.js';
import * as D from './dates.js';
import * as R from './rules.js';
import { drawCar } from './cars.js';
import { booked } from './calendar.js';
import { customerFields } from './customers.js';

export const STATUS = { booked: 'Booked', out: 'With customer', returned: 'Returned', cancelled: 'Cancelled' };
export const statusOf = r => (r.status === 'out' && r.dropOffDate < app.today ? ['late', 'Late'] : r.status === 'booked' && r.pickUpDate < app.today ? ['late', 'Not picked up'] : [r.status, STATUS[r.status]]);
export const badge = r => { const [k, t] = statusOf(r); return `<span class="badge ${k}">${t}</span>`; };
const pay = () => field('paymentMethod', 'Payment method', select('paymentMethod', R.METHODS.map(m => [m, m]), R.METHODS[0]));
const carList = () => q(`${CAR} ORDER BY car.carModel`).map(c => [c.carID, `${c.carModel}, ${c.color}, ${c.city}${c.status === 'workshop' ? ' (workshop)' : ''}`]);

/* ---------- booking form ---------- */
function bookingForm(b, id) {
  return `<form data-form="booking" data-live="booking" data-id="${id ?? ''}" novalidate><div class="two">
    ${id ? '' : field('customerID', 'Customer', select('customerID', [['', 'Choose a customer'], ['new', 'New customer'], ...q('SELECT customerID, nameCustomer FROM customer ORDER BY nameCustomer').map(c => [c.customerID, c.nameCustomer])], b.customerID))}
    ${field('carID', 'Car', select('carID', carList(), b.carID))}</div>
    <fieldset class="two newc" hidden disabled>${customerFields({}, true)}</fieldset>
    <div class="two">${field('pickUpDate', 'Pick-up date', input('pickUpDate', b.pickUpDate, `type="date" ${id ? '' : `min="${app.today}"`}`))}${field('dropOffDate', 'Drop-off date', input('dropOffDate', b.dropOffDate, 'type="date"'))}</div>
    <div class="two">${field('promotionID', 'Promotion', select('promotionID', [], ''))}${id ? '' : field('staffID', 'Booked by', select('staffID', desk(), b.staffID ?? desk()[0]?.[0]))}</div>
    <div class="sum" id="sum" aria-live="polite"></div><p class="msg" role="alert"></p>
    <div class="row end"><button type="button" class="b" data-act="${id ? 'rental' : 'closeDialog'}" data-id="${id ?? ''}">${id ? 'Back' : 'Not now'}</button><button class="b go">${id ? 'Save changes' : 'Book this car'}</button></div></form>`;
}
let autoPromo = true;
export function bookingDialog(b) { autoPromo = true; dialog('New booking', bookingForm(b), true); changes.booking($('dialogBody').querySelector('form')); }
actions.newBooking = el => bookingDialog({ carID: el.dataset.car, customerID: el.dataset.customer, pickUpDate: el.dataset.from ?? app.today, dropOffDate: el.dataset.to ?? app.today });

changes.booking = (f, e) => {
  const v = Object.fromEntries(new FormData(f)), id = Number(f.dataset.id) || null, r = id && R.rental(app.db, id), E = f.elements;
  if (e?.target.name === 'promotionID') autoPromo = false;
  if (!id) { const isNew = v.customerID === 'new', box = f.querySelector('.newc'); if (box.hidden === isNew) { box.hidden = !isNew; box.disabled = !isNew; } }
  if (E.pickUpDate.value && E.dropOffDate.value && e?.target.name === 'pickUpDate' && E.dropOffDate.value < E.pickUpDate.value) E.dropOffDate.value = E.pickUpDate.value;
  E.dropOffDate.min = E.pickUpDate.value;
  const b = { customerID: r ? r.customerID : Number(v.customerID) || null, carID: Number(v.carID), pickUpDate: E.pickUpDate.value, dropOffDate: E.dropOffDate.value }, sum = f.querySelector('#sum'), car = one('SELECT * FROM car WHERE carID = ?', [b.carID]);
  const good = D.isDate(b.pickUpDate) && D.isDate(b.dropOffDate) && b.dropOffDate >= b.pickUpDate;
  let promos = good ? R.promotionsFor(app.db, { ...b, bookedOn: r?.bookedOn ?? app.today }) : [];
  if (r?.promotionID) { const p = one('SELECT * FROM promotion WHERE promotionID = ?', [r.promotionID]); promos = promos.filter(x => x.promotionID !== p.promotionID); if (good && R.promotionFits(app.db, p, { ...b, bookedOn: r.bookedOn })) promos.unshift({ ...p, discount: r.discount }); }
  const chosen = !e && r ? r.promotionID ?? '' : autoPromo && !r ? promos[0]?.promotionID ?? '' : promos.some(p => String(p.promotionID) === v.promotionID) ? v.promotionID : '';
  if (e?.target.name !== 'promotionID') E.promotionID.innerHTML = [['', promos.length ? 'No promotion' : 'None fits this booking'], ...promos.map(p => [p.promotionID, `${p.descriptionForPromo.split(' - ')[0]}, ${num(p.discount, 2)}% off`])].map(([a, t]) => `<option value="${a}"${String(a) === String(chosen) ? ' selected' : ''}>${esc(t)}</option>`).join('');
  let trouble = ''; try { if (good) R.checkCar(app.db, app.today, b, id); } catch (x) { trouble = x.message; }
  if (!good || !car) { sum.innerHTML = '<p>Choose both dates to see the price.</p>'; return; }
  const promo = promos.find(p => String(p.promotionID) === E.promotionID.value), rate = r && r.carID === car.carID ? r.dailyRate : car.dailyRate, p = R.price(rate, b.pickUpDate, b.dropOffDate, promo?.discount);
  const likes = b.customerID && !r ? q('SELECT carModel FROM customer_preference WHERE customerID = ?', [b.customerID]).map(x => x.carModel) : [];
  const mine = R.blocks(app.db, app.today, car.carID).filter(x => x.rentalID !== id), next = trouble && car.status === 'active' ? R.nextFree(mine, D.max(b.pickUpDate, app.today), p.days) : null;
  sum.innerHTML = trouble ? `<p class="bad-text"><b>${esc(trouble)}</b></p>${next ? `<p>Free for ${plural(p.days, 'day')} from ${D.short(next)}. <button type="button" class="link" data-act="useDate" data-from="${next}" data-to="${D.add(next, p.days - 1)}">Use these dates</button></p>` : ''}`
    : `<dl><dt>${plural(p.days, 'day')} at ${rm(rate)}</dt><dd>${rm(p.before)}</dd>${p.off ? `<dt>${esc(promo.descriptionForPromo.split(' - ')[0])}</dt><dd>-${rm(p.off)}</dd>` : ''}<dt><b>Total, paid at pick-up</b></dt><dd><b>${rm(p.total)}</b></dd></dl>${likes.length && !likes.includes(car.carModel) ? `<p class="quiet">This customer usually prefers the ${esc(likes.join(' or '))}.</p>` : ''}`;
};
actions.useDate = el => { const f = el.closest('form'); f.elements.pickUpDate.value = el.dataset.from; f.elements.dropOffDate.value = el.dataset.to; changes.booking(f, { target: {} }); f.elements.pickUpDate.focus(); };
forms.booking = (v, f) => {
  const id = Number(f.dataset.id) || null, b = { carID: Number(v.carID), pickUpDate: v.pickUpDate, dropOffDate: v.dropOffDate, promotionID: Number(v.promotionID) || null };
  if (id) { app.commit(() => R.change(app.db, app.today, id, b), 'Booking changed.'); rentalDialog(id); return; }
  let made; const car = one('SELECT carModel FROM car WHERE carID = ?', [b.carID]);
  app.commit(() => { const customerID = v.customerID === 'new' ? R.saveCustomer(app.db, v) : Number(v.customerID); made = R.book(app.db, app.today, { ...b, customerID, staffID: Number(v.staffID) }); booked(made); }, `${car?.carModel} is booked from ${D.span(b.pickUpDate, b.dropOffDate)}.`.replace(/from (\S+ \S+)\.$/, 'for $1.'));
  closeDialog();
};

/* ---------- one rental ---------- */
export function rentalDialog(id, mode = '') {
  const r = R.rental(app.db, id), t = app.today, late = R.lateDays(r, t), bills = q('SELECT i.invoiceID, i.descriptionForInvoice, i.amount, p.paymentMethod, p.paidOn FROM invoice i JOIN payment p USING (paymentID) WHERE i.rentalID = ? ORDER BY i.invoiceID', [id]);
  const p = R.price(r.dailyRate, r.pickUpDate, r.dropOffDate, r.discount), why = R.handOverProblem(app.db, t, r), end = html => `<p class="msg" role="alert"></p><div class="row end">${mode ? `<button type="button" class="b" data-act="rental" data-id="${id}">Back</button>` : ''}${html}</div></form>`;
  const open = (name, cls = '') => `<form class="step ${cls}" data-form="${name}" data-id="${id}" novalidate>`;
  let step = '';
  if (mode === 'change') { autoPromo = false; dialog(`Change booking ${id}`, bookingForm(r, id), true); changes.booking($('dialogBody').querySelector('form')); return; }
  if (r.status === 'booked') step = why ? `<div class="step"><p>${esc(why)}</p></div>` : `${open('handOver')}<h3>Hand over the car</h3><div class="two">${pay()}<p class="amount"><span>To pay now</span><b>${rm(p.total)}</b></p></div>${end('<button class="b go">Take payment and hand over</button>')}`;
  if (r.status === 'out' && mode !== 'extend') step = `${open('takeBack')}<h3>Take the car back</h3><div class="two">${field('kmDriven', 'Distance driven (km)', input('kmDriven', '', 'inputmode="numeric" autocomplete="off"'), 'Used for the fuel and emissions page.')}${late ? `${pay()}<p class="amount"><span>${plural(late, 'late day')} to pay now</span><b>${rm(late * r.dailyRate)}</b></p>` : ''}</div>${end('<button class="b go">Return the car</button>')}`;
  if (r.status === 'out' && mode === 'extend') step = `${open('extend')}<h3>Extend the rental</h3><div class="two">${field('dropOffDate', 'New drop-off date', input('dropOffDate', D.max(D.add(r.dropOffDate, 1), t), `type="date" min="${D.max(D.add(r.dropOffDate, 1), t)}"`))}${pay()}</div><p>Extra days cost ${rm(r.dailyRate)} each and are paid now.</p>${end('<button class="b go">Take payment and extend</button>')}`;
  const said = q('SELECT comment FROM feedback WHERE rentalID = ?', [id]), helps = q('SELECT * FROM support_service WHERE rentalID = ? ORDER BY requestID', [id]);
  const more = mode ? '' : `<div class="row">${r.status === 'booked' ? `<button class="b" data-act="rentalMode" data-id="${id}" data-mode="change">Change booking</button><button class="b" data-act="cancelRental" data-id="${id}">Cancel booking</button>` : ''}${r.status === 'out' ? `<button class="b" data-act="rentalMode" data-id="${id}" data-mode="extend">Extend</button>` : ''}${r.status !== 'cancelled' ? `<button class="b" data-act="rentalMode" data-id="${id}" data-mode="help">Add support request</button>` : ''}${r.status === 'returned' && !said.length ? `<button class="b" data-act="rentalMode" data-id="${id}" data-mode="feedback">Add feedback</button>` : ''}</div>`;
  if (mode === 'help') step = `${open('help')}${field('words', 'What does the customer need?', '<textarea name="words" rows="3" maxlength="400"></textarea>')}${end('<button class="b go">Add request</button>')}`;
  if (mode === 'feedback') step = `${open('feedback')}${field('comment', 'What did the customer say?', '<textarea name="comment" rows="3" maxlength="400"></textarea>')}${end('<button class="b go">Save feedback</button>')}`;
  dialog(`${r.nameCustomer}, ${r.carModel}`, `<div class="rent"><a class="pic" href="#/cars/${r.carID}" aria-label="Open the ${esc(r.carModel)} page">${drawCar(r)}</a><dl class="facts">
    <dt>Status</dt><dd>${badge(r)}</dd><dt>Dates</dt><dd>${D.span(r.pickUpDate, r.dropOffDate)}, ${plural(p.days, 'day')}</dd>${r.returnedDate ? `<dt>Returned</dt><dd>${D.short(r.returnedDate)}</dd>` : ''}
    <dt>Branch</dt><dd>${esc(r.city)}</dd><dt>Phone</dt><dd>${esc(r.phoneNo)}</dd><dt>Booked by</dt><dd>${esc(r.nameStaff)}, ${D.short(r.bookedOn)}</dd>
    ${r.kmDriven !== null ? `<dt>Driven</dt><dd>${num(r.kmDriven)} km, about ${num(r.kmDriven * r.fuelEfficiency / 100, 1)} litres and ${num(r.kmDriven * r.averageCO2Emitted / 1000, 1)} kg of CO2</dd>` : ''}
    ${r.status !== 'cancelled' ? `<dt>${r.status === 'booked' ? 'Price' : 'Paid'}</dt><dd>${rm(r.status === 'booked' ? p.total : bills.reduce((n, b) => n + b.amount, 0))}${r.discount ? `, with ${num(r.discount, 2)}% off (${esc(r.descriptionForPromo.split(' - ')[0])})` : ''}</dd>` : ''}</dl></div>${step}${more}
    ${bills.length ? `<h3>Invoices</h3><div class="scroll"><table><thead><tr><th>Invoice</th><th>For</th><th>Paid</th><th class="n">Amount</th></tr></thead><tbody>${bills.map(b => `<tr><td>${b.invoiceID}</td><td>${esc(b.descriptionForInvoice)}</td><td>${D.short(b.paidOn)}, ${esc(b.paymentMethod)}</td><td class="n">${rm(b.amount)}</td></tr>`).join('')}</tbody></table></div>` : ''}
    ${helps.length ? `<h3>Support requests</h3><ul class="plain">${helps.map(h => `<li>${esc(h.descriptionForSupport)} <span class="badge">${h.status}</span></li>`).join('')}</ul>` : ''}
    ${said.map(s => `<h3>Feedback</h3><p>${esc(s.comment)}</p>`).join('')}`, true);
}
actions.rental = el => rentalDialog(Number(el.dataset.id));
actions.rentalMode = el => { rentalDialog(Number(el.dataset.id), el.dataset.mode); $('dialogBody').querySelector('form input, form textarea, form select')?.focus(); };
actions.cancelRental = el => { const r = R.rental(app.db, Number(el.dataset.id)); ask('Cancel this booking?', `${esc(r.nameCustomer)} booked the ${esc(r.carModel)} for ${D.span(r.pickUpDate, r.dropOffDate)}. The dates become free again.`, 'Cancel booking', 'cancelNow', r.rentalID); };
actions.cancelNow = el => { app.commit(() => R.cancel(app.db, Number(el.dataset.id)), 'Booking cancelled.'); closeDialog(); };
const finish = (fn, words) => (v, f) => { const id = Number(f.dataset.id); app.commit(() => fn(id, v), words); rentalDialog(id); };
forms.handOver = finish((id, v) => R.handOver(app.db, app.today, id, v.paymentMethod), 'Paid and handed over.');
forms.takeBack = finish((id, v) => R.takeBack(app.db, app.today, id, v), 'The car is back.');
forms.extend = finish((id, v) => R.extend(app.db, app.today, id, v.dropOffDate, v.paymentMethod), 'Rental extended.');
forms.help = finish((id, v) => R.addSupport(app.db, id, v.words), 'Support request added.');
forms.feedback = finish((id, v) => R.addFeedback(app.db, id, v.comment), 'Feedback saved.');
