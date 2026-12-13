// Shared helpers used by every page. Load this BEFORE the page's own script.
// (Goes in the Frontend folder, next to the .html files.)

const API = 'http://localhost:5050';

// api('/clients/signin', 'POST', {email}) -> parsed JSON, or throws Error(message)
async function api(path, method = 'GET', body) {
    let res;
    try {
        res = await fetch(API + path, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: body === undefined ? undefined : JSON.stringify(body)
        });
    } catch (e) {
        throw new Error('Cannot reach the server. Is the backend running (npm start)?');
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        throw new Error(data.error || 'Request failed.');
    }
    return data;
}

// shows a message in a feedback label: red for errors, green for success
function showFeedback(id, message, ok) {
    const el = document.getElementById(id);
    el.textContent = message;
    el.className = ok ? 'success' : 'error';
}

// the signed-in client is remembered in the browser
function getClient() {
    try { return JSON.parse(localStorage.getItem('client')); }
    catch (e) { return null; }
}
function setClient(client) { localStorage.setItem('client', JSON.stringify(client)); }
function signOut() { localStorage.removeItem('client'); }

// Use escapeHtml on any text from the database before putting it inside innerHTML,
// so characters like < and & display as text instead of breaking the page.
function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

// 7.5 or "7.50" -> "$7.50"
function formatMoney(value) {
    return '$' + Number(value).toFixed(2);
}
