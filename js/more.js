// Support, emissions and promotions.
import { $, esc, num, chips, refocus, options, input, actions, forms, changes } from './ui.js';
import { app, q } from './state.js';
import * as D from './dates.js';
import * as R from './rules.js';
import { drawCar } from './cars.js';

const P = { view: 'open', shown: 6 };
export function supportPage() {
  const rows = q('SELECT s.*, c.nameCustomer, car.carModel, car.color, car.bodyType FROM support_service s JOIN customer c USING (customerID) JOIN rental r USING (rentalID) JOIN car USING (carID) ORDER BY s.requestID DESC');
  const said = q('SELECT f.*, c.nameCustomer, car.carModel, car.color, car.bodyType FROM feedback f JOIN customer c USING (customerID) JOIN rental r USING (rentalID) JOIN car USING (carID) ORDER BY r.returnedDate DESC, f.feedbackID DESC'), open = rows.filter(r => r.status !== 'Resolved'), list = P.view === 'said' ? said : P.view === 'open' ? open : rows.filter(r => r.status === 'Resolved');
  const line = r => `<li class="item">${drawCar(r)}<span><b>${esc(r.comment ?? r.descriptionForSupport)}</b><small><button class="link" data-act="rental" data-id="${r.rentalID}">${esc(r.nameCustomer)}</button></small></span>${r.requestID ? `<select aria-label="Status of the request from ${esc(r.nameCustomer)}" data-live="support" data-id="${r.requestID}">${options(R.SUPPORT.map(s => [s, s]), r.status)}</select>` : ''}</li>`;
  $('page').innerHTML = `<div class="head"><h1>${open.length ? `${open.length} ${open.length === 1 ? 'request' : 'requests'} to answer` : 'All requests are answered'}</h1></div>${chips('supportView', 'Show', [['open', 'To answer'], ['done', 'Answered'], ['said', 'Feedback']], P.view)}
    <section class="panel">${list.length ? `<ul class="list">${list.slice(0, P.shown).map(line).join('')}</ul>${list.length > P.shown ? `<button class="b soft-b more" data-act="moreSupport">Show all ${list.length}</button>` : ''}` : '<p class="empty">Nothing here. New requests are added from a rental.</p>'}</section>`;
}
actions.supportView = el => { P.view = el.dataset.id; P.shown = 6; app.render(); refocus(el); };
actions.moreSupport = () => { P.shown = Infinity; app.render(); };
changes.support = (el, e) => { if (e.type !== 'change') return; app.commit(() => R.setSupport(app.db, Number(el.dataset.id), el.value), `Request is now ${el.value.toLowerCase()}.`); (document.querySelector(`[data-live=support][data-id="${el.dataset.id}"]`) ?? document.querySelector('.chips [aria-pressed=true]'))?.focus(); };

const E = { days: 30, all: false };
export function emissionsPage() {
  const t = app.today, rows = R.emissions(app.db, D.add(t, 1 - E.days), t), sum = k => rows.reduce((n, r) => n + r[k], 0), km = sum('km'), most = Math.max(1, ...rows.map(r => r.kg)), list = E.all ? rows : rows.slice(0, 5);
  $('page').innerHTML = `<div class="head"><div><h1>${num(sum('kg'))} kg of CO2</h1><p>From ${num(km)} km of driving</p></div><select id="ePeriod" data-live="period" aria-label="Period">${options([[7, 'Last 7 days'], [30, 'Last 30 days'], [90, 'Last 90 days']], E.days)}</select></div>
    <section class="panel">${km ? `<ul class="list emi">${list.map(r => `<li><a class="item" href="#/cars/${r.carID}">${drawCar(r)}<b>${esc(r.carModel)}</b><i aria-hidden="true"><i style="width:${(r.kg / most * 100).toFixed(1)}%"></i></i><span class="amt">${num(r.kg)} kg</span>${E.all ? `<small>${num(r.km)} km, ${num(r.averageCO2Emitted)} g per km</small>` : ''}</a></li>`).join('')}</ul>
    <button class="b soft-b more" data-act="allEmissions" aria-expanded="${E.all}">${E.all ? 'Show less' : `Show all ${rows.length} cars`}</button>` : '<p class="empty">No cars were returned in this period.</p>'}</section>
    <p class="soft foot">Each litre of petrol gives about 2.35 kg of CO2 (US EPA). The fuel use of each car is a sample value.</p>`;
}
actions.allEmissions = () => { E.all = !E.all; app.render(); document.querySelector('[data-act=allEmissions]')?.focus(); };
changes.period = (el, e) => { if (e.type !== 'change') return; E.days = Number(el.value); app.render(); $('ePeriod').focus(); };

export function promotionsPage() {
  const rows = q('SELECT * FROM promotion ORDER BY active DESC, promotionID');
  $('page').innerHTML = `<div class="head"><div><h1>Promotions</h1><p>The best one that fits is added to each booking.</p></div></div>
    <section class="panel"><ul class="list promos">${rows.map(p => `<li class="${p.active ? '' : 'off'}"><form data-form="promo" data-live="promo" data-id="${p.promotionID}" novalidate><div><b>${esc(p.descriptionForPromo.split(' - ')[0])}</b><small>${R.RULES[p.rule]}</small><p class="msg" role="alert"></p></div>
      <label class="pct" data-f="discount"><span class="sr">Discount in percent</span>${input('discount', p.discount, 'inputmode="decimal"')}<span aria-hidden="true">%</span></label><label class="switch"><input type="checkbox" name="active"${p.active ? ' checked' : ''}><span class="sr">Use ${esc(p.descriptionForPromo.split(' - ')[0])}</span></label></form></li>`).join('')}</ul></section>`;
}
changes.promo = (f, e) => { if (e.type === 'change') { const { name } = e.target; f.requestSubmit(); if (!f.isConnected) document.querySelector(`[data-form=promo][data-id="${f.dataset.id}"] [name=${name}]`)?.focus(); } };
forms.promo = (v, f) => app.commit(() => R.savePromotion(app.db, Number(f.dataset.id), { discount: v.discount, active: !!v.active }), 'Promotion saved.');
