import express from 'express';
import cors from 'cors';
import { pool, initSchema, getSetting, setSetting } from './db.js';
import { createZipBackup, runBackup, startBackupScheduler } from './backupService.js';
import {
  normalizeEmail,
  isValidEmail,
  hashPassword,
  verifyPassword,
  getAuthSecret,
  signToken,
  generateResetCode,
  hashResetCode,
  sendResetCodeEmail,
  verifyGoogleIdToken,
  requireAuth,
} from './auth.js';

const app = express();
app.use(cors());
app.use(express.json());

const PUBLIC_KEYS = ['ShopName', 'Address', 'Phone', 'LicenseNo', 'BackupTo', 'SmtpHost', 'SmtpPort', 'SmtpUser', 'BackupTime', 'GoogleClientId'];
const DEFAULTS = { ShopName: 'হলিস্টিক হারবাল মেডিকেল সেন্টার', BackupTime: '21:30', SmtpPort: '587' };

async function getGoogleClientId() {
  return (process.env.GOOGLE_CLIENT_ID || (await getSetting('GoogleClientId', '')) || '').trim();
}

const todayStr = () => new Date().toISOString().slice(0, 10);

async function allocateStock(client, items, lockRows = false) {
  const grouped = new Map();
  for (const item of items) {
    if (item.qty > 0) {
      grouped.set(item.medicineId, (grouped.get(item.medicineId) || 0) + item.qty);
    }
  }

  const lines = [];
  for (const [medId, neededQty] of grouped.entries()) {
    const medRes = await client.query('SELECT * FROM medicines WHERE id = $1', [medId]);
    const med = medRes.rows[0];
    if (!med || med.is_archived) return { error: 'not_found' };

    const lockClause = lockRows ? 'FOR UPDATE' : '';
    const batchRes = await client.query(
      `SELECT * FROM stock_batches 
       WHERE medicine_id = $1 AND qty_remaining > 0 AND expiry >= CURRENT_DATE 
       ORDER BY expiry ASC, id ASC ${lockClause}`,
      [medId]
    );

    let need = neededQty;
    for (const b of batchRes.rows) {
      if (need <= 0) break;
      const take = Math.min(b.qty_remaining, need);
      lines.push({ med, batch: b, qty: take });
      need -= take;
    }
    if (need > 0) return { error: 'stock_low' };
  }
  return { lines };
}

app.get('/api/health', (req, res) => res.json({ ok: true }));

app.get('/api/auth/branding', async (req, res) => {
  const [shopName, googleClientId] = await Promise.all([
    getSetting('ShopName', DEFAULTS.ShopName),
    getGoogleClientId(),
  ]);
  res.json({
    ShopName: shopName || DEFAULTS.ShopName,
    googleClientId,
    googleEnabled: Boolean(googleClientId),
  });
});

app.post('/api/auth/register', async (req, res) => {
  const name = String(req.body?.name || '').trim();
  const email = normalizeEmail(req.body?.email);
  const password = String(req.body?.password || '');

  if (!name) return res.status(400).json({ error: 'name_required' });
  if (!email) return res.status(400).json({ error: 'email_required' });
  if (!isValidEmail(email)) return res.status(400).json({ error: 'invalid_email' });
  if (password.length < 6) return res.status(400).json({ error: 'password_too_short' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const existing = await client.query('SELECT id FROM users WHERE LOWER(email) = $1', [email]);
    if (existing.rows.length) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'email_exists' });
    }

    const { rows: countRows } = await client.query('SELECT COUNT(*)::int AS cnt FROM users');
    const role = countRows[0].cnt === 0 ? 'admin' : 'staff';
    const passwordHash = await hashPassword(password);

    const { rows } = await client.query(
      `INSERT INTO users (name, email, password_hash, auth_provider, role)
       VALUES ($1, $2, $3, 'local', $4)
       RETURNING id, name, email, role, auth_provider AS "authProvider", avatar_url AS "avatarUrl", TRUE AS "hasPassword", created_at`,
      [name, email, passwordHash, role]
    );
    await client.query('COMMIT');

    const user = rows[0];
    const secret = await getAuthSecret();
    const token = signToken(user, secret);
    return res.status(201).json({ token, user });
  } catch (e) {
    await client.query('ROLLBACK');
    if (e.code === '23505') return res.status(409).json({ error: 'email_exists' });
    return res.status(500).json({ error: e.message });
  } finally {
    client.release();
  }
});

