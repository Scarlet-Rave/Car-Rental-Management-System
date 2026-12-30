// The 13 tables of the original project, with the same names and columns.
// Lines marked "new" were added in this version.
export const SCHEMA = `
CREATE TABLE location (
  locationID INTEGER PRIMARY KEY,
  city TEXT NOT NULL, state TEXT NOT NULL, country TEXT NOT NULL
);
CREATE TABLE car (
  carID INTEGER PRIMARY KEY,
  locationID INTEGER NOT NULL REFERENCES location(locationID),
  carModel TEXT NOT NULL, year INTEGER NOT NULL, color TEXT NOT NULL,
  bodyType TEXT NOT NULL CHECK (bodyType IN ('hatch','sedan','suv','mpv','coupe')), -- new
  dailyRate DECIMAL(10,2) NOT NULL CHECK (dailyRate > 0), -- new, in RM
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','workshop')) -- new
);
CREATE TABLE customer (
  customerID INTEGER PRIMARY KEY,
  nameCustomer TEXT NOT NULL, cusGender CHAR(1), address TEXT, phoneNo TEXT, email TEXT
);
CREATE TABLE customer_preference (
  preferenceID INTEGER PRIMARY KEY,
  customerID INTEGER NOT NULL REFERENCES customer(customerID) ON DELETE CASCADE,
  carModel TEXT NOT NULL
);
CREATE TABLE staff (
  staffID INTEGER PRIMARY KEY,
  nameStaff TEXT NOT NULL, staffGender CHAR(1), role TEXT NOT NULL
);
CREATE TABLE promotion (
  promotionID INTEGER PRIMARY KEY,
  descriptionForPromo TEXT NOT NULL,
  discount DECIMAL(5,2) NOT NULL CHECK (discount BETWEEN 1 AND 90), -- percent
  rule TEXT NOT NULL CHECK (rule IN ('any','early','weekend','repeat')), -- new
  active INTEGER NOT NULL DEFAULT 1 -- new
);
CREATE TABLE rental (
  rentalID INTEGER PRIMARY KEY,
  customerID INTEGER NOT NULL REFERENCES customer(customerID),
  carID INTEGER NOT NULL REFERENCES car(carID),
  staffID INTEGER NOT NULL REFERENCES staff(staffID),
  pickUpDate DATE NOT NULL, dropOffDate DATE NOT NULL,
  promotionID INTEGER REFERENCES promotion(promotionID), -- new
  dailyRate DECIMAL(10,2) NOT NULL, -- new, the price on the day of booking
  discount DECIMAL(5,2) NOT NULL DEFAULT 0, -- new, percent
  status TEXT NOT NULL DEFAULT 'booked' CHECK (status IN ('booked','out','returned','cancelled')), -- new
  bookedOn DATE NOT NULL, returnedDate DATE, kmDriven INTEGER, -- new
  CHECK (dropOffDate >= pickUpDate)
);
CREATE TABLE payment (
  paymentID INTEGER PRIMARY KEY,
  rentalID INTEGER NOT NULL REFERENCES rental(rentalID),
  amount DECIMAL(10,2) NOT NULL CHECK (amount > 0), paymentMethod TEXT NOT NULL,
  paidOn DATE NOT NULL -- new
);
CREATE TABLE invoice (
  invoiceID INTEGER PRIMARY KEY,
  rentalID INTEGER NOT NULL REFERENCES rental(rentalID),
  paymentID INTEGER NOT NULL REFERENCES payment(paymentID),
  amount DECIMAL(10,2) NOT NULL,
  descriptionForInvoice TEXT NOT NULL -- new
);
CREATE TABLE insurance (
  insuranceID INTEGER PRIMARY KEY,
  carID INTEGER NOT NULL REFERENCES car(carID) ON DELETE CASCADE, coverage TEXT NOT NULL
);
CREATE TABLE environmental_impact_report (
  impactReportID INTEGER PRIMARY KEY,
  carID INTEGER NOT NULL REFERENCES car(carID) ON DELETE CASCADE,
  fuelEfficiency DECIMAL(5,2) NOT NULL, -- litres per 100 km
  averageCO2Emitted DECIMAL(5,2) NOT NULL -- grams per km
);
CREATE TABLE feedback (
  feedbackID INTEGER PRIMARY KEY,
  rentalID INTEGER NOT NULL REFERENCES rental(rentalID),
  customerID INTEGER NOT NULL REFERENCES customer(customerID), comment TEXT NOT NULL
);
CREATE TABLE support_service (
  requestID INTEGER PRIMARY KEY,
  customerID INTEGER NOT NULL REFERENCES customer(customerID),
  rentalID INTEGER NOT NULL REFERENCES rental(rentalID),
  descriptionForSupport TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending','In Progress','Resolved'))
);
CREATE INDEX rental_car ON rental(carID, pickUpDate);
CREATE INDEX rental_customer ON rental(customerID);

-- The database itself refuses a double booking.
CREATE TRIGGER no_double_booking_insert BEFORE INSERT ON rental WHEN NEW.status IN ('booked','out')
BEGIN SELECT RAISE(ABORT, 'This car is already booked on these dates.') WHERE EXISTS (
  SELECT 1 FROM rental WHERE carID = NEW.carID AND status IN ('booked','out')
  AND pickUpDate <= NEW.dropOffDate AND dropOffDate >= NEW.pickUpDate); END;
CREATE TRIGGER no_double_booking_update BEFORE UPDATE OF carID, pickUpDate, dropOffDate ON rental WHEN NEW.status IN ('booked','out')
BEGIN SELECT RAISE(ABORT, 'This car is already booked on these dates.') WHERE EXISTS (
  SELECT 1 FROM rental WHERE rentalID <> NEW.rentalID AND carID = NEW.carID AND status IN ('booked','out')
  AND pickUpDate <= NEW.dropOffDate AND dropOffDate >= NEW.pickUpDate); END;
PRAGMA user_version = 1;
`;
