-- DEMO DATA for testing Anna's dashboard reports.
-- Load it once with phpMyAdmin (SQL tab) or MySQL Workbench, AFTER creating the tables.
-- All dates are relative to the moment you run it (NOW()), so bills are always
-- the right number of days old for the overdue-bill reports.
--
-- Every demo row can be recognised and removed with demo-data-remove.sql:
--   clients have an email ending in @demo.example.com, products have the brand 'Demo'.
--
-- What each report should show right after loading:
--   1 Best customers      : Alice Best ($6,879.50, 2 projects), then Frank, Bob, Erin
--   2 Window shoppers     : Carol Shopper (3 requests, no accepted quote)
--   3 Monthly sales       : accepted quotes by the month the order was created
--   4 Inactive clients    : Dan Inactive
--   5 Largest project     : Bob Steady and Frank Mixed (tie at 650 sq ft); Ivy's 900 sq ft order is not completed
--   6 Popular materials   : every demo product; Ceramic Tile 12 x 12 shows 0
--   7 Material cost       : Alice (oak +12.73%) and Erin (oak +15.00%)
--   8 Overdue bills       : Erin (bill 9005), Frank (bill 9007), Hank (bill 9009)
--   9 Problem customers   : Erin Late only
--   10 Excellent customers: Alice Best only

INSERT INTO Client (clientID, address, firstname, lastname, creditcard, phonenumber, email) VALUES
  (9001, '1 Demo Street, Detroit, MI', 'Alice', 'Best', 4111111111111111, '313-555-0101', 'alice.best@demo.example.com'),
  (9002, '2 Demo Street, Detroit, MI', 'Bob', 'Steady', 4111111111111111, '313-555-0102', 'bob.steady@demo.example.com'),
  (9003, '3 Demo Street, Detroit, MI', 'Carol', 'Shopper', 4111111111111111, '313-555-0103', 'carol.shopper@demo.example.com'),
  (9004, '4 Demo Street, Detroit, MI', 'Dan', 'Inactive', 4111111111111111, '313-555-0104', 'dan.inactive@demo.example.com'),
  (9005, '5 Demo Street, Detroit, MI', 'Erin', 'Late', 4111111111111111, '313-555-0105', 'erin.late@demo.example.com'),
  (9006, '6 Demo Street, Detroit, MI', 'Frank', 'Mixed', 4111111111111111, '313-555-0106', 'frank.mixed@demo.example.com'),
  (9007, '7 Demo Street, Detroit, MI', 'Gina', 'Newbie', 4111111111111111, '313-555-0107', 'gina.newbie@demo.example.com'),
  (9008, '8 Demo Street, Detroit, MI', 'Hank', 'Dispute', 4111111111111111, '313-555-0108', 'hank.dispute@demo.example.com'),
  (9009, '9 Demo Street, Detroit, MI', 'Ivy', 'Sales', 4111111111111111, '313-555-0109', 'ivy.sales@demo.example.com');

INSERT INTO Product (productID, name, type, brand, material, color, unitprice, unit, dimensions, coverage, description) VALUES
  (9001, 'Solid Oak Hardwood', 'Hardwood', 'Demo', 'Solid oak', 'Natural', 7.50, 'sq ft', NULL, NULL, 'Demo product'),
  (9002, 'Luxury Vinyl Plank', 'Vinyl plank', 'Demo', 'Vinyl', 'Gray', 4.25, 'sq ft', NULL, NULL, 'Demo product'),
  (9003, 'Porcelain Tile 12 x 24', 'Porcelain tile', 'Demo', 'Porcelain', 'White', 3.95, 'sq ft', '12" x 24"', 15.50, 'Demo product'),
  (9004, 'Ceramic Tile 12 x 12', 'Ceramic tile', 'Demo', 'Ceramic', 'Beige', 2.75, 'sq ft', '12" x 12"', 12.00, 'Demo product'),
  (9005, 'Plush Carpet', 'Carpet', 'Demo', 'Nylon', 'Tan', 3.25, 'sq ft', NULL, NULL, 'Demo product');

