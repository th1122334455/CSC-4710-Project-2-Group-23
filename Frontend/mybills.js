// The signed-in client's orders, bills, payments and disputes.

const client = getClient();
let cardLast4 = '';

function orderStatusLine(o) {
    switch (o.status) {
        case 'scheduled':   return 'Installation is scheduled for ' + formatDate(o.scheduledtime) + '.';
        case 'in progress': return 'Installation is in progress.';
        case 'canceled':    return 'This order was canceled.';
        default:            return o.bills.length === 0 ? 'Completed. Anna will send your bill soon.' : '';
    }
}

// pay / dispute controls for the latest bill, if it can still be paid
function billActionsHtml(bill) {
    if (bill.status !== 'unpaid' && bill.status !== 'disputed') return '';
    const lastDispute = bill.disputes[bill.disputes.length - 1];
    const waiting = lastDispute && lastDispute.responses.length === 0;

    let html = `<div class="quote-box"><h4>What would you like to do with bill #${bill.billID}?</h4>`;
    html += `<button class="pay-btn" data-bill="${bill.billID}" data-total="${bill.totalcost}">Pay ${formatMoney(bill.totalcost)}</button>`;
    if (waiting) {
        html += '<p>Your dispute is waiting for Anna\'s response.</p>';
    } else {
        html += `<div class="field"><label>Or dispute the bill. What is wrong?</label>
                   <textarea id="dispute-notes-${bill.billID}" rows="3" placeholder="For example: The billed square footage is incorrect."></textarea></div>
                 <button class="dispute-btn secondary" data-bill="${bill.billID}">Submit dispute</button>`;
    }
    return html + '</div>';
}

async function loadOrders() {
    try {
        const data = await api('/bills/client/' + client.clientID);
        cardLast4 = data.cardlast4;
        const box = document.getElementById('orders');
        if (data.orders.length === 0) {
            box.innerHTML = '<p>You have no orders yet. An order is created when you accept a quote.</p>';
            return;
        }
        let html = '';
        data.orders.forEach(o => {
            html += '<div class="quote-box">';
            html += `<h3>Order #${o.orderID}: ${ORDER_STATUS_LABELS[o.status] || escapeHtml(o.status)}</h3>`;
            html += `<p>Service address: ${escapeHtml(o.address)}<br>`;
            html += `Agreed price: ${formatMoney(o.price)}<br>`;
            html += `Scheduled: ${formatDate(o.scheduledtime)}`;
            if (o.actualdate) html += `<br>Installed: ${formatDate(o.actualdate)}`;
            if (o.completiondate) html += `<br>Completed: ${formatDate(o.completiondate)}`;
            html += '</p>';
            if (o.notes) html += `<p>Notes: ${escapeHtml(o.notes)}</p>`;

            const line = orderStatusLine(o);
            if (line) html += `<p>${line}</p>`;

            html += renderBills(o.bills);
            if (o.bills.length > 0) html += billActionsHtml(o.bills[o.bills.length - 1]);
            html += '</div>';
        });
        box.innerHTML = html;
    } catch (err) {
        showFeedback('bills-feedback', 'Error: ' + err.message, false);
    }
}

async function send(path, body, message) {
    try {
        await api(path, 'POST', Object.assign({ clientID: client.clientID }, body));
        showFeedback('bills-feedback', message, true);
        await loadOrders();
    } catch (err) {
        showFeedback('bills-feedback', 'Error: ' + err.message, false);
    }
}

function init() {
    document.getElementById('orders').addEventListener('click', function (event) {
        const t = event.target;
        const billID = t.dataset.bill;
        if (!billID) return;

        if (t.classList.contains('pay-btn')) {
            const card = cardLast4 ? ' with your card ending in ' + cardLast4 : '';
            if (confirm('Pay ' + formatMoney(t.dataset.total) + card + '?')) {
                send('/bills/' + billID + '/pay', {}, 'Payment received. Thank you!');
            }
        } else if (t.classList.contains('dispute-btn')) {
            send('/bills/' + billID + '/dispute',
                 { notes: document.getElementById('dispute-notes-' + billID).value },
                 'Your dispute was sent to Anna.');
        }
    });
    loadOrders();
}

if (!client) {
    window.location.href = 'signin.html';
} else {
    init();
}
