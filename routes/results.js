// routes/results.js
const express = require('express');
const { query } = require('../db/connection');
const { authenticate } = require('../middleware/auth');

const publicRouter = express.Router();
const adminRouter = express.Router();

publicRouter.get('/', async (req, res) => {
  try {
    const { year } = req.query;
    let sql = `SELECT id, student_name, percentage, rank, class, year, image_url, description
               FROM results WHERE is_active = TRUE`;
    const params = [];
    if (year) { params.push(year); sql += ` AND year = $${params.length}`; }
    sql += ' ORDER BY sort_order ASC, year DESC';
    const result = await query(sql, params);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch results.' });
  }
});

adminRouter.use(authenticate);

adminRouter.get('/', async (req, res) => {
  try {
    const result = await query('SELECT * FROM results ORDER BY sort_order ASC, year DESC');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch results.' });
  }
});

adminRouter.post('/', async (req, res) => {
  const { student_name, percentage, rank, class: cls, year, image_url, description, sort_order = 0 } = req.body;
  if (!student_name) return res.status(400).json({ error: 'student_name is required.' });
  try {
    const result = await query(
      `INSERT INTO results (student_name, percentage, rank, class, year, image_url, description, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [student_name, percentage, rank, cls, year, image_url, description, sort_order]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create result.' });
  }
});

adminRouter.put('/:id', async (req, res) => {
  const { student_name, percentage, rank, class: cls, year, image_url, description, is_active, sort_order } = req.body;
  try {
    const result = await query(
      `UPDATE results SET
         student_name = COALESCE($1, student_name),
         percentage = COALESCE($2, percentage),
         rank = COALESCE($3, rank),
         class = COALESCE($4, class),
         year = COALESCE($5, year),
         image_url = COALESCE($6, image_url),
         description = COALESCE($7, description),
         is_active = COALESCE($8, is_active),
         sort_order = COALESCE($9, sort_order)
       WHERE id = $10 RETURNING *`,
      [student_name, percentage, rank, cls, year, image_url, description, is_active, sort_order, req.params.id]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Result not found.' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update result.' });
  }
});

adminRouter.delete('/:id', async (req, res) => {
  try {
    const result = await query('DELETE FROM results WHERE id = $1 RETURNING id', [req.params.id]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'Result not found.' });
    res.json({ message: 'Result deleted.', id: result.rows[0].id });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete result.' });
  }
});

module.exports = { publicRouter, adminRouter };
