# Project 2 - CSC 4710 <br>
## Group 23
Members:<br>
Thomas Errico-Seaman<br>
Abubakar Babatunde<br>

## What is needed to run the code
1. In Xampp, run Apache and MySQL, and create a new database titled 'project1db'.

2. Use this SQL code to create the Users table in the project1db database:<br><br>
CREATE TABLE Users( <br>
   username VARCHAR(50) primary key,<br>
   password VARCHAR(50),<br>
   firstname VARCHAR(50),<br>
   lastname VARCHAR(50),<br>
   salary FLOAT,<br>
   age INTEGER,<br>
   registerday DATE,<br>
   signintime DATETIME<br>
) <br>


3. Enter the Backend folder in the repository and run npm start.

## To access the website
### Enter this URL into a browser: 
http://localhost/database_javascript/project2/CSC-4710-Project-2-Group-23/Frontend/signin.html
