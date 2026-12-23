// routes/notices.js
// Public:  GET  /api/notices          — fetch active notices
// Admin:   POST /api/admin/notices     — create
// Admin:   PUT  /api/admin/notices/:id — update
// Admin:   DELETE /api/admin/notices/:id — delete

const express = require('express');
const { query } = require('../db/connection');
const { authenticate } = require('../middleware/auth');

const publicRouter = express.Router();
const adminRouter = express.Router();

// ── PUBLIC ─────────────────────────────────────────────────
publicRouter.get('/', async (req, res) => {
  try {
    const result = await query(
      'SELECT id, icon, text FROM notices WHERE is_active = TRUE ORDER BY sort_order ASC, created_at ASC'
    );
    res.json(result.rows);
  } catch (err) {
    console.error('[notices GET]', err.message);
    res.status(500).json({ error: 'Failed to fetch notices.' });
  }
});

// ── ADMIN ───────────────────────────────────────────────────
adminRouter.use(authenticate);

adminRouter.get('/', async (req, res) => {
  try {
    const result = await query('SELECT * FROM notices ORDER BY sort_order ASC, created_at ASC');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch notices.' });
  }
});

adminRouter.post('/', async (req, res) => {
  const { icon = 'fa-solid fa-star', text, is_active = true, sort_order = 0 } = req.body;
  if (!text) return res.status(400).json({ error: 'Notice text is required.' });
  try {
    const result = await query(
      'INSERT INTO notices (icon, text, is_active, sort_order) VALUES ($1,$2,$3,$4) RETURNING *',
      [icon, text, is_active, sort_order]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create notice.' });
  }
});

adminRouter.put('/:id', async (req, res) => {
  const { icon, text, is_active, sort_order } = req.body;
  try {
    const result = await query(
      `UPDATE notices SET
         icon = COALESCE($1, icon),
         text = COALESCE($2, text),
         is_active = COALESCE($3, is_active),
         sort_order = COALESCE($4, sort_order)
       WHERE id = $5 RETURNING *`,
      [icon, text, is_active, sort_order, req.params.id]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Notice not found.' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update notice.' });
  }
});

adminRouter.delete('/:id', async (req, res) => {
  try {
    const result = await query('DELETE FROM notices WHERE id = $1 RETURNING id', [req.params.id]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'Notice not found.' });
    res.json({ message: 'Notice deleted.', id: result.rows[0].id });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete notice.' });
  }
});

module.exports = { publicRouter, adminRouter };
