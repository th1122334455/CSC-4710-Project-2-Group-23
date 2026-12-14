// Shared by the client pages and Anna's pages: quote display and status text.
// Load after common.js.

// which Quote total each line type counts toward (must match Backend/routes/anna.js)
const MATERIAL_TYPES = ['material', 'underlayment'];
const LABOR_TYPES = ['labor', 'removal', 'trim', 'stairs'];
// delivery, other and discount count as "other charges"

const EXTRA_TYPES = [
    ['removal', 'Removal of existing floor'],
    ['labor', 'Installation labor'],
    ['underlayment', 'Underlayment'],
    ['trim', 'Trim / baseboard'],
    ['stairs', 'Stairs'],
    ['delivery', 'Delivery'],
    ['other', 'Other charge'],
    ['discount', 'Discount']
];

const QUOTE_STATUS_LABELS = {
    pending: 'Waiting for the client',
    countered: 'Counterproposal received',
    accepted: 'Accepted',
    rejected: 'Rejected by the client',
    canceled: 'Canceled by the client'
};

const round2 = n => Math.round(n * 100) / 100;

function formatDate(value) { return new Date(value).toLocaleDateString(); }
function formatDateTime(value) { return new Date(value).toLocaleString(); }

// date value -> "YYYY-MM-DD" for <input type="date">
function toDateInput(value) {
    const d = new Date(value);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

// r needs: rejected, latestquotestatus
function requestStatus(r, forAnna) {
    if (Number(r.rejected)) return 'Rejected';
    switch (r.latestquotestatus) {
        case 'pending':   return forAnna ? 'Quote sent' : 'Quote waiting for your response';
        case 'countered': return forAnna ? 'Counterproposal to answer' : 'Counterproposal sent';
        case 'accepted':  return 'Accepted (order created)';
        case 'rejected':  return 'Quote rejected';
        case 'canceled':  return 'Canceled';
        default:          return forAnna ? 'Needs a quote' : 'Awaiting quote';
    }
}

// where the negotiation stands, from a request detail
function negotiationState(d) {
    if (d.rejection) return 'declined';          // Anna rejected the request
    if (d.quotes.length === 0) return 'none';
    return d.quotes[d.quotes.length - 1].status; // pending, countered, accepted, rejected, canceled
}

function typeLabel(type) {
    if (type === 'material') return 'Flooring material';
    const found = EXTRA_TYPES.find(e => e[0] === type);
    return found ? found[1] : type;
}

function itemDescription(it) {
    if (it.itemtype === 'material') {
        return escapeHtml(it.roomname) + ': ' + escapeHtml(it.productname) +
               ' (' + Number(it.originalquantity).toFixed(2) + ' sq ft + ' + Number(it.wastepercent) + '% waste)';
    }
    const parts = [];
    if (it.roomname) parts.push(escapeHtml(it.roomname));
    if (it.description) parts.push(escapeHtml(it.description));
    return parts.join(': ');
}

// the full history of quotes, oldest first, with line items and counterproposals
function renderQuotes(quotes) {
    if (quotes.length === 0) return '<p>No quotes yet.</p>';
    let html = '';
    quotes.forEach((q, i) => {
        html += '<div class="quote-box">';
        html += `<h4>Quote #${q.quoteID} (version ${i + 1}): ${QUOTE_STATUS_LABELS[q.status] || escapeHtml(q.status)}</h4>`;
        html += `<p>Sent ${formatDateTime(q.date)}`;
        if (q.lastquoteID) html += `, replaces quote #${q.lastquoteID}`;
        html += `<br>Proposed installation date: ${formatDate(q.proposeddate)}</p>`;

        html += '<table><thead><tr><th>Item</th><th>Details</th><th>Quantity</th><th>Unit price</th><th>Amount</th></tr></thead><tbody>';
        q.items.forEach(it => {
            html += '<tr>';
            html += `<td>${typeLabel(it.itemtype)}</td>`;
            html += `<td>${itemDescription(it)}</td>`;
            html += `<td>${Number(it.quantity).toFixed(2)}</td>`;
            html += `<td>${formatMoney(it.unitprice)}</td>`;
            html += `<td>${formatMoney(it.amount)}</td>`;
            html += '</tr>';
        });
        html += '</tbody></table>';

        html += `<p>Materials: ${formatMoney(q.materialcost)} &nbsp; Labor: ${formatMoney(q.laborcost)} &nbsp; ` +
                `Other: ${formatMoney(q.othercosts)}<br><strong>Total: ${formatMoney(q.totalprice)}</strong></p>`;
        if (q.notes) html += `<p>Anna's note: ${escapeHtml(q.notes)}</p>`;

        q.counters.forEach(c => {
            html += `<p class="counter">Counterproposal: ${escapeHtml(c.notes)}`;
            if (c.newbudget !== null && c.newbudget !== undefined) html += `<br>Suggested budget: ${formatMoney(c.newbudget)}`;
            if (c.newdate) html += `<br>Suggested date: ${formatDate(c.newdate)}`;
            html += '</p>';
        });
        html += '</div>';
    });
    return html;
}