INSERT INTO Project (requestID, preferreddate, address, budget, totalarea, notes, clientID, quoteID) VALUES
  (9001, DATE_SUB(NOW(), INTERVAL 960 HOUR), '1 Demo Street, Detroit, MI', 5500.00, 500.00, 'Demo request', 9001, NULL),
  (9002, DATE_SUB(NOW(), INTERVAL 624 HOUR), '1 Demo Street, Detroit, MI', 1500.00, 200.00, 'Demo request', 9001, NULL),
  (9003, DATE_SUB(NOW(), INTERVAL 840 HOUR), '2 Demo Street, Detroit, MI', 4000.00, 650.00, 'Demo request', 9002, NULL),
  (9004, DATE_SUB(NOW(), INTERVAL 1104 HOUR), '5 Demo Street, Detroit, MI', 1600.00, 300.00, 'Demo request', 9005, NULL),
  (9005, DATE_SUB(NOW(), INTERVAL 720 HOUR), '5 Demo Street, Detroit, MI', 2200.00, 200.00, 'Demo request', 9005, NULL),
  (9006, DATE_SUB(NOW(), INTERVAL 792 HOUR), '6 Demo Street, Detroit, MI', 4100.00, 650.00, 'Demo request', 9006, NULL),
  (9007, DATE_SUB(NOW(), INTERVAL 528 HOUR), '6 Demo Street, Detroit, MI', 700.00, 120.00, 'Demo request', 9006, NULL),
  (9008, DATE_SUB(NOW(), INTERVAL 624 HOUR), '8 Demo Street, Detroit, MI', 1200.00, 180.00, 'Demo request', 9008, NULL),
  (9009, DATE_ADD(NOW(), INTERVAL 240 HOUR), '9 Demo Street, Detroit, MI', 5800.00, 900.00, 'Demo request', 9009, NULL),
  (9010, DATE_ADD(NOW(), INTERVAL 400 HOUR), '9 Demo Street, Detroit, MI', 1600.00, 150.00, 'Demo request', 9009, NULL),
  (9011, DATE_ADD(NOW(), INTERVAL 500 HOUR), '9 Demo Street, Detroit, MI', 1000.00, 150.00, 'Demo request', 9009, NULL),
  (9012, DATE_ADD(NOW(), INTERVAL 300 HOUR), '7 Demo Street, Detroit, MI', 600.00, 60.00, 'Demo request', 9007, NULL),
  (9013, DATE_ADD(NOW(), INTERVAL 100 HOUR), '3 Demo Street, Detroit, MI', 1700.00, 200.00, 'Demo request', 9003, NULL),
  (9014, DATE_ADD(NOW(), INTERVAL 150 HOUR), '3 Demo Street, Detroit, MI', 1000.00, 200.00, 'Demo request', 9003, NULL),
  (9015, DATE_ADD(NOW(), INTERVAL 200 HOUR), '3 Demo Street, Detroit, MI', 800.00, 200.00, 'Demo request', 9003, NULL);

INSERT INTO Room (roomNo, needsremoval, name, size, installationpreference, currentflooring, requestID, productID) VALUES
  (9001, 1, 'Living room', 500.00, NULL, NULL, 9001, 9001),
  (9002, 0, 'Kitchen', 200.00, NULL, NULL, 9002, 9003),
  (9003, 0, 'Basement', 400.00, NULL, NULL, 9003, 9002),
  (9004, 0, 'Hallway', 250.00, NULL, NULL, 9003, 9002),
  (9005, 1, 'Bedroom', 300.00, NULL, NULL, 9004, 9005),
  (9006, 0, 'Den', 200.00, NULL, NULL, 9005, 9001),
  (9007, 0, 'Great room', 650.00, NULL, NULL, 9006, 9002),
  (9008, 0, 'Hall', 120.00, NULL, NULL, 9007, 9005),
  (9009, 0, 'Office', 180.00, NULL, NULL, 9008, 9003),
  (9010, 0, 'Garage', 900.00, NULL, NULL, 9009, 9002),
  (9011, 0, 'Bedroom', 150.00, NULL, NULL, 9010, 9001),
  (9012, 0, 'Bedroom', 150.00, NULL, NULL, 9011, 9005),
  (9013, 0, 'Bathroom', 60.00, NULL, NULL, 9012, 9003),
  (9014, 0, 'Den', 200.00, NULL, NULL, 9013, 9001),
  (9015, 0, 'Den', 200.00, NULL, NULL, 9014, 9002),
  (9016, 0, 'Den', 200.00, NULL, NULL, 9015, 9005);

