// Anna: track orders, record completion, bill, and answer disputes.

let detail = null;   // the order currently open

function billingText(o) {
    if (o.latestbillstatus) return billStatusLabel(o.latestbillstatus);
    return o.status === 'completed' ? 'Needs a bill' : '';
}

async function loadList() {
    try {
        const data = await api('/orders');
        const tbody = document.getElementById('order-rows');
        if (data.orders.length === 0) {
            tbody.innerHTML = "<tr><td colspan='8'>No orders yet. Orders appear when a client accepts a quote.</td></tr>";
            return;
        }
        let html = '';
        data.orders.forEach(o => {
            html += '<tr>';
            html += `<td>${o.orderID}</td>`;
            html += `<td>${escapeHtml(o.firstname)} ${escapeHtml(o.lastname)}</td>`;
            html += `<td>${escapeHtml(o.address)}</td>`;
            html += `<td>${formatDate(o.scheduledtime)}</td>`;
            html += `<td>${formatMoney(o.price)}</td>`;
            html += `<td>${ORDER_STATUS_LABELS[o.status] || escapeHtml(o.status)}</td>`;
            html += `<td>${billingText(o)}</td>`;
            html += `<td class="actions"><button class="view-btn" data-id="${o.orderID}">View</button></td>`;
            html += '</tr>';
        });
        tbody.innerHTML = html;
    } catch (err) {
        showFeedback('orders-feedback', 'Error: ' + err.message, false);
    }
}

async function loadDetail(id) {
    try {
        detail = await api('/orders/' + id);
        renderDetail();
    } catch (err) {
        showFeedback('orders-feedback', 'Error: ' + err.message, false);
    }
}

// refreshes the list and the open order after an action
async function afterAction(message) {
    showFeedback('orders-feedback', message, true);
    await loadList();
    await loadDetail(detail.order.orderID);
}

async function act(path, body, message) {
    try {
        await api('/' + path, 'POST', body);
        await afterAction(message);
    } catch (err) {
        showFeedback('orders-feedback', 'Error: ' + err.message, false);
    }
}

// ---------- action forms ----------

function startFormHtml() {
    return `<div class="quote-box"><h4>Record that installation started</h4>
      <div class="field"><label>Installation start date:</label>
        <input type="date" id="start-date" value="${todayInput()}"></div>
      <button id="start-btn">Mark in progress</button></div>`;
}

function completeFormHtml() {
    const o = detail.order;
    let html = '<div class="quote-box"><h4>Complete the order</h4>';
    html += `<div class="field"><label>Installation date:</label>
               <input type="date" id="c-actual" value="${o.actualdate ? toDateInput(o.actualdate) : todayInput()}"></div>`;
    html += `<div class="field"><label>Completion date:</label>
               <input type="date" id="c-completion" value="${todayInput()}"></div>`;
    html += '<table><thead><tr><th>Room</th><th>Product</th><th>Estimated (sq ft)</th><th>Actual used (sq ft)</th></tr></thead><tbody>';
    detail.items.forEach(i => {
        html += `<tr class="c-item" data-room="${i.roomNo}" data-product="${i.productID}">
          <td>${escapeHtml(i.roomname)}</td>
          <td>${escapeHtml(i.productname)}</td>
          <td>${Number(i.amount).toFixed(2)}</td>
          <td><input type="number" class="c-actualqty" min="0" step="0.01" value="${Number(i.amount)}"></td>
        </tr>`;
    });
    html += '</tbody></table>';
    html += `<div class="field"><label>Completion notes (optional):</label>
               <textarea id="c-notes" rows="3"></textarea></div>`;
    html += '<button id="complete-btn">Mark completed</button></div>';
    return html;
}

function cancelFormHtml() {
    return `<div class="quote-box"><h4>Cancel the order</h4>
      <div class="field"><label>Reason:</label>
        <textarea id="cancel-notes" rows="2"></textarea></div>
      <button id="cancel-order-btn" class="secondary">Cancel order</button></div>`;
}

function generateBillFormHtml() {
    return `<div class="quote-box" id="bill-form" data-base="${Number(detail.order.price)}">
      <h4>Generate the bill</h4>
      <p>Order price: ${formatMoney(detail.order.price)}. Add any approved changes (extra material, repairs, extra labor, upgrades, discounts, credits).</p>
      ${changesTableHtml()}
      <div class="field"><label>Due date (default is 14 days from today):</label>
        <input type="date" id="b-due" value="${defaultDueInput()}"></div>
      <p><strong>Bill total: $<span id="b-total">0.00</span></strong></p>
      <button id="generate-bill-btn">Generate bill</button></div>`;
}

function disputeResponseHtml(bill, dispute) {
    return `<div class="quote-box"><h4>Respond to the dispute on bill #${bill.billID}</h4>
      <p class="counter">Client dispute: ${escapeHtml(dispute.notes)}</p>
      <div class="field"><label>Your response to the client:</label>
        <textarea id="r-notes" rows="3"></textarea></div>
      <button id="explain-btn" data-dispute="${dispute.disputeID}">Send explanation only</button>

      <div id="bill-form" data-base="${Number(bill.totalcost)}">
        <h4>Or revise the bill (current total ${formatMoney(bill.totalcost)})</h4>
        ${changesTableHtml()}
        <div class="field"><label>New due date (default is 14 days from today):</label>
          <input type="date" id="b-due" value="${defaultDueInput()}"></div>
        <p><strong>Revised total: $<span id="b-total">0.00</span></strong></p>
        <button id="revise-btn" data-dispute="${dispute.disputeID}">Send revised bill</button>
      </div></div>`;
}

