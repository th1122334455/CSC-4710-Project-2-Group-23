// What a client can do with a quote Anna sent: accept, reject, cancel, or counter.
//
// Quote statuses:
//   pending   = sent by Anna, waiting for the client
//   countered = the client sent a counterproposal (Anna answers with a NEW quote)
//   accepted  = the client accepted; an order was created
//   rejected  = the client rejected the quote
//   canceled  = the client canceled the request

const express = require('express');
const { query, transaction } = require('../db');
const { AppError, clean, todayString, isValidDate } = require('../util');

const router = express.Router();

// Finds the quote, checks it belongs to this client's request and is still pending.
// FOR UPDATE locks the row so a double click cannot act on it twice.
async function getPendingQuote(q, quoteID, clientID) {
    const rows = await q(
        `SELECT q.quoteID, q.requestID, q.status, q.proposeddate, q.totalprice
         FROM Quote q
         JOIN Project pr ON pr.requestID = q.requestID
         WHERE q.quoteID = ? AND pr.clientID = ?
         FOR UPDATE`,
        [quoteID, clientID]
    );
    if (rows.length === 0) throw new AppError(404, 'Quote not found.');
    if (rows[0].status !== 'pending') throw new AppError(409, 'This quote is no longer waiting for a response.');
    return rows[0];
}

function ids(req) {
    const quoteID = parseInt(req.params.id, 10);
    const clientID = parseInt((req.body || {}).clientID, 10);
    if (!Number.isInteger(quoteID) || !Number.isInteger(clientID)) {
        throw new AppError(400, 'Invalid quote or client id.');
    }
    return { quoteID, clientID };
}

// POST /quotes/:id/accept  { clientID }
// Accepting creates the order and copies the quoted materials into OrderItem.
router.post('/:id/accept', async (req, res) => {
    const { quoteID, clientID } = ids(req);

    const orderID = await transaction(async q => {
        const quote = await getPendingQuote(q, quoteID, clientID);

        await q("UPDATE Quote SET status = 'accepted' WHERE quoteID = ?", [quoteID]);
        await q('UPDATE Project SET quoteID = ? WHERE requestID = ?', [quoteID, quote.requestID]);

        const result = await q(
            `INSERT INTO ProjectOrder (status, scheduledtime, price, createddate, clientID, quoteID)
             VALUES ('scheduled', ?, ?, NOW(), ?, ?)`,
            [quote.proposeddate, quote.totalprice, clientID, quoteID]
        );
        // only the flooring material lines become order items (quantity includes waste)
        await q(
            `INSERT INTO OrderItem (orderID, roomNo, productID, amount)
             SELECT ?, roomNo, productID, quantity
             FROM QuoteItem
             WHERE quoteID = ? AND itemtype = 'material'`,
            [result.insertId, quoteID]
        );
        return result.insertId;
    });
    res.json({ orderID });
});

// POST /quotes/:id/reject  and  /quotes/:id/cancel   { clientID }
function endNegotiation(newStatus) {
    return async (req, res) => {
        const { quoteID, clientID } = ids(req);
        await transaction(async q => {
            await getPendingQuote(q, quoteID, clientID);
            await q('UPDATE Quote SET status = ? WHERE quoteID = ?', [newStatus, quoteID]);
        });
        res.json({ success: true });
    };
}
router.post('/:id/reject', endNegotiation('rejected'));
router.post('/:id/cancel', endNegotiation('canceled'));

// POST /quotes/:id/counter  { clientID, notes, newbudget?, newdate? }
// The old quote is kept (status 'countered'); Anna answers with a new quote.
router.post('/:id/counter', async (req, res) => {
    const { quoteID, clientID } = ids(req);
    const b = req.body || {};
    const notes = clean(b.notes);
    const budgetText = clean(String(b.newbudget ?? ''));
    const newdate = clean(b.newdate) || null;

    if (!notes) throw new AppError(400, 'Write a note explaining what you would like changed.');
    if (notes.length > 2000) throw new AppError(400, 'The note must be 2000 characters or fewer.');

    let newbudget = null;
    if (budgetText !== '') {
        newbudget = Number(budgetText);
        if (!Number.isFinite(newbudget) || newbudget < 0 || newbudget > 99999999.99) {
            throw new AppError(400, 'Enter a budget of 0 or more, or leave it empty.');
        }
    }
    if (newdate !== null && (!isValidDate(newdate) || newdate < todayString())) {
        throw new AppError(400, 'Choose a valid installation date that is not in the past, or leave it empty.');
    }

    await transaction(async q => {
        await getPendingQuote(q, quoteID, clientID);
        await q('INSERT INTO CounterProposal (quoteID, notes, newbudget, newdate) VALUES (?, ?, ?, ?)',
                [quoteID, notes, newbudget, newdate]);
        await q("UPDATE Quote SET status = 'countered' WHERE quoteID = ?", [quoteID]);
    });
    res.json({ success: true });
});

module.exports = router;
