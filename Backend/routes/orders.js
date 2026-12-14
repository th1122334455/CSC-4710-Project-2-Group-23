// Anna's side of orders: progress, completion, cancelation, and generating the bill.
//
// Order statuses: scheduled -> in progress -> completed, or canceled.

const express = require('express');
const { query, transaction } = require('../db');
const { AppError, clean, round2, todayString, isValidDate } = require('../util');
const { loadOrderDetail, parseChanges, dueDateTime, MAX_AMOUNT } = require('../billHistory');

const router = express.Router();

function orderId(req) {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) throw new AppError(400, 'Invalid order id.');
    return id;
}

// installation dates are entered after the fact, so they cannot be in the future
function pastDate(value, label) {
    const s = clean(value);
    if (!isValidDate(s)) throw new AppError(400, 'Choose a valid ' + label + '.');
    if (s > todayString()) throw new AppError(400, 'The ' + label + ' cannot be in the future.');
    return s;
}

// GET /orders -> every order with its client and latest bill status
router.get('/', async (req, res) => {
    const rows = await query(
        `SELECT o.orderID, o.status, o.scheduledtime, o.price, c.firstname, c.lastname, pr.address,
                (SELECT b.status FROM Bill b WHERE b.orderID = o.orderID ORDER BY b.billID DESC LIMIT 1) AS latestbillstatus
         FROM ProjectOrder o
         JOIN Client c   ON c.clientID = o.clientID
         JOIN Quote q    ON q.quoteID = o.quoteID
         JOIN Project pr ON pr.requestID = q.requestID
         ORDER BY o.orderID DESC`
    );
    res.json({ orders: rows });
});

// GET /orders/:id
router.get('/:id', async (req, res) => {
    const detail = await loadOrderDetail(orderId(req));
    if (!detail) throw new AppError(404, 'Order not found.');
    res.json(detail);
});

// POST /orders/:id/start  { actualdate }   scheduled -> in progress
router.post('/:id/start', async (req, res) => {
    const id = orderId(req);
    const actualdate = pastDate((req.body || {}).actualdate, 'installation start date');

    await transaction(async q => {
        const rows = await q('SELECT status FROM ProjectOrder WHERE orderID = ? FOR UPDATE', [id]);
        if (rows.length === 0) throw new AppError(404, 'Order not found.');
        if (rows[0].status !== 'scheduled') throw new AppError(409, 'Only a scheduled order can be started.');
        await q("UPDATE ProjectOrder SET status = 'in progress', actualdate = ? WHERE orderID = ?", [actualdate, id]);
    });
    res.json({ success: true });
});

// POST /orders/:id/complete  { actualdate, completiondate, notes, items: [{roomNo, productID, actualamount}] }
router.post('/:id/complete', async (req, res) => {
    const id = orderId(req);
    const b = req.body || {};
    const actualdate = pastDate(b.actualdate, 'installation date');
    const completiondate = pastDate(b.completiondate, 'completion date');
    const notes = clean(b.notes);
    if (completiondate < actualdate) throw new AppError(400, 'The completion date cannot be before the installation date.');
    if (notes.length > 2000) throw new AppError(400, 'Notes must be 2000 characters or fewer.');

    const given = new Map((Array.isArray(b.items) ? b.items : [])
        .map(i => [parseInt(i.roomNo, 10) + '-' + parseInt(i.productID, 10), i]));

    await transaction(async q => {
        const rows = await q('SELECT status FROM ProjectOrder WHERE orderID = ? FOR UPDATE', [id]);
        if (rows.length === 0) throw new AppError(404, 'Order not found.');
        if (rows[0].status !== 'scheduled' && rows[0].status !== 'in progress') {
            throw new AppError(409, 'Only a scheduled or in-progress order can be completed.');
        }

        const items = await q('SELECT roomNo, productID FROM OrderItem WHERE orderID = ?', [id]);
        for (const it of items) {
            const g = given.get(it.roomNo + '-' + it.productID);
            const text = g ? clean(String(g.actualamount ?? '')) : '';
            const actual = Number(text);
            if (text === '' || !Number.isFinite(actual) || actual < 0 || actual > MAX_AMOUNT) {
                throw new AppError(400, 'Enter the actual quantity used (0 or more) for every material line.');
            }
            await q('UPDATE OrderItem SET actualamount = ? WHERE orderID = ? AND roomNo = ? AND productID = ?',
                    [round2(actual), id, it.roomNo, it.productID]);
        }
        await q(
            "UPDATE ProjectOrder SET status = 'completed', actualdate = ?, completiondate = ?, notes = COALESCE(?, notes) WHERE orderID = ?",
            [actualdate, completiondate, notes || null, id]
        );
    });
    res.json({ success: true });
});

// POST /orders/:id/cancel  { notes }   scheduled or in progress -> canceled
router.post('/:id/cancel', async (req, res) => {
    const id = orderId(req);
    const notes = clean((req.body || {}).notes);
    if (!notes) throw new AppError(400, 'Write the reason for canceling.');
    if (notes.length > 2000) throw new AppError(400, 'The reason must be 2000 characters or fewer.');

    await transaction(async q => {
        const rows = await q('SELECT status FROM ProjectOrder WHERE orderID = ? FOR UPDATE', [id]);
        if (rows.length === 0) throw new AppError(404, 'Order not found.');
        if (rows[0].status !== 'scheduled' && rows[0].status !== 'in progress') {
            throw new AppError(409, 'Only a scheduled or in-progress order can be canceled.');
        }
        await q("UPDATE ProjectOrder SET status = 'canceled', notes = ? WHERE orderID = ?", [notes, id]);
    });
    res.json({ success: true });
});

// POST /orders/:id/bill  { duedate?, changes: [{reason, amount}] }
// The first bill of a completed order: the order price plus any approved changes.
router.post('/:id/bill', async (req, res) => {
    const id = orderId(req);
    const b = req.body || {};
    const due = dueDateTime(b.duedate);
    const changes = parseChanges(b.changes);

    const billID = await transaction(async q => {
        const rows = await q('SELECT status, price FROM ProjectOrder WHERE orderID = ? FOR UPDATE', [id]);
        if (rows.length === 0) throw new AppError(404, 'Order not found.');
        if (rows[0].status !== 'completed') throw new AppError(409, 'Only a completed order can be billed.');

        const existing = await q('SELECT COUNT(*) AS n FROM Bill WHERE orderID = ?', [id]);
        if (existing[0].n > 0) throw new AppError(409, 'This order already has a bill.');

        const total = round2(Number(rows[0].price) + changes.reduce((sum, c) => sum + c.amount, 0));
        if (total < 0) throw new AppError(400, 'The bill total cannot be negative.');
        if (total > MAX_AMOUNT) throw new AppError(400, 'The bill total is too large.');

        const result = await q(
            "INSERT INTO Bill (status, date, totalcost, orderID, due) VALUES ('unpaid', NOW(), ?, ?, ?)",
            [total, id, due]
        );
        for (const c of changes) {
            await q('INSERT INTO CostChange (reason, changeamount, billID) VALUES (?, ?, ?)',
                    [c.reason, c.amount, result.insertId]);
        }
        return result.insertId;
    });
    res.json({ billID });
});

module.exports = router;
