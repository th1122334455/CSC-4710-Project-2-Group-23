// Anna's dashboard reports: runs the queries defined in reportQueries.js.

const express = require('express');
const { query } = require('../db');
const { AppError } = require('../util');
const { REPORTS } = require('../reportQueries');

const router = express.Router();

// GET /reports -> the list of reports
router.get('/', (req, res) => {
    const reports = Object.keys(REPORTS).map(name => ({
        name: name,
        title: REPORTS[name].title,
        description: REPORTS[name].description,
        needsMonth: !!REPORTS[name].needsMonth
    }));
    res.json({ reports: reports });
});

// GET /reports/:name            -> runs one report
// GET /reports/monthly-sales?year=2026&month=3
router.get('/:name', async (req, res) => {
    const name = req.params.name;
    if (!Object.prototype.hasOwnProperty.call(REPORTS, name)) {
        throw new AppError(404, 'Unknown report.');
    }
    const report = REPORTS[name];

    let params = [];
    if (report.needsMonth) {
        const year = parseInt(req.query.year, 10);
        const month = parseInt(req.query.month, 10);
        if (!Number.isInteger(year) || year < 2000 || year > 2100) throw new AppError(400, 'Enter a year between 2000 and 2100.');
        if (!Number.isInteger(month) || month < 1 || month > 12) throw new AppError(400, 'Choose a month.');
        params = [year, month];
    }

    const rows = await query(report.sql, params);
    res.json({
        title: report.title,
        description: report.description,
        explain: report.explain,
        sql: report.sql,
        columns: report.columns,
        rows: rows
    });
});

module.exports = router;
