// server.js
// Express backend for 7 Academy website.
// Connects to Render PostgreSQL, serves static frontend, exposes REST API.

require('dotenv').config();

const express = require('express');
const cors    = require('cors');
const path    = require('path');

// ── Routes ──────────────────────────────────────────────────
const authRoutes      = require('./routes/auth');
const noticesRoutes   = require('./routes/notices');
const coursesRoutes   = require('./routes/courses');
const facultyRoutes   = require('./routes/faculty');
const resultsRoutes   = require('./routes/results');
const settingsRoutes  = require('./routes/settings');
const enquiryRoutes   = require('./routes/enquiries');
const galleryRoutes   = require('./routes/gallery');

const { dialect } = require('./db/connection');
const app  = express();
const PORT = process.env.PORT || 3000;

// ── Middleware ───────────────────────────────────────────────
const corsOptions = {
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
};
app.use(cors(corsOptions));
app.options('*', cors(corsOptions));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ── Static Files (allowlist only public frontend assets) ─────
const PUBLIC_STATIC_OPTS = { dotfiles: 'ignore', index: false };
app.use('/css',    express.static(path.join(__dirname, 'css'), PUBLIC_STATIC_OPTS));
app.use('/js',     express.static(path.join(__dirname, 'js'), PUBLIC_STATIC_OPTS));
app.use('/images', express.static(path.join(__dirname, 'images'), PUBLIC_STATIC_OPTS));
app.use('/admin', (req, res, next) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  next();
}, express.static(path.join(__dirname, 'admin'), { dotfiles: 'ignore', index: 'index.html' }));

const PUBLIC_FILES = new Set([
  'index.html',
  'about.html',
  'courses.html',
  'results.html',
  'gallery.html',
  'faculty.html',
  'contact.html',
  'thank-you.html',
  'favicon.ico',
  'robots.txt',
  'sitemap.xml',
  'googlea1836fa2fbde178b.html',
]);

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.get('/:file', (req, res, next) => {
  if (PUBLIC_FILES.has(req.params.file)) {
    return res.sendFile(path.join(__dirname, req.params.file));
  }
  return next();
});

// Prevent browser/CDN caching on API responses so admin edits reflect immediately
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  next();
});

// ─────────────────────────────────────────────────────────────
//  PUBLIC API ROUTES — no authentication required
// ─────────────────────────────────────────────────────────────
app.use('/api/notices',   noticesRoutes.publicRouter);
app.use('/api/courses',   coursesRoutes.publicRouter);
app.use('/api/faculty',   facultyRoutes.publicRouter);
app.use('/api/results',   resultsRoutes.publicRouter);
app.use('/api/gallery',   galleryRoutes.publicRouter);
app.use('/api/settings',  settingsRoutes.publicRouter);
app.use('/api/enquiries', enquiryRoutes.publicRouter);

// ─────────────────────────────────────────────────────────────
//  AUTH ROUTE — POST /api/auth/login
// ─────────────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);

// ─────────────────────────────────────────────────────────────
//  ADMIN API ROUTES — JWT protected
// ─────────────────────────────────────────────────────────────
app.use('/api/admin/notices',   noticesRoutes.adminRouter);
app.use('/api/admin/courses',   coursesRoutes.adminRouter);
app.use('/api/admin/faculty',   facultyRoutes.adminRouter);
app.use('/api/admin/results',   resultsRoutes.adminRouter);
app.use('/api/admin/gallery',   galleryRoutes.adminRouter);
app.use('/api/admin/settings',  settingsRoutes.adminRouter);
app.use('/api/admin/enquiries', enquiryRoutes.adminRouter);

// ─────────────────────────────────────────────────────────────
//  ADMIN PANEL — served from /admin/
// ─────────────────────────────────────────────────────────────
app.get('/admin', (req, res) => {
  res.redirect(301, '/admin/');
});
app.get('/admin/*', (req, res) => {
  if (path.extname(req.path)) {
    return res.status(404).type('text/plain').send('Not found');
  }
  return res.sendFile(path.join(__dirname, 'admin', 'index.html'));
});

// ─────────────────────────────────────────────────────────────
//  HEALTH CHECK
// ─────────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    env: process.env.NODE_ENV || 'development',
    database: dialect === 'sqlite' ? 'sqlite (local)' : (process.env.DATABASE_URL ? 'postgres (configured)' : 'not configured'),
  });
});

// ─────────────────────────────────────────────────────────────
//  GLOBAL ERROR HANDLER
// ─────────────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('[ERROR]', err.message);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error.' });
});

// ─────────────────────────────────────────────────────────────
//  START SERVER
// ─────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🚀 7 Academy server running at http://localhost:${PORT}`);
  console.log(`   📊 Admin panel  → http://localhost:${PORT}/admin/`);
  console.log(`   🔧 Health check → http://localhost:${PORT}/api/health`);
  console.log(`   🗄️  Database     → ${dialect === 'sqlite' ? '✅ SQLite (local)' : (process.env.DATABASE_URL ? '✅ PostgreSQL (configured)' : '⚠️  DATABASE_URL not set')}\n`);
});

module.exports = app;
