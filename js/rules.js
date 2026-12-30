// Every rule of the rental desk. Nothing here touches the page, so it can be tested on its own.
import * as D from './dates.js';

export class Problem extends Error { constructor(message, field) { super(message); this.field = field; } }
const stop = (message, field) => { throw new Problem(message, field); };
export const METHODS = ['Credit Card', 'Debit Card', 'Cash', 'Online Transfer'];
export const COVERAGE = ['Full Coverage', 'Liability Only'];
export const SUPPORT = ['Pending', 'In Progress', 'Resolved'];
export const MAX_DAYS = 60;
export const MAX_KM_A_DAY = 1500;
// One US gallon of petrol gives 8,887 g of CO2 (US EPA). One gallon is 3.785 litres.
export const CO2_PER_LITRE = 8887 / 3.785411784;
export const co2 = litresPer100km => Math.round(litresPer100km * CO2_PER_LITRE) / 100;
const cents = n => Math.round(n * 100) / 100;

export function price(rate, from, to, percent = 0) {
  const days = D.length(from, to), before = cents(days * rate), off = cents(before * percent / 100);
  return { days, before, off, total: cents(before - off) };
}

/* ---------- is a car free? ---------- */
// A car that is late stays taken until it is really back.
const BLOCKS = `SELECT r.*, c.nameCustomer, CASE WHEN r.status = 'out' AND r.dropOffDate < :today THEN :today ELSE r.dropOffDate END AS until
  FROM rental r JOIN customer c USING (customerID) WHERE r.status IN ('booked','out')`;
export const blocks = (db, today, carID) => db.all(`${BLOCKS}${carID ? ' AND r.carID = :car' : ''} ORDER BY r.pickUpDate`, { ':today': today, ...(carID && { ':car': carID }) });
export const clash = (list, from, to, ignore) => list.find(r => r.rentalID !== ignore && r.pickUpDate <= to && r.until >= from);
export function nextFree(list, from, days = 1) { let f = from, r; while ((r = clash(list, f, D.add(f, days - 1)))) f = D.add(r.until, 1); return f; }
export const freeCars = (db, today, from, to) => {
  const all = blocks(db, today);
  return db.all("SELECT carID FROM car WHERE status = 'active'").filter(c => !clash(all.filter(r => r.carID === c.carID), from, to)).map(c => c.carID);
};

function checkDates(from, to) {
  if (!D.isDate(from)) stop('Choose a pick-up date.', 'pickUpDate');
  if (!D.isDate(to)) stop('Choose a drop-off date.', 'dropOffDate');
  if (to < from) stop('The drop-off date is before the pick-up date.', 'dropOffDate');
  if (D.length(from, to) > MAX_DAYS) stop(`A rental can be ${MAX_DAYS} days at most.`, 'dropOffDate');
}
export function checkCar(db, today, { carID, pickUpDate, dropOffDate }, ignore) {
  const car = db.get('SELECT * FROM car WHERE carID = ?', [carID]) ?? stop('Choose a car.', 'carID');
  checkDates(pickUpDate, dropOffDate);
  if (car.status === 'workshop') stop(`The ${car.carModel} is in the workshop.`, 'carID');
  const r = clash(blocks(db, today, car.carID), pickUpDate, dropOffDate, ignore);
  if (r) stop(`${r.nameCustomer} has the ${car.carModel} from ${D.span(r.pickUpDate, r.until)}.`.replace(/from (\S+ \S+)\.$/, 'on $1.'), 'pickUpDate');
  return car;
}

/* ---------- promotions ---------- */
export const RULES = {
  any: 'All rentals',
  early: 'Booked at least 30 days before pick-up',
  weekend: 'Every day is a Friday, Saturday or Sunday',
  repeat: 'The customer has completed a rental before',
};
export function promotionFits(db, promo, { customerID, pickUpDate, dropOffDate, bookedOn }) {
  if (promo.rule === 'early') return D.diff(bookedOn, pickUpDate) >= 30;
  if (promo.rule === 'weekend') { for (let d = pickUpDate; d <= dropOffDate; d = D.add(d, 1)) if (![5, 6, 0].includes(D.weekday(d))) return false; return true; }
  if (promo.rule === 'repeat') return !!customerID && db.value("SELECT COUNT(*) FROM rental WHERE customerID = ? AND status = 'returned' AND returnedDate <= ?", [customerID, bookedOn]) > 0;
  return true;
}
// The promotions that fit a booking, biggest discount first.
export const promotionsFor = (db, booking) => db.all('SELECT * FROM promotion WHERE active = 1 ORDER BY discount DESC, promotionID').filter(p => promotionFits(db, p, booking));
function takePromotion(db, id, booking, kept) {
  if (!id) return { promotionID: null, discount: 0 };
  const p = db.get('SELECT * FROM promotion WHERE promotionID = ?', [id]) ?? stop('Choose a promotion from the list.', 'promotionID');
  // A booking keeps the discount it was promised, even if the promotion has ended since.
  if ((!p.active && kept?.promotionID !== p.promotionID) || !promotionFits(db, p, booking)) stop('This promotion does not fit these dates or this customer.', 'promotionID');
  return { promotionID: p.promotionID, discount: kept?.promotionID === p.promotionID ? kept.discount : p.discount };
}