app.post('/api/auth/login', async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = String(req.body?.password || '');

  if (!email) return res.status(400).json({ error: 'email_required' });
  if (!isValidEmail(email)) return res.status(400).json({ error: 'invalid_email' });
  if (!password) return res.status(400).json({ error: 'password_required' });

  const { rows } = await pool.query(
    'SELECT id, name, email, password_hash, role, auth_provider, avatar_url, created_at FROM users WHERE LOWER(email) = $1',
    [email]
  );
  if (!rows.length) {
    return res.status(401).json({ error: 'invalid_credentials' });
  }

  const row = rows[0];
  if (!row.password_hash) {
    return res.status(400).json({ error: 'google_account_only' });
  }

  const valid = await verifyPassword(password, row.password_hash);
  if (!valid) {
    return res.status(401).json({ error: 'invalid_credentials' });
  }

  const user = {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    authProvider: row.auth_provider,
    avatarUrl: row.avatar_url,
    hasPassword: true,
    created_at: row.created_at,
  };
  const secret = await getAuthSecret();
  const token = signToken(user, secret);
  return res.json({ token, user });
});

app.post('/api/auth/google', async (req, res) => {
  const credential = String(req.body?.credential || '').trim();
  if (!credential) return res.status(400).json({ error: 'google_auth_failed' });

  const googleClientId = await getGoogleClientId();
  if (!googleClientId) {
    return res.status(503).json({ error: 'google_not_configured' });
  }

  let profile;
  try {
    profile = await verifyGoogleIdToken(credential, googleClientId);
  } catch {
    return res.status(401).json({ error: 'google_auth_failed' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const existingRes = await client.query(
      `SELECT id, name, email, role, auth_provider, avatar_url, password_hash, created_at
       FROM users
       WHERE google_id = $1 OR LOWER(email) = $2
       LIMIT 1`,
      [profile.googleId, profile.email]
    );

    let user;
    if (existingRes.rows.length) {
      const existing = existingRes.rows[0];
      const nextProvider = existing.auth_provider === 'local' ? 'local,google' : (existing.auth_provider || 'google');
      const updated = await client.query(
        `UPDATE users
         SET google_id = $1,
             avatar_url = COALESCE($2, avatar_url),
             auth_provider = $3
         WHERE id = $4
         RETURNING id, name, email, role, auth_provider AS "authProvider", avatar_url AS "avatarUrl", (password_hash IS NOT NULL) AS "hasPassword", created_at`,
        [profile.googleId, profile.avatarUrl, nextProvider, existing.id]
      );
      user = updated.rows[0];
    } else {
      const { rows: countRows } = await client.query('SELECT COUNT(*)::int AS cnt FROM users');
      const role = countRows[0].cnt === 0 ? 'admin' : 'staff';
      const inserted = await client.query(
        `INSERT INTO users (name, email, password_hash, auth_provider, google_id, avatar_url, role)
         VALUES ($1, $2, NULL, 'google', $3, $4, $5)
         RETURNING id, name, email, role, auth_provider AS "authProvider", avatar_url AS "avatarUrl", FALSE AS "hasPassword", created_at`,
        [profile.name, profile.email, profile.googleId, profile.avatarUrl, role]
      );
      user = inserted.rows[0];
    }

    await client.query('COMMIT');
    const secret = await getAuthSecret();
    const token = signToken(user, secret);
    return res.json({ token, user });
  } catch (e) {
    await client.query('ROLLBACK');
    return res.status(500).json({ error: e.message });
  } finally {
    client.release();
  }
});

app.post('/api/auth/forgot-password', async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  if (!email) return res.status(400).json({ error: 'email_required' });
  if (!isValidEmail(email)) return res.status(400).json({ error: 'invalid_email' });

  const { rows } = await pool.query('SELECT id, name, email FROM users WHERE LOWER(email) = $1', [email]);
  if (!rows.length) {
    return res.status(404).json({ error: 'account_not_found' });
  }

  const user = rows[0];
  const code = generateResetCode();
  const tokenHash = hashResetCode(code);

  await pool.query('UPDATE password_resets SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL', [user.id]);
  const { rows: resetRows } = await pool.query(
    `INSERT INTO password_resets (user_id, token_hash, expires_at)
     VALUES ($1, $2, NOW() + INTERVAL '15 minutes')
     RETURNING id`,
    [user.id, tokenHash]
  );

  const shopName = await getSetting('ShopName', DEFAULTS.ShopName);
  const mailRes = await sendResetCodeEmail({
    to: user.email,
    name: user.name,
    code,
    shopName: shopName || DEFAULTS.ShopName,
  });

  if (mailRes.sent) {
    return res.json({ ok: true, delivery: 'email' });
  }

  if (mailRes.reason === 'not_configured') {
    if (process.env.NODE_ENV !== 'production') {
      console.info(`[DEV] Password reset code for ${user.email}: ${code}`);
      return res.json({ ok: true, delivery: 'dev_preview', devCode: code });
    }
    await pool.query('UPDATE password_resets SET used_at = NOW() WHERE id = $1', [resetRows[0].id]);
    return res.status(503).json({ error: 'smtp_not_configured' });
  }

  await pool.query('UPDATE password_resets SET used_at = NOW() WHERE id = $1', [resetRows[0].id]);
  return res.status(502).json({ error: 'email_send_failed' });
});

app.post('/api/auth/reset-password', async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const code = String(req.body?.code || '').trim();
  const newPassword = String(req.body?.newPassword || '');

  if (!email) return res.status(400).json({ error: 'email_required' });
  if (!isValidEmail(email)) return res.status(400).json({ error: 'invalid_email' });
  if (!/^\d{6}$/.test(code)) return res.status(400).json({ error: 'invalid_reset_code' });
  if (newPassword.length < 6) return res.status(400).json({ error: 'password_too_short' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const userRes = await client.query('SELECT id FROM users WHERE LOWER(email) = $1', [email]);
    if (!userRes.rows.length) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'invalid_reset_code' });
    }
    const userId = userRes.rows[0].id;
    const tokenHash = hashResetCode(code);

    const resetRes = await client.query(
      `SELECT id FROM password_resets
       WHERE user_id = $1 AND token_hash = $2 AND used_at IS NULL AND expires_at > NOW()
       ORDER BY created_at DESC LIMIT 1`,
      [userId, tokenHash]
    );
    if (!resetRes.rows.length) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'invalid_reset_code' });
    }

    const passwordHash = await hashPassword(newPassword);
    await client.query('UPDATE users SET password_hash = $1 WHERE id = $2', [passwordHash, userId]);
    await client.query('UPDATE password_resets SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL', [userId]);
    await client.query('COMMIT');
    return res.json({ ok: true });
  } catch (e) {
    await client.query('ROLLBACK');
    return res.status(500).json({ error: e.message });
  } finally {
    client.release();
  }
});

