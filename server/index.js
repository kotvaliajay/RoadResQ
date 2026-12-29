import http from 'http';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import { Server as SocketIOServer } from 'socket.io';
import {
  initDatabase,
  resetDatabase,
  listProviders,
  getProviderById,
  getProviderByPhone,
  createProviderRecord,
  setProviderAvailability,
  updateProviderLocation,
  recordProviderCompletion,
  addProviderReview,
  listRequests,
  getRequestById,
  createRequestRecord,
  atomicAcceptRequest,
  rejectRequestByProvider,
  updateRequestStatus,
  updateRequestTrackingPosition,
  saveRequestReview,
  saveRequestPayment,
  upsertOsmProviders,
  storeOtp,
  verifyStoredOtp,
  findOrCreateUserByPhone,
  createSession,
  getSessionByToken,
  getUserBySessionToken,
  getProviderBySessionToken,
  deleteSession,
  listVehiclesForUser,
  addVehicleForUser,
  deleteVehicleForUser,
  setDefaultVehicleForUser,
} from './db.js';
import {
  haversineKm,
  estimateEtaMinutes,
  calculatePricing,
  matchProviders,
  REPAIR_ISSUES,
  PROMO_CODES,
  evaluatePromo,
} from './dispatch.js';
import { discoverNearbyOsmProviders, reverseGeocode } from './overpass.js';
import { PRESET_LOCATIONS, DEFAULT_CENTER } from './seed.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.join(__dirname, '..', 'dist');
const PORT = Number(process.env.PORT) || 3001;

await initDatabase();

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new SocketIOServer(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PATCH'],
  },
});

// Active GPS glide timers keyed by requestId
const activeSimulations = new Map();

function stopSimulation(requestId) {
  const timer = activeSimulations.get(requestId);
  if (timer) {
    clearInterval(timer);
    activeSimulations.delete(requestId);
  }
}

function stopAllSimulations() {
  for (const timer of activeSimulations.values()) {
    clearInterval(timer);
  }
  activeSimulations.clear();
}

function startRouteSimulation(requestId) {
  stopSimulation(requestId);

  const req = getRequestById(requestId);
  if (!req || !req.assignedProviderId || req.status !== 'en_route') return;

  const startLat = req.providerLat ?? req.assignedProvider?.lat ?? DEFAULT_CENTER.lat;
  const startLng = req.providerLng ?? req.assignedProvider?.lng ?? DEFAULT_CENTER.lng;
  const targetLat = req.customerLat;
  const targetLng = req.customerLng;

  const totalSteps = 14;
  let step = 0;

  // Create a gentle realistic urban curve instead of a flat straight line
  const midLat = (startLat + targetLat) / 2 + (targetLng - startLng) * 0.14;
  const midLng = (startLng + targetLng) / 2 - (targetLat - startLat) * 0.14;

  const timer = setInterval(() => {
    const current = getRequestById(requestId);
    if (!current || current.status !== 'en_route') {
      stopSimulation(requestId);
      return;
    }

    step += 1;
    const t = Math.min(1, step / totalSteps);
    // Quadratic Bezier interpolation
    const lat = (1 - t) ** 2 * startLat + 2 * (1 - t) * t * midLat + t ** 2 * targetLat;
    const lng = (1 - t) ** 2 * startLng + 2 * (1 - t) * t * midLng + t ** 2 * targetLng;

    const remainingKm = haversineKm(lat, lng, targetLat, targetLng);
    const speed = current.assignedProvider?.avgSpeedKmph ?? 26;
    const etaMinutes = remainingKm < 0.08 ? 0 : Math.max(1, estimateEtaMinutes(remainingKm, speed));

    updateProviderLocation(current.assignedProviderId, lat, lng, false);
    updateRequestTrackingPosition(requestId, lat, lng, remainingKm, etaMinutes);

    io.emit('provider:location', {
      requestId,
      providerId: current.assignedProviderId,
      lat,
      lng,
      distanceKm: remainingKm,
      etaMinutes,
      progress: t,
    });

    if (step >= totalSteps) {
      stopSimulation(requestId);
      // Persist final coordinates and auto-transition to arrived
      updateProviderLocation(current.assignedProviderId, targetLat, targetLng, true);
      const arrivedReq = updateRequestStatus(
        requestId,
        'arrived',
        'system',
        current.assignedProviderId,
        `${current.assignedProvider?.shortName || 'Provider'} has arrived at your location.`,
        {
          providerLat: targetLat,
          providerLng: targetLng,
          distanceKm: 0,
          etaMinutes: 0,
        }
      );
      io.emit('request:updated', arrivedReq);
      io.emit('providers:updated', listProviders());
    }
  }, 1000);

  activeSimulations.set(requestId, timer);
}

