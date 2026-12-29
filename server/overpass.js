// OpenStreetMap Overpass API + Nominatim reverse-geocoding helper

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

const USER_AGENT = 'RoadResQ-EmergencyApp/1.0 (local-mvp)';

async function fetchWithTimeout(url, options = {}, timeoutMs = 9000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        ...(options.headers || {}),
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function reverseGeocode(lat, lng) {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lng)}&zoom=16`;
    const res = await fetchWithTimeout(url, {}, 4500);
    if (!res.ok) return null;
    const data = await res.json();
    if (!data) return null;
    const addr = data.address || {};
    const parts = [
      addr.road || addr.neighbourhood || addr.suburb,
      addr.suburb !== addr.road ? addr.suburb : addr.city_district,
      addr.city || addr.town || addr.village,
    ].filter(Boolean);
    const uniqueParts = [...new Set(parts)];
    return uniqueParts.slice(0, 2).join(', ') || data.display_name?.split(',').slice(0, 2).join(',').trim() || null;
  } catch {
    return null;
  }
}

function normalizeBrandColor(brand = '', category = 'fuel') {
  const b = brand.toLowerCase();
  if (category === 'fuel') {
    if (b.includes('indian') || b.includes('ioc')) return '#EA580C';
    if (b.includes('hp') || b.includes('hindustan')) return '#DC2626';
    if (b.includes('shell')) return '#D97706';
    if (b.includes('bharat') || b.includes('bpcl')) return '#0284C7';
    if (b.includes('jio') || b.includes('reliance')) return '#16A34A';
    return '#C2410C';
  }
  return '#2563EB';
}

function inferVehicleTypes(tags = {}, category = 'repair') {
  if (category === 'fuel') return ['two_wheeler', 'four_wheeler'];
  const shop = (tags.shop || '').toLowerCase();
  const name = (tags.name || '').toLowerCase();
  if (shop === 'motorcycle_repair' || shop === 'motorcycle' || /\b(bike|scooter|two.?wheeler)\b/.test(name)) {
    return ['two_wheeler'];
  }
  if (shop === 'car_repair' || /\b(car|auto\s?mobile|bosch|maruti|hyundai|tata)\b/.test(name)) {
    return /\b(bike|two)\b/.test(name) ? ['two_wheeler', 'four_wheeler'] : ['four_wheeler'];
  }
  return ['two_wheeler', 'four_wheeler'];
}

function buildShortName(fullName, category, index) {
  const trimmed = String(fullName || '').trim();
  if (!trimmed) return category === 'fuel' ? `Fuel Station ${index + 1}` : `Mechanic ${index + 1}`;
  if (trimmed.length <= 20) return trimmed;
  return `${trimmed.slice(0, 18).trim()}…`;
}

function elementToProvider(el, index) {
  const tags = el.tags || {};
  const lat = el.lat ?? el.center?.lat;
  const lng = el.lon ?? el.center?.lon;
  if (typeof lat !== 'number' || typeof lng !== 'number') return null;

  const isFuel = tags.amenity === 'fuel';
  const category = isFuel ? 'fuel' : 'repair';
  const brand = tags.brand || tags.operator || (isFuel ? 'Petrol Station' : 'Local Garage');
  const rawName =
    tags.name ||
    tags['name:en'] ||
    (isFuel ? `${brand} Fuel Station` : `${brand} Repair Hub`);
  const vehicleTypes = inferVehicleTypes(tags, category);

  const fuelTypes = [];
  if (isFuel) {
    if (tags['fuel:petrol'] !== 'no') fuelTypes.push('petrol');
    if (tags['fuel:diesel'] !== 'no') fuelTypes.push('diesel');
    if (fuelTypes.length === 0) fuelTypes.push('petrol', 'diesel');
  }

  const specialties = isFuel
    ? ['Petrol Delivery', 'Diesel Delivery', 'Sealed Safety Can']
    : tags.shop === 'tyres'
      ? ['tyre_puncture', 'battery']
      : ['tyre_puncture', 'battery', 'engine', 'chain_clutch', 'electrical'];

  const addrParts = [tags['addr:street'], tags['addr:suburb'], tags['addr:city']].filter(Boolean);
  const address = addrParts.join(', ') || `OpenStreetMap ${isFuel ? 'Fuel Station' : 'Repair Shop'}`;
  const id = `osm-${category}-${el.type}-${el.id}`;
  const ratingSeed = 4.3 + ((el.id % 7) * 0.1);
  const rating = Math.round(Math.min(4.9, ratingSeed) * 10) / 10;

  return {
    id,
    name: rawName,
    short_name: buildShortName(rawName, category, index),
    category,
    brand,
    vehicle_types: vehicleTypes,
    fuel_types: fuelTypes,
    specialties,
    address,
    landmark: tags['addr:landmark'] || tags.description || 'Live OpenStreetMap POI',
    phone: tags.phone || tags['contact:phone'] || '+91 98000 00000',
    rating,
    review_count: 24 + (el.id % 95),
    lat,
    lng,
    is_online: true,
    is_24x7: tags.opening_hours === '24/7',
    petrol_price: isFuel ? 102.86 : null,
    diesel_price: isFuel ? 88.94 : null,
    callout_fee: isFuel ? 95 : vehicleTypes.includes('four_wheeler') ? 269 : 179,
    avg_speed_kmph: isFuel ? 26 : 25,
    completed_jobs: 12 + (el.id % 64),
    total_earnings: (12 + (el.id % 64)) * (isFuel ? 240 : 410),
    avatar_color: normalizeBrandColor(brand, category),
    fleet_label: isFuel ? 'OSM Fuel Partner · Dispatch Bike' : 'OSM Mechanic · Mobile Van',
    source: 'osm',
  };
}

export async function discoverNearbyOsmProviders(lat, lng, radiusMeters = 5000) {
  const safeRadius = Math.max(1000, Math.min(10000, Number(radiusMeters) || 5000));
  const query = `[out:json][timeout:8];
(
  node["amenity"="fuel"](around:${safeRadius},${lat},${lng});
  way["amenity"="fuel"](around:${safeRadius},${lat},${lng});
  node["shop"~"^(car_repair|motorcycle_repair|tyres)$"](around:${safeRadius},${lat},${lng});
  way["shop"~"^(car_repair|motorcycle_repair|tyres)$"](around:${safeRadius},${lat},${lng});
);
out center 40;`;

  let lastError = null;
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const res = await fetchWithTimeout(
        endpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
          body: `data=${encodeURIComponent(query)}`,
        },
        9500
      );
      if (!res.ok) {
        lastError = new Error(`Overpass HTTP ${res.status}`);
        continue;
      }
      const data = await res.json();
      const elements = Array.isArray(data.elements) ? data.elements : [];

      const fuelList = [];
      const repairList = [];
      elements.forEach((el, idx) => {
        const mapped = elementToProvider(el, idx);
        if (!mapped) return;
        if (mapped.category === 'fuel' && fuelList.length < 10) {
          fuelList.push(mapped);
        } else if (mapped.category === 'repair' && repairList.length < 10) {
          repairList.push(mapped);
        }
      });

      return {
        providers: [...fuelList, ...repairList],
        fuelCount: fuelList.length,
        repairCount: repairList.length,
        endpoint,
      };
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError || new Error('Unable to reach OpenStreetMap Overpass API');
}
