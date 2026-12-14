// The signed-in client's requests, quotes and responses.

const client = getClient();
let openId = null;

async function loadRequests() {
    try {
        const data = await api('/requests/client/' + client.clientID);
        const tbody = document.getElementById('request-rows');
        if (data.requests.length === 0) {
            tbody.innerHTML = "<tr><td colspan='9'>You have no requests yet.</td></tr>";
            return;
        }
        let html = '';
        data.requests.forEach(r => {
            html += '<tr>';
            html += `<td>${r.requestID}</td>`;
            html += `<td>${formatDate(r.preferreddate)}</td>`;
            html += `<td>${escapeHtml(r.address)}</td>`;
            html += `<td>${formatMoney(r.budget)}</td>`;
            html += `<td>${Number(r.totalarea).toFixed(2)} sq ft</td>`;
            html += `<td>${r.roomcount}</td>`;
            html += `<td>${r.photocount}</td>`;
            html += `<td>${requestStatus(r, false)}</td>`;
            html += `<td class="actions"><button class="view-btn" data-id="${r.requestID}">View</button></td>`;
            html += '</tr>';
        });
        tbody.innerHTML = html;
    } catch (err) {
        showFeedback('myrequests-feedback', 'Error: ' + err.message, false);
    }
}

function responseHtml(quote) {
    return `
    <div class="quote-box">
      <h4>Respond to quote #${quote.quoteID}</h4>
      <button class="accept-btn" data-quote="${quote.quoteID}">Accept quote</button>
      <button class="reject-btn secondary" data-quote="${quote.quoteID}">Reject quote</button>
      <button class="cancel-btn secondary" data-quote="${quote.quoteID}">Cancel request</button>

      <h4>Or ask Anna for changes</h4>
      <div class="field"><label>What would you like changed?</label>
        <textarea id="counter-notes" rows="3" placeholder="For example: Can you use a less expensive tile?"></textarea></div>
      <div class="field"><label>Budget you have in mind ($, optional):</label>
        <input type="number" id="counter-budget" min="0" step="0.01"></div>
      <div class="field"><label>Installation date you would prefer (optional):</label>
        <input type="date" id="counter-date"></div>
      <button class="counter-btn" data-quote="${quote.quoteID}">Send counterproposal</button>
    </div>`;
}

async function showDetail(id) {
    try {
        const d = await api('/requests/' + id + '?clientID=' + client.clientID);
        openId = id;
        const p = d.project;
        let html = `<h3>Request #${p.requestID}</h3>`;
        html += `<p>Service address: ${escapeHtml(p.address)}<br>`;
        html += `Preferred date: ${formatDate(p.preferreddate)}<br>`;
        html += `Budget: ${formatMoney(p.budget)}<br>`;
        html += `Total area: ${Number(p.totalarea).toFixed(2)} sq ft</p>`;
        if (p.notes) html += `<p>Notes: ${escapeHtml(p.notes)}</p>`;
        if (d.rejection) html += `<p class="error">Anna rejected this request: ${escapeHtml(d.rejection)}</p>`;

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
        if (state === 'pending') {
            html += responseHtml(d.quotes[d.quotes.length - 1]);
        } else if (state === 'countered') {
            html += '<p>Your counterproposal was sent. Anna will reply with a new quote.</p>';
        } else if (state === 'accepted' && d.order) {
            html += `<p class="success">You accepted the quote. Order #${d.order.orderID} is ${escapeHtml(d.order.status)}, ` +
                    `scheduled for ${formatDate(d.order.scheduledtime)}, price ${formatMoney(d.order.price)}. <a href="mybills.html">View orders and bills</a></p>`;
        } else if (state === 'rejected') {
            html += '<p>You rejected the latest quote.</p>';
        } else if (state === 'canceled') {
            html += '<p>You canceled this request.</p>';
        }
        // stage 5 adds: order progress, bills, payment and disputes here

        const detail = document.getElementById('detail');
        detail.innerHTML = html;
        detail.hidden = false;
        detail.scrollIntoView();
    } catch (err) {
        showFeedback('myrequests-feedback', 'Error: ' + err.message, false);
    }
}

// accept / reject / cancel / counter
async function respond(action, quoteID, extra) {
    try {
        await api('/quotes/' + quoteID + '/' + action, 'POST', Object.assign({ clientID: client.clientID }, extra));
        const messages = {
            accept: 'Quote accepted. Your order has been created.',
            reject: 'Quote rejected.',
            cancel: 'Request canceled.',
            counter: 'Counterproposal sent.'
        };
        showFeedback('myrequests-feedback', messages[action], true);
        await loadRequests();
        await showDetail(openId);
    } catch (err) {
        showFeedback('myrequests-feedback', 'Error: ' + err.message, false);
    }
}

function init() {
    const submitted = new URLSearchParams(window.location.search).get('submitted');
    if (submitted) {
        showFeedback('myrequests-feedback', 'Request #' + submitted + ' submitted.', true);
    }

    document.getElementById('request-rows').addEventListener('click', function (event) {
        if (event.target.classList.contains('view-btn')) {
            showDetail(event.target.dataset.id);
        }
    });

    document.getElementById('detail').addEventListener('click', function (event) {
        const quoteID = event.target.dataset.quote;
        if (!quoteID) return;
        const c = event.target.classList;

        if (c.contains('accept-btn') && confirm('Accept this quote? This creates your installation order.')) {
            respond('accept', quoteID);
        } else if (c.contains('reject-btn') && confirm('Reject this quote?')) {
            respond('reject', quoteID);
        } else if (c.contains('cancel-btn') && confirm('Cancel this request?')) {
            respond('cancel', quoteID);
        } else if (c.contains('counter-btn')) {
            respond('counter', quoteID, {
                notes: document.getElementById('counter-notes').value,
                newbudget: document.getElementById('counter-budget').value,
                newdate: document.getElementById('counter-date').value
            });
        }
    });

    loadRequests();
}

if (!client) {
    window.location.href = 'signin.html';
} else {
    init();
}
