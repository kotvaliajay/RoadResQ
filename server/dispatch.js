// Geolocation helpers, ETA calculations, provider matching & pricing engine

export const REPAIR_ISSUES = {
  tyre_puncture: { label: 'Tyre Puncture', baseServiceFee: 180, twoWheelerFee: 120 },
  battery: { label: 'Battery / Jump Start', baseServiceFee: 280, twoWheelerFee: 180 },
  engine: { label: "Engine Won't Start", baseServiceFee: 450, twoWheelerFee: 280 },
  chain_clutch: { label: 'Chain / Clutch Issue', baseServiceFee: 320, twoWheelerFee: 220 },
  towing: { label: 'Flatbed / Towing', baseServiceFee: 750, twoWheelerFee: 450 },
  electrical: { label: 'Brakes / Electrical', baseServiceFee: 300, twoWheelerFee: 200 },
};

export const PROMO_CODES = {
  RESQ50: {
    code: 'RESQ50',
    description: 'Flat ₹50 off emergency orders above ₹200',
    minTotal: 200,
    computeDiscount: () => 50,
  },
  FIRST100: {
    code: 'FIRST100',
    description: '₹100 off roadside assistance above ₹400',
    minTotal: 400,
    computeDiscount: () => 100,
  },
  SAFE10: {
    code: 'SAFE10',
    description: '10% off (up to ₹75)',
    minTotal: 150,
    computeDiscount: (gross) => Math.min(75, Math.round(gross * 0.1)),
  },
};

export function evaluatePromo(code, grossTotal) {
  const normalized = String(code || '').trim().toUpperCase();
  if (!normalized) return { valid: true, code: null, discount: 0, description: null };
  const rule = PROMO_CODES[normalized];
  if (!rule) {
    return { valid: false, error: `Promo code "${normalized}" is not recognized.` };
  }
  if (grossTotal < rule.minTotal) {
    return {
      valid: false,
      error: `${normalized} requires a minimum order of ₹${rule.minTotal}.`,
    };
  }
  return {
    valid: true,
    code: rule.code,
    discount: Math.min(grossTotal, rule.computeDiscount(grossTotal)),
    description: rule.description,
  };
}

export function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

export function estimateEtaMinutes(distanceKm, avgSpeedKmph = 25) {
  if (distanceKm <= 0.08) return 1;
  // Add small urban traffic / dispatch prep buffer
  const roadFactor = 1.28;
  const travelMins = ((distanceKm * roadFactor) / Math.max(avgSpeedKmph, 12)) * 60;
  return Math.max(2, Math.round(travelMins + 1.5));
}

export function calculatePricing({
  serviceType,
  vehicleType,
  fuelType = 'petrol',
  fuelLiters = 2,
  issueType = 'tyre_puncture',
  provider = null,
}) {
  if (serviceType === 'fuel') {
    const liters = Math.max(1, Math.min(20, Number(fuelLiters) || 2));
    const unitPrice =
      fuelType === 'diesel'
        ? provider?.dieselPrice ?? 88.94
        : provider?.petrolPrice ?? 102.86;
    const subtotal = Math.round(liters * unitPrice);
    const deliveryFee = provider?.calloutFee ?? (vehicleType === 'four_wheeler' ? 119 : 89);
    const platformFee = vehicleType === 'four_wheeler' ? 20 : 15;
    return {
      subtotal,
      serviceFee: deliveryFee,
      platformFee,
      total: subtotal + deliveryFee + platformFee,
      unitPrice,
    };
  }

  const issue = REPAIR_ISSUES[issueType] || REPAIR_ISSUES.tyre_puncture;
  const calloutFee = provider?.calloutFee ?? (vehicleType === 'four_wheeler' ? 299 : 179);
  const serviceFee =
    vehicleType === 'four_wheeler' ? issue.baseServiceFee : issue.twoWheelerFee;
  const platformFee = vehicleType === 'four_wheeler' ? 25 : 19;
  return {
    subtotal: calloutFee,
    serviceFee,
    platformFee,
    total: calloutFee + serviceFee + platformFee,
    unitPrice: null,
  };
}

export function matchProviders(providers, criteria) {
  const {
    serviceType,
    vehicleType,
    fuelType,
    issueType,
    lat,
    lng,
    onlineOnly = true,
  } = criteria;

  return providers
    .map((p) => {
      const distanceKm = haversineKm(lat, lng, p.lat, p.lng);
      const etaMinutes = estimateEtaMinutes(distanceKm, p.avgSpeedKmph);
      const matchesCategory = p.category === serviceType;
      const matchesVehicle = p.vehicleTypes.includes(vehicleType);
      const matchesFuel =
        serviceType !== 'fuel' || !fuelType || p.fuelTypes.includes(fuelType);
      const matchesSpecialty =
        serviceType !== 'repair' ||
        !issueType ||
        p.specialties.length === 0 ||
        p.specialties.includes(issueType);
      const eligible =
        matchesCategory &&
        matchesVehicle &&
        matchesFuel &&
        matchesSpecialty &&
        (!onlineOnly || p.isOnline);
      const estimate = calculatePricing({
        serviceType,
        vehicleType,
        fuelType,
        fuelLiters: criteria.fuelLiters,
        issueType,
        provider: p,
      });

      return {
        ...p,
        distanceKm,
        etaMinutes,
        eligible,
        estimate,
      };
    })
    .sort((a, b) => {
      if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
      if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
      return a.distanceKm - b.distanceKm;
    });
}
