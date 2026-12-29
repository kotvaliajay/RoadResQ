import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import initSqlJs from 'sql.js';
import { SEED_PROVIDERS, SEED_HISTORY } from './seed.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'roadresq.sqlite');

let db = null;

function persist() {
  if (!db) return;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const data = db.export();
  const buffer = Buffer.from(data);
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, buffer);
  fs.renameSync(tmpPath, DB_PATH);
}

function queryAll(sql, params = []) {
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    const rows = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject());
    }
    return rows;
  } finally {
    stmt.free();
  }
}

function queryOne(sql, params = []) {
  const rows = queryAll(sql, params);
  return rows[0] ?? null;
}

function runSql(sql, params = [], shouldPersist = true) {
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    stmt.step();
    const modified = db.getRowsModified();
    if (shouldPersist) persist();
    return modified;
  } finally {
    stmt.free();
  }
}

function ensureColumn(table, column, definition) {
  const cols = queryAll(`PRAGMA table_info(${table})`);
  if (!cols.some((c) => c.name === column)) {
    db.run(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

function createSchema() {
  db.run(`
    CREATE TABLE IF NOT EXISTS providers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      short_name TEXT NOT NULL,
      category TEXT NOT NULL,
      brand TEXT NOT NULL,
      vehicle_types_json TEXT NOT NULL,
      fuel_types_json TEXT NOT NULL,
      specialties_json TEXT NOT NULL,
      address TEXT NOT NULL,
      landmark TEXT NOT NULL,
      phone TEXT NOT NULL,
      rating REAL NOT NULL,
      review_count INTEGER NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      base_lat REAL NOT NULL,
      base_lng REAL NOT NULL,
      is_online INTEGER NOT NULL DEFAULT 1,
      is_24x7 INTEGER NOT NULL DEFAULT 1,
      petrol_price REAL,
      diesel_price REAL,
      callout_fee REAL NOT NULL,
      avg_speed_kmph REAL NOT NULL,
      completed_jobs INTEGER NOT NULL DEFAULT 0,
      total_earnings REAL NOT NULL DEFAULT 0,
      avatar_color TEXT NOT NULL,
      fleet_label TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'seed'
    );

    CREATE TABLE IF NOT EXISTS requests (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      user_id TEXT,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      service_type TEXT NOT NULL,
      vehicle_type TEXT NOT NULL,
      vehicle_label TEXT,
      fuel_type TEXT,
      fuel_liters REAL,
      issue_type TEXT,
      issue_notes TEXT,
      landmark TEXT NOT NULL,
      customer_lat REAL NOT NULL,
      customer_lng REAL NOT NULL,
      status TEXT NOT NULL,
      assigned_provider_id TEXT,
      provider_lat REAL,
      provider_lng REAL,
      otp_code TEXT NOT NULL,
      estimated_subtotal REAL NOT NULL,
      estimated_fee REAL NOT NULL,
      platform_fee REAL NOT NULL,
      discount_amount REAL NOT NULL DEFAULT 0,
      promo_code TEXT,
      estimated_total REAL NOT NULL,
      payment_status TEXT NOT NULL DEFAULT 'pending',
      payment_method TEXT,
      payment_ref TEXT,
      paid_at TEXT,
      distance_km REAL,
      eta_minutes INTEGER,
      candidate_ids_json TEXT NOT NULL,
      rejected_ids_json TEXT NOT NULL,
      cancel_reason TEXT,
      cancelled_by TEXT,
      rating INTEGER,
      review_comment TEXT,
      created_at TEXT NOT NULL,
      accepted_at TEXT,
      en_route_at TEXT,
      arrived_at TEXT,
      started_at TEXT,
      completed_at TEXT,
      cancelled_at TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS request_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id TEXT NOT NULL,
      event_type TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      actor_id TEXT,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT UNIQUE NOT NULL,
      email TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS vehicles (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      vehicle_type TEXT NOT NULL,
      label TEXT NOT NULL,
      reg_number TEXT NOT NULL,
      fuel_type TEXT NOT NULL DEFAULT 'petrol',
      is_default INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS otp_codes (
      phone TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      expires_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_requests_status ON requests(status);
    CREATE INDEX IF NOT EXISTS idx_requests_created ON requests(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_events_req ON request_events(request_id);
    CREATE INDEX IF NOT EXISTS idx_vehicles_user ON vehicles(user_id);
  `);

  // Safe migrations for existing roadresq.sqlite files created before this upgrade
  ensureColumn('providers', 'source', "TEXT NOT NULL DEFAULT 'seed'");
  ensureColumn('requests', 'user_id', 'TEXT');
  ensureColumn('requests', 'discount_amount', 'REAL NOT NULL DEFAULT 0');
  ensureColumn('requests', 'promo_code', 'TEXT');
  ensureColumn('requests', 'payment_status', "TEXT NOT NULL DEFAULT 'pending'");
  ensureColumn('requests', 'payment_method', 'TEXT');
  ensureColumn('requests', 'payment_ref', 'TEXT');
  ensureColumn('requests', 'paid_at', 'TEXT');
  ensureColumn('sessions', 'role', "TEXT NOT NULL DEFAULT 'customer'");
  ensureColumn('sessions', 'provider_id', 'TEXT');
}

function seedDemoUser() {
  const existing = queryOne('SELECT id FROM users WHERE phone = ?', ['+91 98451 60234']);
  if (existing) return;
  const now = new Date().toISOString();
  runSql(
    'INSERT INTO users (id, name, phone, email, created_at) VALUES (?, ?, ?, ?, ?)',
    ['user-demo-rohan', 'Rohan Verma', '+91 98451 60234', 'rohan.verma@roadresq.demo', now],
    false
  );
  runSql(
    `INSERT INTO vehicles (id, user_id, vehicle_type, label, reg_number, fuel_type, is_default, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ['veh-demo-activa', 'user-demo-rohan', 'two_wheeler', 'Honda Activa 6G', 'KA-03-MJ-4521', 'petrol', 1, now],
    false
  );
  runSql(
    `INSERT INTO vehicles (id, user_id, vehicle_type, label, reg_number, fuel_type, is_default, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ['veh-demo-creta', 'user-demo-rohan', 'four_wheeler', 'Hyundai Creta', 'KA-01-MN-8810', 'diesel', 0, now],
    false
  );
}

function seedDatabase() {
  db.run('DELETE FROM request_events');
  db.run('DELETE FROM requests');
  db.run('DELETE FROM providers');

  for (const p of SEED_PROVIDERS) {
    runSql(
      `INSERT INTO providers (
        id, name, short_name, category, brand,
        vehicle_types_json, fuel_types_json, specialties_json,
        address, landmark, phone, rating, review_count,
        lat, lng, base_lat, base_lng, is_online, is_24x7,
        petrol_price, diesel_price, callout_fee, avg_speed_kmph,
        completed_jobs, total_earnings, avatar_color, fleet_label
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        p.id,
        p.name,
        p.short_name,
        p.category,
        p.brand,
        JSON.stringify(p.vehicle_types),
        JSON.stringify(p.fuel_types),
        JSON.stringify(p.specialties),
        p.address,
        p.landmark,
        p.phone,
        p.rating,
        p.review_count,
        p.lat,
        p.lng,
        p.lat,
        p.lng,
        p.is_online ? 1 : 0,
        p.is_24x7 ? 1 : 0,
        p.petrol_price,
        p.diesel_price,
        p.callout_fee,
        p.avg_speed_kmph,
        p.completed_jobs,
        p.total_earnings,
        p.avatar_color,
        p.fleet_label,
      ],
      false
    );
  }

  const now = Date.now();
  for (const h of SEED_HISTORY) {
    const createdAt = new Date(now - h.minutesAgo * 60_000).toISOString();
    const acceptedAt = new Date(now - (h.minutesAgo - 1) * 60_000).toISOString();
    const enRouteAt = new Date(now - (h.minutesAgo - 2) * 60_000).toISOString();
    const arrivedAt = new Date(now - (h.minutesAgo - 8) * 60_000).toISOString();
    const startedAt = new Date(now - (h.minutesAgo - 9) * 60_000).toISOString();
    const completedAt = new Date(now - (h.minutesAgo - 18) * 60_000).toISOString();

    runSql(
      `INSERT INTO requests (
        id, code, customer_name, customer_phone, service_type, vehicle_type,
        vehicle_label, fuel_type, fuel_liters, issue_type, issue_notes,
        landmark, customer_lat, customer_lng, status, assigned_provider_id,
        provider_lat, provider_lng, otp_code, estimated_subtotal, estimated_fee,
        platform_fee, estimated_total, distance_km, eta_minutes,
        candidate_ids_json, rejected_ids_json, rating, review_comment,
        created_at, accepted_at, en_route_at, arrived_at, started_at, completed_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        h.id,
        h.code,
        h.customer_name,
        h.customer_phone,
        h.service_type,
        h.vehicle_type,
        h.vehicle_label,
        h.fuel_type,
        h.fuel_liters,
        h.issue_type,
        h.issue_notes,
        h.landmark,
        h.customer_lat,
        h.customer_lng,
        h.status,
        h.assigned_provider_id,
        h.provider_lat,
        h.provider_lng,
        h.otp_code,
        h.estimated_subtotal,
        h.estimated_fee,
        h.platform_fee,
        h.estimated_total,
        h.distance_km,
        h.eta_minutes,
        JSON.stringify(h.candidate_ids),
        JSON.stringify(h.rejected_ids),
        h.rating,
        h.review_comment,
        createdAt,
        acceptedAt,
        enRouteAt,
        arrivedAt,
        startedAt,
        completedAt,
        completedAt,
      ],
      false
    );

    runSql(
      `INSERT INTO request_events (request_id, event_type, actor_role, actor_id, message, created_at)
       VALUES (?, 'created', 'customer', null, ?, ?)`,
      [h.id, `Request ${h.code} broadcast to ${h.candidate_ids.length} nearby providers.`, createdAt],
      false
    );
    runSql(
      `INSERT INTO request_events (request_id, event_type, actor_role, actor_id, message, created_at)
       VALUES (?, 'completed', 'provider', ?, 'Assistance completed and verified with customer OTP.', ?)`,
      [h.id, h.assigned_provider_id, completedAt],
      false
    );
    runSql(
      `UPDATE requests SET payment_status = 'paid', payment_method = 'upi', payment_ref = ?, paid_at = ? WHERE id = ?`,
      [`UPI-${h.code.replace('-', '')}`, completedAt, h.id],
      false
    );
  }

  seedDemoUser();
  persist();
}

export async function initDatabase() {
  if (db) return db;
  const SQL = await initSqlJs();
  fs.mkdirSync(DATA_DIR, { recursive: true });

  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(fileBuffer);
    createSchema();
    const countRow = queryOne('SELECT COUNT(*) as cnt FROM providers');
    if (!countRow || countRow.cnt === 0) {
      seedDatabase();
    } else {
      seedDemoUser();
      persist();
    }
  } else {
    db = new SQL.Database();
    createSchema();
    seedDatabase();
  }
  return db;
}

export function resetDatabase() {
  seedDatabase();
}

// ---- Mappers ----

export function mapProvider(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    shortName: row.short_name,
    category: row.category,
    brand: row.brand,
    vehicleTypes: JSON.parse(row.vehicle_types_json),
    fuelTypes: JSON.parse(row.fuel_types_json),
    specialties: JSON.parse(row.specialties_json),
    address: row.address,
    landmark: row.landmark,
    phone: row.phone,
    rating: Number(row.rating),
    reviewCount: Number(row.review_count),
    lat: Number(row.lat),
    lng: Number(row.lng),
    baseLat: Number(row.base_lat),
    baseLng: Number(row.base_lng),
    isOnline: Boolean(row.is_online),
    is24x7: Boolean(row.is_24x7),
    petrolPrice: row.petrol_price != null ? Number(row.petrol_price) : null,
    dieselPrice: row.diesel_price != null ? Number(row.diesel_price) : null,
    calloutFee: Number(row.callout_fee),
    avgSpeedKmph: Number(row.avg_speed_kmph),
    completedJobs: Number(row.completed_jobs),
    totalEarnings: Number(row.total_earnings),
    avatarColor: row.avatar_color,
    fleetLabel: row.fleet_label,
    source: row.source || 'seed',
  };
}

export function mapRequest(row, includeRelations = true) {
  if (!row) return null;
  const req = {
    id: row.id,
    code: row.code,
    userId: row.user_id || null,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    serviceType: row.service_type,
    vehicleType: row.vehicle_type,
    vehicleLabel: row.vehicle_label,
    fuelType: row.fuel_type,
    fuelLiters: row.fuel_liters != null ? Number(row.fuel_liters) : null,
    issueType: row.issue_type,
    issueNotes: row.issue_notes,
    landmark: row.landmark,
    customerLat: Number(row.customer_lat),
    customerLng: Number(row.customer_lng),
    status: row.status,
    assignedProviderId: row.assigned_provider_id,
    providerLat: row.provider_lat != null ? Number(row.provider_lat) : null,
    providerLng: row.provider_lng != null ? Number(row.provider_lng) : null,
    otpCode: row.otp_code,
    estimatedSubtotal: Number(row.estimated_subtotal),
    estimatedFee: Number(row.estimated_fee),
    platformFee: Number(row.platform_fee),
    discountAmount: Number(row.discount_amount || 0),
    promoCode: row.promo_code || null,
    estimatedTotal: Number(row.estimated_total),
    paymentStatus: row.payment_status || 'pending',
    paymentMethod: row.payment_method || null,
    paymentRef: row.payment_ref || null,
    paidAt: row.paid_at || null,
    distanceKm: row.distance_km != null ? Number(row.distance_km) : null,
    etaMinutes: row.eta_minutes != null ? Number(row.eta_minutes) : null,
    candidateIds: JSON.parse(row.candidate_ids_json || '[]'),
    rejectedIds: JSON.parse(row.rejected_ids_json || '[]'),
    cancelReason: row.cancel_reason,
    cancelledBy: row.cancelled_by,
    rating: row.rating != null ? Number(row.rating) : null,
    reviewComment: row.review_comment,
    createdAt: row.created_at,
    acceptedAt: row.accepted_at,
    enRouteAt: row.en_route_at,
    arrivedAt: row.arrived_at,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    cancelledAt: row.cancelled_at,
    updatedAt: row.updated_at,
  };

  if (includeRelations) {
    if (req.assignedProviderId) {
      const prov = queryOne('SELECT * FROM providers WHERE id = ?', [req.assignedProviderId]);
      req.assignedProvider = mapProvider(prov);
    } else {
      req.assignedProvider = null;
    }

    const events = queryAll(
      'SELECT id, event_type, actor_role, actor_id, message, created_at FROM request_events WHERE request_id = ? ORDER BY id ASC',
      [req.id]
    );
    req.events = events.map((e) => ({
      id: e.id,
      eventType: e.event_type,
      actorRole: e.actor_role,
      actorId: e.actor_id,
      message: e.message,
      createdAt: e.created_at,
    }));
  }

  return req;
}

// ---- Provider Operations ----

export function listProviders() {
  return queryAll('SELECT * FROM providers ORDER BY source DESC, category ASC, rating DESC').map(mapProvider);
}

export function upsertOsmProviders(osmProviders) {
  for (const p of osmProviders) {
    runSql(
      `INSERT OR REPLACE INTO providers (
        id, name, short_name, category, brand,
        vehicle_types_json, fuel_types_json, specialties_json,
        address, landmark, phone, rating, review_count,
        lat, lng, base_lat, base_lng, is_online, is_24x7,
        petrol_price, diesel_price, callout_fee, avg_speed_kmph,
        completed_jobs, total_earnings, avatar_color, fleet_label, source
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'osm')`,
      [
        p.id,
        p.name,
        p.short_name,
        p.category,
        p.brand,
        JSON.stringify(p.vehicle_types),
        JSON.stringify(p.fuel_types),
        JSON.stringify(p.specialties),
        p.address,
        p.landmark,
        p.phone,
        p.rating,
        p.review_count,
        p.lat,
        p.lng,
        p.lat,
        p.lng,
        p.is_online ? 1 : 0,
        p.is_24x7 ? 1 : 0,
        p.petrol_price,
        p.diesel_price,
        p.callout_fee,
        p.avg_speed_kmph,
        p.completed_jobs,
        p.total_earnings,
        p.avatar_color,
        p.fleet_label,
      ],
      false
    );
  }
  persist();
  return listProviders();
}

export function getProviderById(id) {
  return mapProvider(queryOne('SELECT * FROM providers WHERE id = ?', [id]));
}

export function getProviderByPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '').slice(-10);
  if (digits.length < 10) return null;
  const all = queryAll('SELECT * FROM providers');
  const match = all.find((row) => String(row.phone || '').replace(/\D/g, '').slice(-10) === digits);
  return match ? mapProvider(match) : null;
}

