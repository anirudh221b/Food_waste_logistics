const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');

const DEFAULT_DB_PATH = path.join(__dirname, 'food_waste.db');
const SCHEMA_PATH = path.join(__dirname, 'schema.sql');

const PICKUP_ORDER = ['Pending', 'Scheduled', 'Collected', 'Completed'];

let db = null;

/**
 * Custom domain error for data-layer constraint/state violations.
 */
class DataError extends Error {
  constructor(status, code, message, fields) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

function nowIso() {
  return new Date().toISOString();
}

/**
 * Initialise the SQLite database connection, apply schema.sql, and seed the default admin.
 */
function initDatabase(dbPath = process.env.DB_PATH || DEFAULT_DB_PATH) {
  if (db) return db;

  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  db = new Database(dbPath);
  db.pragma('foreign_keys = ON');
  db.pragma('journal_mode = WAL');

  const schemaSql = fs.readFileSync(SCHEMA_PATH, 'utf8');
  db.exec(schemaSql);

  // Verify database connectivity
  db.prepare('SELECT 1 AS ok').get();

  // Seed default administrator if not present
  const adminEmail = 'admin@foodwaste.local';
  const existingAdmin = db
    .prepare('SELECT user_id FROM users WHERE email = ?')
    .get(adminEmail);

  if (!existingAdmin) {
    const hash = bcrypt.hashSync('Admin@12345', 10);
    const ts = nowIso();
    db.prepare(
      `INSERT INTO users (name, email, password_hash, role, canteen_id, centre_id, is_active, created_at, updated_at)
       VALUES (?, ?, ?, 'admin', NULL, NULL, 1, ?, ?)`
    ).run('System Administrator', adminEmail, hash, ts, ts);
  }

  return db;
}

function getDb() {
  if (!db) {
    return initDatabase();
  }
  return db;
}

function closeDatabase() {
  if (db) {
    db.close();
    db = null;
  }
}

/* -------------------- Settings -------------------- */

function getSetting(key) {
  const row = getDb()
    .prepare('SELECT key, value, updated_at FROM app_settings WHERE key = ?')
    .get(key);
  return row ? row.value : null;
}

function setSetting(key, value) {
  const ts = nowIso();
  getDb()
    .prepare(
      `INSERT INTO app_settings (key, value, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
    )
    .run(key, String(value), ts);
  return { key, value: String(value), updated_at: ts };
}

/* -------------------- Users -------------------- */

function sanitizeUser(row) {
  if (!row) return null;
  const { password_hash, ...safe } = row;
  return safe;
}

function findUserByEmail(email) {
  return getDb()
    .prepare('SELECT * FROM users WHERE email = ?')
    .get(String(email).trim().toLowerCase());
}

function findUserById(userId) {
  const row = getDb()
    .prepare(
      `SELECT user_id, name, email, role, canteen_id, centre_id, is_active, created_at, updated_at
       FROM users WHERE user_id = ?`
    )
    .get(userId);
  return row || null;
}

function createUser({ name, email, password_hash, role, canteen_id = null, centre_id = null }) {
  const normalizedEmail = String(email).trim().toLowerCase();
  const ts = nowIso();
  try {
    const info = getDb()
      .prepare(
        `INSERT INTO users (name, email, password_hash, role, canteen_id, centre_id, is_active, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`
      )
      .run(name.trim(), normalizedEmail, password_hash, role, canteen_id, centre_id, ts, ts);
    return findUserById(info.lastInsertRowid);
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      throw new DataError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
    }
    throw err;
  }
}

function listUsers({ role, is_active, limit = 50, offset = 0 } = {}) {
  const conditions = [];
  const params = [];

  if (role) {
    conditions.push('role = ?');
    params.push(role);
  }
  if (is_active !== undefined && is_active !== null && is_active !== '') {
    conditions.push('is_active = ?');
    params.push(Number(is_active));
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const totalRow = getDb()
    .prepare(`SELECT COUNT(*) AS total FROM users ${where}`)
    .get(...params);

  const items = getDb()
    .prepare(
      `SELECT user_id, name, email, role, canteen_id, centre_id, is_active, created_at, updated_at
       FROM users ${where}
       ORDER BY user_id ASC
       LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset);

  return { items, total: totalRow.total };
}

function countActiveAdmins() {
  const row = getDb()
    .prepare(`SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin' AND is_active = 1`)
    .get();
  return row.cnt;
}

function updateUser(userId, updates) {
  const existing = findUserById(userId);
  if (!existing) return null;

  const allowed = ['name', 'role', 'canteen_id', 'centre_id', 'is_active'];
  const sets = [];
  const params = [];

  for (const key of allowed) {
    if (updates[key] !== undefined) {
      sets.push(`${key} = ?`);
      params.push(updates[key]);
    }
  }

  if (sets.length === 0) return existing;

  sets.push('updated_at = ?');
  params.push(nowIso());
  params.push(userId);

  getDb()
    .prepare(`UPDATE users SET ${sets.join(', ')} WHERE user_id = ?`)
    .run(...params);

  return findUserById(userId);
}

/* -------------------- Canteens -------------------- */

function listCanteens() {
  return getDb()
    .prepare(
      `SELECT canteen_id, canteen_name, location, latitude, longitude, contact, created_at, updated_at
       FROM canteen ORDER BY canteen_id ASC`
    )
    .all();
}

function findCanteenById(canteenId) {
  return (
    getDb()
      .prepare(
        `SELECT canteen_id, canteen_name, location, latitude, longitude, contact, created_at, updated_at
         FROM canteen WHERE canteen_id = ?`
      )
      .get(canteenId) || null
  );
}

function createCanteen({ canteen_name, location, latitude = null, longitude = null, contact = null }) {
  const ts = nowIso();
  const info = getDb()
    .prepare(
      `INSERT INTO canteen (canteen_name, location, latitude, longitude, contact, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(canteen_name.trim(), location.trim(), latitude, longitude, contact, ts, ts);
  return findCanteenById(info.lastInsertRowid);
}

function updateCanteen(canteenId, updates) {
  const existing = findCanteenById(canteenId);
  if (!existing) return null;

  const allowed = ['canteen_name', 'location', 'latitude', 'longitude', 'contact'];
  const sets = [];
  const params = [];

  for (const key of allowed) {
    if (updates[key] !== undefined) {
      sets.push(`${key} = ?`);
      params.push(updates[key]);
    }
  }

  if (sets.length === 0) return existing;

  sets.push('updated_at = ?');
  params.push(nowIso());
  params.push(canteenId);

  getDb()
    .prepare(`UPDATE canteen SET ${sets.join(', ')} WHERE canteen_id = ?`)
    .run(...params);

  return findCanteenById(canteenId);
}

/* -------------------- Distribution Centres -------------------- */

function listCentres({ min_capacity } = {}) {
  const conditions = [];
  const params = [];
  if (min_capacity !== undefined && min_capacity !== null) {
    conditions.push('capacity >= ?');
    params.push(Number(min_capacity));
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  return getDb()
    .prepare(
      `SELECT centre_id, centre_name, location, latitude, longitude, capacity, contact, created_at, updated_at
       FROM distribution_centre ${where}
       ORDER BY centre_id ASC`
    )
    .all(...params);
}

function findCentreById(centreId) {
  return (
    getDb()
      .prepare(
        `SELECT centre_id, centre_name, location, latitude, longitude, capacity, contact, created_at, updated_at
         FROM distribution_centre WHERE centre_id = ?`
      )
      .get(centreId) || null
  );
}

function createCentre({ centre_name, location, latitude = null, longitude = null, capacity, contact = null }) {
  const ts = nowIso();
  const info = getDb()
    .prepare(
      `INSERT INTO distribution_centre (centre_name, location, latitude, longitude, capacity, contact, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(centre_name.trim(), location.trim(), latitude, longitude, capacity, contact, ts, ts);
  return findCentreById(info.lastInsertRowid);
}

function updateCentre(centreId, updates) {
  const existing = findCentreById(centreId);
  if (!existing) return null;

  const allowed = ['centre_name', 'location', 'latitude', 'longitude', 'capacity', 'contact'];
  const sets = [];
  const params = [];

  for (const key of allowed) {
    if (updates[key] !== undefined) {
      sets.push(`${key} = ?`);
      params.push(updates[key]);
    }
  }

  if (sets.length === 0) return existing;

  sets.push('updated_at = ?');
  params.push(nowIso());
  params.push(centreId);

  getDb()
    .prepare(`UPDATE distribution_centre SET ${sets.join(', ')} WHERE centre_id = ?`)
    .run(...params);

  return findCentreById(centreId);
}

/* -------------------- Surplus Food & Donations -------------------- */

function createSurplusWithDonation({
  food_name,
  weight,
  portion_size,
  estimated_meals,
  canteen_id,
  created_by,
  matchCentreFn,
}) {
  const conn = getDb();
  const tx = conn.transaction(() => {
    const canteen = findCanteenById(canteen_id);
    if (!canteen) {
      throw new DataError(400, 'VALIDATION_ERROR', 'Canteen not found.', {
        canteen_id: 'Unknown canteen.',
      });
    }

    const ts = nowIso();
    const surplusInfo = conn
      .prepare(
        `INSERT INTO surplus_food (food_name, weight, portion_size, estimated_meals, canteen_id, created_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(food_name.trim(), weight, portion_size, estimated_meals, canteen_id, created_by, ts);

    const surplus = conn
      .prepare('SELECT * FROM surplus_food WHERE food_id = ?')
      .get(surplusInfo.lastInsertRowid);

    const candidateCentres = conn
      .prepare('SELECT * FROM distribution_centre WHERE capacity >= ?')
      .all(estimated_meals);

    const bestCentre = matchCentreFn(canteen, candidateCentres);
    let donation = null;

    if (bestCentre) {
      const donInfo = conn
        .prepare(
          `INSERT INTO donation (food_id, centre_id, status, pickup_status, donation_time)
           VALUES (?, ?, 'Pending', 'Pending', ?)`
        )
        .run(surplus.food_id, bestCentre.centre_id, ts);

      const createdDonation = conn
        .prepare('SELECT * FROM donation WHERE donation_id = ?')
        .get(donInfo.lastInsertRowid);

      donation = {
        donation_id: createdDonation.donation_id,
        centre_id: bestCentre.centre_id,
        centre_name: bestCentre.centre_name,
        distance_km: bestCentre.distance_km,
        status: createdDonation.status,
        pickup_status: createdDonation.pickup_status,
      };
    }

    return { surplus, donation };
  });

  return tx();
}

function listSurplus({ canteen_id, from, to, limit = 50, offset = 0 } = {}) {
  const conditions = [];
  const params = [];

  if (canteen_id) {
    conditions.push('sf.canteen_id = ?');
    params.push(Number(canteen_id));
  }
  if (from) {
    conditions.push('sf.created_at >= ?');
    params.push(from);
  }
  if (to) {
    conditions.push('sf.created_at <= ?');
    params.push(to);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const totalRow = getDb()
    .prepare(`SELECT COUNT(*) AS total FROM surplus_food sf ${where}`)
    .get(...params);

  const items = getDb()
    .prepare(
      `SELECT
         sf.food_id,
         sf.food_name,
         sf.weight,
         sf.portion_size,
         sf.estimated_meals,
         sf.canteen_id,
         c.canteen_name,
         sf.created_by,
         sf.created_at,
         (SELECT COUNT(*) FROM donation d WHERE d.food_id = sf.food_id) AS donation_count
       FROM surplus_food sf
       JOIN canteen c ON c.canteen_id = sf.canteen_id
       ${where}
       ORDER BY sf.created_at DESC, sf.food_id DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset);

  return { items, total: totalRow.total };
}

function listDonations({
  centre_id,
  canteen_id,
  status,
  pickup_status,
  from,
  to,
  limit = 50,
  offset = 0,
} = {}) {
  const conditions = [];
  const params = [];

  if (centre_id) {
    conditions.push('d.centre_id = ?');
    params.push(Number(centre_id));
  }
  if (canteen_id) {
    conditions.push('sf.canteen_id = ?');
    params.push(Number(canteen_id));
  }
  if (status) {
    conditions.push('d.status = ?');
    params.push(status);
  }
  if (pickup_status) {
    conditions.push('d.pickup_status = ?');
    params.push(pickup_status);
  }
  if (from) {
    conditions.push('d.donation_time >= ?');
    params.push(from);
  }
  if (to) {
    conditions.push('d.donation_time <= ?');
    params.push(to);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const totalRow = getDb()
    .prepare(
      `SELECT COUNT(*) AS total
       FROM donation d
       JOIN surplus_food sf ON sf.food_id = d.food_id
       ${where}`
    )
    .get(...params);

  const items = getDb()
    .prepare(
      `SELECT
         d.donation_id,
         d.food_id,
         sf.food_name,
         sf.weight,
         sf.estimated_meals,
         sf.canteen_id,
         c.canteen_name,
         d.centre_id,
         dc.centre_name,
         d.status,
         d.pickup_status,
         d.donation_time,
         d.responded_at,
         d.pickup_updated_at,
         d.rejection_reason
       FROM donation d
       JOIN surplus_food sf ON sf.food_id = d.food_id
       JOIN canteen c ON c.canteen_id = sf.canteen_id
       JOIN distribution_centre dc ON dc.centre_id = d.centre_id
       ${where}
       ORDER BY d.donation_time DESC, d.donation_id DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset);

  return { items, total: totalRow.total };
}

function findDonationById(donationId) {
  return (
    getDb()
      .prepare(
        `SELECT
           d.*,
           sf.food_name,
           sf.weight,
           sf.estimated_meals,
           sf.canteen_id
         FROM donation d
         JOIN surplus_food sf ON sf.food_id = d.food_id
         WHERE d.donation_id = ?`
      )
      .get(donationId) || null
  );
}

function respondToDonation({ donation_id, response, reason = null, matchCentreFn }) {
  const conn = getDb();
  const tx = conn.transaction(() => {
    const donation = conn
      .prepare(
        `SELECT d.*, sf.estimated_meals, sf.canteen_id
         FROM donation d
         JOIN surplus_food sf ON sf.food_id = d.food_id
         WHERE d.donation_id = ?`
      )
      .get(donation_id);

    if (!donation) {
      throw new DataError(404, 'NOT_FOUND', 'Donation not found.');
    }

    if (donation.status !== 'Pending') {
      throw new DataError(
        409,
        'INVALID_STATE',
        `Donation has already been ${donation.status.toLowerCase()}.`
      );
    }

    const ts = nowIso();

    if (response === 'accept') {
      const centre = conn
        .prepare('SELECT * FROM distribution_centre WHERE centre_id = ?')
        .get(donation.centre_id);

      if (!centre || centre.capacity < donation.estimated_meals) {
        throw new DataError(
          409,
          'INSUFFICIENT_CAPACITY',
          'Distribution centre no longer has enough available capacity.'
        );
      }

      conn
        .prepare('UPDATE distribution_centre SET capacity = capacity - ?, updated_at = ? WHERE centre_id = ?')
        .run(donation.estimated_meals, ts, donation.centre_id);

      conn
        .prepare(
          `UPDATE donation
           SET status = 'Accepted', pickup_status = 'Pending', responded_at = ?
           WHERE donation_id = ?`
        )
        .run(ts, donation_id);

      const updated = conn
        .prepare('SELECT donation_id, status, pickup_status, responded_at FROM donation WHERE donation_id = ?')
        .get(donation_id);

      return {
        donation: updated,
        next_donation: null,
        message: 'Donation accepted. Capacity reserved.',
      };
    }

    // Rejection path
    const cleanReason = reason ? String(reason).trim() : null;
    conn
      .prepare(
        `UPDATE donation
         SET status = 'Rejected', responded_at = ?, rejection_reason = ?
         WHERE donation_id = ?`
      )
      .run(ts, cleanReason, donation_id);

    const updated = conn
      .prepare(
        'SELECT donation_id, status, responded_at, rejection_reason FROM donation WHERE donation_id = ?'
      )
      .get(donation_id);

    // Exclude centres already offered this food_id
    const offeredRows = conn
      .prepare('SELECT DISTINCT centre_id FROM donation WHERE food_id = ?')
      .all(donation.food_id);
    const excludedIds = new Set(offeredRows.map((r) => r.centre_id));

    const canteen = findCanteenById(donation.canteen_id);
    const candidateCentres = conn
      .prepare('SELECT * FROM distribution_centre WHERE capacity >= ?')
      .all(donation.estimated_meals)
      .filter((c) => !excludedIds.has(c.centre_id));

    const nextCentre = matchCentreFn(canteen, candidateCentres);
    let nextDonation = null;

    if (nextCentre) {
      const nextInfo = conn
        .prepare(
          `INSERT INTO donation (food_id, centre_id, status, pickup_status, donation_time)
           VALUES (?, ?, 'Pending', 'Pending', ?)`
        )
        .run(donation.food_id, nextCentre.centre_id, ts);

      nextDonation = {
        donation_id: nextInfo.lastInsertRowid,
        centre_id: nextCentre.centre_id,
        centre_name: nextCentre.centre_name,
        distance_km: nextCentre.distance_km,
        status: 'Pending',
      };
    }

    return {
      donation: updated,
      next_donation: nextDonation,
      message: nextDonation
        ? 'Donation rejected and re-offered to the next suitable centre.'
        : 'Donation rejected. No other suitable centre is currently available.',
    };
  });

  return tx();
}

function updatePickupStatus({ donation_id, pickup_status }) {
  const conn = getDb();
  const tx = conn.transaction(() => {
    const donation = conn
      .prepare('SELECT * FROM donation WHERE donation_id = ?')
      .get(donation_id);

    if (!donation) {
      throw new DataError(404, 'NOT_FOUND', 'Donation not found.');
    }

    if (donation.status !== 'Accepted') {
      throw new DataError(
        409,
        'INVALID_STATE',
        'Pickup status can only be updated for accepted donations.'
      );
    }

    const currentIdx = PICKUP_ORDER.indexOf(donation.pickup_status);
    const nextIdx = PICKUP_ORDER.indexOf(pickup_status);

    if (nextIdx === -1) {
      throw new DataError(400, 'VALIDATION_ERROR', 'Invalid pickup status.');
    }

    // Same-status is accepted as a no-op
    if (nextIdx === currentIdx) {
      return {
        donation_id: donation.donation_id,
        status: donation.status,
        pickup_status: donation.pickup_status,
        pickup_updated_at: donation.pickup_updated_at,
      };
    }

    // Only allow advancing exactly one step forward
    if (nextIdx !== currentIdx + 1) {
      throw new DataError(
        409,
        'INVALID_STATE',
        `Cannot transition pickup status from ${donation.pickup_status} to ${pickup_status}.`
      );
    }

    const ts = nowIso();
    conn
      .prepare('UPDATE donation SET pickup_status = ?, pickup_updated_at = ? WHERE donation_id = ?')
      .run(pickup_status, ts, donation_id);

    return {
      donation_id: donation.donation_id,
      status: donation.status,
      pickup_status,
      pickup_updated_at: ts,
    };
  });

  return tx();
}

module.exports = {
  DataError,
  initDatabase,
  getDb,
  closeDatabase,
  getSetting,
  setSetting,
  sanitizeUser,
  findUserByEmail,
  findUserById,
  createUser,
  listUsers,
  countActiveAdmins,
  updateUser,
  listCanteens,
  findCanteenById,
  createCanteen,
  updateCanteen,
  listCentres,
  findCentreById,
  createCentre,
  updateCentre,
  createSurplusWithDonation,
  listSurplus,
  listDonations,
  findDonationById,
  respondToDonation,
  updatePickupStatus,
};
