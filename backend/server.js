const path = require('path');
const express = require('express');
const session = require('express-session');
const { initDatabase, DataError } = require('../database/database');
const { sendError } = require('./utils/response');

const authRoutes = require('./routes/authRoutes');
const surplusRoutes = require('./routes/surplusRoutes');
const canteenRoutes = require('./routes/canteenRoutes');
const centreRoutes = require('./routes/centreRoutes');
const donationRoutes = require('./routes/donationRoutes');
const adminRoutes = require('./routes/adminRoutes');

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json());
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'food-waste-logistics-dev-secret',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 24 * 60 * 60 * 1000,
    },
  })
);

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/surplus', surplusRoutes);
app.use('/api/canteens', canteenRoutes);
app.use('/api/centres', centreRoutes);
app.use('/api/donations', donationRoutes);
app.use('/api/admin', adminRoutes);

// API 404 handler
app.use('/api', (req, res) => {
  return sendError(res, 404, 'NOT_FOUND', 'API endpoint not found.');
});

// Serve frontend static files
const frontendDir = path.join(__dirname, '..', 'frontend');
app.use(express.static(frontendDir));

// Central error-handling middleware
app.use((err, req, res, next) => {
  if (err instanceof DataError) {
    return sendError(res, err.status, err.code, err.message, err.fields);
  }
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Malformed JSON request body.');
  }
  console.error('[Server Error]', err);
  return sendError(res, 500, 'SERVER_ERROR', 'An unexpected server error occurred.');
});

if (require.main === module) {
  try {
    initDatabase();
    app.listen(PORT, () => {
      console.log(`Food Waste Logistics server listening on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('[Startup Error] Failed to initialise database:', err);
    process.exit(1);
  }
}

module.exports = app;