export function createProviderRecord(p) {
  runSql(
    `INSERT INTO providers (
      id, name, short_name, category, brand,
      vehicle_types_json, fuel_types_json, specialties_json,
      address, landmark, phone, rating, review_count,
      lat, lng, base_lat, base_lng, is_online, is_24x7,
      petrol_price, diesel_price, callout_fee, avg_speed_kmph,
      completed_jobs, total_earnings, avatar_color, fleet_label, source
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'partner')`,
    [
      p.id,
      p.name,
      p.shortName,
      p.category,
      p.brand,
      JSON.stringify(p.vehicleTypes),
      JSON.stringify(p.fuelTypes),
      JSON.stringify(p.specialties),
      p.address,
      p.landmark,
      p.phone,
      5.0,
      1,
      p.lat,
      p.lng,
      p.lat,
      p.lng,
      1,
      p.is24x7 ? 1 : 0,
      p.category === 'fuel' ? 102.86 : null,
      p.category === 'fuel' ? 88.94 : null,
      p.calloutFee,
      26,
      0,
      0,
      p.avatarColor,
      p.fleetLabel,
    ]
  );
  return getProviderById(p.id);
}

export function setProviderAvailability(id, isOnline) {
  runSql('UPDATE providers SET is_online = ? WHERE id = ?', [isOnline ? 1 : 0, id]);
  return getProviderById(id);
}

