// Flooring project requests: a client submits a request with rooms and photos,
// and can view their own requests.

const express = require('express');
const { query, transaction } = require('../db');

const router = express.Router();

const clean = v => (typeof v === 'string' ? v.trim() : '');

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

// Validates one room. Returns { error } or { room }.
// Area is length x width when both are given, otherwise the entered total square feet.
function parseRoom(r, number) {
    r = r || {};
    const label = 'Room ' + number + ': ';
    const name = clean(r.name);
    const currentflooring = clean(r.currentflooring);
    const installationpreference = clean(r.installationpreference);
    const productID = parseInt(r.productID, 10);
    const length = Number(clean(String(r.length ?? '')));
    const width = Number(clean(String(r.width ?? '')));
    const enteredSize = Number(clean(String(r.size ?? '')));

    if (!name) return { error: label + 'enter a room or area name.' };
    if (name.length > 30) return { error: label + 'name must be 30 characters or fewer.' };
    if (!Number.isInteger(productID)) return { error: label + 'choose a flooring product.' };
    if (currentflooring.length > 50) return { error: label + 'current flooring must be 50 characters or fewer.' };
    if (installationpreference.length > 100) return { error: label + 'installation preference must be 100 characters or fewer.' };

    let size;
    if (length > 0 && width > 0) size = length * width;
    else size = enteredSize;
    size = Math.round(size * 100) / 100;
    if (!Number.isFinite(size) || size <= 0 || size > 99999999.99) {
        return { error: label + 'enter a length and width, or a total square footage greater than 0.' };
    }

    return {
        room: {
            name, size, productID,
            currentflooring: currentflooring || null,
            installationpreference: installationpreference || null,
            needsremoval: r.needsremoval ? 1 : 0
        }
    };
}

// POST /requests
router.post('/', async (req, res) => {
    const b = req.body || {};
    const clientID = parseInt(b.clientID, 10);
    const preferreddate = clean(b.preferreddate);
    const address = clean(b.address);
    const notes = clean(b.notes);
    const budget = Number(clean(String(b.budget ?? '')));
    const roomsIn = Array.isArray(b.rooms) ? b.rooms : [];
    const photosIn = Array.isArray(b.photos) ? b.photos.map(clean).filter(p => p !== '') : [];

    if (!Number.isInteger(clientID)) {
        return res.status(400).json({ error: 'Sign in before submitting a request.' });
    }
    if (!isValidDate(preferreddate)) {
        return res.status(400).json({ error: 'Choose a preferred installation date.' });
    }
    if (preferreddate < todayString()) {
        return res.status(400).json({ error: 'The preferred installation date cannot be in the past.' });
    }
    if (!address || address.length > 50) {
        return res.status(400).json({ error: 'Enter a service address (50 characters or fewer).' });
    }
    if (!Number.isFinite(budget) || budget < 0 || budget > 99999999.99) {
        return res.status(400).json({ error: 'Enter a budget of 0 or more.' });
    }
    if (notes.length > 2000) {
        return res.status(400).json({ error: 'Notes must be 2000 characters or fewer.' });
    }
    if (roomsIn.length < 1 || roomsIn.length > 20) {
        return res.status(400).json({ error: 'A request needs between 1 and 20 rooms or areas.' });
    }
    if (photosIn.length > 5) {
        return res.status(400).json({ error: 'You can attach at most 5 photos.' });
    }
    if (photosIn.some(p => p.length > 500)) {
        return res.status(400).json({ error: 'Each photo entry must be 500 characters or fewer.' });
    }

    const rooms = [];
    for (let i = 0; i < roomsIn.length; i++) {
        const parsed = parseRoom(roomsIn[i], i + 1);
        if (parsed.error) return res.status(400).json({ error: parsed.error });
        rooms.push(parsed.room);
    }
    // total requested area = sum of the room areas
    const totalarea = Math.round(rooms.reduce((sum, r) => sum + r.size, 0) * 100) / 100;

    try {
        // the project, its rooms and its photos are saved together or not at all
        const requestID = await transaction(async q => {
            const result = await q(
                `INSERT INTO Project (preferreddate, address, budget, totalarea, notes, clientID)
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [preferreddate, address, budget, totalarea, notes || null, clientID]
            );
            const id = result.insertId;
            for (const r of rooms) {
                await q(
                    `INSERT INTO Room (needsremoval, name, size, installationpreference, currentflooring, requestID, productID)
                     VALUES (?, ?, ?, ?, ?, ?, ?)`,
                    [r.needsremoval, r.name, r.size, r.installationpreference, r.currentflooring, id, r.productID]
                );
            }
            for (const text of photosIn) {
                await q('INSERT INTO Photos (clientID, requestID, photodata) VALUES (?, ?, ?)', [clientID, id, text]);
            }
            return id;
        });
        res.json({ requestID });
    } catch (err) {
        if (err.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(400).json({ error: 'A chosen product or your client account no longer exists. Reload the page and try again.' });
        }
        throw err;
    }
});

// GET /requests/client/:clientID  -> the client's requests, newest first
router.get('/client/:clientID', async (req, res) => {
    const clientID = parseInt(req.params.clientID, 10);
    if (!Number.isInteger(clientID)) return res.status(400).json({ error: 'Invalid client id.' });

    const rows = await query(
        `SELECT pr.requestID, pr.preferreddate, pr.address, pr.budget, pr.totalarea,
                (SELECT COUNT(*) FROM Room r WHERE r.requestID = pr.requestID)  AS roomcount,
                (SELECT COUNT(*) FROM Photos ph WHERE ph.requestID = pr.requestID) AS photocount,
                EXISTS (SELECT 1 FROM ProjectRejection rj WHERE rj.requestID = pr.requestID) AS rejected
         FROM Project pr
         WHERE pr.clientID = ?
         ORDER BY pr.requestID DESC`,
        [clientID]
    );
    res.json({ requests: rows });
});

// GET /requests/:id?clientID=...  -> one request with its rooms, photos and any rejection
router.get('/:id', async (req, res) => {
    const id = parseInt(req.params.id, 10);
    const clientID = parseInt(req.query.clientID, 10);
    if (!Number.isInteger(id) || !Number.isInteger(clientID)) {
        return res.status(400).json({ error: 'Invalid request or client id.' });
    }

    const projects = await query('SELECT * FROM Project WHERE requestID = ? AND clientID = ?', [id, clientID]);
    if (projects.length === 0) return res.status(404).json({ error: 'Request not found.' });

    const rooms = await query(
        `SELECT r.roomNo, r.name, r.size, r.installationpreference, r.currentflooring, r.needsremoval,
                p.name AS productname, p.unitprice, p.unit
         FROM Room r
         JOIN Product p ON p.productID = r.productID
         WHERE r.requestID = ?
         ORDER BY r.roomNo`,
        [id]
    );
    const photos = await query('SELECT photoID, photodata FROM Photos WHERE requestID = ? ORDER BY photoID', [id]);
    const rejections = await query('SELECT explanation FROM ProjectRejection WHERE requestID = ?', [id]);

    res.json({
        project: projects[0],
        rooms: rooms,
        photos: photos,
        rejection: rejections.length > 0 ? rejections[0].explanation : null
    });
});

module.exports = router;
