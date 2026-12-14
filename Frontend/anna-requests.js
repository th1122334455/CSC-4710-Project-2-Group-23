// Anna: review requests, reject them, and send quotes.

let detail = null;   // the request currently open

async function loadList() {
    try {
        const data = await api('/anna/requests');
        const tbody = document.getElementById('request-rows');
        if (data.requests.length === 0) {
            tbody.innerHTML = "<tr><td colspan='8'>No requests yet.</td></tr>";
            return;
        }
        let html = '';
        data.requests.forEach(r => {
            html += '<tr>';
            html += `<td>${r.requestID}</td>`;
            html += `<td>${escapeHtml(r.firstname)} ${escapeHtml(r.lastname)}</td>`;
            html += `<td>${escapeHtml(r.address)}</td>`;
            html += `<td>${formatDate(r.preferreddate)}</td>`;
            html += `<td>${Number(r.totalarea).toFixed(2)} sq ft</td>`;
            html += `<td>${formatMoney(r.budget)}</td>`;
            html += `<td>${requestStatus(r, true)}</td>`;
            html += `<td class="actions"><button class="view-btn" data-id="${r.requestID}">View</button></td>`;
            html += '</tr>';
        });
        tbody.innerHTML = html;
    } catch (err) {
        showFeedback('anna-feedback', 'Error: ' + err.message, false);
    }
}

async function loadDetail(id) {
    try {
        detail = await api('/anna/requests/' + id);
        renderDetail();
    } catch (err) {
        showFeedback('anna-feedback', 'Error: ' + err.message, false);
    }
}

// ---------- quote form ----------

function roomOptionsHtml(selected) {
    let html = '<option value="">Whole project</option>';
    detail.rooms.forEach(r => {
        html += `<option value="${r.roomNo}"${Number(selected) === r.roomNo ? ' selected' : ''}>${escapeHtml(r.name)}</option>`;
    });
    return html;
}

function extraTypeOptionsHtml(selected) {
    return EXTRA_TYPES.map(e =>
        `<option value="${e[0]}"${e[0] === selected ? ' selected' : ''}>${e[1]}</option>`).join('');
}

function extraRowHtml(item) {
    item = item || {};
    return `<tr class="q-extra">
      <td><select class="x-type">${extraTypeOptionsHtml(item.itemtype)}</select></td>
      <td><select class="x-room">${roomOptionsHtml(item.roomNo)}</select></td>
      <td><input type="text" class="x-desc" maxlength="100" value="${escapeHtml(item.description || '')}"></td>
      <td><input type="number" class="x-qty" min="0" step="0.01" value="${item.quantity !== undefined ? Number(item.quantity) : ''}"></td>
      <td><input type="number" class="x-price" min="0" step="0.01" value="${item.unitprice !== undefined ? Number(item.unitprice) : ''}"></td>
      <td class="x-amount">0.00</td>
      <td><button type="button" class="remove-extra-btn secondary">Remove</button></td>
    </tr>`;
}

// prev = the quote being revised (or null for a first quote), used to pre-fill the form
function quoteFormHtml(prev) {
    const prevItems = prev ? prev.items : [];
    let html = `<div class="quote-box" id="quote-form"><h3>${prev ? 'Send a revised quote' : 'Create a quote'}</h3>`;

    html += '<table><thead><tr><th>Room</th><th>Product</th><th>Area (sq ft)</th><th>Waste %</th><th>Price per sq ft</th><th>Quantity with waste</th><th>Material cost</th></tr></thead><tbody>';
    detail.rooms.forEach(r => {
        const pi = prevItems.find(i => i.itemtype === 'material' && i.roomNo === r.roomNo);
        const waste = pi ? Number(pi.wastepercent) : 10;
        const price = pi ? Number(pi.unitprice) : Number(r.unitprice);
        html += `<tr class="q-room" data-room="${r.roomNo}" data-area="${Number(r.size)}">
          <td>${escapeHtml(r.name)}</td>
          <td>${escapeHtml(r.productname)} (${formatMoney(r.unitprice)} / ${escapeHtml(r.unit)})</td>
          <td>${Number(r.size).toFixed(2)}</td>
          <td><input type="number" class="q-waste" min="0" max="100" step="0.5" value="${waste}"></td>
          <td><input type="number" class="q-price" min="0" step="0.01" value="${price}"></td>
          <td class="q-room-qty">0.00</td>
          <td class="q-room-cost">0.00</td>
        </tr>`;
    });
    html += '</tbody></table>';
    html += '<p>Quantities are in square feet. If a product is priced per box or piece, enter the price per square foot here.</p>';

    html += '<h4>Other charges and discounts</h4>';
    html += '<table><thead><tr><th>Type</th><th>Room</th><th>Description</th><th>Quantity</th><th>Unit price</th><th>Amount</th><th></th></tr></thead>';
    html += '<tbody id="extra-rows">';
    prevItems.filter(i => i.itemtype !== 'material').forEach(i => { html += extraRowHtml(i); });
    html += '</tbody></table>';
    html += '<button type="button" id="add-extra-btn" class="secondary">Add a charge</button>';

    // a counterproposal may suggest a date: use it as the starting point
    const lastCounter = prev && prev.counters.length > 0 ? prev.counters[prev.counters.length - 1] : null;
    const dateValue = lastCounter && lastCounter.newdate ? toDateInput(lastCounter.newdate) : '';

    html += `<div class="field"><label>Proposed installation date:</label>
               <input type="date" id="q-date" value="${dateValue}"></div>`;
    html += `<div class="field"><label>Note for the client (optional):</label>
               <textarea id="q-notes" rows="3"></textarea></div>`;
    html += `<p>Materials: $<span id="q-material">0.00</span> &nbsp; Labor: $<span id="q-labor">0.00</span> &nbsp;
             Other: $<span id="q-other">0.00</span><br>
             <strong>Total: $<span id="q-total">0.00</span></strong></p>`;
    html += `<button id="send-quote-btn">${prev ? 'Send revised quote' : 'Send quote'}</button></div>`;
    return html;
}

