// Each car's own page, with the large drawing.
import { $, esc, rm, rm0, num, plural, field, input, select, dialog, closeDialog, ask, icon, actions, forms, changes } from './ui.js';
import { app, q, one, CAR, branches } from './state.js';
import * as D from './dates.js';
import * as R from './rules.js';
import { drawCar, PAINT, BODIES } from './cars.js';
import { badge } from './rental.js';

const S = { from: null, to: null, last: null, branch: '' };
export function showroomPage(id) {
  const t = app.today; if (!S.from || S.from < t) { S.from = t; S.to = S.to && S.to >= t ? S.to : D.add(t, 2); }
  const cars = q(`${CAR} ORDER BY car.locationID, car.carID`);
  if (!cars.length) { $('page').innerHTML = `<div class="head"><h1>No cars yet</h1></div><button class="b go" data-act="carForm">Add a car</button>`; return; }
  const free = new Set(R.freeCars(app.db, t, S.from, S.to)), c = cars.find(x => x.carID === Number(id)) ?? (id ? null : cars.find(x => free.has(x.carID)) ?? cars[0]);
  if (!c) { $('page').innerHTML = '<div class="head"><h1>This car was not found</h1></div><a class="b" href="#/cars">See all cars</a>'; return; }
  const p = R.price(c.dailyRate, S.from, S.to), mine = R.blocks(app.db, t, c.carID), next = R.nextFree(mine, S.from, p.days), ok = free.has(c.carID), shop = c.status === 'workshop';
  const when = x => (x.status === 'workshop' ? 'In the workshop' : free.has(x.carID) ? `${rm0(x.dailyRate)} a day` : `Free from ${D.short(R.nextFree(R.blocks(app.db, t, x.carID), S.from, p.days))}`);
  const sums = one("SELECT COUNT(*) AS n, COALESCE(SUM(kmDriven),0) AS km FROM rental WHERE carID = ? AND status = 'returned'", [c.carID]), paid = one('SELECT COALESCE(SUM(p.amount),0) AS v FROM payment p JOIN rental r USING (rentalID) WHERE r.carID = ?', [c.carID]).v;
  const said = q('SELECT f.comment, cu.nameCustomer FROM feedback f JOIN rental r USING (rentalID) JOIN customer cu ON cu.customerID = f.customerID WHERE r.carID = ? ORDER BY r.pickUpDate DESC LIMIT 2', [c.carID]);
  $('page').innerHTML = `<div class="head"><h1>${free.size} of ${plural(cars.length, 'car')} free for ${plural(p.days, 'day')}</h1>
    <form class="dates" data-live="showDates" onsubmit="return false">${field('from', 'Pick up', input('from', S.from, `type="date" min="${t}"`))}${field('to', 'Drop off', input('to', S.to, `type="date" min="${S.from}"`))}</form></div>
    <div class="stage"><div class="big${S.last !== c.carID ? ' drive' : ''}">${drawCar(c)}</div><div class="info"><h2>${esc(c.carModel)}</h2><p>${esc(c.color)} ${BODIES[c.bodyType].replace(/^[A-Z](?=[a-z])/, x => x.toLowerCase())}, ${c.year}. ${esc(c.city)}.</p>
      <p class="total"><b>${rm(p.total)}</b>${plural(p.days, 'day')} at ${rm0(c.dailyRate)}</p>
      ${shop ? '<p class="note">In the workshop. It can be booked again when it is back.</p>' : ok ? `<button class="b go" data-act="newBooking" data-car="${c.carID}" data-from="${S.from}" data-to="${S.to}">Book this car</button>` : `<p class="note">Taken on these dates.</p><button class="b go" data-act="showDate" data-from="${next}">Free from ${D.short(next)}: use this date</button>`}
      <button class="b clear" data-act="carForm" data-id="${c.carID}">Edit car</button></div></div>
    <div class="row between strip"><h2>All cars</h2><button class="b clear" data-act="carForm">${icon('plus')}Add a car</button></div>
    <ul class="lot">${cars.map(x => `<li><a href="#/cars/${x.carID}" class="${free.has(x.carID) ? '' : 'busy'}"${x.carID === c.carID ? ' aria-current="page"' : ''}>${drawCar(x)}<b>${esc(x.carModel)}</b><small>${when(x)}</small></a></li>`).join('')}</ul>
    <div class="three"><section><h2>Coming up</h2>${mine.length ? `<ul class="plain">${mine.map(r => `<li><button class="link" data-act="rental" data-id="${r.rentalID}">${esc(r.nameCustomer)}</button><span>${D.span(r.pickUpDate, r.until)}</span>${badge(r)}</li>`).join('')}</ul>` : '<p>No bookings ahead.</p>'}</section>
    <section><h2>Fuel and insurance</h2><dl><dt>Fuel use</dt><dd>${num(c.fuelEfficiency, 2)} litres per 100 km</dd><dt>CO2</dt><dd>${num(c.averageCO2Emitted)} g per km</dd><dt>Insurance</dt><dd>${esc(c.coverage ?? 'None')}</dd></dl></section>
    <section><h2>So far</h2><dl><dt>Finished rentals</dt><dd>${num(sums.n)}</dd><dt>Distance</dt><dd>${num(sums.km)} km</dd><dt>Paid by customers</dt><dd>${rm(paid)}</dd></dl>${said.map(s => `<p class="said">“${esc(s.comment)}” ${esc(s.nameCustomer)}</p>`).join('')}</section></div>`;
  S.last = c.carID;
}
changes.showDates = (f, e) => {
  if (e.type !== 'change') return; const { from, to } = f.elements, name = e.target.name;
  if (D.isDate(from.value) && from.value >= app.today) { const n = D.diff(S.from, S.to); if (from.value !== S.from) { S.from = from.value; S.to = D.add(S.from, n); } else if (D.isDate(to.value) && to.value >= S.from) S.to = D.length(S.from, to.value) > R.MAX_DAYS ? D.add(S.from, R.MAX_DAYS - 1) : to.value; }
  app.render(); document.querySelector(`.dates [name=${name}]`)?.focus();
};
actions.showDate = el => { const n = D.diff(S.from, S.to); S.from = el.dataset.from; S.to = D.add(S.from, n); app.render(); document.querySelector('.info .go')?.focus(); };
actions.carForm = el => {
  const id = Number(el.dataset.id) || null, c = id ? one(`${CAR} WHERE car.carID = ?`, [id]) : { year: app.today.slice(0, 4), color: 'White', bodyType: 'hatch', status: 'active' };
  dialog(id ? `Edit ${c.carModel}` : 'Add a car', `<form data-form="car" data-live="carLook" data-id="${id ?? ''}" novalidate><div class="look" id="look">${drawCar(c)}</div><div class="two">
    ${field('carModel', 'Model', input('carModel', c.carModel, 'maxlength="40" autocomplete="off"'))}${field('bodyType', 'Shape', select('bodyType', Object.entries(BODIES), c.bodyType))}
    ${field('color', 'Colour', select('color', Object.keys(PAINT).map(p => [p, p]), c.color))}${field('year', 'Year', input('year', c.year, 'inputmode="numeric"'))}
    ${field('locationID', 'Branch', select('locationID', branches(), c.locationID))}${field('dailyRate', 'Price a day (RM)', input('dailyRate', c.dailyRate, 'inputmode="decimal"'), id ? 'Bookings already made keep their price.' : '')}
    ${field('fuelEfficiency', 'Fuel use (litres per 100 km)', input('fuelEfficiency', c.fuelEfficiency, 'inputmode="decimal"'), 'CO2 is worked out from this.')}${field('coverage', 'Insurance', select('coverage', R.COVERAGE.map(x => [x, x]), c.coverage))}
    ${id ? field('status', 'Status', select('status', [['active', 'Ready to rent'], ['workshop', 'In the workshop']], c.status)) : ''}</div><p class="msg" role="alert"></p>
    <div class="row end">${id ? `<button type="button" class="b" data-act="removeCar" data-id="${id}">Remove car</button>` : ''}<button class="b go">${id ? 'Save car' : 'Add car'}</button></div></form>`, true);
};
changes.carLook = f => { $('look').innerHTML = drawCar({ bodyType: f.elements.bodyType.value, color: f.elements.color.value }); };
forms.car = (v, f) => { let id = Number(f.dataset.id) || null; const isNew = !id; app.commit(() => { id = R.saveCar(app.db, app.today, v, id); }, isNew ? 'Car added.' : 'Car saved.'); closeDialog(); location.hash = `#/cars/${id}`; };
actions.removeCar = el => { const f = el.closest('form'), n = one('SELECT COUNT(*) AS n FROM rental WHERE carID = ?', [Number(el.dataset.id)]).n; if (n) { R.removeCar(app.db, Number(el.dataset.id)); return; } void f; ask('Remove this car?', 'It has no rentals, so nothing else is lost.', 'Remove car', 'removeCarNow', el.dataset.id); };
actions.removeCarNow = el => { app.commit(() => R.removeCar(app.db, Number(el.dataset.id)), 'Car removed.'); closeDialog(); location.hash = '#/cars'; };