app.use('/api', requireAuth);

app.get('/api/auth/me', (req, res) => {
  res.json({ user: req.user });
});

app.post('/api/auth/change-password', async (req, res) => {
  const currentPassword = String(req.body?.currentPassword || '');
  const newPassword = String(req.body?.newPassword || '');
  if (newPassword.length < 6) return res.status(400).json({ error: 'password_too_short' });

  const { rows } = await pool.query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
  if (!rows.length) return res.status(401).json({ error: 'unauthorized' });

  if (rows[0].password_hash) {
    if (!currentPassword) return res.status(400).json({ error: 'password_required' });
    if (!(await verifyPassword(currentPassword, rows[0].password_hash))) {
      return res.status(401).json({ error: 'invalid_credentials' });
    }
  }

  const passwordHash = await hashPassword(newPassword);
  await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [passwordHash, req.user.id]);
  return res.json({ ok: true });
});

app.get('/api/suppliers', async (req, res) => {
  const q = (req.query.q || '').trim();
  const { rows } = await pool.query(
    `SELECT s.id, s.name, s.phone, s.email, s.address,
            s.contact_person AS "contactPerson", s.notes, s.created_at AS "createdAt",
            COUNT(b.id)::int AS "batchCount"
     FROM suppliers s
     LEFT JOIN stock_batches b ON b.supplier_id = s.id
     WHERE ($1 = '' OR s.name ILIKE $2 OR COALESCE(s.phone, '') ILIKE $2 OR COALESCE(s.contact_person, '') ILIKE $2)
     GROUP BY s.id
     ORDER BY s.name ASC`,
    [q, `%${q}%`]
  );
  res.json(rows);
});