// ---- Socket.IO Events ----
io.on('connection', (socket) => {
  socket.emit('connected', { status: 'live', serverTime: new Date().toISOString() });

  socket.on('join:provider', (providerId) => {
    for (const room of socket.rooms) {
      if (room.startsWith('provider:')) socket.leave(room);
    }
    if (providerId) {
      socket.join(`provider:${providerId}`);
    }
  });
});

// ---- REST API ----

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    service: 'RoadResQ API',
    timestamp: new Date().toISOString(),
  });
});

function extractSessionToken(req) {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  return String(req.headers['x-session-token'] || '').trim() || null;
}

function getAuthUser(req) {
  const token = extractSessionToken(req);
  if (!token) return null;
  return getUserBySessionToken(token);
}

function getAuthProvider(req) {
  const token = extractSessionToken(req);
  if (!token) return null;
  return getProviderBySessionToken(token);
}

function getAuthSession(req) {
  const token = extractSessionToken(req);
  if (!token) return null;
  return getSessionByToken(token);
}

function normalizePhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 10) return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  }
  return String(raw || '').trim();
}

app.get('/api/meta', (req, res) => {
  res.json({
    defaultCenter: DEFAULT_CENTER,
    presets: PRESET_LOCATIONS,
    repairIssues: REPAIR_ISSUES,
    promoCodes: Object.values(PROMO_CODES).map(({ code, description, minTotal }) => ({
      code,
      description,
      minTotal,
    })),
  });
});

// ---- Auth (Mock OTP) & Saved Vehicles ----

app.post('/api/auth/send-otp', (req, res) => {
  const phone = normalizePhone(req.body?.phone);
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 10) {
    return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
  }
  const code = String(Math.floor(1000 + Math.random() * 9000));
  storeOtp(phone, code);
  return res.json({
    ok: true,
    phone,
    maskedPhone: phone.replace(/(\+\d+\s\d{2})\d{3}(\s\d{2})\d{3}/, '$1•••$2•••'),
    demoOtp: code,
    expiresInSec: 300,
  });
});

app.post('/api/auth/verify-otp', (req, res) => {
  const phone = normalizePhone(req.body?.phone);
  const otp = String(req.body?.otp || '').trim();
  const name = String(req.body?.name || '').trim();
  const email = String(req.body?.email || '').trim();

  if (!verifyStoredOtp(phone, otp)) {
    return res.status(400).json({ error: 'Invalid or expired OTP code. Request a new code and try again.' });
  }

  const user = findOrCreateUserByPhone({
    id: `user-${crypto.randomUUID().slice(0, 8)}`,
    phone,
    name: name || (phone === '+91 98451 60234' ? 'Rohan Verma' : 'RoadResQ Rider'),
    email: email || null,
  });
  const token = crypto.randomBytes(24).toString('hex');
  createSession(token, user.id);
  const vehicles = listVehiclesForUser(user.id);
  return res.json({ ok: true, token, user, vehicles });
});

app.get('/api/auth/me', (req, res) => {
  const user = getAuthUser(req);
  if (!user) return res.status(401).json({ error: 'Not signed in' });
  const vehicles = listVehiclesForUser(user.id);
  return res.json({ user, vehicles });
});

app.post('/api/auth/logout', (req, res) => {
  const token = extractSessionToken(req);
  deleteSession(token);
  return res.json({ ok: true });
});

// ---- Separate Provider Partner Auth & Registration ----

app.get('/api/providers/public-directory', (req, res) => {
  const list = listProviders()
    .filter((p) => p.source !== 'osm')
    .map((p) => ({
      id: p.id,
      name: p.name,
      shortName: p.shortName,
      category: p.category,
      brand: p.brand,
      phone: p.phone,
      isOnline: p.isOnline,
      vehicleTypes: p.vehicleTypes,
      landmark: p.landmark,
      avatarColor: p.avatarColor,
    }));
  return res.json(list);
});

