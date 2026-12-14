// Loads everything about one request (rooms, photos, rejection, quotes, order).
// Used by both the client pages and Anna's pages.

const { query } = require('./db');

// all quotes of a request, oldest first, each with its line items and counterproposals
async function loadQuotes(requestID) {
    const quotes = await query('SELECT * FROM Quote WHERE requestID = ? ORDER BY quoteID', [requestID]);
    if (quotes.length === 0) return [];
    const ids = quotes.map(q => q.quoteID);

    const items = await query(
        `SELECT qi.*, r.name AS roomname, p.name AS productname
         FROM QuoteItem qi
         LEFT JOIN Room r    ON r.roomNo = qi.roomNo
         LEFT JOIN Product p ON p.productID = qi.productID
         WHERE qi.quoteID IN (?)
         ORDER BY qi.itemID`,
        [ids]
    );
    const counters = await query('SELECT * FROM CounterProposal WHERE quoteID IN (?) ORDER BY counterID', [ids]);

    quotes.forEach(q => {
        q.items = items.filter(i => i.quoteID === q.quoteID);
        q.counters = counters.filter(c => c.quoteID === q.quoteID);
    });
    return quotes;
}

async function loadRequestDetail(requestID) {
    const projects = await query('SELECT * FROM Project WHERE requestID = ?', [requestID]);
    if (projects.length === 0) return null;

    const rooms = await query(
        `SELECT r.roomNo, r.name, r.size, r.installationpreference, r.currentflooring, r.needsremoval,
                p.name AS productname, p.unitprice, p.unit
         FROM Room r
         JOIN Product p ON p.productID = r.productID
         WHERE r.requestID = ?
         ORDER BY r.roomNo`,
        [requestID]
    );
    const photos = await query('SELECT photoID, photodata FROM Photos WHERE requestID = ? ORDER BY photoID', [requestID]);
    const rejections = await query('SELECT explanation FROM ProjectRejection WHERE requestID = ?', [requestID]);
    const quotes = await loadQuotes(requestID);
    const orders = await query(
        `SELECT o.orderID, o.status, o.scheduledtime, o.price
         FROM ProjectOrder o
         JOIN Quote q ON q.quoteID = o.quoteID
         WHERE q.requestID = ?`,
        [requestID]
    );

    return {
        project: projects[0],
        rooms: rooms,
        photos: photos,
        rejection: rejections.length > 0 ? rejections[0].explanation : null,
        quotes: quotes,
        order: orders.length > 0 ? orders[0] : null
    };
}

module.exports = { loadRequestDetail };
