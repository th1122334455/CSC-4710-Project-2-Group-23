// Bills: the client pays or disputes; Anna explains or revises.
//
// Bill statuses:
//   unpaid     = waiting for payment
//   disputed   = the client disputed it and it is not paid or replaced yet
//   paid       = paid in full (a Payment row exists)
//   superseded = replaced by a revised bill (kept for history)

const express = require('express');
const { query, transaction } = require('../db');
const { AppError, clean, round2 } = require('../util');
const { loadBills, parseChanges, dueDateTime, MAX_AMOUNT } = require('../billHistory');

const router = express.Router();

function intParam(value, label) {
    const n = parseInt(value, 10);
    if (!Number.isInteger(n)) throw new AppError(400, 'Invalid ' + label + '.');
    return n;
}

// GET /bills/client/:clientID -> the client's orders, each with every bill version
router.get('/client/:clientID', async (req, res) => {
    const clientID = intParam(req.params.clientID, 'client id');

    const orders = await query(
        `SELECT o.orderID, o.status, o.scheduledtime, o.price, o.actualdate, o.completiondate, o.notes, pr.address
         FROM ProjectOrder o
         JOIN Quote q    ON q.quoteID = o.quoteID
         JOIN Project pr ON pr.requestID = q.requestID
         WHERE o.clientID = ?
         ORDER BY o.orderID DESC`,
        [clientID]
    );
    for (const o of orders) {
        o.bills = await loadBills(o.orderID);
    }
    const cards = await query('SELECT RIGHT(creditcard, 4) AS cardlast4 FROM Client WHERE clientID = ?', [clientID]);
    res.json({ orders: orders, cardlast4: cards.length > 0 ? cards[0].cardlast4 : '' });
});

// finds a bill that belongs to this client and locks it
async function getClientBill(q, billID, clientID) {
    const rows = await q(
        `SELECT b.billID, b.status, b.totalcost
         FROM Bill b
         JOIN ProjectOrder o ON o.orderID = b.orderID
         WHERE b.billID = ? AND o.clientID = ?
         FOR UPDATE`,
        [billID, clientID]
    );
    if (rows.length === 0) throw new AppError(404, 'Bill not found.');
    if (rows[0].status !== 'unpaid' && rows[0].status !== 'disputed') {
        throw new AppError(409, 'This bill can no longer be paid or disputed.');
    }
    return rows[0];
}

// POST /bills/:id/pay  { clientID }   pays the full amount with the registered card
router.post('/:id/pay', async (req, res) => {
    const billID = intParam(req.params.id, 'bill id');
    const clientID = intParam((req.body || {}).clientID, 'client id');

    await transaction(async q => {
        const bill = await getClientBill(q, billID, clientID);
        await q('INSERT INTO Payment (billID, clientID, amount, paydate) VALUES (?, ?, ?, NOW())',
                [billID, clientID, bill.totalcost]);
        await q("UPDATE Bill SET status = 'paid' WHERE billID = ?", [billID]);
    });
    res.json({ success: true });
});

// POST /bills/:id/dispute  { clientID, notes }
router.post('/:id/dispute', async (req, res) => {
    const billID = intParam(req.params.id, 'bill id');
    const clientID = intParam((req.body || {}).clientID, 'client id');
    const notes = clean((req.body || {}).notes);
    if (!notes) throw new AppError(400, 'Write a note explaining your dispute.');
    if (notes.length > 2000) throw new AppError(400, 'The note must be 2000 characters or fewer.');

    await transaction(async q => {
        await getClientBill(q, billID, clientID);

        // a new dispute is only possible once Anna answered the previous one
        const last = await q(
            `SELECT d.disputeID, (SELECT COUNT(*) FROM DisputeResponse r WHERE r.disputeID = d.disputeID) AS responses
             FROM BillDispute d WHERE d.billID = ? ORDER BY d.disputeID DESC LIMIT 1`,
            [billID]
        );
        if (last.length > 0 && last[0].responses === 0) {
            throw new AppError(409, 'Your earlier dispute is still waiting for Anna\'s response.');
        }
        await q('INSERT INTO BillDispute (notes, billID) VALUES (?, ?)', [notes, billID]);
        await q("UPDATE Bill SET status = 'disputed' WHERE billID = ?", [billID]);
    });
    res.json({ success: true });
});