INSERT INTO Quote (quoteID, lastquoteID, date, materialcost, laborcost, othercosts, totalprice, proposeddate, status, notes, requestID) VALUES
  (9001, NULL, DATE_SUB(NOW(), INTERVAL 1104 HOUR), 4125.00, 800.00, 0.00, 4925.00, DATE_SUB(NOW(), INTERVAL 960 HOUR), 'accepted', NULL, 9001),
  (9002, NULL, DATE_SUB(NOW(), INTERVAL 744 HOUR), 829.50, 600.00, 0.00, 1429.50, DATE_SUB(NOW(), INTERVAL 624 HOUR), 'accepted', NULL, 9002),
  (9003, NULL, DATE_SUB(NOW(), INTERVAL 984 HOUR), 3038.75, 900.00, 0.00, 3938.75, DATE_SUB(NOW(), INTERVAL 840 HOUR), 'accepted', NULL, 9003),
  (9004, NULL, DATE_SUB(NOW(), INTERVAL 1224 HOUR), 1072.50, 450.00, 0.00, 1522.50, DATE_SUB(NOW(), INTERVAL 1104 HOUR), 'accepted', NULL, 9004),
  (9005, NULL, DATE_SUB(NOW(), INTERVAL 864 HOUR), 1650.00, 500.00, 0.00, 2150.00, DATE_SUB(NOW(), INTERVAL 720 HOUR), 'accepted', NULL, 9005),
  (9006, NULL, DATE_SUB(NOW(), INTERVAL 936 HOUR), 3038.75, 1000.00, 0.00, 4038.75, DATE_SUB(NOW(), INTERVAL 792 HOUR), 'accepted', NULL, 9006),
  (9007, NULL, DATE_SUB(NOW(), INTERVAL 624 HOUR), 429.00, 200.00, 0.00, 629.00, DATE_SUB(NOW(), INTERVAL 528 HOUR), 'accepted', NULL, 9007),
  (9008, NULL, DATE_SUB(NOW(), INTERVAL 744 HOUR), 782.10, 400.00, 0.00, 1182.10, DATE_SUB(NOW(), INTERVAL 624 HOUR), 'accepted', NULL, 9008),
  (9009, NULL, DATE_SUB(NOW(), INTERVAL 72 HOUR), 4207.50, 1500.00, 0.00, 5707.50, DATE_ADD(NOW(), INTERVAL 240 HOUR), 'accepted', NULL, 9009),
  (9010, NULL, DATE_SUB(NOW(), INTERVAL 120 HOUR), 1237.50, 300.00, 0.00, 1537.50, DATE_ADD(NOW(), INTERVAL 400 HOUR), 'pending', NULL, 9010),
  (9011, NULL, DATE_SUB(NOW(), INTERVAL 96 HOUR), 260.70, 250.00, 0.00, 510.70, DATE_ADD(NOW(), INTERVAL 300 HOUR), 'pending', NULL, 9012),
  (9012, NULL, DATE_SUB(NOW(), INTERVAL 480 HOUR), 1650.00, 350.00, 0.00, 2000.00, DATE_ADD(NOW(), INTERVAL 100 HOUR), 'rejected', NULL, 9013),
  (9013, NULL, DATE_SUB(NOW(), INTERVAL 360 HOUR), 935.00, 350.00, 0.00, 1285.00, DATE_ADD(NOW(), INTERVAL 150 HOUR), 'canceled', NULL, 9014),
  (9014, NULL, DATE_SUB(NOW(), INTERVAL 120 HOUR), 715.00, 350.00, 0.00, 1065.00, DATE_ADD(NOW(), INTERVAL 200 HOUR), 'pending', NULL, 9015);