export function updateProviderLocation(id, lat, lng, persistNow = true) {
  runSql('UPDATE providers SET lat = ?, lng = ? WHERE id = ?', [lat, lng, id], persistNow);
  return getProviderById(id);
}

export function recordProviderCompletion(id, earnings) {
  runSql(
    'UPDATE providers SET completed_jobs = completed_jobs + 1, total_earnings = total_earnings + ? WHERE id = ?',
    [earnings, id]
  );
  return getProviderById(id);
}

export function addProviderReview(id, newRating) {
  const row = queryOne('SELECT rating, review_count FROM providers WHERE id = ?', [id]);
  if (!row) return null;
  const oldCount = Number(row.review_count);
  const oldRating = Number(row.rating);
  const nextCount = oldCount + 1;
  const nextRating = Math.round(((oldRating * oldCount + newRating) / nextCount) * 100) / 100;
  runSql('UPDATE providers SET rating = ?, review_count = ? WHERE id = ?', [
    nextRating,
    nextCount,
    id,
  ]);
  return getProviderById(id);
}

// ---- Request Operations ----

export function listRequests({ status, limit = 50 } = {}) {
  let rows;
  if (status) {
    rows = queryAll(
      'SELECT * FROM requests WHERE status = ? ORDER BY created_at DESC LIMIT ?',
      [status, limit]
    );
  } else {
    rows = queryAll('SELECT * FROM requests ORDER BY created_at DESC LIMIT ?', [limit]);
  }
  return rows.map((r) => mapRequest(r, true));
}

