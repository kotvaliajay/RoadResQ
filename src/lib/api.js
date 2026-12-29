import { io } from 'socket.io-client';

const CUSTOMER_TOKEN_KEY = 'roadresq_customer_token';
const LEGACY_TOKEN_KEY = 'roadresq_session_token';
const PROVIDER_TOKEN_KEY = 'roadresq_provider_token';

export function getCustomerToken() {
  try {
    return localStorage.getItem(CUSTOMER_TOKEN_KEY) || localStorage.getItem(LEGACY_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setCustomerToken(token) {
  try {
    localStorage.removeItem(LEGACY_TOKEN_KEY);
    if (token) localStorage.setItem(CUSTOMER_TOKEN_KEY, token);
    else localStorage.removeItem(CUSTOMER_TOKEN_KEY);
  } catch {}
}

export function getProviderToken() {
  try {
    return localStorage.getItem(PROVIDER_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setProviderToken(token) {
  try {
    if (token) localStorage.setItem(PROVIDER_TOKEN_KEY, token);
    else localStorage.removeItem(PROVIDER_TOKEN_KEY);
  } catch {}
}

// Legacy exports kept for convenience
export const getStoredToken = getCustomerToken;
export const setStoredToken = setCustomerToken;

async function requestJson(url, options = {}) {
  const { authScope = 'customer', headers: extraHeaders, ...fetchOpts } = options;
  const token =
    authScope === 'provider'
      ? getProviderToken()
      : authScope === 'none'
        ? ''
        : getCustomerToken();

  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(extraHeaders || {}),
  };

  const res = await fetch(url, {
    ...fetchOpts,
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  getMeta: () => requestJson('/api/meta', { authScope: 'none' }),
  getProviders: () => requestJson('/api/providers', { authScope: 'none' }),
  getProviderDirectory: () =>
    requestJson('/api/providers/public-directory', { authScope: 'none' }),
  discoverNearby: (lat, lng, radiusMeters = 5000) =>
    requestJson('/api/providers/discover-nearby', {
      method: 'POST',
      authScope: 'customer',
      body: JSON.stringify({ lat, lng, radiusMeters }),
    }),
  setAvailability: (providerId, isOnline) =>
    requestJson(`/api/providers/${providerId}/availability`, {
      method: 'PATCH',
      authScope: 'provider',
      body: JSON.stringify({ isOnline }),
    }),
  getRequests: () => requestJson('/api/requests', { authScope: 'none' }),
  createRequest: (payload) =>
    requestJson('/api/requests', {
      method: 'POST',
      authScope: 'customer',
      body: JSON.stringify(payload),
    }),
  acceptRequest: (requestId, providerId) =>
    requestJson(`/api/requests/${requestId}/accept`, {
      method: 'POST',
      authScope: 'provider',
      body: JSON.stringify({ providerId }),
    }),
  simulateAccept: (requestId) =>
    requestJson(`/api/requests/${requestId}/simulate-accept`, {
      method: 'POST',
      authScope: 'customer',
    }),
  rejectRequest: (requestId, providerId) =>
    requestJson(`/api/requests/${requestId}/reject`, {
      method: 'POST',
      authScope: 'provider',
      body: JSON.stringify({ providerId }),
    }),
  updateStatus: (requestId, payload) =>
    requestJson(`/api/requests/${requestId}/status`, {
      method: 'POST',
      authScope: 'provider',
      body: JSON.stringify(payload),
    }),
  cancelRequest: (requestId, payload) =>
    requestJson(`/api/requests/${requestId}/cancel`, {
      method: 'POST',
      authScope: payload?.cancelledBy === 'provider' ? 'provider' : 'customer',
      body: JSON.stringify(payload),
    }),
  reviewRequest: (requestId, payload) =>
    requestJson(`/api/requests/${requestId}/review`, {
      method: 'POST',
      authScope: 'customer',
      body: JSON.stringify(payload),
    }),
  validatePromo: (code, grossTotal) =>
    requestJson('/api/promo/validate', {
      method: 'POST',
      authScope: 'customer',
      body: JSON.stringify({ code, grossTotal }),
    }),
  payRequest: (requestId, payload) =>
    requestJson(`/api/requests/${requestId}/pay`, {
      method: 'POST',
      authScope: 'customer',
      body: JSON.stringify(payload),
    }),

  // Customer Auth
  sendOtp: (phone) =>
    requestJson('/api/auth/send-otp', {
      method: 'POST',
      authScope: 'none',
      body: JSON.stringify({ phone }),
    }),
  verifyOtp: (payload) =>
    requestJson('/api/auth/verify-otp', {
      method: 'POST',
      authScope: 'none',
      body: JSON.stringify(payload),
    }),
  getMe: () => requestJson('/api/auth/me', { authScope: 'customer' }),
  logout: () =>
    requestJson('/api/auth/logout', {
      method: 'POST',
      authScope: 'customer',
    }),
  getVehicles: () => requestJson('/api/vehicles', { authScope: 'customer' }),
  addVehicle: (payload) =>
    requestJson('/api/vehicles', {
      method: 'POST',
      authScope: 'customer',
      body: JSON.stringify(payload),
    }),
  deleteVehicle: (vehicleId) =>
    requestJson(`/api/vehicles/${vehicleId}`, {
      method: 'DELETE',
      authScope: 'customer',
    }),
  setDefaultVehicle: (vehicleId) =>
    requestJson(`/api/vehicles/${vehicleId}/default`, {
      method: 'PATCH',
      authScope: 'customer',
    }),

  // Provider Partner Auth & Registration
  providerSendOtp: (phone) =>
    requestJson('/api/provider/auth/send-otp', {
      method: 'POST',
      authScope: 'none',
      body: JSON.stringify({ phone }),
    }),
  providerVerifyOtp: (payload) =>
    requestJson('/api/provider/auth/verify-otp', {
      method: 'POST',
      authScope: 'none',
      body: JSON.stringify(payload),
    }),
  providerRegister: (payload) =>
    requestJson('/api/provider/auth/register', {
      method: 'POST',
      authScope: 'none',
      body: JSON.stringify(payload),
    }),
  providerGetMe: () =>
    requestJson('/api/provider/auth/me', { authScope: 'provider' }),
  providerLogout: () =>
    requestJson('/api/provider/auth/logout', {
      method: 'POST',
      authScope: 'provider',
    }),

  resetDemo: () =>
    requestJson('/api/reset', {
      method: 'POST',
      authScope: 'none',
    }),
};

let socketInstance = null;

export function getSocket() {
  if (!socketInstance) {
    socketInstance = io({
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      autoConnect: true,
    });
  }
  return socketInstance;
}