app.get('/api/suppliers/:id', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT s.id, s.name, s.phone, s.email, s.address,
            s.contact_person AS "contactPerson", s.notes, s.created_at AS "createdAt",
            COUNT(b.id)::int AS "batchCount"
     FROM suppliers s
     LEFT JOIN stock_batches b ON b.supplier_id = s.id
     WHERE s.id = $1
     GROUP BY s.id`,
    [req.params.id]
  );
  if (!rows.length) return res.status(404).json({ error: 'supplier_not_found' });
  res.json(rows[0]);
});

app.post('/api/suppliers', async (req, res) => {
  const { name, phone, email, address, contactPerson, notes } = req.body;
  const cleanName = name?.trim();
  if (!cleanName) return res.status(400).json({ error: 'supplier_name_required' });

  const dup = await pool.query('SELECT id FROM suppliers WHERE LOWER(name) = LOWER($1)', [cleanName]);
  if (dup.rows.length) return res.status(400).json({ error: 'supplier_exists' });

  const { rows } = await pool.query(
    `INSERT INTO suppliers (name, phone, email, address, contact_person, notes)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, name, phone, email, address, contact_person AS "contactPerson", notes, created_at AS "createdAt"`,
    [cleanName, phone?.trim() || null, email?.trim() || null, address?.trim() || null, contactPerson?.trim() || null, notes?.trim() || null]
  );
  res.status(201).json({ ...rows[0], batchCount: 0 });
});

app.put('/api/suppliers/:id', async (req, res) => {
  const { name, phone, email, address, contactPerson, notes } = req.body;
  const cleanName = name?.trim();
  if (!cleanName) return res.status(400).json({ error: 'supplier_name_required' });

  const dup = await pool.query('SELECT id FROM suppliers WHERE id != $1 AND LOWER(name) = LOWER($2)', [req.params.id, cleanName]);
  if (dup.rows.length) return res.status(400).json({ error: 'supplier_exists' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `UPDATE suppliers
       SET name = $1, phone = $2, email = $3, address = $4, contact_person = $5, notes = $6
       WHERE id = $7
       RETURNING id, name, phone, email, address, contact_person AS "contactPerson", notes, created_at AS "createdAt"`,
      [cleanName, phone?.trim() || null, email?.trim() || null, address?.trim() || null, contactPerson?.trim() || null, notes?.trim() || null, req.params.id]
    );
    if (!rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'supplier_not_found' });
    }
    await client.query('UPDATE stock_batches SET supplier = $1 WHERE supplier_id = $2', [cleanName, req.params.id]);
    await client.query('COMMIT');
    res.json(rows[0]);
  } catch (e) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: e.message });
  } finally {
    client.release();
  }
});

app.delete('/api/suppliers/:id', async (req, res) => {
  const { rowCount } = await pool.query('DELETE FROM suppliers WHERE id = $1', [req.params.id]);
  if (!rowCount) return res.status(404).json({ error: 'supplier_not_found' });
  res.status(204).end();
});

app.get('/api/meds', async (req, res) => {
  const { q = '', archived } = req.query;
  const isArchived = archived === 'true';
  const { rows } = await pool.query(
    `SELECT m.id, m.name, m.generic, m.reorder_level AS "reorderLevel", m.is_archived AS "isArchived",
            COALESCE(SUM(CASE WHEN b.qty_remaining > 0 AND b.expiry >= CURRENT_DATE THEN b.qty_remaining ELSE 0 END), 0)::int AS stock
     FROM medicines m
     LEFT JOIN stock_batches b ON b.medicine_id = m.id
     WHERE m.is_archived = $1
       AND ($2 = '' OR m.name ILIKE $3 OR COALESCE(m.generic, '') ILIKE $3)
     GROUP BY m.id
     ORDER BY m.name ASC`,
    [isArchived, q.trim(), `%${q.trim()}%`]
  );
  res.json(rows);
});

app.get('/api/meds/:id', async (req, res) => {
  const medRes = await pool.query(
    'SELECT id, name, generic, reorder_level AS "reorderLevel", is_archived AS "isArchived" FROM medicines WHERE id = $1',
    [req.params.id]
  );
  if (!medRes.rows.length) return res.status(404).json({ error: 'not_found' });

  const batchRes = await pool.query(
    `SELECT id, batch_no AS "batchNo", TO_CHAR(expiry, 'YYYY-MM-DD') AS expiry, 
            qty_remaining AS qty, cost::float, price::float
     FROM stock_batches 
     WHERE medicine_id = $1 AND qty_remaining > 0 
     ORDER BY expiry ASC`,
    [req.params.id]
  );
  res.json({ ...medRes.rows[0], batches: batchRes.rows });
});

app.put('/api/meds/:id', async (req, res) => {
  const { name, generic, reorderLevel } = req.body;
  const cleanName = name?.trim();
  if (!cleanName) return res.status(400).json({ error: 'name_required' });

  const dup = await pool.query('SELECT id FROM medicines WHERE id != $1 AND LOWER(name) = LOWER($2)', [req.params.id, cleanName]);
  if (dup.rows.length) return res.status(400).json({ error: 'name_exists' });

  await pool.query(
    'UPDATE medicines SET name = $1, generic = $2, reorder_level = $3 WHERE id = $4',
    [cleanName, generic?.trim() || null, Math.max(0, Number(reorderLevel) || 0), req.params.id]
  );
  res.status(204).end();
});

app.post('/api/meds/:id/archive', async (req, res) => {
  await pool.query('UPDATE medicines SET is_archived = TRUE WHERE id = $1', [req.params.id]);
  res.status(204).end();
});

app.post('/api/meds/:id/restore', async (req, res) => {
  await pool.query('UPDATE medicines SET is_archived = FALSE WHERE id = $1', [req.params.id]);
  res.status(204).end();
});

app.post('/api/purchases', async (req, res) => {
  const { name, generic, batchNo, expiry, qty, cost, price, supplier, supplierId } = req.body;
  const cleanName = name?.trim();
  if (!cleanName) return res.status(400).json({ error: 'name_required' });
  if (!expiry) return res.status(400).json({ error: 'expiry_required' });
  if (Number(qty) <= 0) return res.status(400).json({ error: 'qty_invalid' });
  if (Number(price) <= 0 || Number(cost) < 0) return res.status(400).json({ error: 'price_invalid' });
  if (expiry < todayStr()) return res.status(400).json({ error: 'expired' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    let resolvedSupplierId = null;
    let resolvedSupplierName = supplier?.trim() || null;
    if (supplierId) {
      const supRes = await client.query('SELECT id, name FROM suppliers WHERE id = $1', [supplierId]);
      if (!supRes.rows.length) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: 'supplier_not_found' });
      }
      resolvedSupplierId = supRes.rows[0].id;
      resolvedSupplierName = supRes.rows[0].name;
    }

    let medRes = await client.query('SELECT * FROM medicines WHERE LOWER(name) = LOWER($1)', [cleanName]);
    let medId;
    if (!medRes.rows.length) {
      const ins = await client.query(
        'INSERT INTO medicines (name, generic) VALUES ($1, $2) RETURNING id',
        [cleanName, generic?.trim() || null]
      );
      medId = ins.rows[0].id;
    } else {
      medId = medRes.rows[0].id;
      await client.query(
        `UPDATE medicines SET is_archived = FALSE, 
         generic = COALESCE(NULLIF(generic, ''), $1) WHERE id = $2`,
        [generic?.trim() || null, medId]
      );
    }

    await client.query(
      `INSERT INTO stock_batches (medicine_id, batch_no, expiry, cost, price, qty_remaining, supplier_id, supplier)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [medId, batchNo?.trim() || '', expiry, cost, price, qty, resolvedSupplierId, resolvedSupplierName]
    );
    await client.query('COMMIT');
    res.json({ id: medId });
  } catch (e) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: e.message });
  } finally {
    client.release();
  }
});

