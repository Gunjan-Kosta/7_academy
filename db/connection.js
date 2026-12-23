// db/connection.js
// Manages database connections supporting both:
//   - PostgreSQL (Render production) via pg
//   - SQLite (local development) via better-sqlite3
//
// Set DB_MODE=sqlite in .env for local SQLite storage (db/local.sqlite),
// or DB_MODE=postgres (default when DATABASE_URL is set) for PostgreSQL.

const fs = require('fs');
const path = require('path');
require('dotenv').config();

const rawMode = (process.env.DB_MODE || '').toLowerCase();
const dialect =
  rawMode === 'sqlite'
    ? 'sqlite'
    : rawMode === 'postgres'
    ? 'postgres'
    : process.env.DATABASE_URL
    ? 'postgres'
    : 'sqlite';

const BOOL_COLUMNS = new Set(['is_active', 'is_read']);

function normalizeRow(row) {
  if (!row || typeof row !== 'object') return row;
  const out = { ...row };
  for (const col of BOOL_COLUMNS) {
    if (col in out && (out[col] === 0 || out[col] === 1)) {
      out[col] = Boolean(out[col]);
    }
  }
  return out;
}

/**
 * Convert PostgreSQL $1, $2 placeholders + basic PG syntax to SQLite.
 */
function adaptSqlForSqlite(text, params = []) {
  const bound = [];
  let sql = text
    .replace(/\bNOW\(\)/gi, 'CURRENT_TIMESTAMP')
    .replace(/\bTRUE\b/gi, '1')
    .replace(/\bFALSE\b/gi, '0')
    .replace(/\$(\d+)/g, (_, idxStr) => {
      const idx = Number(idxStr) - 1;
      let val = params[idx];
      if (val === undefined) val = null;
      else if (typeof val === 'boolean') val = val ? 1 : 0;
      bound.push(val);
      return '?';
    });
  return { sql, bound };
}

let pool = null;
let sqliteDb = null;
const sqlitePath = process.env.SQLITE_PATH
  ? path.resolve(process.env.SQLITE_PATH)
  : path.join(__dirname, 'local.sqlite');

if (dialect === 'sqlite') {
  const Database = require('better-sqlite3');
  sqliteDb = new Database(sqlitePath);
  sqliteDb.pragma('journal_mode = WAL');
  sqliteDb.pragma('foreign_keys = ON');

  // Ensure schema exists on boot
  const schemaPath = path.join(__dirname, 'schema.sqlite.sql');
  if (fs.existsSync(schemaPath)) {
    sqliteDb.exec(fs.readFileSync(schemaPath, 'utf-8'));
  }
  console.log(`✅ Using local SQLite database (${path.relative(process.cwd(), sqlitePath)})`);
} else {
  const { Pool } = require('pg');
  if (!process.env.DATABASE_URL) {
    console.warn('\n⚠️  DATABASE_URL not set in .env — PostgreSQL features will be unavailable.\n');
  } else {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      // Render PostgreSQL always requires SSL (even locally when connecting externally)
      ssl: { rejectUnauthorized: false },
    });

    pool.on('connect', () => {
      console.log('✅ Connected to Render PostgreSQL database');
    });

    pool.on('error', (err) => {
      console.error('❌ Unexpected PostgreSQL pool error:', err.message);
    });
  }
}

/**
 * Run a parameterised query against the active database (PostgreSQL or SQLite).
 * Always returns { rows, rowCount }.
 */
async function query(text, params = []) {
  const start = Date.now();

  if (dialect === 'sqlite') {
    const trimmed = text.trim();
    const { sql, bound } = adaptSqlForSqlite(trimmed, params);
    const stmt = sqliteDb.prepare(sql);
    const returnsRows = /^(SELECT|WITH|PRAGMA)\b/i.test(trimmed) || /\bRETURNING\b/i.test(trimmed);

    let result;
    if (returnsRows) {
      const rows = stmt.all(...bound).map(normalizeRow);
      result = { rows, rowCount: rows.length };
    } else {
      const info = stmt.run(...bound);
      result = { rows: [], rowCount: info.changes };
    }

    if (process.env.NODE_ENV !== 'production') {
      console.log(`  [SQLite] query "${trimmed.slice(0, 60)}..." | rows=${result.rowCount} | ${Date.now() - start}ms`);
    }
    return result;
  }

  if (!pool) {
    throw new Error('DATABASE_URL is not configured. Please set it in your .env file.');
  }
  const result = await pool.query(text, params);
  if (process.env.NODE_ENV !== 'production') {
    console.log(`  [PG] query "${text.slice(0, 60)}..." | rows=${result.rowCount} | ${Date.now() - start}ms`);
  }
  return result;
}

/**
 * Execute raw multi-statement SQL (used for schema scripts).
 */
async function exec(sql) {
  if (dialect === 'sqlite') {
    sqliteDb.exec(sql);
    return;
  }
  await query(sql);
}

/**
 * Borrow a client from the PostgreSQL pool for multi-statement transactions.
 */
async function getClient() {
  if (dialect === 'sqlite') {
    return {
      query,
      release: () => {},
    };
  }
  if (!pool) {
    throw new Error('DATABASE_URL is not configured.');
  }
  return pool.connect();
}

module.exports = { query, exec, getClient, dialect, sqlitePath };
