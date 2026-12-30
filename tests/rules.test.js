import test from 'node:test';
import assert from 'node:assert/strict';
import initSqlJs from 'sql.js';
import { open } from '../js/db.js';
import { build } from '../js/sample.js';
import { QUERIES } from '../js/queries.js';
import * as R from '../js/rules.js';
import * as D from '../js/dates.js';

const SQL = await initSqlJs(), TODAY = '2026-12-30';
const base = build(open(SQL), TODAY).bytes();
const fresh = () => open(SQL, base);
const no = (fn, words) => assert.throws(fn, e => { assert.match(e.message, words); return true; });
const B = { customerID: 1003, carID: 4003, staffID: 2003, pickUpDate: '2026-12-30', dropOffDate: '2027-01-01' };
const newest = db => db.value('SELECT MAX(rentalID) FROM rental');
const at = (db, car, from) => db.value('SELECT rentalID FROM rental WHERE carID = ? AND pickUpDate = ?', [car, from]);

test('dates count both days and cross months, years and leap days', () => {
  assert.equal(D.length('2026-12-30', '2027-01-02'), 4); assert.equal(D.add('2028-02-28', 1), '2028-02-29'); assert.equal(D.diff('2027-03-01', '2027-02-28'), -1);
  assert.equal(D.isDate('2027-02-30'), false); assert.equal(D.isDate(''), false); assert.equal(D.weekday('2027-01-01'), 5);
});
test('prices round to the sen', () => {
  assert.deepEqual(R.price(180, '2027-01-01', '2027-01-03', 25), { days: 3, before: 540, off: 135, total: 405 });
  assert.equal(R.price(99.99, '2027-01-01', '2027-01-03', 15).total, 254.97); assert.equal(R.price(0.1, '2027-01-01', '2027-01-03').total, 0.3);
});
test('the 13 original tables and their columns are all there', () => {
  const db = fresh(), original = { car: 'carID locationID carModel year color', customer: 'customerID nameCustomer cusGender address phoneNo email', customer_preference: 'preferenceID customerID carModel', environmental_impact_report: 'impactReportID carID fuelEfficiency averageCO2Emitted', feedback: 'feedbackID rentalID customerID comment', insurance: 'insuranceID carID coverage', invoice: 'invoiceID rentalID paymentID amount', location: 'locationID city state country', payment: 'paymentID rentalID amount paymentMethod', promotion: 'promotionID descriptionForPromo discount', rental: 'rentalID customerID carID staffID pickUpDate dropOffDate', staff: 'staffID nameStaff staffGender role', support_service: 'requestID customerID rentalID descriptionForSupport status' };
  assert.deepEqual(db.all("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").map(t => t.name), Object.keys(original));
  for (const [t, cols] of Object.entries(original)) { const has = db.all('SELECT name FROM pragma_table_info(?)', [t]).map(c => c.name); for (const c of cols.split(' ')) assert.ok(has.includes(c), `${t}.${c}`); }
});
for (const day of ['2026-12-30', '2027-02-28', '2028-02-29', '2027-06-15', '2027-08-01']) test(`sample data is consistent on ${day}`, () => {
  const db = build(open(SQL), day);
  assert.equal(db.all('PRAGMA foreign_key_check').length, 0);
  assert.equal(db.value(`SELECT COUNT(*) FROM rental a JOIN rental b ON a.carID = b.carID AND a.rentalID < b.rentalID AND a.status <> 'cancelled' AND b.status <> 'cancelled' AND a.pickUpDate <= COALESCE(b.returnedDate, b.dropOffDate) AND COALESCE(a.returnedDate, a.dropOffDate) >= b.pickUpDate`), 0);
  assert.equal(db.value('SELECT COUNT(*) FROM invoice i JOIN payment p USING (paymentID) WHERE i.amount <> p.amount OR i.rentalID <> p.rentalID'), 0);
  for (const r of db.all("SELECT * FROM rental WHERE status = 'returned'")) assert.equal(db.value('SELECT ROUND(SUM(amount),2) FROM payment WHERE rentalID = ?', [r.rentalID]), Math.round((R.price(r.dailyRate, r.pickUpDate, r.dropOffDate, r.discount).total + D.diff(r.dropOffDate, r.returnedDate) * r.dailyRate) * 100) / 100);
  assert.equal(db.value("SELECT COUNT(*) FROM rental WHERE status IN ('booked') AND pickUpDate < ?", [day]), 0); assert.ok(db.value('SELECT COUNT(*) FROM rental') > 120);
  assert.equal(R.freeCars(db, day, day, day).length, 4); assert.equal(db.value('SELECT COUNT(*) FROM feedback'), 14); assert.equal(db.value('SELECT MIN(paymentID) FROM payment'), 8001); assert.equal(db.value('SELECT MIN(rentalID) FROM rental'), 7001);
});
test('a free car can be booked, and the last and first free day work', () => {
  const db = fresh(); const id = R.book(db, TODAY, { ...B, dropOffDate: '2027-01-02' }); assert.equal(R.rental(db, id).status, 'booked'); // the next booking starts on 3 Jan
  R.book(db, TODAY, { ...B, pickUpDate: '2027-01-06', dropOffDate: '2027-01-06' });
});
test('a double booking is refused by the app and by the database itself', () => {
  const db = fresh(), n = db.value('SELECT COUNT(*) FROM rental');
  no(() => R.book(db, TODAY, { ...B, dropOffDate: '2027-01-03' }), /Arjun Ong has the Ford Mustang from 3 Jan to 5 Jan/);
  no(() => R.book(db, TODAY, { ...B, pickUpDate: '2027-01-04', dropOffDate: '2027-01-04' }), /Arjun Ong/); no(() => R.book(db, TODAY, { ...B, dropOffDate: '2027-01-20' }), /Arjun Ong/);
  no(() => db.insert('rental', { ...B, dropOffDate: '2027-01-03', dailyRate: 1, bookedOn: TODAY }), /already booked/);
  no(() => db.run("UPDATE rental SET dropOffDate = '2027-01-09' WHERE rentalID = ?", [at(db, 4001, '2026-12-28')]), /already booked/);
  assert.equal(db.value('SELECT COUNT(*) FROM rental'), n);
});
test('wrong bookings are refused with a clear reason', () => {
  const db = fresh();
  no(() => R.book(db, TODAY, { ...B, pickUpDate: '' }), /pick-up date/); no(() => R.book(db, TODAY, { ...B, dropOffDate: '2026-12-29' }), /before/); no(() => R.book(db, TODAY, { ...B, pickUpDate: '2026-12-26', dropOffDate: '2026-12-28' }), /passed/);
  no(() => R.book(db, TODAY, { ...B, carID: 4012 }), /workshop/); no(() => R.book(db, TODAY, { ...B, customerID: 9 }), /customer/); no(() => R.book(db, TODAY, { ...B, carID: 1 }), /Choose a car/); no(() => R.book(db, TODAY, { ...B, pickUpDate: '2027-03-01', dropOffDate: '2027-06-01' }), /60 days/);
});
test('a late car stays taken until it is returned, and late days are charged', () => {
  const db = fresh(), id = at(db, 4009, '2026-12-26'), r = R.rental(db, id);
  no(() => R.book(db, TODAY, { ...B, carID: 4009, dropOffDate: TODAY }), /Mei Tan/); assert.equal(R.lateDays(r, TODAY), 1);
  no(() => R.takeBack(db, TODAY, id, { kmDriven: 300 }), /pays/); assert.equal(R.rental(db, id).status, 'out', 'nothing half saved');
  const paid = db.value('SELECT SUM(amount) FROM payment WHERE rentalID = ?', [id]); R.takeBack(db, TODAY, id, { kmDriven: '300', paymentMethod: 'Cash' });
  assert.equal(db.value('SELECT SUM(amount) FROM payment WHERE rentalID = ?', [id]), paid + 200); R.book(db, TODAY, { ...B, carID: 4009, dropOffDate: TODAY });
});
test('an early return frees the car on the same day', () => {
  const db = fresh(), id = at(db, 4001, '2026-12-28'); R.takeBack(db, TODAY, id, { kmDriven: 0 }); R.handOver(db, TODAY, R.book(db, TODAY, { ...B, carID: 4001, dropOffDate: TODAY }), 'Cash');
});
test('distance must be a sensible whole number', () => {
  const db = fresh(), id = at(db, 4001, '2026-12-28'); for (const km of ['', '-5', '1.5', 'abc', null]) no(() => R.takeBack(db, TODAY, id, { kmDriven: km }), /whole kilometres/); no(() => R.takeBack(db, TODAY, id, { kmDriven: 99999 }), /more than/);
});
test('hand-over: right day, car present, payment and invoice match', () => {
  const db = fresh(); no(() => R.handOver(db, TODAY, at(db, 4006, '2027-01-01'), 'Cash'), /Pick-up is on 1 Jan/);
  const id = at(db, 4002, TODAY); no(() => R.handOver(db, TODAY, id, 'Seashells'), /pays/); R.handOver(db, TODAY, id, 'Cash'); no(() => R.handOver(db, TODAY, id, 'Cash'), /already/);
  const r = R.rental(db, id), i = db.get('SELECT i.amount, p.amount AS paid FROM invoice i JOIN payment p USING (paymentID) WHERE i.rentalID = ?', [id]); assert.equal(i.amount, i.paid); assert.equal(i.paid, R.price(r.dailyRate, r.pickUpDate, r.dropOffDate, r.discount).total);
  const next = '2027-01-07'; assert.match(R.handOverProblem(db, next, R.rental(db, at(db, 4002, '2027-01-06'))), /not returned/);
});
test('extending checks the next booking and charges the extra days', () => {
  const db = fresh(), id = at(db, 4001, '2026-12-28'); no(() => R.extend(db, TODAY, id, '2027-01-04', 'Cash'), /Jason Lim/); no(() => R.extend(db, TODAY, id, '2026-12-31', 'Cash'), /after 31 Dec/);
  const n = db.value('SELECT COUNT(*) FROM payment'); R.extend(db, TODAY, id, '2027-01-02', 'Cash'); assert.equal(db.value('SELECT amount FROM payment ORDER BY paymentID DESC LIMIT 1'), 360); assert.equal(db.value('SELECT COUNT(*) FROM payment'), n + 1);
});
test('changing a booking: own dates do not clash, a new car brings its price, started rentals are locked', () => {
  const db = fresh(), id = at(db, 4006, '2027-01-01'); R.change(db, TODAY, id, { carID: 4006, pickUpDate: '2027-01-02', dropOffDate: '2027-01-04' }); R.change(db, TODAY, id, { carID: 4003, pickUpDate: '2027-01-06', dropOffDate: '2027-01-07' });
  assert.equal(R.rental(db, id).dailyRate, 620); no(() => R.change(db, TODAY, at(db, 4001, '2026-12-28'), B), /not started/); no(() => R.cancel(db, at(db, 4001, '2026-12-28')), /not started/);
  R.cancel(db, id); R.book(db, TODAY, { ...B, pickUpDate: '2027-01-06', dropOffDate: '2027-01-07' });
});
test('promotions follow their rules', () => {
  const db = fresh(), names = b => R.promotionsFor(db, { bookedOn: TODAY, ...b }).map(p => p.rule); const newbie = R.saveCustomer(db, { nameCustomer: 'New Person', phoneNo: '555-9999' });
  assert.deepEqual(names({ customerID: newbie, pickUpDate: '2027-01-01', dropOffDate: '2027-01-03' }), ['weekend']); assert.deepEqual(names({ customerID: newbie, pickUpDate: '2027-01-01', dropOffDate: '2027-01-04' }), []);
  assert.deepEqual(names({ customerID: newbie, pickUpDate: '2027-01-29', dropOffDate: '2027-01-29' }), ['early', 'weekend']); assert.deepEqual(names({ customerID: newbie, pickUpDate: '2027-01-28', dropOffDate: '2027-01-28' }), []);
  no(() => R.book(db, TODAY, { ...B, customerID: newbie, promotionID: 13004 }), /does not fit/); no(() => R.book(db, TODAY, { ...B, promotionID: 13001 }), /does not fit/);
  const id = R.book(db, TODAY, { ...B, customerID: newbie, pickUpDate: '2027-01-08', dropOffDate: '2027-01-09', promotionID: 13003 }); R.savePromotion(db, 13003, { discount: 50, active: 0 });
  R.change(db, TODAY, id, { carID: 4003, pickUpDate: '2027-01-08', dropOffDate: '2027-01-08', promotionID: 13003 }); assert.equal(R.rental(db, id).discount, 10, 'keeps the promised discount'); no(() => R.savePromotion(db, 13003, { discount: 0, active: 1 }), /1 to 90/);
});
test('customers: checks, no duplicate email, history is protected', () => {
  const db = fresh(); for (const [c, w] of [[{ nameCustomer: ' ' }, /name/], [{ nameCustomer: 'A', phoneNo: '1' }, /phone/], [{ nameCustomer: 'A', phoneNo: '555-0000', email: 'a@b' }, /incomplete/], [{ nameCustomer: 'A', phoneNo: '555-0000', email: 'AINA.rahman@example.com' }, /already uses/]]) no(() => R.saveCustomer(db, c), w);
  no(() => R.removeCustomer(db, 1001), /record is kept/); no(() => db.run('DELETE FROM customer WHERE customerID = 1001'), /FOREIGN KEY/); const id = R.saveCustomer(db, { nameCustomer: "O'Neil <b>", phoneNo: '555-0000', carModel: 'Mazda 3' }); assert.equal(R.rental(db, newest(db)).rentalID > 0, true); R.removeCustomer(db, id); assert.equal(db.value('SELECT COUNT(*) FROM customer_preference WHERE customerID = ?', [id]), 0);
});
test('cars: checks, workshop, removal, and CO2 follows fuel use', () => {
  const db = fresh(), c = { locationID: 3001, carModel: 'Test Car', year: '2025', color: 'Red', bodyType: 'suv', dailyRate: '99.5', fuelEfficiency: '10', coverage: 'Full Coverage' };
  for (const [x, w] of [[{ carModel: '' }, /model/], [{ year: '1800' }, /year/], [{ year: '2020.5' }, /year/], [{ dailyRate: '0' }, /price/], [{ dailyRate: '' }, /price/], [{ fuelEfficiency: '99' }, /litres/]]) no(() => R.saveCar(db, TODAY, { ...c, ...x }), w);
  const id = R.saveCar(db, TODAY, c); assert.equal(db.value('SELECT averageCO2Emitted FROM environmental_impact_report WHERE carID = ?', [id]), 234.77); R.removeCar(db, id); no(() => R.removeCar(db, 4001), /record is kept/); no(() => R.saveCar(db, TODAY, { ...c, status: 'workshop' }, 4001), /with a customer/);
});
test('next free date really is free for the whole rental', () => {
  const db = fresh(); for (const { carID } of db.all('SELECT carID FROM car')) { const list = R.blocks(db, TODAY, carID); for (let n = 1; n < 12; n++) { const f = R.nextFree(list, TODAY, n); assert.equal(R.clash(list, f, D.add(f, n - 1)), undefined); } }
});
test('emissions add up from the recorded distance', () => {
  const db = fresh(), rows = R.emissions(db, '2026-10-01', TODAY); assert.equal(rows.reduce((n, r) => n + r.km, 0), db.value("SELECT SUM(kmDriven) FROM rental WHERE returnedDate BETWEEN '2026-10-01' AND ?", [TODAY]));
  for (const r of rows) assert.ok(Math.abs(r.kg - r.litres * R.CO2_PER_LITRE / 1000) < 1); assert.equal(R.emissions(db, '2020-01-01', '2020-01-02').length, 14);
});
test('rules still hold after saving and reopening', () => {
  const db = open(SQL, fresh().bytes()); db.bytes(); no(() => db.run('DELETE FROM customer WHERE customerID = 1001'), /FOREIGN KEY/); assert.equal(db.value('PRAGMA user_version'), 1);
});
test('all 10 original queries run on the new database', () => {
  assert.equal(QUERIES.filter(q => q.original && !q.change).length, 10); for (const q of QUERIES.filter(q => !q.change)) { const rows = fresh().all(q.sql); assert.ok(rows.length > 0, q.name); }
});
