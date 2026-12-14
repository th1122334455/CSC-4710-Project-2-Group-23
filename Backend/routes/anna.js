// Anna's side of requests and quotes: list, view, reject, and send quotes.

const express = require('express');
const { query, transaction } = require('../db');
const { AppError, clean, round2, todayString, isValidDate } = require('../util');
const { loadRequestDetail } = require('../requestDetail');

const router = express.Router();

// Line item types and which Quote total each one counts toward.
//   material + underlayment      -> Quote.materialcost
//   labor, removal, trim, stairs -> Quote.laborcost
//   delivery, other, discount    -> Quote.othercosts   (a discount is stored as a negative amount)
const MATERIAL_TYPES = ['material', 'underlayment'];
const LABOR_TYPES = ['labor', 'removal', 'trim', 'stairs'];
const EXTRA_TYPES = ['removal', 'labor', 'underlayment', 'trim', 'stairs', 'delivery', 'other', 'discount'];

const MAX_AMOUNT = 99999999.99;

// GET /anna/requests -> every request, newest first
router.get('/requests', async (req, res) => {
    const rows = await query(
        `SELECT pr.requestID, pr.preferreddate, pr.address, pr.budget, pr.totalarea,
                c.firstname, c.lastname,
                EXISTS (SELECT 1 FROM ProjectRejection rj WHERE rj.requestID = pr.requestID) AS rejected,
                (SELECT q.status FROM Quote q WHERE q.requestID = pr.requestID ORDER BY q.quoteID DESC LIMIT 1) AS latestquotestatus
         FROM Project pr
         JOIN Client c ON c.clientID = pr.clientID
         ORDER BY pr.requestID DESC`
    );
    res.json({ requests: rows });
});

// GET /anna/requests/:id -> one request with client info, rooms, photos, quotes, order
router.get('/requests/:id', async (req, res) => {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) throw new AppError(400, 'Invalid request id.');

    const detail = await loadRequestDetail(id);
    if (!detail) throw new AppError(404, 'Request not found.');

    const clients = await query(
        'SELECT clientID, firstname, lastname, email, phonenumber, address FROM Client WHERE clientID = ?',
        [detail.project.clientID]
    );
    detail.client = clients[0];
    res.json(detail);
});

// POST /anna/requests/:id/reject  { explanation }
// Only possible before any quote has been sent.
router.post('/requests/:id/reject', async (req, res) => {
    const id = parseInt(req.params.id, 10);
    const explanation = clean((req.body || {}).explanation);
    if (!Number.isInteger(id)) throw new AppError(400, 'Invalid request id.');
    if (!explanation) throw new AppError(400, 'Write an explanation for the client.');
    if (explanation.length > 2000) throw new AppError(400, 'The explanation must be 2000 characters or fewer.');

    const quotes = await query('SELECT COUNT(*) AS n FROM Quote WHERE requestID = ?', [id]);
    if (quotes[0].n > 0) throw new AppError(409, 'A quote was already sent for this request, so it cannot be rejected.');

    try {
        await query('INSERT INTO ProjectRejection (explanation, requestID) VALUES (?, ?)', [explanation, id]);
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') throw new AppError(409, 'This request was already rejected.');
        if (err.code === 'ER_NO_REFERENCED_ROW_2') throw new AppError(404, 'Request not found.');
        throw err;
    }
    res.json({ success: true });
});

