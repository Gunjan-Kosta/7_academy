// routes/gallery.js
// Public:  GET    /api/gallery           — fetch active gallery items
// Admin:   GET    /api/admin/gallery     — fetch all gallery items
// Admin:   POST   /api/admin/gallery     — create
// Admin:   PUT    /api/admin/gallery/:id — update
// Admin:   DELETE /api/admin/gallery/:id — delete

const express = require('express');
const { query } = require('../db/connection');
const { authenticate } = require('../middleware/auth');

const publicRouter = express.Router();
const adminRouter = express.Router();

// ── PUBLIC ─────────────────────────────────────────────────
publicRouter.get('/', async (req, res) => {
  try {
    const { category } = req.query;
    let sql = `SELECT id, title, image_url, caption, category
               FROM gallery WHERE is_active = TRUE`;
    const params = [];
    if (category) {
      params.push(category);
      sql += ` AND category = $${params.length}`;
    }
    sql += ' ORDER BY sort_order ASC, created_at DESC';
    const result = await query(sql, params);
    res.json(result.rows);
  } catch (err) {
    console.error('[gallery GET]', err.message);
    res.status(500).json({ error: 'Failed to fetch gallery.' });
  }
});

// ── ADMIN ───────────────────────────────────────────────────
adminRouter.use(authenticate);

adminRouter.get('/', async (req, res) => {
  try {
    const result = await query('SELECT * FROM gallery ORDER BY sort_order ASC, created_at DESC');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch gallery.' });
  }
});

adminRouter.post('/', async (req, res) => {
  const { title, image_url, caption, category = 'general', is_active = true, sort_order = 0 } = req.body;
  if (!image_url) {
    return res.status(400).json({ error: 'image_url is required.' });
  }
  try {
    const result = await query(
      `INSERT INTO gallery (title, image_url, caption, category, is_active, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [title, image_url, caption, category, is_active, sort_order]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create gallery item.' });
  }
});

adminRouter.put('/:id', async (req, res) => {
  const { title, image_url, caption, category, is_active, sort_order } = req.body;
  try {
    const result = await query(
      `UPDATE gallery SET
         title = COALESCE($1, title),
         image_url = COALESCE($2, image_url),
         caption = COALESCE($3, caption),
         category = COALESCE($4, category),
         is_active = COALESCE($5, is_active),
         sort_order = COALESCE($6, sort_order)
       WHERE id = $7 RETURNING *`,
      [title, image_url, caption, category, is_active, sort_order, req.params.id]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Gallery item not found.' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update gallery item.' });
  }
});

adminRouter.delete('/:id', async (req, res) => {
  try {
    const result = await query('DELETE FROM gallery WHERE id = $1 RETURNING id', [req.params.id]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'Gallery item not found.' });
    res.json({ message: 'Gallery item deleted.', id: result.rows[0].id });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete gallery item.' });
  }
});

module.exports = { publicRouter, adminRouter };
