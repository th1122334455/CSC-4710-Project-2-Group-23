// Backend entry point. Run with:  npm start   (listens on http://localhost:5050)

const express = require('express');
const cors = require('cors');

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// each area of the site gets its own router file
app.use('/clients', require('./routes/clients'));
// later stages will add:
app.use('/products', require('./routes/products'));
app.use('/requests', require('./routes/requests'));
app.use('/quotes', require('./routes/quotes'));
app.use('/orders',   require('./routes/orders'));
app.use('/bills',    require('./routes/bills'));
app.use('/anna', require('./routes/anna'));
app.use('/reports', require('./routes/reports'));

// Any error thrown inside a route ends up here and is sent back to the page,
// so the browser shows a message instead of hanging.
app.use((err, req, res, next) => {
    console.log(err);
    res.status(err.status || 500).json({ error: err.message });
});

app.listen(5050, () => {
    console.log('Listening on port 5050.');
});
