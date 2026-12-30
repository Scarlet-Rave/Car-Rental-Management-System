// Invented sample data, made around today's date. Every rental goes through the real rules.
import { SCHEMA } from './schema.js';
import * as D from './dates.js';
import * as R from './rules.js';

const PLACES = [[3001, 'Kuala Lumpur', 'Wilayah Persekutuan'], [3002, 'Penang', 'Pulau Pinang'], [3003, 'Johor Bahru', 'Johor'], [3004, 'Malacca City', 'Melaka'], [3005, 'Kota Kinabalu', 'Sabah']];
const CARS = [
  [4001, 'Toyota Corolla', 'sedan', 2022, 'Blue', 3001, 180, 6.4], [4002, 'Honda Civic', 'sedan', 2021, 'Red', 3002, 190, 6.2], [4003, 'Ford Mustang', 'coupe', 2023, 'Black', 3003, 620, 11.8],
  [4004, 'Nissan Almera', 'sedan', 2020, 'Silver', 3004, 150, 5.8], [4005, 'Mazda 3', 'hatch', 2024, 'White', 3005, 210, 6], [4006, 'Perodua Myvi', 'hatch', 2023, 'Yellow', 3001, 110, 5.3],
  [4007, 'Honda HR-V', 'suv', 2024, 'White', 3001, 230, 6.8], [4008, 'Toyota Innova', 'mpv', 2022, 'Grey', 3002, 260, 8.9], [4009, 'Proton X50', 'suv', 2023, 'Green', 3003, 200, 6.9],
  [4010, 'Perodua Alza', 'mpv', 2023, 'Purple', 3005, 160, 6.1], [4011, 'Proton Saga', 'sedan', 2022, 'White', 3002, 100, 6.3], [4012, 'Toyota Vios', 'sedan', 2023, 'Silver', 3001, 150, 5.9],
  [4013, 'Honda City', 'sedan', 2022, 'Red', 3004, 155, 5.7], [4014, 'Perodua Ativa', 'suv', 2024, 'Blue', 3005, 170, 5.6],
];
const PEOPLE = ['Aina Rahman F', 'Jason Lim M', 'Priya Nair F', 'Farah Osman F', 'Daniel Wong M', 'Siti Yusof F', 'Grace Chong F', 'Ravi Kumar M', 'Nurul Zainal F', 'Arjun Ong M', 'Mei Tan F', 'Lina Chong F',
  'Marcus Pereira M', 'Salmah Yunus F', 'Kevin Goh M', 'Anjali Menon F', 'Rosnah Bakar F', 'Edwin Lau M', 'Suresh Pillai M', 'Hannah Teoh F', 'Joshua Majid M', 'Yasmin Kadir F', 'Peter Gomez M', 'Vivian Koh F'];
const STAFF = [[2001, 'Zara Malik', 'F', 'Manager'], [2002, 'Adam Foo', 'M', 'Customer Service Representative'], [2003, 'Leela Raj', 'F', 'Rental Agent'], [2004, 'Ben Tay', 'M', 'Sales Associate'], [2005, 'Omar Said', 'M', 'Maintenance Technician'], [2006, 'Nadia Chin', 'F', 'Rental Agent']];
const PROMOS = [[13001, 'Summer Sale - 20% off on all rentals', 20, 'any', 0], [13002, 'Early Bird Special - 15% off if booked 30 days in advance', 15, 'early', 1], [13003, 'Weekend Deal - 10% off on weekend rentals', 10, 'weekend', 1], [13004, 'Loyalty Discount - 25% off for repeat customers', 25, 'repeat', 1], [13005, 'Holiday Special - 30% off for bookings during the holiday season', 30, 'any', 0]];
// car, first day, last day (counted from today), customer, status
const NOW = [
  [4001, -2, 1, 0, 'out'], [4001, 5, 8, 1], [4002, 0, 3, 5], [4002, 7, 9, 6], [4003, 4, 6, 9], [4003, 34, 36, 4], [4004, 1, 6, 11], [4004, 10, 12, 13], [4005, 0, 2, 12], [4005, 10, 13, 1],
  [4006, 2, 4, 2], [4006, 9, 12, 3], [4007, -1, 5, 4, 'out'], [4007, 9, 10, 15], [4008, -2, 0, 7, 'out'], [4008, 3, 8, 8], [4009, -4, -1, 10, 'out'], [4009, 8, 11, 0],
  [4010, -2, 4, 3, 'out'], [4010, 7, 8, 19], [4011, -3, 0, 14, 'out'], [4011, 6, 9, 16], [4013, 2, 5, 17], [4013, 12, 15, 21], [4014, -1, 3, 18, 'out'], [4014, 6, 12, 20],
];
const COMMENTS = ['The car was clean and ready on time.', 'Quick pick-up and friendly staff.', 'Good car, but the fuel gauge was hard to read.', 'Very comfortable for our family trip.', 'There was a small scratch on the door when I collected it.', 'Used less fuel than I expected.', 'The return took about twenty minutes. Please add more staff on Sundays.', 'Easy to drive in the city.', 'The air conditioning was weak in the afternoon.', 'I would rent this one again.', 'Great service at the counter.', 'The boot was too small for four suitcases.', 'Smooth from start to finish.', 'The staff explained everything clearly.'];
const REQUESTS = [['Would like a child seat at pick-up', 'Pending', 4002, 0], ['Asked if the car can be returned in the evening', 'Pending', 4001, -2], ['Phone holder is loose', 'In Progress', 4007, -1], ['Has not answered two calls about the late return', 'In Progress', 4009, -4], ['Needs a copy of the invoice', 'Resolved', 4008, -2]];