export function getRequestById(id) {
  const row = queryOne('SELECT * FROM requests WHERE id = ?', [id]);
  return mapRequest(row, true);
}

export function createRequestRecord(req) {
  runSql(
    `INSERT INTO requests (
      id, code, user_id, customer_name, customer_phone, service_type, vehicle_type,
      vehicle_label, fuel_type, fuel_liters, issue_type, issue_notes,
      landmark, customer_lat, customer_lng, status, assigned_provider_id,
      provider_lat, provider_lng, otp_code, estimated_subtotal, estimated_fee,
      platform_fee, discount_amount, promo_code, estimated_total,
      payment_status, distance_km, eta_minutes,
      candidate_ids_json, rejected_ids_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      req.id,
      req.code,
      req.userId || null,
      req.customerName,
      req.customerPhone,
      req.serviceType,
      req.vehicleType,
      req.vehicleLabel,
      req.fuelType,
      req.fuelLiters,
      req.issueType,
      req.issueNotes,
      req.landmark,
      req.customerLat,
      req.customerLng,
      req.status,
      null,
      null,
      null,
      req.otpCode,
      req.estimatedSubtotal,
      req.estimatedFee,
      req.platformFee,
      req.discountAmount || 0,
      req.promoCode || null,
      req.estimatedTotal,
      'pending',
      req.distanceKm,
      req.etaMinutes,
      JSON.stringify(req.candidateIds),
      JSON.stringify([]),
      req.createdAt,
      req.createdAt,
    ],
    false
  );

  addRequestEvent(
    req.id,
    'created',
    'customer',
    null,
    `Request ${req.code} broadcast to ${req.candidateIds.length} nearby ${
      req.serviceType === 'fuel' ? 'petrol stations' : 'mechanics'
    }.`
  );
  return getRequestById(req.id);
}

export function addRequestEvent(requestId, eventType, actorRole, actorId, message) {
  runSql(
    `INSERT INTO request_events (request_id, event_type, actor_role, actor_id, message, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [requestId, eventType, actorRole, actorId, message, new Date().toISOString()]
  );
}

export function atomicAcceptRequest(requestId, provider, distanceKm, etaMinutes) {
  const now = new Date().toISOString();
  const modified = runSql(
    `UPDATE requests
     SET status = 'accepted',
         assigned_provider_id = ?,
         provider_lat = ?,
         provider_lng = ?,
         distance_km = ?,
         eta_minutes = ?,
         accepted_at = ?,
         updated_at = ?
     WHERE id = ? AND status = 'searching'`,
    [provider.id, provider.lat, provider.lng, distanceKm, etaMinutes, now, now, requestId],
    false
  );

  if (modified === 0) {
    return null;
  }

  addRequestEvent(
    requestId,
    'accepted',
    'provider',
    provider.id,
    `${provider.name} accepted the request (${distanceKm.toFixed(1)} km away · ~${etaMinutes} min ETA).`
  );
  return getRequestById(requestId);
}

export function rejectRequestByProvider(requestId, provider) {
  const row = queryOne('SELECT rejected_ids_json, status FROM requests WHERE id = ?', [requestId]);
  if (!row || row.status !== 'searching') return null;
  const rejected = JSON.parse(row.rejected_ids_json || '[]');
  if (!rejected.includes(provider.id)) {
    rejected.push(provider.id);
  }
  const now = new Date().toISOString();
  runSql(
    'UPDATE requests SET rejected_ids_json = ?, updated_at = ? WHERE id = ?',
    [JSON.stringify(rejected), now, requestId],
    false
  );
  addRequestEvent(requestId, 'rejected', 'provider', provider.id, `${provider.shortName} declined the request.`);
  return getRequestById(requestId);
}

export function updateRequestStatus(requestId, nextStatus, actorRole, actorId, message, extra = {}) {
  const now = new Date().toISOString();
  const fields = ['status = ?', 'updated_at = ?'];
  const params = [nextStatus, now];

  const tsColumn = {
    en_route: 'en_route_at',
    arrived: 'arrived_at',
    in_service: 'started_at',
    completed: 'completed_at',
    cancelled: 'cancelled_at',
  }[nextStatus];

  if (tsColumn) {
    fields.push(`${tsColumn} = ?`);
    params.push(now);
  }
  if (extra.providerLat != null && extra.providerLng != null) {
    fields.push('provider_lat = ?', 'provider_lng = ?');
    params.push(extra.providerLat, extra.providerLng);
  }
  if (extra.distanceKm != null) {
    fields.push('distance_km = ?');
    params.push(extra.distanceKm);
  }
  if (extra.etaMinutes != null) {
    fields.push('eta_minutes = ?');
    params.push(extra.etaMinutes);
  }
  if (extra.cancelReason !== undefined) {
    fields.push('cancel_reason = ?');
    params.push(extra.cancelReason);
  }
  if (extra.cancelledBy !== undefined) {
    fields.push('cancelled_by = ?');
    params.push(extra.cancelledBy);
  }

  params.push(requestId);
  runSql(`UPDATE requests SET ${fields.join(', ')} WHERE id = ?`, params, false);
  if (message) {
    addRequestEvent(requestId, nextStatus, actorRole, actorId, message);
  } else {
    persist();
  }
  return getRequestById(requestId);
}

export function updateRequestTrackingPosition(requestId, lat, lng, distanceKm, etaMinutes) {
  runSql(
    `UPDATE requests
     SET provider_lat = ?, provider_lng = ?, distance_km = ?, eta_minutes = ?, updated_at = ?
     WHERE id = ?`,
    [lat, lng, distanceKm, etaMinutes, new Date().toISOString(), requestId],
    false
  );
}

export function saveRequestReview(requestId, rating, comment) {
  const now = new Date().toISOString();
  runSql(
    'UPDATE requests SET rating = ?, review_comment = ?, updated_at = ? WHERE id = ?',
    [rating, comment || '', now, requestId],
    false
  );
  addRequestEvent(requestId, 'reviewed', 'customer', null, `Customer rated the service ${rating}/5.`);
  return getRequestById(requestId);
}

export function saveRequestPayment(requestId, { method, status, ref, promoCode, discountAmount, finalTotal, message }) {
  const now = new Date().toISOString();
  runSql(
    `UPDATE requests
     SET payment_status = ?,
         payment_method = ?,
         payment_ref = ?,
         paid_at = ?,
         promo_code = ?,
         discount_amount = ?,
         estimated_total = ?,
         updated_at = ?
     WHERE id = ?`,
    [
      status,
      method,
      ref,
      status === 'paid' ? now : null,
      promoCode || null,
      discountAmount || 0,
      finalTotal,
      now,
      requestId,
    ],
    false
  );
  addRequestEvent(requestId, 'payment', 'customer', null, message);
  return getRequestById(requestId);
}

// ---- Auth, Users & Saved Vehicles ----

export function mapUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    email: row.email || null,
    createdAt: row.created_at,
  };
}

