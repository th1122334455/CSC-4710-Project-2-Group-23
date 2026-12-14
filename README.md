# Project 2 - CSC 4710 <br>
## Group 23
Members:<br>
Thomas Errico-Seaman<br>
Abubakar Babatunde<br>

## What is needed to run the code
1. In Xampp, run Apache and MySQL, and create a new database titled 'project2db'.

2. Use the SQL code contained in initialize-database.txt to create the tables in the database
   2.5 Use the commands in demo-data.sql to add sample data if desired

4. Enter the Backend folder in the repository and run npm start.

## To access the website
### Enter this URL into a browser: 
http://localhost/database_javascript/project2/CSC-4710-Project-2-Group-23/Frontend/signin.html








If needed, delete all data with this:

SET SQL_SAFE_UPDATES = 0;
SET FOREIGN_KEY_CHECKS = 0;

UPDATE Bill SET responseID = NULL, lastbillID = NULL;
UPDATE Quote SET lastquoteID = NULL;
UPDATE Project SET quoteID = NULL;

DELETE FROM Payment;
DELETE FROM CostChange;
DELETE FROM DisputeResponse;
DELETE FROM BillDispute;
DELETE FROM Bill;
DELETE FROM OrderItem;
DELETE FROM ProjectOrder;
DELETE FROM CounterProposal;
DELETE FROM QuoteItem;
DELETE FROM Quote;
DELETE FROM ProjectRejection;
DELETE FROM Photos;
DELETE FROM Room;
DELETE FROM Project;
DELETE FROM Product;
DELETE FROM Client;

ALTER TABLE Client AUTO_INCREMENT = 1;
ALTER TABLE Product AUTO_INCREMENT = 1;
ALTER TABLE Project AUTO_INCREMENT = 1;
ALTER TABLE Photos AUTO_INCREMENT = 1;
ALTER TABLE Room AUTO_INCREMENT = 1;
ALTER TABLE ProjectRejection AUTO_INCREMENT = 1;
ALTER TABLE Quote AUTO_INCREMENT = 1;
ALTER TABLE QuoteItem AUTO_INCREMENT = 1;
ALTER TABLE CounterProposal AUTO_INCREMENT = 1;
ALTER TABLE ProjectOrder AUTO_INCREMENT = 1;
ALTER TABLE Bill AUTO_INCREMENT = 1;
ALTER TABLE CostChange AUTO_INCREMENT = 1;
ALTER TABLE Payment AUTO_INCREMENT = 1;
ALTER TABLE BillDispute AUTO_INCREMENT = 1;
ALTER TABLE DisputeResponse AUTO_INCREMENT = 1;

SET FOREIGN_KEY_CHECKS = 1;
SET SQL_SAFE_UPDATES = 1;
