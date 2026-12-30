// Support, emissions and promotions.
import { $, esc, num, plural, options, input, actions, forms, changes } from './ui.js';
import { app, q } from './state.js';
import * as D from './dates.js';
import * as R from './rules.js';
import { drawCar } from './cars.js';

export function supportPage() {
  const rows = q(`SELECT s.*, c.nameCustomer, car.carModel, r.pickUpDate FROM support_service s JOIN customer c USING (customerID) JOIN rental r USING (rentalID) JOIN car USING (carID) ORDER BY CASE s.status WHEN 'Pending' THEN 0 WHEN 'In Progress' THEN 1 ELSE 2 END, s.requestID DESC`);
  const said = q('SELECT f.*, c.nameCustomer, car.carModel, r.returnedDate FROM feedback f JOIN customer c USING (customerID) JOIN rental r USING (rentalID) JOIN car USING (carID) ORDER BY r.returnedDate DESC, f.feedbackID DESC'), open = rows.filter(r => r.status !== 'Resolved').length;
  $('page').innerHTML = `<div class="head"><div><h1>${open ? `${plural(open, 'request')} to answer` : 'No requests to answer'}</h1><p>To add a request, open the customer’s rental.</p></div></div><div class="cols even"><section><h2>Support requests</h2>${rows.length ? `<ul class="plain tall">${rows.map(r => `<li><div><p>${esc(r.descriptionForSupport)}</p><small><button class="link" data-act="rental" data-id="${r.rentalID}">${esc(r.nameCustomer)}, ${esc(r.carModel)}</button></small></div><label><span class="sr">Status of request ${r.requestID}</span><select data-live="support" data-id="${r.requestID}">${options(R.SUPPORT.map(s => [s, s]), r.status)}</select></label></li>`).join('')}</ul>` : '<p>No requests yet.</p>'}</section>
    <section><h2>Feedback</h2>${said.length ? `<ul class="plain tall">${said.map(f => `<li><div><p>${esc(f.comment)}</p><small><button class="link" data-act="rental" data-id="${f.rentalID}">${esc(f.nameCustomer)}, ${esc(f.carModel)}</button>, ${D.short(f.returnedDate)}</small></div></li>`).join('')}</ul>` : '<p>No feedback yet.</p>'}</section></div>`;
}
changes.support = (el, e) => { if (e.type !== 'change') return; const { id } = el.dataset; app.commit(() => R.setSupport(app.db, Number(id), el.value), `Request is now ${el.value.toLowerCase()}.`); document.querySelector(`[data-live=support][data-id="${id}"]`)?.focus(); };

const E = { days: 30 };
export function emissionsPage() {
  const t = app.today, rows = R.emissions(app.db, D.add(t, 1 - E.days), t), sum = k => rows.reduce((n, r) => n + r[k], 0), km = sum('km'), most = Math.max(1, ...rows.map(r => r.kg)), used = rows.filter(r => r.km), [a] = used;
  const best = [...rows].sort((x, y) => x.averageCO2Emitted - y.averageCO2Emitted)[0], save = a && best && a.carID !== best.carID ? a.kg - a.km * best.averageCO2Emitted / 1000 : 0;
  $('page').innerHTML = `<div class="head"><div><h1>${num(sum('kg'))} kg of CO2</h1><p>From ${num(km)} km and about ${num(sum('litres'))} litres of petrol, on rentals returned in the last ${E.days} days.</p></div><label class="inline"><span>Period</span><select id="ePeriod" data-live="period">${options([[7, 'Last 7 days'], [30, 'Last 30 days'], [90, 'Last 90 days']], E.days)}</select></label></div>
    ${save > 1 ? `<p class="lead">The ${esc(a.carModel)} caused the most: ${num(a.kg)} kg. The same distance in the ${esc(best.carModel)} would have caused ${num(save)} kg less.</p>` : ''}
    ${km ? `<table class="stack emi"><thead><tr><th>Car</th><th class="barcol">CO2</th><th class="n">kg</th><th class="n">Distance</th><th class="n">Litres</th><th class="n">Litres per 100 km</th><th class="n">CO2 per km</th></tr></thead><tbody>${rows.map(r => `<tr><td data-l="Car"><a href="#/cars/${r.carID}" class="mini">${drawCar(r)}${esc(r.carModel)}</a></td><td class="barcol" aria-hidden="true"><i style="width:${(r.kg / most * 100).toFixed(1)}%"></i></td><td data-l="CO2 (kg)" class="n">${num(r.kg)}</td><td data-l="Distance" class="n">${num(r.km)} km</td><td data-l="Litres" class="n">${num(r.litres)}</td><td data-l="Litres per 100 km" class="n">${num(r.fuelEfficiency, 2)}</td><td data-l="CO2 per km" class="n">${num(r.averageCO2Emitted)} g</td></tr>`).join('')}</tbody></table>` : '<p class="empty">No cars were returned in this period.</p>'}
    <p class="quiet wide">How it is worked out: distance × litres per 100 km gives the petrol used, and each litre of petrol gives about 2.35 kg of CO2 (US EPA figure). The fuel use of each car is a sample value, not the maker’s figure.</p>`;
}
changes.period = (el, e) => { if (e.type !== 'change') return; E.days = Number(el.value); app.render(); $('ePeriod').focus(); };

export function promotionsPage() {
  const rows = q('SELECT p.*, (SELECT COUNT(*) FROM rental r WHERE r.promotionID = p.promotionID AND r.status <> \'cancelled\') AS n FROM promotion p ORDER BY promotionID');
  $('page').innerHTML = `<div class="head"><div><h1>Promotions</h1><p>The best promotion that fits is suggested when a car is booked. Bookings already made keep their discount.</p></div></div>
    <ul class="promos">${rows.map(p => `<li class="${p.active ? '' : 'off'}"><form data-form="promo" data-live="promo" data-id="${p.promotionID}" novalidate><div><h2>${esc(p.descriptionForPromo.split(' - ')[0])}</h2><p>${R.RULES[p.rule]}. ${p.n ? `Used on ${plural(p.n, 'rental')}` : 'Not used yet'}.</p><p class="msg" role="alert"></p></div>
      <label class="f small" data-f="discount"><span>Discount (%)</span>${input('discount', p.discount, 'inputmode="decimal"')}</label><label class="switch"><input type="checkbox" name="active"${p.active ? ' checked' : ''}><span>${p.active ? 'On' : 'Off'}</span></label></form></li>`).join('')}</ul>`;
}
changes.promo = (f, e) => { if (e.type === 'change') { const { name } = e.target; f.requestSubmit(); if (!f.isConnected) document.querySelector(`[data-form=promo][data-id="${f.dataset.id}"] [name=${name}]`)?.focus(); } };
forms.promo = (v, f) => app.commit(() => R.savePromotion(app.db, Number(f.dataset.id), { discount: v.discount, active: !!v.active }), 'Promotion saved.');
void actions;