export function mapVehicle(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    vehicleType: row.vehicle_type,
    label: row.label,
    regNumber: row.reg_number,
    fuelType: row.fuel_type,
    isDefault: Boolean(row.is_default),
    createdAt: row.created_at,
  };
}

export function storeOtp(phone, code, ttlMs = 5 * 60_000) {
  runSql(
    'INSERT OR REPLACE INTO otp_codes (phone, code, expires_at) VALUES (?, ?, ?)',
    [phone, code, Date.now() + ttlMs]
  );
}

export function verifyStoredOtp(phone, code) {
  const row = queryOne('SELECT code, expires_at FROM otp_codes WHERE phone = ?', [phone]);
  if (!row) return false;
  if (Date.now() > Number(row.expires_at)) {
    runSql('DELETE FROM otp_codes WHERE phone = ?', [phone]);
    return false;
  }
  if (String(row.code) !== String(code).trim()) return false;
  runSql('DELETE FROM otp_codes WHERE phone = ?', [phone]);
  return true;
}

export function findOrCreateUserByPhone({ phone, name, email, id }) {
  const existing = queryOne('SELECT * FROM users WHERE phone = ?', [phone]);
  if (existing) {
    if (name && name.trim() && existing.name !== name.trim()) {
      runSql('UPDATE users SET name = ? WHERE id = ?', [name.trim(), existing.id]);
      return mapUser(queryOne('SELECT * FROM users WHERE id = ?', [existing.id]));
    }
    return mapUser(existing);
  }
  const now = new Date().toISOString();
  runSql(
    'INSERT INTO users (id, name, phone, email, created_at) VALUES (?, ?, ?, ?, ?)',
    [id, (name || 'RoadResQ Rider').trim(), phone, email || null, now]
  );
  return mapUser(queryOne('SELECT * FROM users WHERE id = ?', [id]));
}