app.post('/api/provider/auth/send-otp', (req, res) => {
  const phone = normalizePhone(req.body?.phone);
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 10) {
    return res.status(400).json({ error: 'Please enter a valid 10-digit partner mobile number.' });
  }
  const provider = getProviderByPhone(phone);
  if (!provider) {
    return res.status(404).json({
      error: 'No partner account found for this phone number. Use "Register Partner" to onboard your station or workshop.',
    });
  }
  const code = String(Math.floor(1000 + Math.random() * 9000));
  storeOtp(`provider:${phone}`, code);
  return res.json({
    ok: true,
    phone,
    providerId: provider.id,
    providerName: provider.name,
    category: provider.category,
    demoOtp: code,
    expiresInSec: 300,
  });
});

app.post('/api/provider/auth/verify-otp', (req, res) => {
  const phone = normalizePhone(req.body?.phone);
  const otp = String(req.body?.otp || '').trim();
  const provider = getProviderByPhone(phone);
  if (!provider) {
    return res.status(404).json({ error: 'Partner account not found for this phone number.' });
  }
  if (!verifyStoredOtp(`provider:${phone}`, otp)) {
    return res.status(400).json({ error: 'Invalid or expired partner OTP code.' });
  }
  const token = crypto.randomBytes(24).toString('hex');
  createSession(token, '', 'provider', provider.id);
  return res.json({ ok: true, token, provider });
});

app.post('/api/provider/auth/register', (req, res) => {
  const {
    name,
    category,
    brand,
    phone,
    address = 'Bengaluru',
    landmark = 'Partner Hub',
    vehicleTypes = ['two_wheeler', 'four_wheeler'],
    fuelTypes = ['petrol', 'diesel'],
    specialties = ['tyre_puncture', 'battery', 'engine'],
    lat = DEFAULT_CENTER.lat,
    lng = DEFAULT_CENTER.lng,
    calloutFee,
    is24x7 = true,
  } = req.body || {};

  if (!String(name || '').trim()) {
    return res.status(400).json({ error: 'Station or workshop name is required.' });
  }
  if (!['fuel', 'repair'].includes(category)) {
    return res.status(400).json({ error: 'Category must be "fuel" or "repair".' });
  }
  const normalizedPhone = normalizePhone(phone);
  if (normalizedPhone.replace(/\D/g, '').length < 10) {
    return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
  }
  if (getProviderByPhone(normalizedPhone)) {
    return res.status(409).json({
      error: 'A partner account already exists with this phone number. Switch to Partner Sign In.',
    });
  }
  const cleanVehicles = Array.isArray(vehicleTypes)
    ? vehicleTypes.filter((v) => ['two_wheeler', 'four_wheeler'].includes(v))
    : ['two_wheeler', 'four_wheeler'];
  if (cleanVehicles.length === 0) {
    return res.status(400).json({ error: 'Select at least one supported vehicle type.' });
  }

  const trimmedName = String(name).trim();
  const id = `partner-${category}-${crypto.randomUUID().slice(0, 8)}`;
  const provider = createProviderRecord({
    id,
    name: trimmedName,
    shortName: trimmedName.length > 20 ? `${trimmedName.slice(0, 18).trim()}…` : trimmedName,
    category,
    brand: String(brand || (category === 'fuel' ? 'Independent Fuel' : 'Multi-Brand Garage')).trim(),
    phone: normalizedPhone,
    address: String(address).trim() || 'Bengaluru',
    landmark: String(landmark).trim() || 'Partner Hub',
    vehicleTypes: cleanVehicles,
    fuelTypes: category === 'fuel' ? (fuelTypes.length ? fuelTypes : ['petrol']) : [],
    specialties:
      category === 'repair'
        ? specialties.length
          ? specialties
          : ['tyre_puncture', 'battery', 'engine']
        : ['Petrol Delivery', 'Quick Dispatch'],
    lat: Number(lat) || DEFAULT_CENTER.lat,
    lng: Number(lng) || DEFAULT_CENTER.lng,
    calloutFee: Number(calloutFee) || (category === 'fuel' ? 99 : 219),
    is24x7: Boolean(is24x7),
    avatarColor: category === 'fuel' ? '#EA580C' : '#2563EB',
    fleetLabel: category === 'fuel' ? 'Partner Fuel Unit · Active' : 'Mobile Repair Unit · Active',
  });

  const token = crypto.randomBytes(24).toString('hex');
  createSession(token, '', 'provider', provider.id);
  io.emit('providers:updated', listProviders());
  return res.status(201).json({ ok: true, token, provider });
});

