import React, { useEffect, useState, useCallback, useRef } from 'react';
import { Loader2, AlertCircle } from 'lucide-react';
import LandingPage from './pages/LandingPage.jsx';
import CustomerLoginPage from './pages/CustomerLoginPage.jsx';
import ProviderLoginPage from './pages/ProviderLoginPage.jsx';
import CustomerNavbar from './components/CustomerNavbar.jsx';
import ProviderNavbar from './components/ProviderNavbar.jsx';
import CustomerView from './components/CustomerView.jsx';
import ProviderView from './components/ProviderView.jsx';
import AuthModal from './components/AuthModal.jsx';
import CheckoutModal from './components/CheckoutModal.jsx';
import ToastContainer from './components/ToastContainer.jsx';
import {
  api,
  getSocket,
  getCustomerToken,
  setCustomerToken,
  getProviderToken,
  setProviderToken,
} from './lib/api.js';

function normalizePath(p) {
  if (!p) return '/';
  const cleaned = p.replace(/\/+$/, '');
  return cleaned || '/';
}

export default function App() {
  const [route, setRoute] = useState(() => normalizePath(window.location.pathname));
  const [providers, setProviders] = useState([]);
  const [requests, setRequests] = useState([]);
  const [presets, setPresets] = useState([]);
  const [promoCodes, setPromoCodes] = useState([]);
  const [livePositions, setLivePositions] = useState({});
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [bootError, setBootError] = useState('');
  const [resetting, setResetting] = useState(false);
  const [toasts, setToasts] = useState([]);

  // Independent Customer session
  const [customerUser, setCustomerUser] = useState(null);
  const [vehicles, setVehicles] = useState([]);
  const [garageOpen, setGarageOpen] = useState(false);
  const [pickedVehicle, setPickedVehicle] = useState(null);

  // Independent Provider session
  const [providerUser, setProviderUser] = useState(null);

  // Checkout / Receipt modal
  const [checkoutReqId, setCheckoutReqId] = useState(null);
  const checkoutRequest = checkoutReqId
    ? requests.find((r) => r.id === checkoutReqId) || null
    : null;

  const toastSeqRef = useRef(1);

  const navigate = useCallback((to, { replace = false } = {}) => {
    const target = normalizePath(to);
    if (normalizePath(window.location.pathname) !== target) {
      if (replace) window.history.replaceState({}, '', target);
      else window.history.pushState({}, '', target);
    }
    setRoute(target);
  }, []);

  useEffect(() => {
    const onPopState = () => setRoute(normalizePath(window.location.pathname));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const pushToast = useCallback((title, message, tone = 'info') => {
    const id = toastSeqRef.current++;
    setToasts((prev) => [...prev.slice(-3), { id, title, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const upsertRequest = useCallback((incoming) => {
    setRequests((prev) => {
      const idx = prev.findIndex((r) => r.id === incoming.id);
      if (idx === -1) return [incoming, ...prev];
      const next = [...prev];
      next[idx] = incoming;
      return next;
    });
  }, []);

  // Load initial data + restore independent Customer and Provider sessions
  const loadInitialData = useCallback(async () => {
    setBootError('');
    try {
      const [meta, provs, reqs] = await Promise.all([
        api.getMeta(),
        api.getProviders(),
        api.getRequests(),
      ]);
      setPresets(meta.presets || []);
      setPromoCodes(meta.promoCodes || []);
      setProviders(provs || []);
      setRequests(reqs || []);

      if (getCustomerToken()) {
        try {
          const me = await api.getMe();
          setCustomerUser(me.user);
          setVehicles(me.vehicles || []);
        } catch {
          setCustomerToken('');
        }
      }

      if (getProviderToken()) {
        try {
          const pMe = await api.providerGetMe();
          setProviderUser(pMe.provider);
        } catch {
          setProviderToken('');
        }
      }
    } catch (err) {
      setBootError(err.message || 'Unable to connect to RoadResQ backend.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Keep providerUser synced with latest provider stats/availability in providers list
  useEffect(() => {
    if (!providerUser) return;
    const latest = providers.find((p) => p.id === providerUser.id);
    if (latest && latest !== providerUser) {
      setProviderUser(latest);
    }
  }, [providers, providerUser?.id]);

  // Socket.IO live sync
  useEffect(() => {
    const socket = getSocket();

    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);

    const onRequestNew = (req) => {
      upsertRequest(req);
      pushToast(
        `New ${req.serviceType === 'fuel' ? 'Fuel' : 'Repair'} Request · ${req.code}`,
        `${req.landmark} — broadcast to ${req.candidateIds.length} nearby providers.`,
        'alert'
      );
    };

    const onRequestAccepted = (req) => {
      upsertRequest(req);
      pushToast(
        'Provider Accepted!',
        `${req.assignedProvider?.name || 'Responder'} is assigned (~${req.etaMinutes} min ETA).`,
        'success'
      );
    };

    const onRequestUpdated = (req) => {
      upsertRequest(req);
      if (req.status === 'arrived') {
        pushToast(
          'Responder Arrived',
          `${req.assignedProvider?.shortName || 'Provider'} reached ${req.landmark}.`,
          'success'
        );
      } else if (req.status === 'completed') {
        pushToast('Rescue Completed', `Request ${req.code} finished successfully.`, 'success');
        setLivePositions((prev) => {
          const next = { ...prev };
          delete next[req.id];
          return next;
        });
      } else if (req.status === 'cancelled') {
        setLivePositions((prev) => {
          const next = { ...prev };
          delete next[req.id];
          return next;
        });
      }
    };

    const onProviderLocation = (payload) => {
      setLivePositions((prev) => ({
        ...prev,
        [payload.requestId]: payload,
      }));
    };

    const onProvidersUpdated = (list) => {
      setProviders(list);
    };

    const onProviderAvailability = (updated) => {
      setProviders((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    };

    const onSystemReset = ({ providers: freshProvs, requests: freshReqs }) => {
      setProviders(freshProvs);
      setRequests(freshReqs);
      setLivePositions({});
      pushToast('Demo Reset', 'Stations, mechanics, and requests restored.', 'info');
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('request:new', onRequestNew);
    socket.on('request:accepted', onRequestAccepted);
    socket.on('request:updated', onRequestUpdated);
    socket.on('provider:location', onProviderLocation);
    socket.on('providers:updated', onProvidersUpdated);
    socket.on('provider:availability', onProviderAvailability);
    socket.on('system:reset', onSystemReset);

    if (socket.connected) setConnected(true);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('request:new', onRequestNew);
      socket.off('request:accepted', onRequestAccepted);
      socket.off('request:updated', onRequestUpdated);
      socket.off('provider:location', onProviderLocation);
      socket.off('providers:updated', onProvidersUpdated);
      socket.off('provider:availability', onProviderAvailability);
      socket.off('system:reset', onSystemReset);
    };
  }, [upsertRequest, pushToast]);

  // Route protection redirects once initial session restore completes
  useEffect(() => {
    if (loading) return;
    if (route === '/customer' && !customerUser) {
      navigate('/customer/login', { replace: true });
    } else if (route === '/provider' && !providerUser) {
      navigate('/provider/login', { replace: true });
    } else if (route === '/customer/login' && customerUser) {
      navigate('/customer', { replace: true });
    } else if (route === '/provider/login' && providerUser) {
      navigate('/provider', { replace: true });
    }
  }, [loading, route, customerUser, providerUser, navigate]);

  // Actions
  const handleCustomerAuthSuccess = ({ token, user, vehicles: userVehicles }) => {
    setCustomerToken(token);
    setCustomerUser(user);
    setVehicles(userVehicles || []);
    pushToast(
      `Welcome, ${user.name}!`,
      `${userVehicles?.length || 0} saved vehicle(s) ready.`,
      'success'
    );
  };

  const handleCustomerLogout = async () => {
    try {
      await api.logout();
    } catch {}
    setCustomerToken('');
    setCustomerUser(null);
    setVehicles([]);
    setGarageOpen(false);
    pushToast('Signed out', 'Customer session ended.', 'info');
    navigate('/customer/login');
  };

  const handleProviderAuthSuccess = ({ token, provider }) => {
    setProviderToken(token);
    setProviderUser(provider);
    setProviders((prev) =>
      prev.some((p) => p.id === provider.id)
        ? prev.map((p) => (p.id === provider.id ? provider : p))
        : [provider, ...prev]
    );
    pushToast(`Signed in as ${provider.shortName}`, 'Your partner dashboard is live.', 'success');
  };

  const handleProviderLogout = async () => {
    try {
      await api.providerLogout();
    } catch {}
    setProviderToken('');
    setProviderUser(null);
    pushToast('Signed out', 'Provider partner session ended.', 'info');
    navigate('/provider/login');
  };

  const handleCreateRequest = async (payload) => {
    const created = await api.createRequest(payload);
    upsertRequest(created);
    return created;
  };

  const handleAcceptRequest = async (requestId, providerId) => {
    const updated = await api.acceptRequest(requestId, providerId);
    upsertRequest(updated);
    return updated;
  };

  const handleSimulateAccept = async (requestId) => {
    const updated = await api.simulateAccept(requestId);
    upsertRequest(updated);
    return updated;
  };

  const handleRejectRequest = async (requestId, providerId) => {
    const updated = await api.rejectRequest(requestId, providerId);
    upsertRequest(updated);
    return updated;
  };

  const handleAdvanceStatus = async (requestId, payload) => {
    const updated = await api.updateStatus(requestId, payload);
    upsertRequest(updated);
    return updated;
  };

  const handleCancelRequest = async (requestId, reason, cancelledBy) => {
    const updated = await api.cancelRequest(requestId, { reason, cancelledBy });
    upsertRequest(updated);
    return updated;
  };

  const handleSubmitReview = async (requestId, rating, comment) => {
    const updated = await api.reviewRequest(requestId, { rating, comment });
    upsertRequest(updated);
    return updated;
  };

  const handleToggleAvailability = async (providerId, isOnline) => {
    const updated = await api.setAvailability(providerId, isOnline);
    setProviders((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    if (providerUser?.id === updated.id) setProviderUser(updated);
    pushToast(
      updated.shortName,
      updated.isOnline ? 'Now ON DUTY and receiving requests.' : 'Marked OFFLINE.',
      updated.isOnline ? 'success' : 'info'
    );
    return updated;
  };

  const handleDiscoverNearby = async (lat, lng) => {
    const res = await api.discoverNearby(lat, lng, 5000);
    if (res.providers?.length) {
      setProviders(res.providers);
    }
    if (!res.fallback && res.discoveredCount > 0) {
      pushToast(
        'Live OSM Discovery',
        `Loaded ${res.fuelCount} petrol stations & ${res.repairCount} mechanics near GPS.`,
        'success'
      );
    } else if (res.error) {
      pushToast('Using Demo Network', res.error, 'info');
    }
    return res;
  };

  const handlePaymentSuccess = (updated) => {
    upsertRequest(updated);
    pushToast(
      updated.paymentStatus === 'paid' ? 'Payment Confirmed' : 'Cash on Delivery Set',
      `${updated.code} · ${updated.paymentRef}`,
      'success'
    );
  };

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      const data = await api.resetDemo();
      setProviders(data.providers);
      setRequests(data.requests);
      setLivePositions({});
    } catch (err) {
      pushToast('Reset failed', err.message, 'error');
    } finally {
      setResetting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-50 text-slate-600">
        <Loader2 className="h-8 w-8 animate-spin text-orange-600" />
        <p className="text-sm font-bold">Loading RoadResQ...</p>
      </div>
    );
  }

  if (bootError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-sm">
          <AlertCircle className="mx-auto h-9 w-9 text-rose-500" />
          <h2 className="mt-3 text-base font-extrabold text-slate-900">
            Backend Connection Failed
          </h2>
          <p className="mt-1 text-xs text-slate-600">{bootError}</p>
          <button
            type="button"
            onClick={loadInitialData}
            className="mt-4 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  // Scope requests for the signed-in customer (demo rider Rohan also sees sample history)
  const customerRequests = customerUser
    ? requests.filter(
        (r) =>
          r.userId === customerUser.id ||
          (customerUser.phone === '+91 98451 60234' && r.id.startsWith('req-seed-'))
      )
    : requests;

  const myProviderIncomingCount = providerUser
    ? requests.filter(
        (r) =>
          r.status === 'searching' &&
          r.candidateIds?.includes(providerUser.id) &&
          !r.rejectedIds?.includes(providerUser.id)
      ).length
    : 0;

  const onlineProvidersCount = providers.filter((p) => p.isOnline).length;

  let pageContent = null;

  if (route === '/customer/login') {
    pageContent = (
      <CustomerLoginPage
        onAuthSuccess={handleCustomerAuthSuccess}
        onNavigate={navigate}
      />
    );
  } else if (route === '/provider/login') {
    pageContent = (
      <ProviderLoginPage
        presets={presets}
        onProviderAuthSuccess={handleProviderAuthSuccess}
        onNavigate={navigate}
      />
    );
  } else if (route === '/customer' && customerUser) {
    pageContent = (
      <div className="flex min-h-screen flex-col bg-slate-50">
        <CustomerNavbar
          connected={connected}
          user={customerUser}
          vehicleCount={vehicles.length}
          onOpenGarage={() => setGarageOpen(true)}
          onLogout={handleCustomerLogout}
          onReset={handleResetDemo}
          resetting={resetting}
          onNavigate={navigate}
        />
        <CustomerView
          providers={providers}
          requests={customerRequests}
          presets={presets}
          livePositions={livePositions}
          onCreateRequest={handleCreateRequest}
          onCancelRequest={handleCancelRequest}
          onSimulateAccept={handleSimulateAccept}
          onSubmitReview={handleSubmitReview}
          onDiscoverNearby={handleDiscoverNearby}
          onOpenAuth={() => setGarageOpen(true)}
          onOpenCheckout={(req) => setCheckoutReqId(req.id)}
          user={customerUser}
          vehicles={vehicles}
          pickedVehicle={pickedVehicle}
          onClearPickedVehicle={() => setPickedVehicle(null)}
        />
      </div>
    );
  } else if (route === '/provider' && providerUser) {
    pageContent = (
      <div className="flex min-h-screen flex-col bg-slate-950">
        <ProviderNavbar
          connected={connected}
          provider={providerUser}
          incomingCount={myProviderIncomingCount}
          onLogout={handleProviderLogout}
          onNavigate={navigate}
        />
        <ProviderView
          providers={providers}
          requests={requests}
          selectedProviderId={providerUser.id}
          onSelectProvider={() => {}}
          livePositions={livePositions}
          onToggleAvailability={handleToggleAvailability}
          onAcceptRequest={handleAcceptRequest}
          onRejectRequest={handleRejectRequest}
          onAdvanceStatus={handleAdvanceStatus}
          onCancelRequest={handleCancelRequest}
          lockedMode
        />
      </div>
    );
  } else {
    pageContent = (
      <LandingPage
        customerUser={customerUser}
        providerUser={providerUser}
        onlineCount={onlineProvidersCount}
        onNavigate={navigate}
      />
    );
  }

  return (
    <>
      {pageContent}

      {/* Saved Vehicles Garage modal for signed-in Customer */}
      <AuthModal
        open={garageOpen}
        onClose={() => setGarageOpen(false)}
        user={customerUser}
        vehicles={vehicles}
        onAuthSuccess={handleCustomerAuthSuccess}
        onLogout={handleCustomerLogout}
        onVehiclesChange={setVehicles}
        onPickVehicle={(v) => setPickedVehicle(v)}
      />

      {/* Mock UPI / Card / Cash Checkout & Receipt modal */}
      <CheckoutModal
        open={Boolean(checkoutRequest)}
        onClose={() => setCheckoutReqId(null)}
        request={checkoutRequest}
        promoCodes={promoCodes}
        onPaymentSuccess={handlePaymentSuccess}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