INSERT INTO QuoteItem (itemID, quoteID, roomNo, productID, itemtype, originalquantity, wastepercent, quantity, unitprice, amount, description) VALUES
  (9001, 9001, 9001, 9001, 'material', 500.00, 10.00, 550.00, 7.50, 4125.00, NULL),
  (9002, 9001, NULL, NULL, 'labor', NULL, 0.00, 1.00, 800.00, 800.00, 'Installation labor'),
  (9003, 9002, 9002, 9003, 'material', 200.00, 5.00, 210.00, 3.95, 829.50, NULL),
  (9004, 9002, NULL, NULL, 'labor', NULL, 0.00, 1.00, 600.00, 600.00, 'Installation labor'),
  (9005, 9003, 9003, 9002, 'material', 400.00, 10.00, 440.00, 4.25, 1870.00, NULL),
  (9006, 9003, 9004, 9002, 'material', 250.00, 10.00, 275.00, 4.25, 1168.75, NULL),
  (9007, 9003, NULL, NULL, 'labor', NULL, 0.00, 1.00, 900.00, 900.00, 'Installation labor'),
  (9008, 9004, 9005, 9005, 'material', 300.00, 10.00, 330.00, 3.25, 1072.50, NULL),
  (9009, 9004, NULL, NULL, 'labor', NULL, 0.00, 1.00, 450.00, 450.00, 'Installation labor'),
  (9010, 9005, 9006, 9001, 'material', 200.00, 10.00, 220.00, 7.50, 1650.00, NULL),
  (9011, 9005, NULL, NULL, 'labor', NULL, 0.00, 1.00, 500.00, 500.00, 'Installation labor'),
  (9012, 9006, 9007, 9002, 'material', 650.00, 10.00, 715.00, 4.25, 3038.75, NULL),
  (9013, 9006, NULL, NULL, 'labor', NULL, 0.00, 1.00, 1000.00, 1000.00, 'Installation labor'),
  (9014, 9007, 9008, 9005, 'material', 120.00, 10.00, 132.00, 3.25, 429.00, NULL),
  (9015, 9007, NULL, NULL, 'labor', NULL, 0.00, 1.00, 200.00, 200.00, 'Installation labor'),
  (9016, 9008, 9009, 9003, 'material', 180.00, 10.00, 198.00, 3.95, 782.10, NULL),
  (9017, 9008, NULL, NULL, 'labor', NULL, 0.00, 1.00, 400.00, 400.00, 'Installation labor'),
  (9018, 9009, 9010, 9002, 'material', 900.00, 10.00, 990.00, 4.25, 4207.50, NULL),
  (9019, 9009, NULL, NULL, 'labor', NULL, 0.00, 1.00, 1500.00, 1500.00, 'Installation labor'),
  (9020, 9010, 9011, 9001, 'material', 150.00, 10.00, 165.00, 7.50, 1237.50, NULL),
  (9021, 9010, NULL, NULL, 'labor', NULL, 0.00, 1.00, 300.00, 300.00, 'Installation labor'),
  (9022, 9011, 9013, 9003, 'material', 60.00, 10.00, 66.00, 3.95, 260.70, NULL),
  (9023, 9011, NULL, NULL, 'labor', NULL, 0.00, 1.00, 250.00, 250.00, 'Installation labor'),
  (9024, 9012, 9014, 9001, 'material', 200.00, 10.00, 220.00, 7.50, 1650.00, NULL),
  (9025, 9012, NULL, NULL, 'labor', NULL, 0.00, 1.00, 350.00, 350.00, 'Installation labor'),
  (9026, 9013, 9015, 9002, 'material', 200.00, 10.00, 220.00, 4.25, 935.00, NULL),
  (9027, 9013, NULL, NULL, 'labor', NULL, 0.00, 1.00, 350.00, 350.00, 'Installation labor'),
  (9028, 9014, 9016, 9005, 'material', 200.00, 10.00, 220.00, 3.25, 715.00, NULL),
  (9029, 9014, NULL, NULL, 'labor', NULL, 0.00, 1.00, 350.00, 350.00, 'Installation labor');

