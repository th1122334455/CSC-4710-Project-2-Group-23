// Flooring product catalog. Anna manages it; clients read it when choosing flooring.

const express = require('express');
const { query } = require('../db');

const router = express.Router();

const clean = v => (typeof v === 'string' ? v.trim() : '');

// Validates the request body. Returns { error } or { values } (ready for the SQL).
function parseProduct(b) {
    b = b || {};
    const name = clean(b.name), type = clean(b.type), brand = clean(b.brand);
    const material = clean(b.material), color = clean(b.color), unit = clean(b.unit);
    const dimensions = clean(b.dimensions);
    const description = clean(b.description);
    const unitprice = Number(b.unitprice);
    const coverageText = clean(String(b.coverage ?? ''));
    const coverage = coverageText === '' ? null : Number(coverageText);

    if (!name || !type || !brand || !material || !color || !unit) {
        return { error: 'Name, type, brand, material, color, price and unit are required.' };
    }
    // lengths match the column sizes in the Product table
    if (name.length > 30 || type.length > 30 || material.length > 30) {
        return { error: 'Name, type and material must be 30 characters or fewer.' };
    }
    if (brand.length > 20 || color.length > 20 || unit.length > 20 || dimensions.length > 20) {
        return { error: 'Brand, color, unit and dimensions must be 20 characters or fewer.' };
    }
    if (!Number.isFinite(unitprice) || unitprice <= 0 || unitprice > 99999999.99) {
        return { error: 'Unit price must be a number greater than 0.' };
    }
    if (coverage !== null && (!Number.isFinite(coverage) || coverage <= 0 || coverage > 999999.99)) {
        return { error: 'Coverage per box must be a number greater than 0, or left empty.' };
    }
    if (description.length > 2000) {
        return { error: 'Description must be 2000 characters or fewer.' };
    }
    return {
        values: [name, type, brand, material, color,
                 Math.round(unitprice * 100) / 100, unit,
                 dimensions || null, coverage, description || null]
    };
}

// GET /products
router.get('/', async (req, res) => {
    const rows = await query('SELECT * FROM Product ORDER BY type, name');
    res.json({ products: rows });
});

// POST /products
router.post('/', async (req, res) => {
    const parsed = parseProduct(req.body);
    if (parsed.error) return res.status(400).json({ error: parsed.error });

    const result = await query(
        `INSERT INTO Product (name, type, brand, material, color, unitprice, unit, dimensions, coverage, description)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        parsed.values
    );
    res.json({ productID: result.insertId });
});

// PUT /products/:id
// Changing a price does NOT change old quotes: each QuoteItem stores its own unit price.
router.put('/:id', async (req, res) => {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid product id.' });

    const parsed = parseProduct(req.body);
    if (parsed.error) return res.status(400).json({ error: parsed.error });

    const result = await query(
        `UPDATE Product
         SET name = ?, type = ?, brand = ?, material = ?, color = ?, unitprice = ?, unit = ?,
             dimensions = ?, coverage = ?, description = ?
         WHERE productID = ?`,
        [...parsed.values, id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Product not found.' });
    res.json({ success: true });
});

// DELETE /products/:id
router.delete('/:id', async (req, res) => {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid product id.' });

    try {
        const result = await query('DELETE FROM Product WHERE productID = ?', [id]);
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Product not found.' });
        res.json({ success: true });
    } catch (err) {
        // a product that rooms, quotes or orders point to can't be removed
        if (err.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(409).json({ error: 'This product is used by existing requests, quotes or orders, so it cannot be deleted. Edit it instead.' });
        }
        throw err;
    }
});

module.exports = router;