/* ---------- rentals ---------- */
export const rental = (db, id) => db.get(`SELECT r.*, c.nameCustomer, c.phoneNo, car.carModel, car.color, car.bodyType, car.status AS carStatus, l.city, s.nameStaff, p.descriptionForPromo, e.fuelEfficiency, e.averageCO2Emitted
  FROM rental r JOIN customer c USING (customerID) JOIN car USING (carID) JOIN location l USING (locationID) JOIN staff s USING (staffID)
  LEFT JOIN promotion p USING (promotionID) LEFT JOIN environmental_impact_report e ON e.carID = r.carID WHERE r.rentalID = ?`, [id]) ?? stop('This rental was not found.');
const method = m => (METHODS.includes(m) ? m : stop('Choose how the customer pays.', 'paymentMethod'));
function charge(db, rentalID, amount, paymentMethod, paidOn, descriptionForInvoice) {
  const paymentID = db.insert('payment', { rentalID, amount, paymentMethod: method(paymentMethod), paidOn });
  db.insert('invoice', { rentalID, paymentID, amount, descriptionForInvoice });
}

export const book = (db, today, b) => db.tx(() => {
  if (!db.get('SELECT 1 FROM customer WHERE customerID = ?', [b.customerID])) stop('Choose a customer.', 'customerID');
  if (!db.get('SELECT 1 FROM staff WHERE staffID = ?', [b.staffID])) stop('Choose who is making the booking.', 'staffID');
  const car = checkCar(db, today, b);
  if (b.pickUpDate < today) stop('The pick-up date has already passed.', 'pickUpDate');
  return db.insert('rental', { customerID: b.customerID, carID: car.carID, staffID: b.staffID, pickUpDate: b.pickUpDate, dropOffDate: b.dropOffDate, dailyRate: car.dailyRate, bookedOn: today, ...takePromotion(db, b.promotionID, { ...b, bookedOn: today }) });
});

export const change = (db, today, id, b) => db.tx(() => {
  const r = rental(db, id);
  if (r.status !== 'booked') stop('Only a booking that has not started can be changed.');
  const car = checkCar(db, today, b, id);
  if (b.pickUpDate < today && b.pickUpDate !== r.pickUpDate) stop('The pick-up date has already passed.', 'pickUpDate');
  if (b.dropOffDate < today) stop('The drop-off date has already passed.', 'dropOffDate');
  const promo = takePromotion(db, b.promotionID, { ...r, ...b }, r), rate = car.carID === r.carID ? r.dailyRate : car.dailyRate;
  db.run('UPDATE rental SET carID = ?, pickUpDate = ?, dropOffDate = ?, dailyRate = ?, promotionID = ?, discount = ? WHERE rentalID = ?', [car.carID, b.pickUpDate, b.dropOffDate, rate, promo.promotionID, promo.discount, id]);
});

// Why a booked car can't be handed over right now, or null.
export function handOverProblem(db, today, r) {
  if (r.status !== 'booked') return 'This booking has already started or ended.';
  if (r.pickUpDate > today) return `Pick-up is on ${D.short(r.pickUpDate)}.`;
  if (r.dropOffDate < today) return 'These dates have passed. Change or cancel the booking.';
  if (r.carStatus === 'workshop') return 'This car is in the workshop. Change the booking to another car.';
  const out = db.get("SELECT nameCustomer FROM rental JOIN customer USING (customerID) WHERE carID = ? AND status = 'out'", [r.carID]);
  return out ? `${out.nameCustomer} has not returned this car yet.` : null;
}
export const handOver = (db, today, id, paymentMethod) => db.tx(() => {
  const r = rental(db, id), why = handOverProblem(db, today, r); if (why) stop(why);
  const p = price(r.dailyRate, r.pickUpDate, r.dropOffDate, r.discount);
  charge(db, id, p.total, paymentMethod, today, `${p.days} ${p.days === 1 ? 'day' : 'days'}, ${D.span(r.pickUpDate, r.dropOffDate)}`);
  db.run("UPDATE rental SET status = 'out' WHERE rentalID = ?", [id]);
});