export function createSession(token, userId, role = 'customer', providerId = null) {
  runSql(
    'INSERT INTO sessions (token, user_id, role, provider_id, created_at) VALUES (?, ?, ?, ?, ?)',
    [token, userId || '', role, providerId || null, new Date().toISOString()]
  );
}

export function getSessionByToken(token) {
  if (!token) return null;
  const row = queryOne('SELECT token, user_id, role, provider_id FROM sessions WHERE token = ?', [
    token,
  ]);
  if (!row) return null;
  return {
    token: row.token,
    role: row.role || 'customer',
    userId: row.user_id || null,
    providerId: row.provider_id || null,
  };
}

export function getUserBySessionToken(token) {
  if (!token) return null;
  const row = queryOne(
    `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND (s.role = 'customer' OR s.role IS NULL)`,
    [token]
  );
  return mapUser(row);
}

export function getProviderBySessionToken(token) {
  if (!token) return null;
  const row = queryOne(
    `SELECT p.* FROM sessions s JOIN providers p ON p.id = s.provider_id WHERE s.token = ? AND s.role = 'provider'`,
    [token]
  );
  return mapProvider(row);
}

export function deleteSession(token) {
  if (!token) return;
  runSql('DELETE FROM sessions WHERE token = ?', [token]);
}

