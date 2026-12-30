// The 10 example queries and 2 sample changes of the original project, word for word.
const q = (name, sql, extra) => ({ name, sql, original: true, ...extra });
export const QUERIES = [
  q('Names and phone numbers', 'SELECT nameCustomer, phoneNo FROM CUSTOMER;'),
  q('Red cars newer than 2020', "SELECT * FROM CAR WHERE year > 2020 AND color = 'Red';"),
  q('Customers with an example.com email', "SELECT nameCustomer, email FROM CUSTOMER WHERE email LIKE '%@example.com';"),
  q('Customers and their rental dates', 'SELECT C.nameCustomer, R.pickUpDate, R.dropOffDate\nFROM CUSTOMER C\nJOIN RENTAL R ON C.customerID = R.customerID;'),
  q('Average payment', 'SELECT AVG(amount) AS averagePayment FROM PAYMENT;'),
  q('Rentals for each model', 'SELECT C.carModel, COUNT(*) AS numberOfRentals\nFROM RENTAL R\nJOIN CAR C ON R.carID = C.carID\nGROUP BY C.carModel;'),
  q('Customers from A to Z', 'SELECT * FROM CUSTOMER ORDER BY nameCustomer ASC;'),
  q('Customers waiting for support', "SELECT * FROM CUSTOMER\nWHERE customerID IN (SELECT customerID FROM SUPPORT_SERVICE WHERE status = 'Pending');"),
  q('Every model once', 'SELECT DISTINCT carModel FROM CAR;'),
  q('Credit card customers over RM100', "SELECT C.nameCustomer, SUM(P.amount) AS totalAmount\nFROM CUSTOMER C\nJOIN RENTAL R ON C.customerID = R.customerID\nJOIN PAYMENT P ON R.rentalID = P.rentalID\nWHERE P.paymentMethod = 'Credit Card'\nGROUP BY C.nameCustomer\nHAVING SUM(P.amount) > 100;"),
  q('Change a customer’s email', "UPDATE CUSTOMER\nSET email = 'carol.w@example.com'\nWHERE customerID = 1003;", { change: true }),
  q('Delete a customer', 'DELETE FROM CUSTOMER\nWHERE customerID = 1001;', { change: true }),
];
