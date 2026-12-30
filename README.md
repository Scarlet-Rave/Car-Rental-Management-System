# Car Rental Management System

**Car Rental Management System helps a rental desk book cars, hand them over and take them back.**

### [Open the live website](https://scarlet-rave.github.io/Car-Rental-Management-System/)

No installation or account is required, and your changes stay in your browser.

The calendar shows every car and who has it. Drag across the free days to make a booking, and the price is worked out for you. The website opens with sample data, so you can try it immediately.

> Improved version, built in 2026. The original, an Undergraduate group project completed in July 2024, was a database without an interface.

## Screenshots

The screenshots use sample data.

![The booking calendar, showing which customer has each car](docs/screenshots/calendar.png)

![A car's own page, with its price and the other cars](docs/screenshots/car.png)

![The database page, showing the result of an original query](docs/screenshots/database.png)

## Main features

- Books a car by dragging across free days on the calendar
- Stops the same car from being booked twice on the same dates
- Works out prices, promotions and late days
- Records each rental from booking to return, with its invoices
- Keeps customers, support requests and feedback together
- Compares the fuel use and CO2 of the cars
- Runs the original SQL queries, or your own, on a safe copy of the database

## How to use it

1. Open the website and drag across some free days on the calendar.
2. Click **Book it**, choose a customer and confirm the booking.
3. Click a booking to hand over the car, extend the rental or take the car back.
4. Open **Database** and choose a query to see the data behind the pages.

## What is new in this version

The first version was a set of SQL files: 13 tables, sample records and example queries.

- **Added:** All the pages, daily prices, booking status, late charges and a link between promotions and rentals.
- **Corrected:** A customer with rentals can no longer be deleted together with their payments. Fuel use and CO2 now have clear units that agree with each other.
- **Replaced:** All the sample people and records.

## Important notes

- Your changes are saved in **one browser on one device**. Clearing the browser data removes them.
- No real payment is taken. Please do not enter real personal details.
- All customers, staff, prices and rentals are invented. The fuel use of each car is a sample value, not the maker's figure.
- CO2 is estimated from the petrol used, with the US EPA figure of 8,887 grams per gallon (about 2.35 kg per litre).

## Project structure

| Section | File Location |
| --- | --- |
| Colours and layout | `css/app.css` |
| Database tables | `js/schema.js` |
| Booking rules and prices | `js/rules.js` |
| Sample data | `js/sample.js` |
| Calendar | `js/calendar.js` |
| Car pages and drawings | `js/showroom.js`, `js/cars.js` |
| Original queries | `js/queries.js` |
| Other pages | `js/rentals.js`, `js/customers.js`, `js/more.js`, `js/database.js` |
| Tests | `tests/` |

## Run the project locally

**Requirements:** Node.js 22 or newer.

```bash
git clone https://github.com/Scarlet-Rave/Car-Rental-Management-System.git
cd Car-Rental-Management-System
npm start
```

Then open http://localhost:4730 in your browser. Run `npm install` once and then `npm test` to test the booking rules and prices.

To test the pages as well, run `npm run test:browser`. This requires Google Chrome.

Any change on the `main` branch updates the live website automatically.

**Built with:** HTML, CSS, JavaScript and SQLite ([sql.js](https://github.com/sql-js/sql.js)). Playwright is used for testing.

**Credits and usage:** The sql.js library is used under the [MIT License](vendor/sql.js-LICENSE.txt), and the [Onest](fonts/Onest-OFL.txt) font under the SIL Open Font License. This project does not have an open-source license yet.
