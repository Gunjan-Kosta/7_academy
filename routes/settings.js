// routes/settings.js
// Public:  GET /api/settings         — all key-value settings
// Admin:   PUT /api/admin/settings   — bulk update { key: value, ... }

const express = require('express');
const { query } = require('../db/connection');
const { authenticate } = require('../middleware/auth');

const publicRouter = express.Router();
const adminRouter = express.Router();

publicRouter.get('/', async (req, res) => {
  try {
    const result = await query('SELECT key, value FROM site_settings ORDER BY group_name, key');
    // Return as flat object for easy JS consumption: { phone: "...", address: "..." }
    const settings = {};
    result.rows.forEach(r => { settings[r.key] = r.value; });
    res.json(settings);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch settings.' });
  }
});

adminRouter.use(authenticate);

adminRouter.get('/', async (req, res) => {
  try {
    const result = await query('SELECT * FROM site_settings ORDER BY group_name, key');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch settings.' });
  }
});

// Bulk update: body = { phone: "...", address: "...", ... }
adminRouter.put('/', async (req, res) => {
  const updates = req.body;
  if (!updates || typeof updates !== 'object') {
    return res.status(400).json({ error: 'Body must be a key-value object.' });
  }
  try {
    for (const [key, value] of Object.entries(updates)) {
      await query(
        `INSERT INTO site_settings (key, value) VALUES ($1, $2)
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
        [key, value]
      );
    }
    res.json({ message: `${Object.keys(updates).length} setting(s) updated.` });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update settings.' });
  }
});

module.exports = { publicRouter, adminRouter };