app.get('/api/batches', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT b.id, m.name, b.batch_no AS "batchNo", TO_CHAR(b.expiry, 'YYYY-MM-DD') AS expiry,
            b.qty_remaining AS qty, (b.expiry - CURRENT_DATE)::int AS "daysLeft"
     FROM stock_batches b
     JOIN medicines m ON m.id = b.medicine_id
     WHERE b.qty_remaining > 0 AND m.is_archived = FALSE
     ORDER BY b.expiry ASC`
  );
  res.json(rows);
});

app.put('/api/batches/:id', async (req, res) => {
  const { batchNo, expiry, qty, cost, price, reason } = req.body;
  if (!expiry) return res.status(400).json({ error: 'expiry_required' });
  if (Number(qty) < 0) return res.status(400).json({ error: 'qty_invalid' });
  if (Number(price) <= 0 || Number(cost) < 0) return res.status(400).json({ error: 'price_invalid' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const oldRes = await client.query('SELECT * FROM stock_batches WHERE id = $1 FOR UPDATE', [req.params.id]);
    if (!oldRes.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'not_found' });
    }
    const old = oldRes.rows[0];
    if (Number(qty) !== old.qty_remaining) {
      await client.query(
        `INSERT INTO stock_adjustments (stock_batch_id, medicine_id, old_qty, new_qty, reason)
         VALUES ($1, $2, $3, $4, $5)`,
        [old.id, old.medicine_id, old.qty_remaining, qty, reason?.trim() || 'correction']
      );
    }
    await client.query(
      `UPDATE stock_batches SET batch_no = $1, expiry = $2, qty_remaining = $3, cost = $4, price = $5 WHERE id = $6`,
      [batchNo?.trim() || '', expiry, qty, cost, price, req.params.id]
    );
    await client.query('COMMIT');
    res.status(204).end();
  } catch (e) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: e.message });
  } finally {
    client.release();
  }
});

app.post('/api/batches/:id/writeoff', async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const oldRes = await client.query('SELECT * FROM stock_batches WHERE id = $1 FOR UPDATE', [req.params.id]);
    if (oldRes.rows.length && oldRes.rows[0].qty_remaining > 0) {
      const b = oldRes.rows[0];
      await client.query(
        `INSERT INTO stock_adjustments (stock_batch_id, medicine_id, old_qty, new_qty, reason)
         VALUES ($1, $2, $3, 0, 'removed')`,
        [b.id, b.medicine_id, b.qty_remaining]
      );
      await client.query('UPDATE stock_batches SET qty_remaining = 0 WHERE id = $1', [b.id]);
    }
    await client.query('COMMIT');
    res.status(204).end();
  } catch (e) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: e.message });
  } finally {
    client.release();
  }
});

app.post('/api/sales/preview', async (req, res) => {
  const { items = [] } = req.body;
  if (!items.length) return res.json({ lines: [], subtotal: 0 });

  const client = await pool.connect();
  try {
    const { lines, error } = await allocateStock(client, items, false);
    if (error) return res.status(400).json({ error });

    const byMed = new Map();
    for (const l of lines) {
      const prev = byMed.get(l.med.id) || 0;
      byMed.set(l.med.id, prev + l.qty * Number(l.batch.price));
    }
    const resultLines = Array.from(byMed.entries()).map(([medicineId, total]) => ({ medicineId, total }));
    const subtotal = resultLines.reduce((acc, x) => acc + x.total, 0);
    res.json({ lines: resultLines, subtotal });
  } finally {
    client.release();
  }
});

app.post('/api/sales', async (req, res) => {
  const { items = [], discount = 0 } = req.body;
  if (!items.length) return res.status(400).json({ error: 'empty_cart' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { lines, error } = await allocateStock(client, items, true);
    if (error || !lines.length) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: error || 'empty_cart' });
    }

    const subtotal = lines.reduce((sum, l) => sum + l.qty * Number(l.batch.price), 0);
    const cleanDiscount = Math.min(Math.max(0, Number(discount) || 0), subtotal);
    const total = subtotal - cleanDiscount;

    const saleRes = await client.query(
      'INSERT INTO sales (subtotal, discount, total) VALUES ($1, $2, $3) RETURNING id, date, subtotal::float, discount::float, total::float',
      [subtotal, cleanDiscount, total]
    );
    const sale = saleRes.rows[0];

    const outItems = [];
    for (const { med, batch, qty } of lines) {
      await client.query('UPDATE stock_batches SET qty_remaining = qty_remaining - $1 WHERE id = $2', [qty, batch.id]);
      await client.query(
        `INSERT INTO sale_items (sale_id, medicine_id, medicine_name, stock_batch_id, qty, unit_price, unit_cost)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [sale.id, med.id, med.name, batch.id, qty, batch.price, batch.cost]
      );
      outItems.push({ medicineName: med.name, qty, unitPrice: Number(batch.price) });
    }

    await client.query('COMMIT');
    res.json({ ...sale, items: outItems });
  } catch (e) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: e.message });
  } finally {
    client.release();
  }
});