app.get('/api/provider/auth/me', (req, res) => {
  const provider = getAuthProvider(req);
  if (!provider) return res.status(401).json({ error: 'Partner sign-in required' });
  return res.json({ provider });
});

app.post('/api/provider/auth/logout', (req, res) => {
  const token = extractSessionToken(req);
  deleteSession(token);
  return res.json({ ok: true });
});

app.get('/api/vehicles', (req, res) => {
  const user = getAuthUser(req);
  if (!user) return res.status(401).json({ error: 'Sign in required' });
  return res.json(listVehiclesForUser(user.id));
});

app.post('/api/vehicles', (req, res) => {
  const user = getAuthUser(req);
  if (!user) return res.status(401).json({ error: 'Sign in required' });
  const { vehicleType, label, regNumber, fuelType = 'petrol', isDefault = false } = req.body || {};
  if (!['two_wheeler', 'four_wheeler'].includes(vehicleType)) {
    return res.status(400).json({ error: 'vehicleType must be two_wheeler or four_wheeler' });
  }
  if (!String(label || '').trim() || !String(regNumber || '').trim()) {
    return res.status(400).json({ error: 'Vehicle model name and registration number are required.' });
  }
  const safeFuel = vehicleType === 'two_wheeler' ? 'petrol' : fuelType === 'diesel' ? 'diesel' : 'petrol';
  const vehicles = addVehicleForUser({
    id: `veh-${crypto.randomUUID().slice(0, 8)}`,
    userId: user.id,
    vehicleType,
    label: String(label).trim(),
    regNumber: String(regNumber).trim().toUpperCase(),
    fuelType: safeFuel,
    isDefault: Boolean(isDefault),
  });
  return res.status(201).json(vehicles);
});

app.patch('/api/vehicles/:id/default', (req, res) => {
  const user = getAuthUser(req);
  if (!user) return res.status(401).json({ error: 'Sign in required' });
  const updated = setDefaultVehicleForUser(user.id, req.params.id);
  if (!updated) return res.status(404).json({ error: 'Vehicle not found' });
  return res.json(updated);
});

app.delete('/api/vehicles/:id', (req, res) => {
  const user = getAuthUser(req);
  if (!user) return res.status(401).json({ error: 'Sign in required' });
  const updated = deleteVehicleForUser(user.id, req.params.id);
  return res.json(updated);
});

// ---- Promo Validation ----

app.post('/api/promo/validate', (req, res) => {
  const { code, grossTotal } = req.body || {};
  const result = evaluatePromo(code, Number(grossTotal) || 0);
  if (!result.valid) {
    return res.status(400).json(result);
  }
  return res.json(result);
});

// ---- Live OpenStreetMap Overpass Discovery ----

