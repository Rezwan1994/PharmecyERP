import pg from 'pg';
import dotenv from 'dotenv';
dotenv.config();

const { Pool } = pg;

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

export async function initSchema() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS medicines (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      generic VARCHAR(255),
      reorder_level INT NOT NULL DEFAULT 10,
      is_archived BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_medicines_name_lower ON medicines (LOWER(name));

    CREATE TABLE IF NOT EXISTS suppliers (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      phone VARCHAR(50),
      email VARCHAR(255),
      address TEXT,
      contact_person VARCHAR(255),
      notes TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_suppliers_name_lower ON suppliers (LOWER(name));

    CREATE TABLE IF NOT EXISTS stock_batches (
      id SERIAL PRIMARY KEY,
      medicine_id INT NOT NULL REFERENCES medicines(id) ON DELETE CASCADE,
      batch_no VARCHAR(100) NOT NULL DEFAULT '',
      expiry DATE NOT NULL,
      cost NUMERIC(10, 2) NOT NULL DEFAULT 0,
      price NUMERIC(10, 2) NOT NULL DEFAULT 0,
      qty_remaining INT NOT NULL DEFAULT 0,
      received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      supplier_id INT REFERENCES suppliers(id) ON DELETE SET NULL,
      supplier VARCHAR(255)
    );
    CREATE INDEX IF NOT EXISTS idx_batches_fefo ON stock_batches (medicine_id, expiry) WHERE qty_remaining > 0;
    ALTER TABLE stock_batches ADD COLUMN IF NOT EXISTS supplier_id INT REFERENCES suppliers(id) ON DELETE SET NULL;

    CREATE TABLE IF NOT EXISTS sales (
      id SERIAL PRIMARY KEY,
      date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      subtotal NUMERIC(10, 2) NOT NULL DEFAULT 0,
      discount NUMERIC(10, 2) NOT NULL DEFAULT 0,
      total NUMERIC(10, 2) NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS sale_items (
      id SERIAL PRIMARY KEY,
      sale_id INT NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
      medicine_id INT NOT NULL REFERENCES medicines(id),
      medicine_name VARCHAR(255) NOT NULL,
      stock_batch_id INT NOT NULL REFERENCES stock_batches(id),
      qty INT NOT NULL,
      unit_price NUMERIC(10, 2) NOT NULL,
      unit_cost NUMERIC(10, 2) NOT NULL
    );

    CREATE TABLE IF NOT EXISTS stock_adjustments (
      id SERIAL PRIMARY KEY,
      stock_batch_id INT NOT NULL REFERENCES stock_batches(id),
      medicine_id INT NOT NULL REFERENCES medicines(id),
      date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      old_qty INT NOT NULL,
      new_qty INT NOT NULL,
      reason VARCHAR(255) NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS settings (
      key VARCHAR(100) PRIMARY KEY,
      value TEXT NOT NULL DEFAULT ''
    );
    INSERT INTO settings (key, value) VALUES ('ShopName', 'হলিস্টিক হারবাল মেডিকেল সেন্টার')
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value
    WHERE settings.value = '' OR settings.value IN ('আমার ফার্মেসি', 'হোলিস্টিক হারবাল মেডিকেল সেন্টার');

    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      email VARCHAR(255) NOT NULL,
      password_hash TEXT,
      auth_provider VARCHAR(50) NOT NULL DEFAULT 'local',
      google_id VARCHAR(255),
      avatar_url TEXT,
      role VARCHAR(50) NOT NULL DEFAULT 'staff',
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
    ALTER TABLE users ADD COLUMN IF NOT EXISTS auth_provider VARCHAR(50) NOT NULL DEFAULT 'local';
    ALTER TABLE users ADD COLUMN IF NOT EXISTS google_id VARCHAR(255);
    ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url TEXT;
    ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;
    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower ON users (LOWER(email));
    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_id ON users (google_id) WHERE google_id IS NOT NULL;

    CREATE TABLE IF NOT EXISTS password_resets (
      id SERIAL PRIMARY KEY,
      user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash VARCHAR(128) NOT NULL,
      expires_at TIMESTAMPTZ NOT NULL,
      used_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_password_resets_user ON password_resets (user_id, created_at DESC);
  `);
}

export async function getSetting(key, def = '') {
  const { rows } = await pool.query('SELECT value FROM settings WHERE key = $1', [key]);
  return rows.length ? rows[0].value : def;
}

export async function setSetting(key, value) {
  await pool.query(
    `INSERT INTO settings (key, value) VALUES ($1, $2)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
    [key, value]
  );
}
