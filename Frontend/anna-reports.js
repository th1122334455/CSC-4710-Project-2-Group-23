// Anna's dashboard: choose a report, see its table and the SQL behind it.

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June',
                     'July', 'August', 'September', 'October', 'November', 'December'];

let reports = [];

function formatCell(value, type) {
    if (value === null || value === undefined) return '';
    switch (type) {
        case 'money':    return formatMoney(value);
        case 'decimal':  return Number(value).toFixed(2);
        case 'percent':  return Number(value).toFixed(2) + '%';
        case 'date':     return formatDate(value);
        case 'datetime': return formatDateTime(value);
        default:         return escapeHtml(value);
    }
}

function monthFormHtml(name) {
    const now = new Date();
    let options = '';
    MONTH_NAMES.forEach((m, i) => {
        options += `<option value="${i + 1}"${i === now.getMonth() ? ' selected' : ''}>${m}</option>`;
    });
    return `<div class="field"><label>Month:</label><select id="report-month">${options}</select></div>
            <div class="field"><label>Year:</label>
              <input type="number" id="report-year" min="2000" max="2100" value="${now.getFullYear()}"></div>
            <button id="run-month-btn" data-name="${name}">Show sales</button>`;
}

function renderResult(data) {
    let html = `<h3>${escapeHtml(data.title)}</h3><p>${escapeHtml(data.description)}</p>`;

    if (data.rows.length === 0) {
        html += '<p>No results.</p>';
    } else {
        html += '<table><thead><tr>';
        data.columns.forEach(c => { html += `<th>${escapeHtml(c.label)}</th>`; });
        html += '</tr></thead><tbody>';
        data.rows.forEach(row => {
            html += '<tr>';
            data.columns.forEach(c => { html += `<td>${formatCell(row[c.key], c.type)}</td>`; });
            html += '</tr>';
        });
        html += '</tbody></table>';
    }

    html += `<details><summary>How it works and the SQL</summary>
               <p>${escapeHtml(data.explain)}</p>
               <pre>${escapeHtml(data.sql)}</pre></details>`;
    return html;
}

async function runReport(name, query) {
    try {
        const data = await api('/reports/' + name + (query || ''));
        document.getElementById('report-feedback').textContent = '';

        const box = document.getElementById('report-result');
        const report = reports.find(r => r.name === name);
        let html = '';
        if (report.needsMonth) html += `<div id="month-form">${monthFormHtml(name)}</div>`;
        html += renderResult(data);
        box.innerHTML = html;
        box.hidden = false;

        // keep the month the user chose after the page redraws
        if (report.needsMonth && query) {
            const params = new URLSearchParams(query);
            document.getElementById('report-month').value = params.get('month');
            document.getElementById('report-year').value = params.get('year');
        }
    } catch (err) {
        showFeedback('report-feedback', 'Error: ' + err.message, false);
    }
}

function runMonthReport(name) {
    const month = document.getElementById('report-month').value;
    const year = document.getElementById('report-year').value;
    runReport(name, '?year=' + encodeURIComponent(year) + '&month=' + encodeURIComponent(month));
}

async function init() {
    try {
        reports = (await api('/reports')).reports;
    } catch (err) {
        showFeedback('report-feedback', 'Error: ' + err.message, false);
        return;
    }

    let html = '';
    reports.forEach(r => {
        html += `<button class="report-btn" data-name="${r.name}" title="${escapeHtml(r.description)}">${escapeHtml(r.title)}</button> `;
    });
    document.getElementById('report-buttons').innerHTML = html;

    document.getElementById('report-buttons').addEventListener('click', function (event) {
        const name = event.target.dataset.name;
        if (!name || !event.target.classList.contains('report-btn')) return;
        const report = reports.find(r => r.name === name);
        if (report.needsMonth) {
            const now = new Date();
            runReport(name, '?year=' + now.getFullYear() + '&month=' + (now.getMonth() + 1));
        } else {
            runReport(name);
        }
    });

    document.getElementById('report-result').addEventListener('click', function (event) {
        if (event.target.id === 'run-month-btn') runMonthReport(event.target.dataset.name);
    });
}

init();
