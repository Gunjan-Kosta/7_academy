// routes/faculty.js
const express = require('express');
const { query } = require('../db/connection');
const { authenticate } = require('../middleware/auth');

const publicRouter = express.Router();
const adminRouter = express.Router();

publicRouter.get('/', async (req, res) => {
  try {
    const result = await query(
      'SELECT id, name, designation, image_url FROM faculty WHERE is_active = TRUE ORDER BY sort_order ASC'
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch faculty.' });
  }
});

adminRouter.use(authenticate);

adminRouter.get('/', async (req, res) => {
  try {
    const result = await query('SELECT * FROM faculty ORDER BY sort_order ASC');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch faculty.' });
  }
});

adminRouter.post('/', async (req, res) => {
  const { name, designation, image_url, sort_order = 0 } = req.body;
  if (!name) return res.status(400).json({ error: 'Name is required.' });
  try {
    const result = await query(
      'INSERT INTO faculty (name, designation, image_url, sort_order) VALUES ($1,$2,$3,$4) RETURNING *',
      [name, designation, image_url, sort_order]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create faculty member.' });
  }
});

adminRouter.put('/:id', async (req, res) => {
  const { name, designation, image_url, is_active, sort_order } = req.body;
  try {
    const result = await query(
      `UPDATE faculty SET
         name = COALESCE($1, name),
         designation = COALESCE($2, designation),
         image_url = COALESCE($3, image_url),
         is_active = COALESCE($4, is_active),
         sort_order = COALESCE($5, sort_order)
       WHERE id = $6 RETURNING *`,
      [name, designation, image_url, is_active, sort_order, req.params.id]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Faculty not found.' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update faculty.' });
  }
});

adminRouter.delete('/:id', async (req, res) => {
  try {
    const result = await query('DELETE FROM faculty WHERE id = $1 RETURNING id', [req.params.id]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'Faculty not found.' });
    res.json({ message: 'Faculty deleted.', id: result.rows[0].id });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete faculty.' });
  }
});

module.exports = { publicRouter, adminRouter };
