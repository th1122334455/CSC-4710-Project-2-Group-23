// Shared by the client and Anna pages: bill display and the cost-change rows.
// Load after common.js and quoteview.js.

const BILL_STATUS_LABELS = {
    unpaid: 'Unpaid',
    paid: 'Paid',
    disputed: 'Under dispute',
    superseded: 'Replaced by a revised bill'
};
function billStatusLabel(status) { return BILL_STATUS_LABELS[status] || escapeHtml(status); }

const ORDER_STATUS_LABELS = {
    scheduled: 'Scheduled',
    'in progress': 'In progress',
    completed: 'Completed',
    canceled: 'Canceled'
};

function todayInput() { return toDateInput(new Date()); }
function defaultDueInput() {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return toDateInput(d);
}

// every version of every bill of an order, oldest first
function renderBills(bills) {
    if (bills.length === 0) return '';
    let html = '';
    bills.forEach((b, i) => {
        html += '<div class="quote-box">';
        html += `<h4>Bill #${b.billID} (version ${i + 1}): ${billStatusLabel(b.status)}</h4>`;
        html += `<p>Created ${formatDateTime(b.date)}<br>Due ${formatDate(b.due)}`;
        if (b.lastbillID) html += `<br>Replaces bill #${b.lastbillID}`;
        if (b.responseID) html += '<br>Issued in response to a dispute';
        html += '</p>';

        if (b.changes.length > 0) {
            html += '<table><thead><tr><th>Change from the order price</th><th>Amount</th></tr></thead><tbody>';
            b.changes.forEach(c => {
                html += `<tr><td>${escapeHtml(c.reason)}</td><td>${formatMoney(c.changeamount)}</td></tr>`;
            });
            html += '</tbody></table>';
        }
        html += `<p><strong>Total: ${formatMoney(b.totalcost)}</strong></p>`;

        if (b.payment) {
            html += `<p class="success">Paid ${formatMoney(b.payment.amount)} on ${formatDateTime(b.payment.paydate)}</p>`;
        }
        b.disputes.forEach(d => {
            html += `<p class="counter">Client dispute: ${escapeHtml(d.notes)}</p>`;
            d.responses.forEach(r => {
                html += `<p class="counter">Anna's response: ${escapeHtml(r.notes)}</p>`;
            });
        });
        html += '</div>';
    });
    return html;
}

// ---- rows of cost changes (used when Anna creates or revises a bill) ----

function changeRowHtml() {
    return `<tr class="b-change">
      <td><input type="text" class="c-reason" list="reason-options" maxlength="500"></td>
      <td><input type="number" class="c-amount" step="0.01"></td>
      <td><button type="button" class="remove-change-btn secondary">Remove</button></td>
    </tr>`;
}

function changesTableHtml() {
    return `<table><thead><tr><th>Reason</th><th>Amount (negative for a discount or credit)</th><th></th></tr></thead>
            <tbody id="change-rows"></tbody></table>
            <button type="button" id="add-change-btn" class="secondary">Add a change</button>`;
}

// the filled-in rows (completely empty rows are ignored)
function collectChanges(scope) {
    return Array.from(scope.querySelectorAll('.b-change'))
        .map(row => ({
            reason: row.querySelector('.c-reason').value,
            amount: row.querySelector('.c-amount').value
        }))
        .filter(c => c.reason.trim() !== '' || c.amount.trim() !== '');
}

// live total in a form that has data-base and a #b-total element
function recalcBillForm() {
    const form = document.getElementById('bill-form');
    if (!form) return;
    let total = Number(form.dataset.base);
    collectChanges(form).forEach(c => { total += Number(c.amount) || 0; });
    document.getElementById('b-total').textContent = round2(total).toFixed(2);
}
