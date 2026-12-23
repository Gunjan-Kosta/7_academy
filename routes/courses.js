// routes/courses.js
const express = require('express');
const { query } = require('../db/connection');
const { authenticate } = require('../middleware/auth');

const publicRouter = express.Router();
const adminRouter = express.Router();

// ── PUBLIC ─────────────────────────────────────────────────
publicRouter.get('/', async (req, res) => {
  try {
    const { category } = req.query;
    let sql = `SELECT id, title, description, badge, category, duration, level, image_url
               FROM courses WHERE is_active = TRUE`;
    const params = [];
    if (category) {
      params.push(category);
      sql += ` AND category = $${params.length}`;
    }
    sql += ' ORDER BY sort_order ASC, created_at ASC';
    const result = await query(sql, params);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch courses.' });
  }
});

// ── ADMIN ───────────────────────────────────────────────────
adminRouter.use(authenticate);

adminRouter.get('/', async (req, res) => {
  try {
    const result = await query('SELECT * FROM courses ORDER BY sort_order ASC, created_at ASC');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch courses.' });
  }
});

adminRouter.post('/', async (req, res) => {
  const { title, description, badge, category, duration, level, image_url, sort_order = 0 } = req.body;
  if (!title || !description || !category) {
    return res.status(400).json({ error: 'title, description and category are required.' });
  }
  try {
    const result = await query(
      `INSERT INTO courses (title, description, badge, category, duration, level, image_url, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [title, description, badge, category, duration, level, image_url, sort_order]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create course.' });
  }
});

adminRouter.put('/:id', async (req, res) => {
  const { title, description, badge, category, duration, level, image_url, is_active, sort_order } = req.body;
  try {
    const result = await query(
      `UPDATE courses SET
         title = COALESCE($1, title),
         description = COALESCE($2, description),
         badge = COALESCE($3, badge),
         category = COALESCE($4, category),
         duration = COALESCE($5, duration),
         level = COALESCE($6, level),
         image_url = COALESCE($7, image_url),
         is_active = COALESCE($8, is_active),
         sort_order = COALESCE($9, sort_order)
       WHERE id = $10 RETURNING *`,
      [title, description, badge, category, duration, level, image_url, is_active, sort_order, req.params.id]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Course not found.' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update course.' });
  }
});

adminRouter.delete('/:id', async (req, res) => {
  try {
    const result = await query('DELETE FROM courses WHERE id = $1 RETURNING id', [req.params.id]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'Course not found.' });
    res.json({ message: 'Course deleted.', id: result.rows[0].id });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete course.' });
  }
});

module.exports = { publicRouter, adminRouter };
