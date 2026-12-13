// Shared database access: a connection pool plus helpers.
// Every route/service file does:  const { query, transaction } = require('../db');

const mysql = require('mysql');
const util = require('util');
const dotenv = require('dotenv');
dotenv.config(); // reads the .env file (HOST, DB_USER, PASSWORD, DATABASE, DB_PORT)

const pool = mysql.createPool({
    connectionLimit: 10,
    host: process.env.HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.PASSWORD || '',
    database: process.env.DATABASE,
    port: process.env.DB_PORT || 3306
});

// query(sql, [params]) -> Promise that resolves with the rows (or the insert/update info).
// Always use ? placeholders for values.
const query = util.promisify(pool.query).bind(pool);

// transaction(async (q) => { ... }) runs several statements as one unit:
// if anything inside throws, every statement is rolled back.
// Use the q(sql, params) passed in, NOT the global query, inside the callback.
async function transaction(work) {
    const conn = await util.promisify(pool.getConnection).bind(pool)();
    const q = util.promisify(conn.query).bind(conn);
    try {
        await util.promisify(conn.beginTransaction).bind(conn)();
        const result = await work(q);
        await util.promisify(conn.commit).bind(conn)();
        return result;
    } catch (err) {
        await util.promisify(conn.rollback).bind(conn)().catch(() => {});
        throw err;
    } finally {
        conn.release();
    }
}

// Check the connection once at startup so problems show up immediately.
query('SELECT 1')
    .then(() => console.log('Database connected: ' + process.env.DATABASE))
    .catch(err => console.log('Database connection FAILED: ' + err.message));

module.exports = { query, transaction };
