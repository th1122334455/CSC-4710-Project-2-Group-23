// Small helpers shared by the route files.

// throw new AppError(409, 'message') inside a route or transaction to send that status + message to the page
class AppError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

const clean = v => (typeof v === 'string' ? v.trim() : '');
const round2 = n => Math.round(n * 100) / 100;

// today as YYYY-MM-DD in local time
function todayString() {
    const d = new Date();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + mm + '-' + dd;
}

// true for a real calendar date written as YYYY-MM-DD
function isValidDate(s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    const [y, m, d] = s.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

module.exports = { AppError, clean, round2, todayString, isValidDate };
