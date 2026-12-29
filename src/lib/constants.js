export const REPAIR_ISSUES = [
  { id: 'tyre_puncture', label: 'Tyre Puncture', desc: 'Flat or leaking tyre', twoWheelerFee: 120, fourWheelerFee: 180 },
  { id: 'battery', label: 'Battery / Jump Start', desc: 'Dead battery or won’t crank', twoWheelerFee: 180, fourWheelerFee: 280 },
  { id: 'engine', label: "Engine Won't Start", desc: 'Stalled, smoke, or overheating', twoWheelerFee: 280, fourWheelerFee: 450 },
  { id: 'chain_clutch', label: 'Chain / Clutch', desc: 'Slipped chain or cable snap', twoWheelerFee: 220, fourWheelerFee: 320 },
  { id: 'towing', label: 'Flatbed / Towing', desc: 'Move vehicle to workshop', twoWheelerFee: 450, fourWheelerFee: 750 },
  { id: 'electrical', label: 'Brakes / Electrical', desc: 'Lights, fuse, or brake lock', twoWheelerFee: 200, fourWheelerFee: 300 },
];

export const ISSUE_LABELS = Object.fromEntries(REPAIR_ISSUES.map((i) => [i.id, i.label]));

export const STATUS_META = {
  searching: {
    label: 'Finding Provider',
    short: 'Searching',
    badge: 'bg-amber-100 text-amber-800 border-amber-200',
    dot: 'bg-amber-500',
  },
  accepted: {
    label: 'Request Accepted',
    short: 'Accepted',
    badge: 'bg-sky-100 text-sky-800 border-sky-200',
    dot: 'bg-sky-500',
  },
  en_route: {
    label: 'On the Way',
    short: 'En Route',
    badge: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    dot: 'bg-indigo-500',
  },
  arrived: {
    label: 'Arrived at Spot',
    short: 'Arrived',
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    dot: 'bg-emerald-500',
  },
  in_service: {
    label: 'Assistance in Progress',
    short: 'In Service',
    badge: 'bg-purple-100 text-purple-800 border-purple-200',
    dot: 'bg-purple-500',
  },
  completed: {
    label: 'Completed',
    short: 'Completed',
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    dot: 'bg-emerald-600',
  },
  cancelled: {
    label: 'Cancelled',
    short: 'Cancelled',
    badge: 'bg-rose-100 text-rose-700 border-rose-200',
    dot: 'bg-rose-500',
  },
};

export const PROGRESS_STEPS = [
  { key: 'accepted', label: 'Accepted' },
  { key: 'en_route', label: 'En Route' },
  { key: 'arrived', label: 'Arrived' },
  { key: 'in_service', label: 'Service' },
  { key: 'completed', label: 'Done' },
];

export const ACTIVE_STATUSES = ['searching', 'accepted', 'en_route', 'arrived', 'in_service'];

export function formatINR(amount) {
  const num = Number(amount) || 0;
  return `₹${Math.round(num).toLocaleString('en-IN')}`;
}

export function timeAgo(iso) {
  if (!iso) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

export function formatTime(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 100) / 100;
}

export function estimateEtaMinutes(distanceKm, speed = 26) {
  if (distanceKm <= 0.08) return 1;
  return Math.max(2, Math.round(((distanceKm * 1.28) / Math.max(speed, 12)) * 60 + 1.5));
}

export function computeClientEstimate({
  serviceType,
  vehicleType,
  fuelType,
  fuelLiters,
  issueType,
  provider,
}) {
  if (serviceType === 'fuel') {
    const liters = Math.max(1, Math.min(20, Number(fuelLiters) || 2));
    const unitPrice =
      fuelType === 'diesel'
        ? provider?.dieselPrice ?? 88.94
        : provider?.petrolPrice ?? 102.86;
    const subtotal = Math.round(liters * unitPrice);
    const serviceFee = provider?.calloutFee ?? (vehicleType === 'four_wheeler' ? 119 : 89);
    const platformFee = vehicleType === 'four_wheeler' ? 20 : 15;
    return {
      subtotal,
      serviceFee,
      platformFee,
      total: subtotal + serviceFee + platformFee,
      unitPrice,
    };
  }
  const issue = REPAIR_ISSUES.find((i) => i.id === issueType) || REPAIR_ISSUES[0];
  const subtotal = provider?.calloutFee ?? (vehicleType === 'four_wheeler' ? 299 : 179);
  const serviceFee = vehicleType === 'four_wheeler' ? issue.fourWheelerFee : issue.twoWheelerFee;
  const platformFee = vehicleType === 'four_wheeler' ? 25 : 19;
  return {
    subtotal,
    serviceFee,
    platformFee,
    total: subtotal + serviceFee + platformFee,
    unitPrice: null,
  };
}
