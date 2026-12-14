// Order and bill loading plus shared bill helpers.
// Used by Anna's order routes, the client bill routes and the dispute routes.

const { query } = require('./db');
const { AppError, clean, round2, todayString, isValidDate } = require('./util');

const MAX_AMOUNT = 99999999.99;

// every version of the bills of an order, oldest first, with cost changes, payment and disputes
async function loadBills(orderID) {
    const bills = await query('SELECT * FROM Bill WHERE orderID = ? ORDER BY billID', [orderID]);
    if (bills.length === 0) return [];
    const ids = bills.map(b => b.billID);

    const changes = await query('SELECT * FROM CostChange WHERE billID IN (?) ORDER BY costID', [ids]);
    const payments = await query('SELECT * FROM Payment WHERE billID IN (?)', [ids]);
    const disputes = await query('SELECT * FROM BillDispute WHERE billID IN (?) ORDER BY disputeID', [ids]);
    let responses = [];
    if (disputes.length > 0) {
        responses = await query('SELECT * FROM DisputeResponse WHERE disputeID IN (?) ORDER BY responseID',
                                [disputes.map(d => d.disputeID)]);
    }
    disputes.forEach(d => { d.responses = responses.filter(r => r.disputeID === d.disputeID); });
    bills.forEach(b => {
        b.changes = changes.filter(c => c.billID === b.billID);
        b.payment = payments.find(p => p.billID === b.billID) || null;
        b.disputes = disputes.filter(d => d.billID === b.billID);
    });
    return bills;
}

// one order with its client, address, material lines and bills
async function loadOrderDetail(orderID) {
    const orders = await query(
        `SELECT o.*, pr.requestID, pr.address, c.firstname, c.lastname, c.email, c.phonenumber
         FROM ProjectOrder o
         JOIN Quote q    ON q.quoteID = o.quoteID
         JOIN Project pr ON pr.requestID = q.requestID
         JOIN Client c   ON c.clientID = o.clientID
         WHERE o.orderID = ?`,
        [orderID]
    );
    if (orders.length === 0) return null;

    const items = await query(
        `SELECT oi.roomNo, oi.productID, oi.amount, oi.actualamount,
                r.name AS roomname, p.name AS productname
         FROM OrderItem oi
         JOIN Room r    ON r.roomNo = oi.roomNo
         JOIN Product p ON p.productID = oi.productID
         WHERE oi.orderID = ?
         ORDER BY oi.roomNo`,
        [orderID]
    );
    const bills = await loadBills(orderID);
    return { order: orders[0], items: items, bills: bills };
}

// validates a list of cost changes: [{reason, amount}] (negative amount = discount or credit)
function parseChanges(list) {
    const out = [];
    for (const c of (Array.isArray(list) ? list : [])) {
        const reason = clean(c.reason);
        const amount = Number(clean(String(c.amount ?? '')));
        if (!reason) throw new AppError(400, 'Every cost change needs a reason.');
        if (reason.length > 500) throw new AppError(400, 'Each reason must be 500 characters or fewer.');
        if (!Number.isFinite(amount) || amount === 0 || Math.abs(amount) > MAX_AMOUNT) {
            throw new AppError(400, 'Every cost change needs an amount other than 0 (use a negative amount for a discount or credit).');
        }
        out.push({ reason: reason, amount: round2(amount) });
    }
    return out;
}

// due date as a DATETIME string: the chosen day at 23:59:59, or 14 days from today if none is given
function dueDateTime(input) {
    let s = clean(input);
    if (s === '') {
        const d = new Date();
        d.setDate(d.getDate() + 14);
        s = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }
    if (!isValidDate(s)) throw new AppError(400, 'Choose a valid due date.');
    if (s < todayString()) throw new AppError(400, 'The due date cannot be in the past.');
    return s + ' 23:59:59';
}

module.exports = { loadBills, loadOrderDetail, parseChanges, dueDateTime, MAX_AMOUNT };