UPDATE Project SET quoteID = 9001 WHERE requestID = 9001;
UPDATE Project SET quoteID = 9002 WHERE requestID = 9002;
UPDATE Project SET quoteID = 9003 WHERE requestID = 9003;
UPDATE Project SET quoteID = 9004 WHERE requestID = 9004;
UPDATE Project SET quoteID = 9005 WHERE requestID = 9005;
UPDATE Project SET quoteID = 9006 WHERE requestID = 9006;
UPDATE Project SET quoteID = 9007 WHERE requestID = 9007;
UPDATE Project SET quoteID = 9008 WHERE requestID = 9008;
UPDATE Project SET quoteID = 9009 WHERE requestID = 9009;

INSERT INTO ProjectOrder (orderID, status, scheduledtime, price, createddate, clientID, quoteID, actualdate, completiondate, notes) VALUES
  (9001, 'completed', DATE_SUB(NOW(), INTERVAL 960 HOUR), 4925.00, DATE_SUB(NOW(), INTERVAL 1080 HOUR), 9001, 9001, DATE_SUB(NOW(), INTERVAL 912 HOUR), DATE_SUB(NOW(), INTERVAL 864 HOUR), 'Demo data'),
  (9002, 'completed', DATE_SUB(NOW(), INTERVAL 624 HOUR), 1429.50, DATE_SUB(NOW(), INTERVAL 720 HOUR), 9001, 9002, DATE_SUB(NOW(), INTERVAL 576 HOUR), DATE_SUB(NOW(), INTERVAL 528 HOUR), 'Demo data'),
  (9003, 'completed', DATE_SUB(NOW(), INTERVAL 840 HOUR), 3938.75, DATE_SUB(NOW(), INTERVAL 960 HOUR), 9002, 9003, DATE_SUB(NOW(), INTERVAL 792 HOUR), DATE_SUB(NOW(), INTERVAL 744 HOUR), 'Demo data'),
  (9004, 'completed', DATE_SUB(NOW(), INTERVAL 1104 HOUR), 1522.50, DATE_SUB(NOW(), INTERVAL 1200 HOUR), 9005, 9004, DATE_SUB(NOW(), INTERVAL 1080 HOUR), DATE_SUB(NOW(), INTERVAL 1056 HOUR), 'Demo data'),
  (9005, 'completed', DATE_SUB(NOW(), INTERVAL 720 HOUR), 2150.00, DATE_SUB(NOW(), INTERVAL 840 HOUR), 9005, 9005, DATE_SUB(NOW(), INTERVAL 696 HOUR), DATE_SUB(NOW(), INTERVAL 648 HOUR), 'Demo data'),
  (9006, 'completed', DATE_SUB(NOW(), INTERVAL 792 HOUR), 4038.75, DATE_SUB(NOW(), INTERVAL 912 HOUR), 9006, 9006, DATE_SUB(NOW(), INTERVAL 720 HOUR), DATE_SUB(NOW(), INTERVAL 672 HOUR), 'Demo data'),
  (9007, 'completed', DATE_SUB(NOW(), INTERVAL 528 HOUR), 629.00, DATE_SUB(NOW(), INTERVAL 600 HOUR), 9006, 9007, DATE_SUB(NOW(), INTERVAL 504 HOUR), DATE_SUB(NOW(), INTERVAL 480 HOUR), 'Demo data'),
  (9008, 'completed', DATE_SUB(NOW(), INTERVAL 624 HOUR), 1182.10, DATE_SUB(NOW(), INTERVAL 720 HOUR), 9008, 9008, DATE_SUB(NOW(), INTERVAL 600 HOUR), DATE_SUB(NOW(), INTERVAL 552 HOUR), 'Demo data'),
  (9009, 'scheduled', DATE_ADD(NOW(), INTERVAL 240 HOUR), 5707.50, DATE_SUB(NOW(), INTERVAL 48 HOUR), 9009, 9009, NULL, NULL, NULL);