export function listVehiclesForUser(userId) {
  return queryAll(
    'SELECT * FROM vehicles WHERE user_id = ? ORDER BY is_default DESC, created_at DESC',
    [userId]
  ).map(mapVehicle);
}

export function addVehicleForUser({ id, userId, vehicleType, label, regNumber, fuelType, isDefault }) {
  if (isDefault) {
    runSql('UPDATE vehicles SET is_default = 0 WHERE user_id = ?', [userId], false);
  }
  const existingCount = queryOne('SELECT COUNT(*) as cnt FROM vehicles WHERE user_id = ?', [userId]);
  const makeDefault = isDefault || !existingCount || Number(existingCount.cnt) === 0 ? 1 : 0;
  runSql(
    `INSERT INTO vehicles (id, user_id, vehicle_type, label, reg_number, fuel_type, is_default, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, userId, vehicleType, label, regNumber, fuelType, makeDefault, new Date().toISOString()]
  );
  return listVehiclesForUser(userId);
}

export function deleteVehicleForUser(userId, vehicleId) {
  runSql('DELETE FROM vehicles WHERE id = ? AND user_id = ?', [vehicleId, userId], false);
  const remaining = listVehiclesForUser(userId);
  if (remaining.length > 0 && !remaining.some((v) => v.isDefault)) {
    runSql('UPDATE vehicles SET is_default = 1 WHERE id = ?', [remaining[0].id], false);
  }
  persist();
  return listVehiclesForUser(userId);
}

export function setDefaultVehicleForUser(userId, vehicleId) {
  const owns = queryOne('SELECT id FROM vehicles WHERE id = ? AND user_id = ?', [vehicleId, userId]);
  if (!owns) return null;
  runSql('UPDATE vehicles SET is_default = 0 WHERE user_id = ?', [userId], false);
  runSql('UPDATE vehicles SET is_default = 1 WHERE id = ?', [vehicleId], true);
  return listVehiclesForUser(userId);
}