app.get('/api/sales/today', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT s.id, s.date, s.subtotal::float, s.discount::float, s.total::float,
            COALESCE(json_agg(json_build_object('medicineName', si.medicine_name, 'qty', si.qty, 'unitPrice', si.unit_price::float)) FILTER (WHERE si.id IS NOT NULL), '[]') AS items
     FROM sales s
     LEFT JOIN sale_items si ON si.sale_id = s.id
     WHERE s.date::date = CURRENT_DATE
     GROUP BY s.id ORDER BY s.id DESC`
  );
  res.json(rows);
});

app.get('/api/sales/:id', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT s.id, s.date, s.subtotal::float, s.discount::float, s.total::float,
            COALESCE(json_agg(json_build_object('medicineName', si.medicine_name, 'qty', si.qty, 'unitPrice', si.unit_price::float)) FILTER (WHERE si.id IS NOT NULL), '[]') AS items
     FROM sales s
     LEFT JOIN sale_items si ON si.sale_id = s.id
     WHERE s.id = $1 GROUP BY s.id`,
    [req.params.id]
  );
  if (!rows.length) return res.status(404).json({ error: 'not_found' });
  res.json(rows[0]);
});

app.delete('/api/sales/:id', async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const saleRes = await client.query('SELECT id FROM sales WHERE id = $1 FOR UPDATE', [req.params.id]);
    if (!saleRes.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'not_found' });
    }

    const itemsRes = await client.query(
      'SELECT id, stock_batch_id, medicine_id, qty FROM sale_items WHERE sale_id = $1 ORDER BY id ASC',
      [req.params.id]
    );

    for (const item of itemsRes.rows) {
      await client.query(
        'UPDATE stock_batches SET qty_remaining = qty_remaining + $1 WHERE id = $2',
        [item.qty, item.stock_batch_id]
      );
    }

    await client.query('DELETE FROM sale_items WHERE sale_id = $1', [req.params.id]);
    await client.query('DELETE FROM sales WHERE id = $1', [req.params.id]);
    await client.query('COMMIT');
    res.json({ deleted: true, id: Number(req.params.id), restoredLines: itemsRes.rows.length });
  } catch (e) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: e.message });
  } finally {
    client.release();
  }
});