export const lateDays = (r, today) => (r.status === 'out' ? Math.max(0, D.diff(r.dropOffDate, today)) : 0);
export const extend = (db, today, id, dropOffDate, paymentMethod) => db.tx(() => {
  const r = rental(db, id);
  if (r.status !== 'out') stop('Only a car that is out can be extended.');
  if (!D.isDate(dropOffDate) || dropOffDate <= r.dropOffDate) stop(`Choose a date after ${D.short(r.dropOffDate)}.`, 'dropOffDate');
  if (dropOffDate < today) stop('Choose today or a later date.', 'dropOffDate');
  checkCar(db, today, { carID: r.carID, pickUpDate: r.pickUpDate, dropOffDate }, id);
  const from = D.add(r.dropOffDate, 1), p = price(r.dailyRate, from, dropOffDate);
  charge(db, id, p.total, paymentMethod, today, `Extended by ${p.days} ${p.days === 1 ? 'day' : 'days'}`);
  db.run('UPDATE rental SET dropOffDate = ? WHERE rentalID = ?', [dropOffDate, id]);
});

export const takeBack = (db, today, id, { kmDriven, paymentMethod }) => db.tx(() => {
  const r = rental(db, id); if (r.status !== 'out') stop('This car is not out with a customer.');
  const most = D.length(r.pickUpDate, today) * MAX_KM_A_DAY, km = String(kmDriven ?? '').trim();
  if (!/^\d+$/.test(km)) stop('Enter the distance in whole kilometres, for example 240.', 'kmDriven');
  if (Number(km) > most) stop(`That is more than ${most.toLocaleString('en-MY')} km. Check the distance.`, 'kmDriven');
  const late = lateDays(r, today);
  if (late) charge(db, id, cents(late * r.dailyRate), paymentMethod, today, `${late} late ${late === 1 ? 'day' : 'days'}`);
  db.run("UPDATE rental SET status = 'returned', returnedDate = ?, kmDriven = ? WHERE rentalID = ?", [today, Number(km), id]);
});
export const cancel = (db, id) => db.tx(() => {
  if (rental(db, id).status !== 'booked') stop('Only a booking that has not started can be cancelled.');
  db.run("UPDATE rental SET status = 'cancelled' WHERE rentalID = ?", [id]);
});