INSERT INTO OrderItem (orderID, roomNo, productID, amount, actualamount) VALUES
  (9001, 9001, 9001, 550.00, 620.00),
  (9002, 9002, 9003, 210.00, 205.00),
  (9003, 9003, 9002, 440.00, 430.00),
  (9003, 9004, 9002, 275.00, 270.00),
  (9004, 9005, 9005, 330.00, 340.00),
  (9005, 9006, 9001, 220.00, 253.00),
  (9006, 9007, 9002, 715.00, 700.00),
  (9007, 9008, 9005, 132.00, 135.00),
  (9008, 9009, 9003, 198.00, 200.00),
  (9009, 9010, 9002, 990.00, NULL);

INSERT INTO Bill (billID, lastbillID, status, date, totalcost, orderID, due, responseID) VALUES
  (9001, NULL, 'paid', DATE_SUB(NOW(), INTERVAL 840 HOUR), 5450.00, 9001, DATE_SUB(NOW(), INTERVAL 504 HOUR), NULL),
  (9002, NULL, 'paid', DATE_SUB(NOW(), INTERVAL 480 HOUR), 1429.50, 9002, DATE_SUB(NOW(), INTERVAL 144 HOUR), NULL),
  (9003, NULL, 'paid', DATE_SUB(NOW(), INTERVAL 720 HOUR), 3938.75, 9003, DATE_SUB(NOW(), INTERVAL 384 HOUR), NULL),
  (9004, NULL, 'paid', DATE_SUB(NOW(), INTERVAL 1032 HOUR), 1522.50, 9004, DATE_SUB(NOW(), INTERVAL 696 HOUR), NULL),
  (9005, NULL, 'unpaid', DATE_SUB(NOW(), INTERVAL 576 HOUR), 2150.00, 9005, DATE_SUB(NOW(), INTERVAL 240 HOUR), NULL),
  (9006, NULL, 'paid', DATE_SUB(NOW(), INTERVAL 648 HOUR), 4038.75, 9006, DATE_SUB(NOW(), INTERVAL 312 HOUR), NULL),
  (9007, NULL, 'unpaid', DATE_SUB(NOW(), INTERVAL 408 HOUR), 629.00, 9007, DATE_SUB(NOW(), INTERVAL 72 HOUR), NULL),
  (9008, NULL, 'superseded', DATE_SUB(NOW(), INTERVAL 528 HOUR), 1332.10, 9008, DATE_SUB(NOW(), INTERVAL 192 HOUR), NULL);

INSERT INTO CostChange (costID, reason, changeamount, billID) VALUES
  (9001, 'Additional flooring material (70 sq ft)', 525.00, 9001),
  (9002, 'Additional labor', 150.00, 9008),
  (9003, 'Additional labor', 150.00, 9009),
  (9004, 'Labor charge removed after dispute', -150.00, 9009);

INSERT INTO BillDispute (disputeID, notes, billID) VALUES
  (9001, 'The additional labor charge was never approved.', 9008);

INSERT INTO DisputeResponse (responseID, notes, disputeID) VALUES
  (9001, 'You are right. A revised bill without the labor charge is attached.', 9001);

INSERT INTO Bill (billID, lastbillID, status, date, totalcost, orderID, due, responseID) VALUES
  (9009, 9008, 'disputed', DATE_SUB(NOW(), INTERVAL 240 HOUR), 1182.10, 9008, DATE_ADD(NOW(), INTERVAL 96 HOUR), 9001);

INSERT INTO BillDispute (disputeID, notes, billID) VALUES
  (9002, 'The billed square footage is still incorrect.', 9009);

INSERT INTO Payment (paymentID, billID, clientID, amount, paydate) VALUES
  (9001, 9001, 9001, 5450.00, DATE_SUB(NOW(), INTERVAL 835 HOUR)),
  (9002, 9002, 9001, 1429.50, DATE_SUB(NOW(), INTERVAL 478 HOUR)),
  (9003, 9003, 9002, 3938.75, DATE_SUB(NOW(), INTERVAL 648 HOUR)),
  (9004, 9004, 9005, 1522.50, DATE_SUB(NOW(), INTERVAL 216 HOUR)),
  (9005, 9006, 9006, 4038.75, DATE_SUB(NOW(), INTERVAL 240 HOUR));