app.post('/api/providers/discover-nearby', async (req, res) => {
  const lat = Number(req.body?.lat);
  const lng = Number(req.body?.lng);
  const radiusMeters = Number(req.body?.radiusMeters) || 5000;

  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return res.status(400).json({ error: 'Valid latitude and longitude are required.' });
  }

  const [address, osmResult] = await Promise.all([
    reverseGeocode(lat, lng),
    discoverNearbyOsmProviders(lat, lng, radiusMeters).catch((err) => ({ error: err.message })),
  ]);

  if (osmResult.error) {
    return res.json({
      ok: false,
      fallback: true,
      address: address || `GPS Pin (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
      discoveredCount: 0,
      fuelCount: 0,
      repairCount: 0,
      error: `Live Overpass lookup unavailable (${osmResult.error}). Showing seeded network instead.`,
      providers: listProviders(),
    });
  }

  if (osmResult.providers.length > 0) {
    const updatedList = upsertOsmProviders(osmResult.providers);
    io.emit('providers:updated', updatedList);
    return res.json({
      ok: true,
      fallback: false,
      address: address || `GPS Pin (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
      discoveredCount: osmResult.providers.length,
      fuelCount: osmResult.fuelCount,
      repairCount: osmResult.repairCount,
      providers: updatedList,
    });
  }

  return res.json({
    ok: true,
    fallback: true,
    address: address || `GPS Pin (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
    discoveredCount: 0,
    fuelCount: 0,
    repairCount: 0,
    providers: listProviders(),
  });
});

app.get('/api/providers', (req, res) => {
  const { serviceType, vehicleType, fuelType, issueType, fuelLiters, lat, lng, onlineOnly } =
    req.query;
  const all = listProviders();

  if (lat != null && lng != null && serviceType) {
    const matched = matchProviders(all, {
      serviceType,
      vehicleType: vehicleType || 'two_wheeler',
      fuelType: fuelType || null,
      issueType: issueType || null,
      fuelLiters: fuelLiters ? Number(fuelLiters) : 2,
      lat: Number(lat),
      lng: Number(lng),
      onlineOnly: onlineOnly === 'true',
    });
    return res.json(matched);
  }

  return res.json(all);
});

app.patch('/api/providers/:id/availability', (req, res) => {
  const { id } = req.params;
  const session = getAuthSession(req);
  if (session && session.role === 'provider' && session.providerId !== id) {
    return res.status(403).json({ error: 'You can only update your own availability status.' });
  }
  const { isOnline } = req.body;
  const provider = getProviderById(id);
  if (!provider) return res.status(404).json({ error: 'Provider not found' });

  const updated = setProviderAvailability(id, Boolean(isOnline));
  io.emit('provider:availability', updated);
  io.emit('providers:updated', listProviders());
  return res.json(updated);
});

app.get('/api/requests', (req, res) => {
  const { status, limit } = req.query;
  const items = listRequests({
    status: status || undefined,
    limit: limit ? Number(limit) : 50,
  });
  return res.json(items);
});

app.get('/api/requests/:id', (req, res) => {
  const item = getRequestById(req.params.id);
  if (!item) return res.status(404).json({ error: 'Request not found' });
  return res.json(item);
});

app.post('/api/requests', (req, res) => {
  const authUser = getAuthUser(req);
  const {
    customerName = authUser?.name || 'RoadResQ Rider',
    customerPhone = authUser?.phone || '+91 98451 60234',
    serviceType,
    vehicleType,
    vehicleLabel = '',
    fuelType = null,
    fuelLiters = null,
    issueType = null,
    issueNotes = '',
    landmark = 'Selected Breakdown Location',
    customerLat,
    customerLng,
    promoCode = null,
  } = req.body || {};

  if (!['fuel', 'repair'].includes(serviceType)) {
    return res.status(400).json({ error: 'serviceType must be "fuel" or "repair"' });
  }
  if (!['two_wheeler', 'four_wheeler'].includes(vehicleType)) {
    return res.status(400).json({ error: 'vehicleType must be "two_wheeler" or "four_wheeler"' });
  }
  if (serviceType === 'fuel' && !['petrol', 'diesel'].includes(fuelType)) {
    return res.status(400).json({ error: 'fuelType must be "petrol" or "diesel" for fuel requests' });
  }
  if (typeof customerLat !== 'number' || typeof customerLng !== 'number') {
    return res.status(400).json({ error: 'Valid customerLat and customerLng are required' });
  }

  const allProviders = listProviders();
  const matched = matchProviders(allProviders, {
    serviceType,
    vehicleType,
    fuelType,
    issueType,
    fuelLiters,
    lat: customerLat,
    lng: customerLng,
    onlineOnly: true,
  });
  const eligible = matched.filter((p) => p.eligible);

  if (eligible.length === 0) {
    return res.status(409).json({
      error: `No online ${serviceType === 'fuel' ? 'petrol stations' : 'mechanics'} currently match this vehicle/service. Bring a provider online in Provider View and try again.`,
    });
  }

  const nearest = eligible[0];
  const pricing = calculatePricing({
    serviceType,
    vehicleType,
    fuelType,
    fuelLiters,
    issueType,
    provider: nearest,
  });

  const promoEval = evaluatePromo(promoCode, pricing.total);
  const appliedPromo = promoEval.valid && promoEval.code ? promoEval.code : null;
  const discountAmount = promoEval.valid ? promoEval.discount : 0;
  const finalTotal = Math.max(0, pricing.total - discountAmount);

  const code = `RQ-${Math.floor(1000 + Math.random() * 9000)}`;
  const otpCode = String(Math.floor(1000 + Math.random() * 9000));
  const id = `req-${crypto.randomUUID().slice(0, 8)}`;

  const created = createRequestRecord({
    id,
    code,
    userId: authUser?.id || null,
    customerName: String(customerName).trim() || 'RoadResQ Rider',
    customerPhone: String(customerPhone).trim() || '+91 98451 60234',
    serviceType,
    vehicleType,
    vehicleLabel:
      String(vehicleLabel).trim() ||
      (vehicleType === 'two_wheeler' ? 'Two-Wheeler' : 'Four-Wheeler'),
    fuelType: serviceType === 'fuel' ? fuelType : null,
    fuelLiters: serviceType === 'fuel' ? Math.max(1, Math.min(20, Number(fuelLiters) || 2)) : null,
    issueType: serviceType === 'repair' ? issueType || 'tyre_puncture' : null,
    issueNotes: String(issueNotes || '').trim(),
    landmark: String(landmark).trim() || 'Selected Breakdown Location',
    customerLat,
    customerLng,
    status: 'searching',
    otpCode,
    estimatedSubtotal: pricing.subtotal,
    estimatedFee: pricing.serviceFee,
    platformFee: pricing.platformFee,
    discountAmount,
    promoCode: appliedPromo,
    estimatedTotal: finalTotal,
    distanceKm: nearest.distanceKm,
    etaMinutes: nearest.etaMinutes,
    candidateIds: eligible.map((p) => p.id),
    createdAt: new Date().toISOString(),
  });

  io.emit('request:new', created);
  return res.status(201).json(created);
});

app.post('/api/requests/:id/accept', (req, res) => {
  const { providerId } = req.body || {};
  const session = getAuthSession(req);
  if (session && session.role === 'provider' && providerId !== session.providerId) {
    return res.status(403).json({ error: 'You can only accept requests for your own partner account.' });
  }
  const existing = getRequestById(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Request not found' });

  const provider = getProviderById(providerId);
  if (!provider) return res.status(404).json({ error: 'Provider not found' });
  if (!provider.isOnline) {
    return res.status(409).json({ error: 'Go online before accepting incoming requests.' });
  }
  if (existing.status !== 'searching') {
    return res.status(409).json({
      error:
        existing.status === 'cancelled'
          ? 'This request was cancelled by the customer.'
          : 'Too late — another provider already accepted this request.',
    });
  }

  const distanceKm = haversineKm(provider.lat, provider.lng, existing.customerLat, existing.customerLng);
  const etaMinutes = estimateEtaMinutes(distanceKm, provider.avgSpeedKmph);

  const accepted = atomicAcceptRequest(existing.id, provider, distanceKm, etaMinutes);
  if (!accepted) {
    return res.status(409).json({ error: 'Another provider accepted this request first.' });
  }

  // Recompute exact price using the accepting provider's rate card
  io.emit('request:accepted', accepted);
  io.emit('request:updated', accepted);
  return res.json(accepted);
});

app.post('/api/requests/:id/simulate-accept', (req, res) => {
  const existing = getRequestById(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Request not found' });
  if (existing.status !== 'searching') {
    return res.status(409).json({ error: 'Request is no longer waiting for a provider.' });
  }

  const allProviders = listProviders();
  const candidates = existing.candidateIds
    .filter((id) => !existing.rejectedIds.includes(id))
    .map((id) => allProviders.find((p) => p.id === id))
    .filter((p) => p && p.isOnline);

  if (candidates.length === 0) {
    return res.status(409).json({ error: 'No online candidate providers remaining.' });
  }

  candidates.sort(
    (a, b) =>
      haversineKm(a.lat, a.lng, existing.customerLat, existing.customerLng) -
      haversineKm(b.lat, b.lng, existing.customerLat, existing.customerLng)
  );
  const chosen = candidates[0];
  const distanceKm = haversineKm(chosen.lat, chosen.lng, existing.customerLat, existing.customerLng);
  const etaMinutes = estimateEtaMinutes(distanceKm, chosen.avgSpeedKmph);

  const accepted = atomicAcceptRequest(existing.id, chosen, distanceKm, etaMinutes);
  if (!accepted) {
    return res.status(409).json({ error: 'Could not accept request.' });
  }

  io.emit('request:accepted', accepted);
  io.emit('request:updated', accepted);
  return res.json(accepted);
});

app.post('/api/requests/:id/reject', (req, res) => {
  const { providerId } = req.body || {};
  const session = getAuthSession(req);
  if (session && session.role === 'provider' && providerId !== session.providerId) {
    return res.status(403).json({ error: 'You can only decline requests for your own partner account.' });
  }
  const existing = getRequestById(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Request not found' });
  const provider = getProviderById(providerId);
  if (!provider) return res.status(404).json({ error: 'Provider not found' });

  const updated = rejectRequestByProvider(existing.id, provider);
  if (!updated) {
    return res.status(409).json({ error: 'Request is no longer open for decline.' });
  }

  io.emit('request:updated', updated);
  return res.json(updated);
});

const ALLOWED_TRANSITIONS = {
  accepted: ['en_route'],
  en_route: ['arrived'],
  arrived: ['in_service'],
  in_service: ['completed'],
};

app.post('/api/requests/:id/status', (req, res) => {
  const { status, providerId, otp } = req.body || {};
  const existing = getRequestById(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Request not found' });

  const allowed = ALLOWED_TRANSITIONS[existing.status] || [];
  if (!allowed.includes(status)) {
    return res
      .status(400)
      .json({ error: `Cannot transition from "${existing.status}" to "${status}".` });
  }

  if (providerId && existing.assignedProviderId && providerId !== existing.assignedProviderId) {
    return res.status(403).json({ error: 'Only the assigned provider can update this request.' });
  }
  const session = getAuthSession(req);
  if (session && session.role === 'provider' && existing.assignedProviderId !== session.providerId) {
    return res.status(403).json({ error: 'Only the assigned partner can update this request.' });
  }

  if (status === 'in_service' && otp && String(otp).trim() !== existing.otpCode) {
    return res.status(400).json({ error: 'Invalid 4-digit customer OTP code.' });
  }

  let message = '';
  const extra = {};
  const provName = existing.assignedProvider?.shortName || 'Provider';

  if (status === 'en_route') {
    message = `${provName} started heading toward your location — live GPS tracking active.`;
  } else if (status === 'arrived') {
    stopSimulation(existing.id);
    extra.providerLat = existing.customerLat;
    extra.providerLng = existing.customerLng;
    extra.distanceKm = 0;
    extra.etaMinutes = 0;
    if (existing.assignedProviderId) {
      updateProviderLocation(existing.assignedProviderId, existing.customerLat, existing.customerLng);
    }
    message = `${provName} arrived at the breakdown spot. Share OTP ${existing.otpCode} to begin service.`;
  } else if (status === 'in_service') {
    message =
      existing.serviceType === 'fuel'
        ? `OTP verified. Dispensing ${existing.fuelLiters}L ${existing.fuelType} safely.`
        : 'OTP verified. Mechanic has started inspecting & repairing your vehicle.';
  } else if (status === 'completed') {
    message = `Job completed! Collected ₹${existing.estimatedTotal}. Provider returning to standby.`;
    if (existing.assignedProviderId) {
      const prov = getProviderById(existing.assignedProviderId);
      if (prov) {
        updateProviderLocation(prov.id, prov.baseLat, prov.baseLng, false);
        recordProviderCompletion(prov.id, existing.estimatedTotal);
      }
    }
  }

  const updated = updateRequestStatus(
    existing.id,
    status,
    'provider',
    existing.assignedProviderId,
    message,
    extra
  );

  if (status === 'en_route') {
    startRouteSimulation(existing.id);
  }

  io.emit('request:updated', updated);
  if (status === 'arrived' || status === 'completed') {
    io.emit('providers:updated', listProviders());
  }
  return res.json(updated);
});

app.post('/api/requests/:id/cancel', (req, res) => {
  const { reason = 'Cancelled by user', cancelledBy = 'customer' } = req.body || {};
  const existing = getRequestById(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Request not found' });
  if (['completed', 'cancelled'].includes(existing.status)) {
    return res.status(409).json({ error: 'Request is already finalized.' });
  }

  stopSimulation(existing.id);
  if (existing.assignedProviderId) {
    const prov = getProviderById(existing.assignedProviderId);
    if (prov) {
      updateProviderLocation(prov.id, prov.baseLat, prov.baseLng, true);
    }
  }

  const updated = updateRequestStatus(
    existing.id,
    'cancelled',
    cancelledBy,
    cancelledBy === 'provider' ? existing.assignedProviderId : null,
    `Request cancelled by ${cancelledBy}: ${reason}`,
    { cancelReason: reason, cancelledBy }
  );

  io.emit('request:updated', updated);
  io.emit('providers:updated', listProviders());
  return res.json(updated);
});

app.post('/api/requests/:id/pay', (req, res) => {
  const { method = 'upi', upiId = '', cardLast4 = '', promoCode } = req.body || {};
  const existing = getRequestById(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Request not found' });
  if (existing.status === 'cancelled') {
    return res.status(409).json({ error: 'Cannot pay for a cancelled request.' });
  }
  if (existing.paymentStatus === 'paid') {
    return res.status(409).json({ error: 'This request has already been paid.' });
  }
  if (!['upi', 'card', 'cash'].includes(method)) {
    return res.status(400).json({ error: 'Invalid payment method. Choose upi, card, or cash.' });
  }
  if (method === 'upi') {
    const cleanUpi = String(upiId || '').trim();
    if (!cleanUpi || !cleanUpi.includes('@')) {
      return res.status(400).json({ error: 'Enter a valid UPI ID (e.g., rohan@okaxis).' });
    }
  }
  if (method === 'card' && String(cardLast4 || '').replace(/\D/g, '').length < 4) {
    return res.status(400).json({ error: 'Enter a valid mock card number.' });
  }

  const grossTotal =
    existing.estimatedSubtotal + existing.estimatedFee + existing.platformFee;
  const codeToUse = promoCode !== undefined ? promoCode : existing.promoCode;
  const promoEval = evaluatePromo(codeToUse, grossTotal);
  if (!promoEval.valid) {
    return res.status(400).json({ error: promoEval.error });
  }
  const discountAmount = promoEval.discount;
  const finalTotal = Math.max(0, grossTotal - discountAmount);

  const rand = Math.floor(1000 + Math.random() * 9000);
  const shortCode = existing.code.replace('-', '');
  const ref =
    method === 'upi'
      ? `UPI-${shortCode}-${rand}`
      : method === 'card'
        ? `CARD-${shortCode}-${String(cardLast4).replace(/\D/g, '').slice(-4)}`
        : `COD-${shortCode}-${rand}`;
  const status = method === 'cash' ? 'cash_on_delivery' : 'paid';
  const message =
    method === 'cash'
      ? `Customer selected Cash on Delivery (₹${finalTotal} to collect on arrival).`
      : method === 'upi'
        ? `Paid ₹${finalTotal} via mock UPI (${String(upiId).trim()}) · Ref ${ref}.`
        : `Paid ₹${finalTotal} via mock Card (•••• ${String(cardLast4).replace(/\D/g, '').slice(-4)}) · Ref ${ref}.`;

  const updated = saveRequestPayment(existing.id, {
    method,
    status,
    ref,
    promoCode: promoEval.code,
    discountAmount,
    finalTotal,
    message,
  });

  io.emit('request:updated', updated);
  return res.json(updated);
});

app.post('/api/requests/:id/review', (req, res) => {
  const { rating, comment = '' } = req.body || {};
  const existing = getRequestById(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Request not found' });
  if (existing.status !== 'completed') {
    return res.status(400).json({ error: 'Only completed requests can be reviewed.' });
  }
  if (existing.rating != null) {
    return res.status(409).json({ error: 'This request has already been reviewed.' });
  }

  const numericRating = Math.max(1, Math.min(5, Math.round(Number(rating) || 5)));
  const updated = saveRequestReview(existing.id, numericRating, String(comment).trim());
  if (existing.assignedProviderId) {
    addProviderReview(existing.assignedProviderId, numericRating);
    io.emit('providers:updated', listProviders());
  }
  io.emit('request:updated', updated);
  return res.json(updated);
});

app.post('/api/reset', (req, res) => {
  stopAllSimulations();
  resetDatabase();
  const providers = listProviders();
  const requests = listRequests();
  io.emit('system:reset', { providers, requests });
  return res.json({ ok: true, providers, requests });
});

// Serve production build if available
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api')) {
      return res.status(404).json({ error: 'API route not found' });
    }
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

server.listen(PORT, () => {
  console.log(`RoadResQ API & Socket.IO server running on http://localhost:${PORT}`);
});