/* ---------- customers, cars and the rest ---------- */
const text = (v, field, message, most = 120) => { const t = String(v ?? '').trim().replace(/\s+/g, ' '); if (!t) stop(message, field); if (t.length > most) stop(`Use ${most} characters or fewer.`, field); return t; };
export const saveCustomer = (db, c, id) => db.tx(() => {
  const email = String(c.email ?? '').trim(), phoneNo = String(c.phoneNo ?? '').trim();
  const row = { nameCustomer: text(c.nameCustomer, 'nameCustomer', 'Enter the customer’s name.', 60), cusGender: ['F', 'M'].includes(c.cusGender) ? c.cusGender : null, address: String(c.address ?? '').trim().slice(0, 200) || null, phoneNo, email: email || null };
  if (!/^[\d +()-]{7,20}$/.test(phoneNo)) stop('Enter a phone number, for example 555-0101.', 'phoneNo');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) stop('This email address looks incomplete.', 'email');
  if (email && db.get('SELECT 1 FROM customer WHERE lower(email) = lower(?) AND customerID <> ?', [email, id ?? 0])) stop('Another customer already uses this email.', 'email');
  if (!id) id = db.insert('customer', row);
  else db.run('UPDATE customer SET nameCustomer = ?, cusGender = ?, address = ?, phoneNo = ?, email = ? WHERE customerID = ?', [...Object.values(row), id]);
  if ('carModel' in c) { db.run('DELETE FROM customer_preference WHERE customerID = ?', [id]); if (c.carModel) db.insert('customer_preference', { customerID: id, carModel: c.carModel }); }
  return id;
});
export const removeCustomer = (db, id) => {
  const n = db.value('SELECT COUNT(*) FROM rental WHERE customerID = ?', [id]);
  if (n) stop(`This customer has ${n} ${n === 1 ? 'rental' : 'rentals'}, so the record is kept.`);
  db.run('DELETE FROM customer WHERE customerID = ?', [id]);
};
const number = (v, field, message, low, high) => { const n = Number(String(v).trim() || NaN); return n >= low && n <= high ? cents(n) : stop(message, field); };
export const saveCar = (db, today, c, id) => db.tx(() => {
  const row = { locationID: Number(c.locationID), carModel: text(c.carModel, 'carModel', 'Enter the car’s model.', 40), year: number(c.year, 'year', 'Enter a year from 1990 to next year.', 1990, Number(today.slice(0, 4)) + 1), color: c.color, bodyType: c.bodyType, dailyRate: number(c.dailyRate, 'dailyRate', 'Enter a daily price from RM1 to RM5,000.', 1, 5000), status: c.status === 'workshop' ? 'workshop' : 'active' };
  if (!Number.isInteger(row.year)) stop('Enter a year from 1990 to next year.', 'year');
  const fuel = number(c.fuelEfficiency, 'fuelEfficiency', 'Enter litres per 100 km, from 1 to 30.', 1, 30), cover = COVERAGE.includes(c.coverage) ? c.coverage : COVERAGE[0];
  if (!db.get('SELECT 1 FROM location WHERE locationID = ?', [row.locationID])) stop('Choose a branch.', 'locationID');
  if (id) {
    if (row.status === 'workshop' && db.get("SELECT 1 FROM rental WHERE carID = ? AND status = 'out'", [id])) stop('This car is with a customer. Take it back first.', 'status');
    db.run(`UPDATE car SET ${Object.keys(row).map(k => k + ' = ?').join(', ')} WHERE carID = ?`, [...Object.values(row), id]);
    db.run('DELETE FROM insurance WHERE carID = ?', [id]); db.run('DELETE FROM environmental_impact_report WHERE carID = ?', [id]);
  } else id = db.insert('car', row);
  db.insert('insurance', { carID: id, coverage: cover }); db.insert('environmental_impact_report', { carID: id, fuelEfficiency: fuel, averageCO2Emitted: co2(fuel) });
  return id;
});
export const removeCar = (db, id) => {
  const n = db.value('SELECT COUNT(*) FROM rental WHERE carID = ?', [id]);
  if (n) stop(`This car has ${n} ${n === 1 ? 'rental' : 'rentals'}, so the record is kept. Move it to the workshop instead.`);
  db.run('DELETE FROM car WHERE carID = ?', [id]);
};
export const savePromotion = (db, id, { discount, active }) => db.run('UPDATE promotion SET discount = ?, active = ? WHERE promotionID = ?', [number(discount, 'discount', 'Enter a discount from 1 to 90 percent.', 1, 90), active ? 1 : 0, id]);
export const addFeedback = (db, id, comment) => { const r = rental(db, id); if (r.status !== 'returned') stop('Feedback can be added after the car is returned.', 'comment'); return db.insert('feedback', { rentalID: id, customerID: r.customerID, comment: text(comment, 'comment', 'Write the customer’s comment.', 400) }); };
export const addSupport = (db, id, words) => { const r = rental(db, Number(id)); return db.insert('support_service', { rentalID: r.rentalID, customerID: r.customerID, descriptionForSupport: text(words, 'words', 'Describe what the customer needs.', 400), status: 'Pending' }); };
export const setSupport = (db, id, status) => { if (!SUPPORT.includes(status)) stop('Choose a status.'); db.run('UPDATE support_service SET status = ? WHERE requestID = ?', [status, id]); };

/* ---------- fuel and emissions ---------- */
export const emissions = (db, from, to) => db.all(`SELECT car.carID, car.carModel, car.color, car.bodyType, e.fuelEfficiency, e.averageCO2Emitted, COUNT(r.rentalID) AS rentals, COALESCE(SUM(r.kmDriven),0) AS km,
  ROUND(COALESCE(SUM(r.kmDriven),0) * e.fuelEfficiency / 100.0, 1) AS litres, ROUND(COALESCE(SUM(r.kmDriven),0) * e.averageCO2Emitted / 1000.0, 1) AS kg
  FROM car JOIN environmental_impact_report e USING (carID) LEFT JOIN rental r ON r.carID = car.carID AND r.status = 'returned' AND r.returnedDate BETWEEN ? AND ?
  GROUP BY car.carID ORDER BY kg DESC, car.carID`, [from, to]);