// live preview of the totals while Anna types (the server recalculates everything when saving)
function recalcQuote() {
    const form = document.getElementById('quote-form');
    if (!form) return;
    let material = 0, labor = 0, other = 0;

    form.querySelectorAll('.q-room').forEach(row => {
        const area = Number(row.dataset.area);
        const waste = Number(row.querySelector('.q-waste').value) || 0;
        const price = Number(row.querySelector('.q-price').value) || 0;
        const qty = round2(area * (1 + waste / 100));
        const amount = round2(qty * round2(price));
        row.querySelector('.q-room-qty').textContent = qty.toFixed(2);
        row.querySelector('.q-room-cost').textContent = amount.toFixed(2);
        material += amount;
    });

    form.querySelectorAll('.q-extra').forEach(row => {
        const type = row.querySelector('.x-type').value;
        const qty = Number(row.querySelector('.x-qty').value) || 0;
        const price = Number(row.querySelector('.x-price').value) || 0;
        let amount = round2(qty * round2(price));
        if (type === 'discount') amount = -amount;
        row.querySelector('.x-amount').textContent = amount.toFixed(2);
        if (MATERIAL_TYPES.includes(type)) material += amount;
        else if (LABOR_TYPES.includes(type)) labor += amount;
        else other += amount;
    });

    document.getElementById('q-material').textContent = round2(material).toFixed(2);
    document.getElementById('q-labor').textContent = round2(labor).toFixed(2);
    document.getElementById('q-other').textContent = round2(other).toFixed(2);
    document.getElementById('q-total').textContent = round2(material + labor + other).toFixed(2);
}

async function sendQuote() {
    const form = document.getElementById('quote-form');
    const body = {
        proposeddate: document.getElementById('q-date').value,
        notes: document.getElementById('q-notes').value,
        rooms: Array.from(form.querySelectorAll('.q-room')).map(row => ({
            roomNo: row.dataset.room,
            wastepercent: row.querySelector('.q-waste').value,
            unitprice: row.querySelector('.q-price').value
        })),
        extras: Array.from(form.querySelectorAll('.q-extra')).map(row => ({
            itemtype: row.querySelector('.x-type').value,
            roomNo: row.querySelector('.x-room').value,
            description: row.querySelector('.x-desc').value,
            quantity: row.querySelector('.x-qty').value,
            unitprice: row.querySelector('.x-price').value
        }))
    };
    try {
        const data = await api('/anna/requests/' + detail.project.requestID + '/quotes', 'POST', body);
        showFeedback('anna-feedback', 'Quote #' + data.quoteID + ' sent.', true);
        await loadList();
        await loadDetail(detail.project.requestID);
    } catch (err) {
        showFeedback('anna-feedback', 'Error: ' + err.message, false);
    }
}

async function rejectRequest() {
    const explanation = document.getElementById('reject-text').value;
    if (!confirm('Reject this request? The client will see your explanation.')) return;
    try {
        await api('/anna/requests/' + detail.project.requestID + '/reject', 'POST', { explanation: explanation });
        showFeedback('anna-feedback', 'Request rejected.', true);
        await loadList();
        await loadDetail(detail.project.requestID);
    } catch (err) {
        showFeedback('anna-feedback', 'Error: ' + err.message, false);
    }
}