app.get('/api/report', async (req, res) => {
  const revRes = await pool.query(`SELECT COALESCE(SUM(total), 0)::float AS revenue, COUNT(*)::int AS count FROM sales WHERE date::date = CURRENT_DATE`);
  const costRes = await pool.query(
    `SELECT COALESCE(SUM(si.unit_cost * si.qty), 0)::float AS cost 
     FROM sale_items si JOIN sales s ON s.id = si.sale_id WHERE s.date::date = CURRENT_DATE`
  );
  const stockRes = await pool.query(
    `SELECT COALESCE(SUM(CASE WHEN b.expiry >= CURRENT_DATE THEN b.cost * b.qty_remaining ELSE 0 END), 0)::float AS "stockValue",
            COUNT(*) FILTER (WHERE (b.expiry - CURRENT_DATE) <= 30)::int AS "expiringCount"
     FROM stock_batches b JOIN medicines m ON m.id = b.medicine_id
     WHERE b.qty_remaining > 0 AND m.is_archived = FALSE`
  );
  const medCount = await pool.query('SELECT COUNT(*)::int AS count FROM medicines');

  const revenue = revRes.rows[0].revenue;
  const profit = revenue - costRes.rows[0].cost;

  res.json({
    revenue,
    profit,
    salesCount: revRes.rows[0].count,
    stockValue: stockRes.rows[0].stockValue,
    expiringCount: stockRes.rows[0].expiringCount,
    medicineCount: medCount.rows[0].count,
  });
});

app.get('/api/reports/sales', async (req, res) => {
  const from = req.query.from || todayStr();
  const to = req.query.to || from;

  const dailyDetails = await pool.query(
    `SELECT TO_CHAR(s.date, 'YYYY-MM-DD') AS date,
            COUNT(*)::int AS count,
            COALESCE(SUM(s.total), 0)::float AS revenue,
            COALESCE(SUM(s.discount), 0)::float AS discount,
            COALESCE(SUM(s.total - COALESCE(ic.cost, 0)), 0)::float AS profit
     FROM sales s
     LEFT JOIN (SELECT sale_id, SUM(unit_cost * qty) AS cost FROM sale_items GROUP BY sale_id) ic ON ic.sale_id = s.id
     WHERE s.date::date BETWEEN $1 AND $2
     GROUP BY TO_CHAR(s.date, 'YYYY-MM-DD') ORDER BY date ASC`,
    [from, to]
  );

  const salesList = await pool.query(
    `SELECT s.id, s.date, s.discount::float, s.total::float, COUNT(si.id)::int AS items
     FROM sales s LEFT JOIN sale_items si ON si.sale_id = s.id
     WHERE s.date::date BETWEEN $1 AND $2
     GROUP BY s.id ORDER BY s.id DESC`,
    [from, to]
  );

  const days = dailyDetails.rows;
  res.json({
    from,
    to,
    days,
    sales: salesList.rows,
    count: days.reduce((a, b) => a + b.count, 0),
    revenue: days.reduce((a, b) => a + b.revenue, 0),
    profit: days.reduce((a, b) => a + b.profit, 0),
    discount: days.reduce((a, b) => a + b.discount, 0),
  });
});