function random(seed) { return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function build(db, today) {
  db.script(SCHEMA);
  db.tx(() => {
    const rnd = random(4001), pick = list => list[Math.floor(rnd() * list.length)], between = (a, b) => a + Math.floor(rnd() * (b - a + 1));
    PLACES.forEach(([locationID, city, state]) => db.insert('location', { locationID, city, state, country: 'Malaysia' }));
    STAFF.forEach(([staffID, nameStaff, staffGender, role]) => db.insert('staff', { staffID, nameStaff, staffGender, role }));
    PROMOS.forEach(([promotionID, descriptionForPromo, discount, rule, active]) => db.insert('promotion', { promotionID, descriptionForPromo, discount, rule, active }));
    CARS.forEach(([carID, carModel, bodyType, year, color, locationID, dailyRate, fuel], i) => {
      db.insert('car', { carID, locationID, carModel, year, color, bodyType, dailyRate, status: 'active' });
      db.insert('insurance', { insuranceID: 5001 + i, carID, coverage: R.COVERAGE[i % 3 === 1 ? 1 : 0] });
      db.insert('environmental_impact_report', { impactReportID: 6001 + i, carID, fuelEfficiency: fuel, averageCO2Emitted: R.co2(fuel) });
    });
    PEOPLE.forEach((p, i) => {
      const [first, last, g] = p.split(' '), place = PLACES[i % 5];
      db.insert('customer', { customerID: 1001 + i, nameCustomer: `${first} ${last}`, cusGender: g, address: `${i + 3} Jalan Contoh, ${place[1]}`, phoneNo: `555-${String(101 + i).padStart(4, '0')}`, email: `${first}.${last}@example.com`.toLowerCase() });
      if (i % 4 !== 3) db.insert('customer_preference', { preferenceID: 10001 + i, customerID: 1001 + i, carModel: CARS[(i * 5) % CARS.length][1] });
    });
    const plan = NOW.map(([car, from, to, who, status = 'booked']) => ({ car, from, to, who, status }));
    for (const [car] of CARS) {
      const edge = Math.min(-1, ...NOW.filter(n => n[0] === car).map(n => n[1])) - 1;
      let at = -92 + between(0, 5);
      while (at < edge) { const to = at + between(1, 6), late = rnd() < .07 ? 1 : 0; if (to + late > edge) break; plan.push({ car, from: at, to, late, who: between(0, 23), status: 'returned' }); at = to + late + between(2, 7); }
    }
    plan.sort((a, b) => a.from - b.from || a.car - b.car);
    const desk = [2001, 2002, 2003, 2004, 2006], done = [];
    db.insert('rental', { rentalID: 7000, customerID: 1001, carID: 4001, staffID: 2001, pickUpDate: today, dropOffDate: today, dailyRate: 1, bookedOn: today, status: 'cancelled' }); // sets the first number
    for (const p of plan) {
      const pickUpDate = D.add(today, p.from), dropOffDate = D.add(today, p.to), ahead = p.from > 30 ? p.from : p.status === 'booked' ? between(1, 6) + Math.max(0, p.from) : rnd() < .12 ? between(31, 40) : between(1, 12);
      const bookedOn = D.add(pickUpDate, -ahead), b = { customerID: 1001 + p.who, carID: p.car, staffID: pick(desk), pickUpDate, dropOffDate };
      const best = R.promotionsFor(db, { ...b, bookedOn })[0];
      const id = R.book(db, bookedOn, { ...b, promotionID: best && rnd() < .45 ? best.promotionID : null });
      if (p.status === 'booked') continue;
      R.handOver(db, pickUpDate, id, pick(R.METHODS));
      if (p.status === 'out') continue;
      R.takeBack(db, D.add(dropOffDate, p.late), id, { kmDriven: (p.to - p.from + 1) * between(35, 190), paymentMethod: 'Cash' }); done.push(id);
    }
    db.run('DELETE FROM rental WHERE rentalID = 7000');
    COMMENTS.forEach((c, i) => R.addFeedback(db, done[done.length - 3 - i * 4], c));
    REQUESTS.forEach(([words, status, car, from]) => { const id = R.addSupport(db, db.value('SELECT rentalID FROM rental WHERE carID = ? AND pickUpDate = ?', [car, D.add(today, from)]), words); R.setSupport(db, id, status); });
    db.run("UPDATE car SET status = 'workshop' WHERE carID = 4012");
    for (const [t, key, first] of [['payment', 'paymentID', 8000], ['invoice', 'invoiceID', 9000], ['feedback', 'feedbackID', 11000], ['support_service', 'requestID', 12000]]) if (t !== 'payment') db.run(`UPDATE ${t} SET ${key} = ${key} + ${first}`);
    db.script('PRAGMA defer_foreign_keys = ON'); db.run('UPDATE payment SET paymentID = paymentID + 8000'); db.run('UPDATE invoice SET paymentID = paymentID + 8000');
  });
  return db;
}