// ---------- the open request ----------

function renderDetail() {
    const d = detail, p = d.project, c = d.client;
    let html = `<h3>Request #${p.requestID}</h3>`;
    html += `<p>Client: ${escapeHtml(c.firstname)} ${escapeHtml(c.lastname)}, ${escapeHtml(c.email)}, ${escapeHtml(c.phonenumber || '')}<br>`;
    html += `Service address: ${escapeHtml(p.address)}<br>`;
    html += `Preferred date: ${formatDate(p.preferreddate)}<br>`;
    html += `Budget: ${formatMoney(p.budget)}<br>`;
    html += `Total area: ${Number(p.totalarea).toFixed(2)} sq ft</p>`;
    if (p.notes) html += `<p>Notes: ${escapeHtml(p.notes)}</p>`;

    html += '<table><thead><tr><th>Room</th><th>Area</th><th>Product</th><th>Current flooring</th><th>Remove old floor</th><th>Preference</th></tr></thead><tbody>';
    d.rooms.forEach(r => {
        html += '<tr>';
        html += `<td>${escapeHtml(r.name)}</td>`;
        html += `<td>${Number(r.size).toFixed(2)} sq ft</td>`;
        html += `<td>${escapeHtml(r.productname)} (${formatMoney(r.unitprice)} / ${escapeHtml(r.unit)})</td>`;
        html += `<td>${escapeHtml(r.currentflooring || '')}</td>`;
        html += `<td>${r.needsremoval ? 'Yes' : 'No'}</td>`;
        html += `<td>${escapeHtml(r.installationpreference || '')}</td>`;
        html += '</tr>';
    });
    html += '</tbody></table>';

    if (d.photos.length > 0) {
        html += '<p>Photos:</p><ul>';
        d.photos.forEach(ph => { html += `<li>${escapeHtml(ph.photodata)}</li>`; });
        html += '</ul>';
    }

    html += '<h3>Quotes</h3>' + renderQuotes(d.quotes);

    const state = negotiationState(d);
    if (state === 'declined') {
        html += `<p class="error">You rejected this request: ${escapeHtml(d.rejection)}</p>`;
    } else if (state === 'none' || state === 'countered') {
        html += quoteFormHtml(state === 'countered' ? d.quotes[d.quotes.length - 1] : null);
        if (state === 'none') {
            html += `<div class="quote-box"><h3>Or reject this request</h3>
                       <div class="field"><label>Explanation for the client:</label>
                         <textarea id="reject-text" rows="3"></textarea></div>
                       <button id="reject-request-btn" class="secondary">Reject request</button></div>`;
        }
    } else if (state === 'pending') {
        html += '<p>Waiting for the client to respond to the latest quote.</p>';
    } else if (state === 'accepted' && d.order) {
        html += `<p class="success">Accepted. Order #${d.order.orderID} is ${escapeHtml(d.order.status)}, ` +
                `scheduled for ${formatDate(d.order.scheduledtime)}, price ${formatMoney(d.order.price)}.</p>`;
    } else if (state === 'rejected') {
        html += '<p>The client rejected the latest quote. The negotiation is over.</p>';
    } else if (state === 'canceled') {
        html += '<p>The client canceled this request. The negotiation is over.</p>';
    }
    // stage 5 adds: order progress, completion and billing here

    const el = document.getElementById('detail');
    el.innerHTML = html;
    el.hidden = false;
    recalcQuote();
    el.scrollIntoView();
}

function init() {
    document.getElementById('request-rows').addEventListener('click', function (event) {
        if (event.target.classList.contains('view-btn')) {
            loadDetail(event.target.dataset.id);
        }
    });

    const el = document.getElementById('detail');
    el.addEventListener('input', recalcQuote);
    el.addEventListener('change', recalcQuote);
    el.addEventListener('click', function (event) {
        const c = event.target.classList;
        if (c.contains('remove-extra-btn')) {
            event.target.closest('.q-extra').remove();
            recalcQuote();
        } else if (c.contains('send-quote-btn') || event.target.id === 'send-quote-btn') {
            sendQuote();
        } else if (event.target.id === 'add-extra-btn') {
            document.getElementById('extra-rows').insertAdjacentHTML('beforeend', extraRowHtml());
            recalcQuote();
        } else if (event.target.id === 'reject-request-btn') {
            rejectRequest();
        }
    });

    loadList();
}

init();