// POST /anna/requests/:id/quotes
// body: { proposeddate, notes, rooms: [{roomNo, wastepercent, unitprice}], extras: [{itemtype, roomNo, description, quantity, unitprice}] }
// Works for the first quote and for a revised quote after a counterproposal.
// Old quotes are never changed: the new quote points back to the previous one (lastquoteID).
router.post('/requests/:id/quotes', async (req, res) => {
    const requestID = parseInt(req.params.id, 10);
    if (!Number.isInteger(requestID)) throw new AppError(400, 'Invalid request id.');

    const b = req.body || {};
    const proposeddate = clean(b.proposeddate);
    const notes = clean(b.notes);
    if (!isValidDate(proposeddate)) throw new AppError(400, 'Choose a proposed installation date.');
    if (proposeddate < todayString()) throw new AppError(400, 'The proposed installation date cannot be in the past.');
    if (notes.length > 2000) throw new AppError(400, 'Notes must be 2000 characters or fewer.');

    const roomInput = new Map((Array.isArray(b.rooms) ? b.rooms : []).map(r => [parseInt(r.roomNo, 10), r]));
    const extrasIn = Array.isArray(b.extras) ? b.extras : [];

    const quoteID = await transaction(async q => {
        // lock the request so two quotes cannot be created at the same time
        const projects = await q('SELECT requestID FROM Project WHERE requestID = ? FOR UPDATE', [requestID]);
        if (projects.length === 0) throw new AppError(404, 'Request not found.');

        const rejected = await q('SELECT 1 FROM ProjectRejection WHERE requestID = ?', [requestID]);
        if (rejected.length > 0) throw new AppError(409, 'This request was rejected.');

        const last = (await q('SELECT quoteID, status FROM Quote WHERE requestID = ? ORDER BY quoteID DESC LIMIT 1', [requestID]))[0];
        if (last && last.status !== 'countered') {
            throw new AppError(409, 'This request is not waiting for a quote.');
        }

        const rooms = await q(
            `SELECT r.roomNo, r.name, r.size, r.productID, p.unitprice
             FROM Room r JOIN Product p ON p.productID = r.productID
             WHERE r.requestID = ? ORDER BY r.roomNo`,
            [requestID]
        );
        const roomNumbers = new Set(rooms.map(r => r.roomNo));

        const items = [];

        // one material line per room: area + waste, priced per square foot
        for (const room of rooms) {
            const given = roomInput.get(room.roomNo) || {};
            const wasteText = clean(String(given.wastepercent ?? ''));
            const priceText = clean(String(given.unitprice ?? ''));
            const waste = wasteText === '' ? 10 : Number(wasteText);
            const price = priceText === '' ? Number(room.unitprice) : Number(priceText);
            if (!Number.isFinite(waste) || waste < 0 || waste > 100) {
                throw new AppError(400, room.name + ': waste must be between 0 and 100 percent.');
            }
            if (!Number.isFinite(price) || price < 0 || price > 99999999.99) {
                throw new AppError(400, room.name + ': enter a valid price per square foot.');
            }
            const size = Number(room.size);
            const quantity = round2(size * (1 + waste / 100));      // e.g. 500 x 1.10 = 550
            const unitprice = round2(price);
            items.push({
                roomNo: room.roomNo, productID: room.productID, itemtype: 'material',
                originalquantity: size, wastepercent: waste, quantity: quantity,
                unitprice: unitprice, amount: round2(quantity * unitprice), description: null
            });
        }

        // extra charges Anna added: removal, labor, underlayment, trim, stairs, delivery, other, discount
        for (const x of extrasIn) {
            const itemtype = clean(x.itemtype);
            const description = clean(x.description);
            const quantity = Number(clean(String(x.quantity ?? '')));
            const price = Number(clean(String(x.unitprice ?? '')));
            const roomNo = clean(String(x.roomNo ?? '')) === '' ? null : parseInt(x.roomNo, 10);

            if (!EXTRA_TYPES.includes(itemtype)) throw new AppError(400, 'Choose a type for every extra charge.');
            if ((itemtype === 'other' || itemtype === 'discount') && !description) {
                throw new AppError(400, 'Describe every "other" charge and discount.');
            }
            if (description.length > 100) throw new AppError(400, 'Charge descriptions must be 100 characters or fewer.');
            if (!Number.isFinite(quantity) || quantity <= 0 || quantity > MAX_AMOUNT) {
                throw new AppError(400, 'Every extra charge needs a quantity greater than 0.');
            }
            if (!Number.isFinite(price) || price < 0 || price > MAX_AMOUNT) {
                throw new AppError(400, 'Every extra charge needs a price of 0 or more.');
            }
            if (roomNo !== null && !roomNumbers.has(roomNo)) throw new AppError(400, 'A charge refers to a room that is not in this request.');

            const unitprice = round2(price);
            let amount = round2(quantity * unitprice);
            if (itemtype === 'discount') amount = -amount;
            items.push({
                roomNo: roomNo, productID: null, itemtype: itemtype,
                originalquantity: null, wastepercent: 0, quantity: round2(quantity),
                unitprice: unitprice, amount: amount, description: description || null
            });
        }

        let materialcost = 0, laborcost = 0, othercosts = 0;
        for (const it of items) {
            if (MATERIAL_TYPES.includes(it.itemtype)) materialcost += it.amount;
            else if (LABOR_TYPES.includes(it.itemtype)) laborcost += it.amount;
            else othercosts += it.amount;
        }
        materialcost = round2(materialcost);
        laborcost = round2(laborcost);
        othercosts = round2(othercosts);
        const totalprice = round2(materialcost + laborcost + othercosts);

        if (totalprice < 0) throw new AppError(400, 'The total price cannot be negative.');
        if ([materialcost, laborcost, othercosts, totalprice].some(n => Math.abs(n) > MAX_AMOUNT)) {
            throw new AppError(400, 'An amount is too large.');
        }

        const result = await q(
            `INSERT INTO Quote (lastquoteID, date, materialcost, laborcost, othercosts, totalprice, proposeddate, status, notes, requestID)
             VALUES (?, NOW(), ?, ?, ?, ?, ?, 'pending', ?, ?)`,
            [last ? last.quoteID : null, materialcost, laborcost, othercosts, totalprice, proposeddate, notes || null, requestID]
        );
        const newQuoteID = result.insertId;

        for (const it of items) {
            await q(
                `INSERT INTO QuoteItem (quoteID, roomNo, productID, itemtype, originalquantity, wastepercent, quantity, unitprice, amount, description)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [newQuoteID, it.roomNo, it.productID, it.itemtype, it.originalquantity, it.wastepercent,
                 it.quantity, it.unitprice, it.amount, it.description]
            );
        }
        return newQuoteID;
    });

    res.json({ quoteID });
});

module.exports = router;
