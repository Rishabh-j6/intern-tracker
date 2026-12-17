const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/authRoutes');
const applicationRoutes = require('./routes/applicationRoutes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

// The Express app is built here and started in index.js.
// Keeping them separate lets the tests import the app without opening a port.
const app = express();

app.use(cors({ origin: process.env.CLIENT_URL || true })); // CLIENT_URL locks CORS down in production
app.use(express.json());

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRoutes);
app.use('/api/applications', applicationRoutes);

app.use(notFound); // must come after all routes
app.use(errorHandler); // must be last

module.exports = app;
