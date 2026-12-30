// What every page shares. app.js fills it in.
export const app = { db: null, today: '', touched: false, commit: null, render: null };
export const q = (sql, params) => app.db.all(sql, params);
export const one = (sql, params) => app.db.get(sql, params);
export const branches = () => q('SELECT locationID, city FROM location ORDER BY locationID').map(l => [l.locationID, l.city]);
export const models = () => q('SELECT DISTINCT carModel FROM car ORDER BY carModel').map(m => [m.carModel, m.carModel]);
export const desk = () => q("SELECT staffID, nameStaff FROM staff WHERE role <> 'Maintenance Technician' ORDER BY nameStaff").map(s => [s.staffID, s.nameStaff]);
export const CAR = `SELECT car.*, l.city, i.coverage, e.fuelEfficiency, e.averageCO2Emitted FROM car JOIN location l USING (locationID) LEFT JOIN insurance i USING (carID) LEFT JOIN environmental_impact_report e USING (carID)`;