// finds an unanswered dispute on a bill that is still under dispute, and locks both rows
async function getOpenDispute(q, disputeID) {
    const rows = await q(
        `SELECT d.disputeID, b.billID, b.status, b.totalcost, b.orderID
         FROM BillDispute d
         JOIN Bill b ON b.billID = d.billID
         WHERE d.disputeID = ?
         FOR UPDATE`,
        [disputeID]
    );
    if (rows.length === 0) throw new AppError(404, 'Dispute not found.');
    if (rows[0].status !== 'disputed') throw new AppError(409, 'This bill is no longer under dispute.');
    const answered = await q('SELECT COUNT(*) AS n FROM DisputeResponse WHERE disputeID = ?', [disputeID]);
    if (answered[0].n > 0) throw new AppError(409, 'This dispute already has a response.');
    return rows[0];
}

function responseNotes(body) {
    const notes = clean((body || {}).notes);
    if (!notes) throw new AppError(400, 'Write a response for the client.');
    if (notes.length > 2000) throw new AppError(400, 'The response must be 2000 characters or fewer.');
    return notes;
}

// POST /bills/disputes/:id/explain  { notes }
// Anna explains the charge. The bill stays as it is, still under dispute.
router.post('/disputes/:id/explain', async (req, res) => {
    const disputeID = intParam(req.params.id, 'dispute id');
    const notes = responseNotes(req.body);

    await transaction(async q => {
        await getOpenDispute(q, disputeID);
        await q('INSERT INTO DisputeResponse (notes, disputeID) VALUES (?, ?)', [notes, disputeID]);
    });
    res.json({ success: true });
});

// POST /bills/disputes/:id/revise  { notes, duedate?, changes: [{reason, amount}] }
// Anna adjusts the bill (extra charges, discounts or credits). The old bill is kept and marked
// superseded; a NEW bill is created that points back to it and to this response.
router.post('/disputes/:id/revise', async (req, res) => {
    const disputeID = intParam(req.params.id, 'dispute id');
    const notes = responseNotes(req.body);
    const due = dueDateTime((req.body || {}).duedate);
    const changes = parseChanges((req.body || {}).changes);
    if (changes.length === 0) throw new AppError(400, 'Add at least one adjustment to revise the bill.');

    const billID = await transaction(async q => {
        const old = await getOpenDispute(q, disputeID);

        const total = round2(Number(old.totalcost) + changes.reduce((sum, c) => sum + c.amount, 0));
        if (total < 0) throw new AppError(400, 'The revised total cannot be negative.');
        if (total > MAX_AMOUNT) throw new AppError(400, 'The revised total is too large.');

        const response = await q('INSERT INTO DisputeResponse (notes, disputeID) VALUES (?, ?)', [notes, disputeID]);
        const created = await q(
            `INSERT INTO Bill (lastbillID, status, date, totalcost, orderID, due, responseID)
             VALUES (?, 'unpaid', NOW(), ?, ?, ?, ?)`,
            [old.billID, total, old.orderID, due, response.insertId]
        );
        const newBillID = created.insertId;

        // the revised bill carries the earlier cost changes plus the new adjustments
        await q('INSERT INTO CostChange (reason, changeamount, billID) SELECT reason, changeamount, ? FROM CostChange WHERE billID = ?',
                [newBillID, old.billID]);
        for (const c of changes) {
            await q('INSERT INTO CostChange (reason, changeamount, billID) VALUES (?, ?, ?)', [c.reason, c.amount, newBillID]);
        }
        await q("UPDATE Bill SET status = 'superseded' WHERE billID = ?", [old.billID]);
        return newBillID;
    });
    res.json({ billID });
});

module.exports = router;