// ---------- the open order ----------

function renderDetail() {
    const d = detail, o = d.order;
    let html = `<h3>Order #${o.orderID}</h3>`;
    html += `<p>Client: ${escapeHtml(o.firstname)} ${escapeHtml(o.lastname)}, ${escapeHtml(o.email)}, ${escapeHtml(o.phonenumber || '')}<br>`;
    html += `Service address: ${escapeHtml(o.address)}<br>`;
    html += `Status: ${ORDER_STATUS_LABELS[o.status] || escapeHtml(o.status)}<br>`;
    html += `Scheduled: ${formatDate(o.scheduledtime)}<br>`;
    if (o.actualdate) html += `Installation date: ${formatDate(o.actualdate)}<br>`;
    if (o.completiondate) html += `Completed: ${formatDate(o.completiondate)}<br>`;
    html += `Agreed price: ${formatMoney(o.price)}</p>`;
    if (o.notes) html += `<p>Notes: ${escapeHtml(o.notes)}</p>`;

    html += '<table><thead><tr><th>Room</th><th>Product</th><th>Estimated (sq ft)</th><th>Actual used (sq ft)</th></tr></thead><tbody>';
    d.items.forEach(i => {
        html += `<tr><td>${escapeHtml(i.roomname)}</td><td>${escapeHtml(i.productname)}</td>` +
                `<td>${Number(i.amount).toFixed(2)}</td>` +
                `<td>${i.actualamount === null ? '' : Number(i.actualamount).toFixed(2)}</td></tr>`;
    });
    html += '</tbody></table>';

    if (o.status === 'scheduled') html += startFormHtml() + completeFormHtml() + cancelFormHtml();
    if (o.status === 'in progress') html += completeFormHtml() + cancelFormHtml();

    if (d.bills.length > 0) html += '<h3>Bills</h3>' + renderBills(d.bills);

    if (o.status === 'completed') {
        if (d.bills.length === 0) {
            html += generateBillFormHtml();
        } else {
            const bill = d.bills[d.bills.length - 1];
            const lastDispute = bill.disputes[bill.disputes.length - 1];
            if (bill.status === 'disputed' && lastDispute && lastDispute.responses.length === 0) {
                html += disputeResponseHtml(bill, lastDispute);
            } else if (bill.status === 'disputed') {
                html += '<p>You responded to the dispute. Waiting for the client to pay or dispute again.</p>';
            } else if (bill.status === 'unpaid') {
                html += '<p>Waiting for the client to pay the latest bill.</p>';
            }
        }
    }

    const el = document.getElementById('detail');
    el.innerHTML = html;
    el.hidden = false;
    recalcBillForm();
    el.scrollIntoView();
}

function init() {
    document.getElementById('order-rows').addEventListener('click', function (event) {
        if (event.target.classList.contains('view-btn')) loadDetail(event.target.dataset.id);
    });

    const el = document.getElementById('detail');
    el.addEventListener('input', recalcBillForm);
    el.addEventListener('click', function (event) {
        const t = event.target;
        const id = detail ? detail.order.orderID : null;

        if (t.id === 'add-change-btn') {
            document.getElementById('change-rows').insertAdjacentHTML('beforeend', changeRowHtml());
            recalcBillForm();
        } else if (t.classList.contains('remove-change-btn')) {
            t.closest('.b-change').remove();
            recalcBillForm();
        } else if (t.id === 'start-btn') {
            act('orders/' + id + '/start', { actualdate: document.getElementById('start-date').value },
                'Order marked in progress.');
        } else if (t.id === 'complete-btn') {
            act('orders/' + id + '/complete', {
                actualdate: document.getElementById('c-actual').value,
                completiondate: document.getElementById('c-completion').value,
                notes: document.getElementById('c-notes').value,
                items: Array.from(document.querySelectorAll('.c-item')).map(row => ({
                    roomNo: row.dataset.room,
                    productID: row.dataset.product,
                    actualamount: row.querySelector('.c-actualqty').value
                }))
            }, 'Order completed. You can now generate the bill.');
        } else if (t.id === 'cancel-order-btn') {
            if (confirm('Cancel this order?')) {
                act('orders/' + id + '/cancel', { notes: document.getElementById('cancel-notes').value }, 'Order canceled.');
            }
        } else if (t.id === 'generate-bill-btn') {
            const form = document.getElementById('bill-form');
            act('orders/' + id + '/bill', {
                duedate: document.getElementById('b-due').value,
                changes: collectChanges(form)
            }, 'Bill generated.');
        } else if (t.id === 'explain-btn') {
            act('bills/disputes/' + t.dataset.dispute + '/explain',
                { notes: document.getElementById('r-notes').value }, 'Response sent.');
        } else if (t.id === 'revise-btn') {
            const form = document.getElementById('bill-form');
            act('bills/disputes/' + t.dataset.dispute + '/revise', {
                notes: document.getElementById('r-notes').value,
                duedate: document.getElementById('b-due').value,
                changes: collectChanges(form)
            }, 'Revised bill sent.');
        }
    });

    loadList();
}

init();
