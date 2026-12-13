// The signed-in client's requests, with a details view.

const client = getClient();

function statusText(r) {
    // later stages will also show quote / order / bill progress here
    return r.rejected ? 'Rejected' : 'Awaiting quote';
}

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
            html += `<td>${new Date(r.preferreddate).toLocaleDateString()}</td>`;
            html += `<td>${escapeHtml(r.address)}</td>`;
            html += `<td>${formatMoney(r.budget)}</td>`;
            html += `<td>${Number(r.totalarea).toFixed(2)} sq ft</td>`;
            html += `<td>${r.roomcount}</td>`;
            html += `<td>${r.photocount}</td>`;
            html += `<td>${statusText(r)}</td>`;
            html += `<td class="actions"><button class="view-btn" data-id="${r.requestID}">View</button></td>`;
            html += '</tr>';
        });
        tbody.innerHTML = html;
    } catch (err) {
        showFeedback('myrequests-feedback', 'Error: ' + err.message, false);
    }
}

async function showDetail(id) {
    try {
        const data = await api('/requests/' + id + '?clientID=' + client.clientID);
        const p = data.project;
        let html = `<h3>Request #${p.requestID}</h3>`;
        html += `<p>Service address: ${escapeHtml(p.address)}<br>`;
        html += `Preferred date: ${new Date(p.preferreddate).toLocaleDateString()}<br>`;
        html += `Budget: ${formatMoney(p.budget)}<br>`;
        html += `Total area: ${Number(p.totalarea).toFixed(2)} sq ft</p>`;
        if (p.notes) html += `<p>Notes: ${escapeHtml(p.notes)}</p>`;
        if (data.rejection) html += `<p class="error">Rejected by Anna: ${escapeHtml(data.rejection)}</p>`;

        html += '<table><thead><tr><th>Room</th><th>Area</th><th>Product</th><th>Current flooring</th><th>Remove old floor</th><th>Preference</th></tr></thead><tbody>';
        data.rooms.forEach(r => {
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

        if (data.photos.length > 0) {
            html += '<p>Photos:</p><ul>';
            data.photos.forEach(ph => { html += `<li>${escapeHtml(ph.photodata)}</li>`; });
            html += '</ul>';
        }
        // later stages: quotes, negotiation and order for this request appear here

        const detail = document.getElementById('detail');
        detail.innerHTML = html;
        detail.hidden = false;
        detail.scrollIntoView();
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
    loadRequests();
}

if (!client) {
    window.location.href = 'signin.html';
} else {
    init();
}