app.get('/api/reports/stock', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT m.name, m.generic, m.reorder_level AS "reorderLevel",
            COALESCE(SUM(CASE WHEN b.qty_remaining > 0 AND b.expiry >= CURRENT_DATE THEN b.qty_remaining ELSE 0 END), 0)::int AS qty,
            COALESCE(SUM(CASE WHEN b.qty_remaining > 0 AND b.expiry >= CURRENT_DATE THEN b.cost * b.qty_remaining ELSE 0 END), 0)::float AS "costValue",
            COALESCE(SUM(CASE WHEN b.qty_remaining > 0 AND b.expiry >= CURRENT_DATE THEN b.price * b.qty_remaining ELSE 0 END), 0)::float AS "saleValue"
     FROM medicines m
     LEFT JOIN stock_batches b ON b.medicine_id = m.id
     WHERE m.is_archived = FALSE
     GROUP BY m.id ORDER BY m.name ASC`
  );
  res.json({
    rows,
    costTotal: rows.reduce((a, b) => a + b.costValue, 0),
    saleTotal: rows.reduce((a, b) => a + b.saleValue, 0),
  });
});

app.get('/api/reports/adjustments', async (req, res) => {
  const from = req.query.from || todayStr();
  const to = req.query.to || from;
  const { rows } = await pool.query(
    `SELECT a.date, COALESCE(m.name, '?') AS name, a.old_qty AS "oldQty", a.new_qty AS "newQty", a.reason
     FROM stock_adjustments a
     LEFT JOIN medicines m ON m.id = a.medicine_id
     WHERE a.date::date BETWEEN $1 AND $2
     ORDER BY a.date ASC`,
    [from, to]
  );
  res.json({ from, to, rows });
});

app.get('/api/settings', async (req, res) => {
  const d = {};
  for (const k of PUBLIC_KEYS) d[k] = await getSetting(k, DEFAULTS[k] || '');
  d.LastBackupDate = await getSetting('LastBackupDate');
  d.LastBackupResult = await getSetting('LastBackupResult');
  d.HasSmtpPass = (await getSetting('SmtpPass')) !== '' ? '1' : '0';
  res.json(d);
});

app.put('/api/settings', async (req, res) => {
  for (const [k, v] of Object.entries(req.body)) {
    if (PUBLIC_KEYS.includes(k) || (k === 'SmtpPass' && v)) {
      await setSetting(k, String(v ?? '').trim());
    }
  }
  res.status(204).end();
});

app.post('/api/backup/run', async (req, res) => {
  const result = await runBackup();
  res.json(result);
});

app.get('/api/backup/download', async (req, res) => {
  const zipPath = await createZipBackup();
  res.download(zipPath);
});

app.post('/api/demo', async (req, res) => {
  const demo = [
    ['Napa 500mg', 'Paracetamol', 1.2, 1.5, 200, 400],
    ['Seclo 20mg', 'Omeprazole', 5, 7, 150, 300],
    ['Ace Plus', 'Paracetamol + Caffeine', 1.8, 2.5, 12, 200],
    ['Zimax 500mg', 'Azithromycin', 28, 35, 60, 25],
    ['Maxpro 20mg', 'Esomeprazole', 6, 8, 120, 180],
    ['ORS Saline', 'ORS', 4, 5, 80, -10],
    ['Fexo 120mg', 'Fexofenadine', 7, 9, 5, 60],
  ];

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const [name, generic, cost, price, qty, days] of demo) {
      let mRes = await client.query('SELECT id FROM medicines WHERE name = $1', [name]);
      let medId = mRes.rows.length
        ? mRes.rows[0].id
        : (await client.query('INSERT INTO medicines (name, generic) VALUES ($1, $2) RETURNING id', [name, generic])).rows[0].id;

      const batchNo = 'B' + Math.floor(100 + Math.random() * 900);
      await client.query(
        `INSERT INTO stock_batches (medicine_id, batch_no, expiry, cost, price, qty_remaining)
         VALUES ($1, $2, CURRENT_DATE + ($3 || ' days')::interval, $4, $5, $6)`,
        [medId, batchNo, days, cost, price, qty]
      );
    }
    await client.query('COMMIT');
    res.status(204).end();
  } catch (e) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: e.message });
  } finally {
    client.release();
  }
});

const PORT = process.env.PORT || 5057;
initSchema()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Pharmacy API running on http://localhost:${PORT}`);
      startBackupScheduler();
    });
  })
  .catch((err) => {
    console.error('Failed to initialize database schema:', err);
    process.exit(1);
  });
