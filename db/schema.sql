-- ============================================================
-- 7 Academy - PostgreSQL Database Schema
-- Run this script once against your Render PostgreSQL database.
-- ============================================================

-- ─── ADMINS ────────────────────────────────────────────────
-- Stores admin login credentials (password is bcrypt-hashed).
CREATE TABLE IF NOT EXISTS admins (
  id         SERIAL PRIMARY KEY,
  username   VARCHAR(50) UNIQUE NOT NULL,
  password   TEXT NOT NULL,           -- bcrypt hash
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ─── NOTICES ───────────────────────────────────────────────
-- Notice ticker items shown across all pages.
CREATE TABLE IF NOT EXISTS notices (
  id         SERIAL PRIMARY KEY,
  icon       VARCHAR(100) DEFAULT 'fa-solid fa-star',  -- FontAwesome class
  text       TEXT NOT NULL,
  is_active  BOOLEAN DEFAULT TRUE,
  sort_order INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ─── COURSES ───────────────────────────────────────────────
-- Coaching program cards shown on courses.html.
CREATE TABLE IF NOT EXISTS courses (
  id          SERIAL PRIMARY KEY,
  title       VARCHAR(150) NOT NULL,
  description TEXT NOT NULL,
  badge       VARCHAR(100),          -- e.g. "Primary Schooling"
  category    VARCHAR(50) NOT NULL,  -- 'schooling' | 'commerce' | 'college' | 'mathematics'
  duration    VARCHAR(80),           -- e.g. "Full Year"
  level       VARCHAR(80),           -- e.g. "Nursery - V"
  image_url   TEXT,
  is_active   BOOLEAN DEFAULT TRUE,
  sort_order  INT DEFAULT 0,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ─── FACULTY ───────────────────────────────────────────────
-- Faculty member profiles shown on faculty.html.
CREATE TABLE IF NOT EXISTS faculty (
  id          SERIAL PRIMARY KEY,
  name        VARCHAR(150) NOT NULL,
  designation VARCHAR(150),
  image_url   TEXT,
  sort_order  INT DEFAULT 0,
  is_active   BOOLEAN DEFAULT TRUE,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ─── RESULTS ───────────────────────────────────────────────
-- Student toppers / academic results shown on results.html.
CREATE TABLE IF NOT EXISTS results (
  id          SERIAL PRIMARY KEY,
  student_name VARCHAR(150) NOT NULL,
  percentage  VARCHAR(20),           -- e.g. "98.5%"
  rank        VARCHAR(50),           -- e.g. "State Topper" / "District 1st"
  class       VARCHAR(50),           -- e.g. "Class X"
  year        INT,                   -- academic year e.g. 2024
  image_url   TEXT,
  description TEXT,
  is_active   BOOLEAN DEFAULT TRUE,
  sort_order  INT DEFAULT 0,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ─── GALLERY ───────────────────────────────────────────────
-- Gallery images for gallery.html.
CREATE TABLE IF NOT EXISTS gallery (
  id          SERIAL PRIMARY KEY,
  title       VARCHAR(200),
  image_url   TEXT NOT NULL,
  caption     TEXT,
  category    VARCHAR(80) DEFAULT 'general',
  is_active   BOOLEAN DEFAULT TRUE,
  sort_order  INT DEFAULT 0,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ─── SITE SETTINGS ─────────────────────────────────────────
-- Key-value store for settings editable from the admin panel.
-- Examples: phone number, address, WhatsApp link, stats counters.
CREATE TABLE IF NOT EXISTS site_settings (
  key        VARCHAR(100) PRIMARY KEY,
  value      TEXT,
  label      VARCHAR(200),           -- Human-readable label for admin UI
  group_name VARCHAR(80) DEFAULT 'general',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ─── CONTACT ENQUIRIES ─────────────────────────────────────
-- Stores contact form submissions (visible in admin panel).
CREATE TABLE IF NOT EXISTS enquiries (
  id          SERIAL PRIMARY KEY,
  name        VARCHAR(150) NOT NULL,
  email       VARCHAR(200),
  phone       VARCHAR(20),
  course      VARCHAR(150),
  message     TEXT,
  is_read     BOOLEAN DEFAULT FALSE,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ─── UPDATED_AT TRIGGER FUNCTION ───────────────────────────
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply trigger to all tables with updated_at
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['notices','courses','faculty','results','gallery']
  LOOP
    EXECUTE format(
      'DROP TRIGGER IF EXISTS set_updated_at ON %I;
       CREATE TRIGGER set_updated_at
       BEFORE UPDATE ON %I
       FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();', t, t
    );
  END LOOP;
END;
$$;
