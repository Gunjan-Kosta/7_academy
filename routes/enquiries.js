// routes/enquiries.js
// Public:  POST /api/enquiries       — submit contact form
// Admin:   GET  /api/admin/enquiries — view submissions
// Admin:   PATCH /api/admin/enquiries/:id/read — mark as read
// Admin:   DELETE /api/admin/enquiries/:id     — delete

const express = require('express');
const { query } = require('../db/connection');
const { authenticate } = require('../middleware/auth');

const publicRouter = express.Router();
const adminRouter = express.Router();

publicRouter.post('/', async (req, res) => {
  const { name, email, phone, course, message } = req.body;
  if (!name || !phone) {
    return res.status(400).json({ error: 'Name and phone number are required.' });
  }
  try {
    await query(
      'INSERT INTO enquiries (name, email, phone, course, message) VALUES ($1,$2,$3,$4,$5)',
      [name, email, phone, course, message]
    );
    res.status(201).json({ message: 'Enquiry submitted successfully!' });
  } catch (err) {
    console.error('[enquiries POST]', err.message);
    res.status(500).json({ error: 'Failed to submit enquiry.' });
  }
});

adminRouter.use(authenticate);

adminRouter.get('/', async (req, res) => {
  try {
    const result = await query('SELECT * FROM enquiries ORDER BY created_at DESC');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch enquiries.' });
  }
});

adminRouter.patch('/:id/read', async (req, res) => {
  try {
    const result = await query(
      'UPDATE enquiries SET is_read = TRUE WHERE id = $1 RETURNING *',
      [req.params.id]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Enquiry not found.' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update enquiry.' });
  }
});

adminRouter.delete('/:id', async (req, res) => {
  try {
    const result = await query('DELETE FROM enquiries WHERE id = $1 RETURNING id', [req.params.id]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'Enquiry not found.' });
    res.json({ message: 'Enquiry deleted.', id: result.rows[0].id });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete enquiry.' });
  }
});

module.exports = { publicRouter, adminRouter };
