// Client registration and sign-in.

const express = require('express');
const { query } = require('../db');

const router = express.Router();

// trims strings; anything else becomes ''
const clean = v => (typeof v === 'string' ? v.trim() : '');

// POST /clients/register
router.post('/register', async (req, res) => {
    const b = req.body || {};
    const firstname = clean(b.firstname);
    const lastname  = clean(b.lastname);
    const address   = clean(b.address);
    const phone     = clean(b.phonenumber);
    const email     = clean(b.email);
    const card      = clean(String(b.creditcard ?? ''));

    if (!firstname || !lastname || !address || !phone || !email || !card) {
        return res.status(400).json({ error: 'All fields are required.' });
    }
    // lengths match the column sizes in the Client table
    if (firstname.length > 20 || lastname.length > 20) {
        return res.status(400).json({ error: 'First and last name must be 20 characters or fewer.' });
    }
    if (address.length > 50) {
        return res.status(400).json({ error: 'Address must be 50 characters or fewer.' });
    }
    if (email.length > 50 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
        return res.status(400).json({ error: 'Enter a valid email address (50 characters or fewer).' });
    }
    if (phone.length > 15) {
        return res.status(400).json({ error: 'Phone number must be 15 characters or fewer.' });
    }
    if (!/^\d{1,16}$/.test(card)) {
        return res.status(400).json({ error: 'Credit card must be digits only (up to 16).' });
    }

    try {
        const result = await query(
            'INSERT INTO Client (address, firstname, lastname, creditcard, phonenumber, email) VALUES (?, ?, ?, ?, ?, ?)',
            [address, firstname, lastname, card, phone, email]
        );
        res.json({ clientID: result.insertId });
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ error: 'That email is already registered. Try signing in.' });
        }
        throw err; // anything else goes to the error handler in app.js
    }
});

// POST /clients/signin   body: { email }
// No password in this project: a client signs in with the email they registered with.
router.post('/signin', async (req, res) => {
    const email = clean((req.body || {}).email);
    if (!email) {
        return res.status(400).json({ error: 'Enter your email.' });
    }
    const rows = await query(
        'SELECT clientID, firstname, lastname, email, address, phonenumber FROM Client WHERE email = ?',
        [email]
    );
    if (rows.length === 0) {
        return res.status(404).json({ error: 'No client found with that email. Register below.' });
    }
    res.json({ client: rows[0] });
});

module.exports = router;
