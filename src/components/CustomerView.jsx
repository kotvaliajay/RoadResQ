import React, { useMemo, useState, useEffect, useRef } from 'react';
import {
  Fuel,
  Wrench,
  Bike,
  Car,
  MapPin,
  Clock,
  Star,
  Phone,
  ShieldCheck,
  Navigation,
  Sparkles,
  CheckCircle2,
  XCircle,
  History,
  AlertTriangle,
  Copy,
  Check,
  Plus,
  Loader2,
  ChevronRight,
  Zap,
  LocateFixed,
  CreditCard,
  Receipt,
  UserRound,
  Banknote,
} from 'lucide-react';
import MapView from './MapView.jsx';
import {
  REPAIR_ISSUES,
  ISSUE_LABELS,
  STATUS_META,
  PROGRESS_STEPS,
  ACTIVE_STATUSES,
  formatINR,
  formatTime,
  timeAgo,
  haversineKm,
  estimateEtaMinutes,
  computeClientEstimate,
} from '../lib/constants.js';

export default function CustomerView({
  providers,
  requests,
  presets,
  livePositions,
  onCreateRequest,
  onCancelRequest,
  onSimulateAccept,
  onSubmitReview,
  onDiscoverNearby,
  onOpenAuth,
  onOpenCheckout,
  user = null,
  vehicles = [],
  pickedVehicle = null,
  onClearPickedVehicle = null,
  compact = false,
}) {
  const defaultPreset = presets[0] || {
    id: 'indiranagar',
    label: 'Indiranagar 100ft Rd',
    area: 'Near CMH Metro',
    lat: 12.9784,
    lng: 77.6408,
  };

  const [panelTab, setPanelTab] = useState('request'); // 'request' | 'history'
  const [vehicleType, setVehicleType] = useState('two_wheeler');
  const [serviceType, setServiceType] = useState('fuel');
  const [fuelType, setFuelType] = useState('petrol');
  const [fuelLiters, setFuelLiters] = useState(2);
  const [issueType, setIssueType] = useState('tyre_puncture');
  const [issueNotes, setIssueNotes] = useState('');
  const [vehicleLabel, setVehicleLabel] = useState('KA-03-MJ-4521 · Activa');
  const [customerName, setCustomerName] = useState('Rohan Verma');
  const [customerPhone, setCustomerPhone] = useState('+91 98451 60234');
  const [location, setLocation] = useState({ lat: defaultPreset.lat, lng: defaultPreset.lng });
  const [landmark, setLandmark] = useState(`${defaultPreset.label}, ${defaultPreset.area}`);
  const [submitting, setSubmitting] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedOtp, setCopiedOtp] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [selectedRequestId, setSelectedRequestId] = useState(null);
  const [dismissedCompletedId, setDismissedCompletedId] = useState(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsBanner, setGpsBanner] = useState(null); // { tone, text }
  const scrollBodyRef = useRef(null);

  // Sync user name & phone when logged in
  useEffect(() => {
    if (user) {
      setCustomerName(user.name);
      setCustomerPhone(user.phone);
    }
  }, [user?.id, user?.name, user?.phone]);

  // Apply default saved vehicle or explicitly picked vehicle from AuthModal
  useEffect(() => {
    const target = pickedVehicle || (vehicles.find((v) => v.isDefault) ?? null);
    if (!target) return;
    setVehicleType(target.vehicleType);
    setVehicleLabel(`${target.regNumber} · ${target.label}`);
    setFuelType(target.vehicleType === 'two_wheeler' ? 'petrol' : target.fuelType || 'petrol');
    if (pickedVehicle && onClearPickedVehicle) onClearPickedVehicle();
  }, [pickedVehicle?.id, vehicles.length]);

  const applySavedVehicle = (v) => {
    setVehicleType(v.vehicleType);
    setVehicleLabel(`${v.regNumber} · ${v.label}`);
    setFuelType(v.vehicleType === 'two_wheeler' ? 'petrol' : v.fuelType || 'petrol');
  };

  const handleUseGps = async () => {
    setErrorMsg('');
    setGpsBanner(null);
    if (!navigator.geolocation) {
      setGpsBanner({ tone: 'warn', text: 'Browser GPS unavailable. Drag the pin or pick a preset.' });
      return;
    }
    setLocatingGps(true);
    try {
      const coords = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(
          (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
          (err) => reject(err),
          { enableHighAccuracy: true, timeout: 9000, maximumAge: 30000 }
        );
      });
      setLocation(coords);
      setLandmark(`GPS (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`);
      if (onDiscoverNearby) {
        const res = await onDiscoverNearby(coords.lat, coords.lng);
        if (res?.address) setLandmark(res.address);
        if (res && !res.fallback && res.discoveredCount > 0) {
          setGpsBanner({
            tone: 'ok',
            text: `Live OSM: found ${res.fuelCount} petrol stations & ${res.repairCount} mechanics near you.`,
          });
        } else {
          setGpsBanner({
            tone: 'warn',
            text: res?.error || 'No live OSM results nearby — showing seeded demo network.',
          });
        }
      }
    } catch (err) {
      setGpsBanner({
        tone: 'warn',
        text:
          err?.code === 1
            ? 'Location permission denied. Click map or choose a preset area.'
            : 'Could not read GPS signal. Click map or choose a preset area.',
      });
    } finally {
      setLocatingGps(false);
    }
  };

  // Switch sensible default vehicle label when toggling 2W / 4W
  const handleVehicleSwitch = (type) => {
    setVehicleType(type);
    if (type === 'two_wheeler') {
      if (vehicleLabel.includes('Hyundai') || vehicleLabel.includes('Swift')) {
        setVehicleLabel('KA-03-MJ-4521 · Activa');
      }
      setFuelType('petrol');
      if (fuelLiters > 5) setFuelLiters(2);
    } else {
      if (vehicleLabel.includes('Activa') || vehicleLabel.includes('Splendor')) {
        setVehicleLabel('KA-01-MN-8810 · Swift');
      }
      if (fuelLiters < 2) setFuelLiters(5);
    }
  };

  // Current active request (most recent active, or recently completed pending review)
  const activeRequest = useMemo(() => {
    const ongoing = requests.find((r) => ACTIVE_STATUSES.includes(r.status));
    if (ongoing) return ongoing;
    if (selectedRequestId) {
      const picked = requests.find((r) => r.id === selectedRequestId);
      if (picked && picked.id !== dismissedCompletedId) return picked;
    }
    const latestCompletedUnreviewed = requests.find(
      (r) =>
        r.status === 'completed' &&
        !r.id.startsWith('req-seed-') &&
        r.id !== dismissedCompletedId
    );
    return latestCompletedUnreviewed || null;
  }, [requests, selectedRequestId, dismissedCompletedId]);

  // Search elapsed timer
  useEffect(() => {
    if (!activeRequest || activeRequest.status !== 'searching') {
      setElapsedSec(0);
      return;
    }
    const update = () => {
      const sec = Math.max(
        0,
        Math.floor((Date.now() - new Date(activeRequest.createdAt).getTime()) / 1000)
      );
      setElapsedSec(sec);
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [activeRequest?.id, activeRequest?.status, activeRequest?.createdAt]);

  // Keep hero status card visible when request state changes
  useEffect(() => {
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [activeRequest?.id, activeRequest?.status, panelTab]);

  // Compute matching nearby providers client-side for instant map/list feedback
  const matchedProviders = useMemo(() => {
    return providers
      .map((p) => {
        const distanceKm = haversineKm(location.lat, location.lng, p.baseLat ?? p.lat, p.baseLng ?? p.lng);
        const etaMinutes = estimateEtaMinutes(distanceKm, p.avgSpeedKmph);
        const matchesCategory = p.category === serviceType;
        const matchesVehicle = p.vehicleTypes.includes(vehicleType);
        const matchesFuel = serviceType !== 'fuel' || p.fuelTypes.includes(fuelType);
        const matchesSpecialty =
          serviceType !== 'repair' ||
          p.specialties.length === 0 ||
          p.specialties.includes(issueType);
        const eligible =
          matchesCategory && matchesVehicle && matchesFuel && matchesSpecialty && p.isOnline;
        const estimate = computeClientEstimate({
          serviceType,
          vehicleType,
          fuelType,
          fuelLiters,
          issueType,
          provider: p,
        });
        return { ...p, distanceKm, etaMinutes, eligible, estimate };
      })
      .filter((p) => p.category === serviceType)
      .sort((a, b) => {
        if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
        if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
        return a.distanceKm - b.distanceKm;
      });
  }, [providers, location, serviceType, vehicleType, fuelType, fuelLiters, issueType]);

  const eligibleOnline = matchedProviders.filter((p) => p.eligible);
  const eligibleIdSet = useMemo(
    () => (activeRequest ? null : new Set(eligibleOnline.map((p) => p.id))),
    [activeRequest, eligibleOnline]
  );

  const previewEstimate = useMemo(
    () =>
      computeClientEstimate({
        serviceType,
        vehicleType,
        fuelType,
        fuelLiters,
        issueType,
        provider: eligibleOnline[0] || null,
      }),
    [serviceType, vehicleType, fuelType, fuelLiters, issueType, eligibleOnline]
  );

  const livePos = activeRequest ? livePositions[activeRequest.id] : null;
  const liveDistance = livePos?.distanceKm ?? activeRequest?.distanceKm;
  const liveEta = livePos?.etaMinutes ?? activeRequest?.etaMinutes;

  const handleSelectPreset = (preset) => {
    setLocation({ lat: preset.lat, lng: preset.lng });
    setLandmark(`${preset.label}, ${preset.area}`);
    setErrorMsg('');
  };

  const handleMapLocationChange = ({ lat, lng, fromMapClick }) => {
    setLocation({ lat, lng });
    if (fromMapClick) {
      setLandmark(`Pinned spot (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
    }
    setErrorMsg('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const created = await onCreateRequest({
        customerName,
        customerPhone,
        serviceType,
        vehicleType,
        vehicleLabel,
        fuelType: serviceType === 'fuel' ? fuelType : null,
        fuelLiters: serviceType === 'fuel' ? Number(fuelLiters) : null,
        issueType: serviceType === 'repair' ? issueType : null,
        issueNotes,
        landmark,
        customerLat: location.lat,
        customerLng: location.lng,
      });
      setSelectedRequestId(created.id);
      setDismissedCompletedId(null);
      setReviewRating(5);
      setReviewComment('');
      setPanelTab('request');
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async () => {
    if (!activeRequest) return;
    setActionBusy(true);
    setErrorMsg('');
    try {
      await onCancelRequest(activeRequest.id, 'Customer cancelled request', 'customer');
      setSelectedRequestId(null);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setActionBusy(false);
    }
  };

  const handleSimulateAccept = async () => {
    if (!activeRequest) return;
    setActionBusy(true);
    setErrorMsg('');
    try {
      await onSimulateAccept(activeRequest.id);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setActionBusy(false);
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!activeRequest) return;
    setActionBusy(true);
    try {
      await onSubmitReview(activeRequest.id, reviewRating, reviewComment);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setActionBusy(false);
    }
  };

  const handleCopyOtp = () => {
    if (!activeRequest?.otpCode) return;
    navigator.clipboard?.writeText(activeRequest.otpCode).catch(() => {});
    setCopiedOtp(true);
    setTimeout(() => setCopiedOtp(false), 1600);
  };

  const pastRequests = requests.filter((r) => !ACTIVE_STATUSES.includes(r.status));
  const stepIndex = activeRequest
    ? PROGRESS_STEPS.findIndex((s) => s.key === activeRequest.status)
    : -1;

  return (
    <div
      className={`flex flex-col ${
        compact ? 'h-full' : 'lg:flex-row h-[calc(100vh-56px)]'
      } bg-slate-50 overflow-hidden`}
    >
      {/* Left Control Rail */}
      <aside
        className={`flex flex-col border-slate-200 bg-white ${
          compact
            ? 'h-[60%] border-b overflow-hidden'
            : 'w-full lg:w-[430px] xl:w-[450px] shrink-0 lg:border-r h-[56vh] lg:h-full overflow-hidden'
        }`}
      >
        {/* Rail Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5 bg-slate-50/70">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-slate-900 text-orange-400">
              <Zap className="h-3.5 w-3.5" />
            </span>
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
              Customer Portal
            </h2>
          </div>

          <div className="flex rounded-lg bg-slate-200/70 p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setPanelTab('request')}
              className={`rounded-md px-2.5 py-1 transition cursor-pointer ${
                panelTab === 'request' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {activeRequest ? 'Live Rescue' : 'New Request'}
            </button>
            <button
              type="button"
              onClick={() => setPanelTab('history')}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 transition cursor-pointer ${
                panelTab === 'history' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              <History className="h-3 w-3" />
              History ({pastRequests.length})
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div
          ref={scrollBodyRef}
          className={`flex-1 overflow-y-auto ${compact ? 'p-3 space-y-3' : 'p-3.5 space-y-3.5'}`}
        >
          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {panelTab === 'history' ? (
            <div className="space-y-2.5">
              {pastRequests.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-xs text-slate-500">
                  No past requests yet.
                </div>
              ) : (
                pastRequests.map((req) => {
                  const meta = STATUS_META[req.status] || STATUS_META.completed;
                  const isFuel = req.serviceType === 'fuel';
                  return (
                    <div
                      key={req.id}
                      className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs hover:border-slate-300 transition"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                              isFuel
                                ? 'bg-orange-100 text-orange-600'
                                : 'bg-blue-100 text-blue-600'
                            }`}
                          >
                            {isFuel ? (
                              <Fuel className="h-3.5 w-3.5" />
                            ) : (
                              <Wrench className="h-3.5 w-3.5" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-slate-900 truncate">
                              {isFuel
                                ? `${req.fuelLiters}L ${req.fuelType === 'diesel' ? 'Diesel' : 'Petrol'} Delivery`
                                : ISSUE_LABELS[req.issueType] || 'Vehicle Repair'}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">
                              {req.code} · {timeAgo(req.createdAt)}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${meta.badge}`}
                        >
                          {meta.short}
                        </span>
                      </div>
                      <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px]">
                        <div className="flex items-center gap-1.5 min-w-0 pr-2">
                          <span className="text-slate-600 truncate">
                            {req.assignedProvider?.shortName || 'No provider assigned'}
                          </span>
                          {req.paymentStatus === 'paid' && (
                            <button
                              type="button"
                              onClick={() => onOpenCheckout?.(req)}
                              className="shrink-0 rounded bg-emerald-100 px-1.5 py-0.5 text-[9px] font-extrabold text-emerald-700 hover:bg-emerald-200 cursor-pointer"
                            >
                              PAID · {req.paymentMethod?.toUpperCase() || 'UPI'}
                            </button>
                          )}
                          {req.paymentStatus === 'cash_on_delivery' && (
                            <span className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-800">
                              COD
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {req.rating && (
                            <span className="inline-flex items-center gap-0.5 font-bold text-amber-600">
                              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                              {req.rating}
                            </span>
                          )}
                          <span className="font-extrabold text-slate-900 tabular-nums">
                            {formatINR(req.estimatedTotal)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : activeRequest ? (
            /* ================= ACTIVE REQUEST / TRACKING ================= */
            <div className="space-y-4">
              {/* Top Status Hero */}
              <div
                className={`rounded-2xl p-4 text-white shadow-md ${
                  activeRequest.status === 'completed'
                    ? 'bg-gradient-to-br from-emerald-600 to-teal-700'
                    : activeRequest.status === 'searching'
                      ? 'bg-gradient-to-br from-slate-900 via-slate-800 to-orange-950'
                      : 'bg-gradient-to-br from-slate-900 to-slate-800'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-white/15 px-2 py-0.5 text-[10px] font-extrabold tracking-wider">
                        {activeRequest.code}
                      </span>
                      <span className="text-[11px] font-semibold text-white/80">
                        {activeRequest.vehicleType === 'two_wheeler' ? 'Two-Wheeler' : 'Four-Wheeler'}
                      </span>
                    </div>
                    <h3 className="mt-2 text-lg font-extrabold tracking-tight">
                      {STATUS_META[activeRequest.status]?.label}
                    </h3>
                    <p className="text-xs text-white/80 mt-0.5">
                      {activeRequest.serviceType === 'fuel'
                        ? `${activeRequest.fuelLiters}L ${
                            activeRequest.fuelType === 'diesel' ? 'Diesel' : 'Petrol'
                          } Emergency Delivery`
                        : ISSUE_LABELS[activeRequest.issueType] || 'Roadside Mechanical Repair'}
                    </p>
                  </div>

                  {activeRequest.status === 'searching' ? (
                    <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-orange-500/20 border border-orange-400/40">
                      <div className="resq-radar-sweep absolute inset-0 rounded-full border-2 border-transparent border-t-orange-400" />
                      <span className="text-xs font-extrabold tabular-nums text-orange-300">
                        {elapsedSec}s
                      </span>
                    </div>
                  ) : activeRequest.status === 'en_route' || activeRequest.status === 'accepted' ? (
                    <div className="rounded-xl bg-white/12 px-3 py-2 text-right backdrop-blur-xs border border-white/10">
                      <div className="text-xl font-extrabold leading-none tabular-nums">
                        {liveEta ?? activeRequest.etaMinutes ?? '—'}
                        <span className="text-xs font-semibold ml-0.5">m</span>
                      </div>
                      <div className="text-[10px] text-white/75 tabular-nums mt-0.5">
                        {liveDistance != null ? `${Number(liveDistance).toFixed(1)} km` : 'Calculating'}
                      </div>
                    </div>
                  ) : activeRequest.status === 'completed' ? (
                    <CheckCircle2 className="h-10 w-10 text-emerald-200 shrink-0" />
                  ) : (
                    <ShieldCheck className="h-9 w-9 text-emerald-400 shrink-0" />
                  )}
                </div>

                {/* Progress Stepper (when accepted or later) */}
                {stepIndex >= 0 && (
                  <div className="mt-4 pt-3 border-t border-white/15">
                    <div className="grid grid-cols-5 gap-1">
                      {PROGRESS_STEPS.map((step, i) => {
                        const done = i <= stepIndex;
                        return (
                          <div key={step.key} className="flex flex-col items-center gap-1">
                            <div
                              className={`h-1.5 w-full rounded-full transition-all ${
                                done ? 'bg-orange-400' : 'bg-white/20'
                              }`}
                            />
                            <span
                              className={`text-[9px] font-bold uppercase tracking-wide ${
                                done ? 'text-white' : 'text-white/45'
                              }`}
                            >
                              {step.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Searching State: Candidate Broadcast Matrix */}
              {activeRequest.status === 'searching' && (
                <div className="rounded-2xl border border-orange-200 bg-orange-50/60 p-3.5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-extrabold text-slate-900">
                        Broadcasting to {activeRequest.candidateIds.length} nearby providers
                      </p>
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        Open the <strong>Provider</strong> tab (or use Split Demo) to accept this request live, just like Rapido/Zomato!
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    {activeRequest.candidateIds.map((cid) => {
                      const prov = providers.find((p) => p.id === cid);
                      const declined = activeRequest.rejectedIds?.includes(cid);
                      if (!prov) return null;
                      const dist = haversineKm(
                        activeRequest.customerLat,
                        activeRequest.customerLng,
                        prov.baseLat ?? prov.lat,
                        prov.baseLng ?? prov.lng
                      );
                      return (
                        <div
                          key={cid}
                          className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
                            declined
                              ? 'border-slate-200 bg-slate-100/80 text-slate-400'
                              : 'border-white bg-white shadow-2xs text-slate-800'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="font-bold truncate">{prov.shortName}</p>
                            <p className="text-[10px] text-slate-500 tabular-nums">
                              {dist.toFixed(1)} km · ★ {prov.rating.toFixed(1)}
                            </p>
                          </div>
                          {declined ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-600">
                              Declined
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                              <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-ping" />
                              Ringing
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleSimulateAccept}
                      disabled={actionBusy}
                      className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2.5 text-xs font-bold text-white hover:bg-slate-800 transition disabled:opacity-50 cursor-pointer"
                    >
                      {actionBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5 text-orange-400" />
                      )}
                      Auto-Match Demo Provider
                    </button>
                    <button
                      type="button"
                      onClick={handleCancel}
                      disabled={actionBusy}
                      className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-bold text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Assigned Provider Card + OTP */}
              {activeRequest.assignedProvider && (
                <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs space-y-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white font-extrabold shadow-xs"
                      style={{ backgroundColor: activeRequest.assignedProvider.avatarColor }}
                    >
                      {activeRequest.serviceType === 'fuel' ? (
                        <Fuel className="h-5 w-5" />
                      ) : (
                        <Wrench className="h-5 w-5" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-extrabold text-slate-900 truncate">
                        {activeRequest.assignedProvider.name}
                      </p>
                      <p className="text-[11px] font-medium text-slate-500 truncate">
                        {activeRequest.assignedProvider.fleetLabel}
                      </p>
                      <div className="flex items-center gap-2 mt-0.5 text-[11px]">
                        <span className="inline-flex items-center gap-0.5 font-bold text-amber-600">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                          {activeRequest.assignedProvider.rating.toFixed(1)}
                        </span>
                        <span className="text-slate-300">•</span>
                        <span className="text-slate-600 tabular-nums">
                          {activeRequest.assignedProvider.phone}
                        </span>
                      </div>
                    </div>
                    <a
                      href={`tel:${activeRequest.assignedProvider.phone}`}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition"
                      title="Call provider"
                    >
                      <Phone className="h-4 w-4" />
                    </a>
                  </div>

                  {/* Handshake OTP */}
                  {activeRequest.status !== 'completed' && (
                    <div className="flex items-center justify-between rounded-xl bg-slate-50 border border-slate-200 px-3 py-2.5">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          Share OTP on Arrival
                        </p>
                        <p className="text-[11px] text-slate-600">Verify responder before service starts</p>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyOtp}
                        className="flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-extrabold tracking-[0.22em] text-orange-400 tabular-nums cursor-pointer hover:bg-slate-800"
                        title="Copy OTP"
                      >
                        {activeRequest.otpCode}
                        {copiedOtp ? (
                          <Check className="h-3.5 w-3.5 text-emerald-400 tracking-normal" />
                        ) : (
                          <Copy className="h-3.5 w-3.5 text-slate-400 tracking-normal" />
                        )}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Rating Card when Completed */}
              {activeRequest.status === 'completed' && (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-3">
                  {activeRequest.rating ? (
                    <div className="text-center space-y-1">
                      <p className="text-xs font-extrabold text-emerald-900">
                        Thanks for rating {activeRequest.assignedProvider?.shortName}!
                      </p>
                      <div className="flex justify-center gap-1">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            className={`h-5 w-5 ${
                              n <= activeRequest.rating
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-slate-300'
                            }`}
                          />
                        ))}
                      </div>
                      {activeRequest.reviewComment && (
                        <p className="text-[11px] text-slate-600 italic">
                          &ldquo;{activeRequest.reviewComment}&rdquo;
                        </p>
                      )}
                    </div>
                  ) : (
                    <form onSubmit={handleReviewSubmit} className="space-y-2.5">
                      <p className="text-xs font-extrabold text-emerald-950">
                        Rate your roadside rescue experience
                      </p>
                      <div className="flex items-center gap-1.5">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setReviewRating(n)}
                            className="p-0.5 cursor-pointer"
                          >
                            <Star
                              className={`h-6 w-6 transition ${
                                n <= reviewRating
                                  ? 'fill-amber-400 text-amber-400 scale-105'
                                  : 'text-slate-300 hover:text-amber-300'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        value={reviewComment}
                        onChange={(e) => setReviewComment(e.target.value)}
                        placeholder="Quick note (optional)..."
                        className="w-full rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={actionBusy}
                        className="w-full rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition cursor-pointer"
                      >
                        Submit Rating
                      </button>
                    </form>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setDismissedCompletedId(activeRequest.id);
                      setSelectedRequestId(null);
                    }}
                    className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-2.5 text-xs font-bold text-white hover:bg-slate-800 transition cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    Request New Assistance
                  </button>
                </div>
              )}

              {/* Price Breakdown */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs space-y-1.5">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
                  Fare Breakdown
                </p>
                <div className="flex justify-between text-slate-600">
                  <span>
                    {activeRequest.serviceType === 'fuel'
                      ? `${activeRequest.fuelLiters}L ${activeRequest.fuelType === 'diesel' ? 'Diesel' : 'Petrol'}`
                      : 'Mechanic Dispatch / Callout'}
                  </span>
                  <span className="font-semibold tabular-nums">
                    {formatINR(activeRequest.estimatedSubtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>
                    {activeRequest.serviceType === 'fuel'
                      ? 'Express Fuel Delivery Fee'
                      : 'Estimated Repair Charge'}
                  </span>
                  <span className="font-semibold tabular-nums">
                    {formatINR(activeRequest.estimatedFee)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Platform &amp; Safety Fee</span>
                  <span className="font-semibold tabular-nums">
                    {formatINR(activeRequest.platformFee)}
                  </span>
                </div>
                {activeRequest.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-bold">
                    <span>Promo ({activeRequest.promoCode})</span>
                    <span className="tabular-nums">-{formatINR(activeRequest.discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-extrabold text-slate-900">
                  <span>{activeRequest.paymentStatus === 'paid' ? 'Total Paid' : 'Total Payable'}</span>
                  <span className="tabular-nums">{formatINR(activeRequest.estimatedTotal)}</span>
                </div>

                {/* Mock UPI / Card / Cash Checkout Bar */}
                {activeRequest.status !== 'cancelled' && (
                  <div className="pt-2">
                    {activeRequest.paymentStatus === 'paid' ? (
                      <button
                        type="button"
                        onClick={() => onOpenCheckout?.(activeRequest)}
                        className="w-full flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-extrabold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                      >
                        <span className="flex items-center gap-1.5">
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                          Paid via {activeRequest.paymentMethod?.toUpperCase()} ({activeRequest.paymentRef})
                        </span>
                        <span className="inline-flex items-center gap-1 underline">
                          <Receipt className="h-3.5 w-3.5" /> Receipt
                        </span>
                      </button>
                    ) : activeRequest.paymentStatus === 'cash_on_delivery' ? (
                      <button
                        type="button"
                        onClick={() => onOpenCheckout?.(activeRequest)}
                        className="w-full flex items-center justify-between rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100 cursor-pointer"
                      >
                        <span className="flex items-center gap-1.5">
                          <Banknote className="h-4 w-4 text-amber-600" />
                          Cash on Delivery selected
                        </span>
                        <span className="underline text-orange-700">Pay online</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpenCheckout?.(activeRequest)}
                        className="w-full flex items-center justify-center gap-2 rounded-xl bg-slate-900 py-2.5 text-xs font-extrabold text-white hover:bg-slate-800 shadow-xs transition cursor-pointer"
                      >
                        <CreditCard className="h-4 w-4 text-orange-400" />
                        Pay {formatINR(activeRequest.estimatedTotal)} · UPI / Card / Cash
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Live Timeline */}
              {activeRequest.events?.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                    Live Activity Log
                  </p>
                  <div className="space-y-2 border-l-2 border-slate-200 pl-3 ml-1.5">
                    {[...activeRequest.events].reverse().map((ev) => (
                      <div key={ev.id} className="relative text-[11px]">
                        <span className="absolute -left-[17px] top-1 h-2 w-2 rounded-full bg-orange-500 ring-2 ring-white" />
                        <p className="font-semibold text-slate-800 leading-snug">{ev.message}</p>
                        <p className="text-[10px] text-slate-400 tabular-nums">
                          {formatTime(ev.createdAt)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Cancel option before service begins */}
              {['accepted', 'en_route'].includes(activeRequest.status) && (
                <button
                  type="button"
                  onClick={handleCancel}
                  disabled={actionBusy}
                  className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-white py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Cancel Request
                </button>
              )}
            </div>
          ) : (
            /* ================= NEW EMERGENCY REQUEST FORM ================= */
            <form id="roadresq-request-form" onSubmit={handleSubmit} className={compact ? 'space-y-3' : 'space-y-3.5'}>
              {/* 1. Breakdown Location */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-orange-600" />
                    Breakdown Location
                  </label>
                  <button
                    type="button"
                    onClick={handleUseGps}
                    disabled={locatingGps}
                    className="inline-flex items-center gap-1 rounded-full bg-orange-50 border border-orange-200 px-2.5 py-0.5 text-[10px] font-extrabold text-orange-700 hover:bg-orange-100 transition cursor-pointer disabled:opacity-60"
                    title="Use browser GPS & discover real nearby petrol stations and mechanics via OpenStreetMap Overpass"
                  >
                    {locatingGps ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <LocateFixed className="h-3 w-3" />
                    )}
                    {locatingGps ? 'Locating…' : 'Use My GPS'}
                  </button>
                </div>

                {gpsBanner && (
                  <div
                    className={`rounded-lg border px-2.5 py-1.5 text-[10px] font-semibold ${
                      gpsBanner.tone === 'ok'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'border-amber-200 bg-amber-50 text-amber-800'
                    }`}
                  >
                    {gpsBanner.text}
                  </div>
                )}

                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {presets.slice(0, 5).map((preset) => {
                    const selected =
                      Math.abs(location.lat - preset.lat) < 0.0005 &&
                      Math.abs(location.lng - preset.lng) < 0.0005;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleSelectPreset(preset)}
                        className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                          selected
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300'
                        }`}
                      >
                        {preset.label.split(' ')[0]}
                      </button>
                    );
                  })}
                </div>

                <input
                  type="text"
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  placeholder="Exact landmark (e.g., Near Domlur flyover)"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 focus:border-orange-500 focus:bg-white focus:outline-none"
                />
              </div>

              {/* 2. Vehicle Type & Saved Garage */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                    Vehicle Type
                  </label>
                  <button
                    type="button"
                    onClick={() => onOpenAuth?.()}
                    className="inline-flex items-center gap-1 text-[10px] font-bold text-orange-600 hover:underline cursor-pointer"
                  >
                    <UserRound className="h-3 w-3" />
                    {user ? `Garage (${vehicles.length})` : 'Sign in for saved'}
                  </button>
                </div>
                {user && vehicles.length > 0 && (
                  <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                    {vehicles.map((v) => {
                      const active = vehicleLabel.startsWith(v.regNumber);
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => applySavedVehicle(v)}
                          className={`shrink-0 inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold cursor-pointer ${
                            active
                              ? 'border-orange-500 bg-orange-50 text-orange-800'
                              : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                          }`}
                        >
                          {v.vehicleType === 'two_wheeler' ? (
                            <Bike className="h-3 w-3" />
                          ) : (
                            <Car className="h-3 w-3" />
                          )}
                          {v.label.split(' ').slice(0, 2).join(' ')}
                        </button>
                      );
                    })}
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'two_wheeler', label: 'Two-Wheeler', sub: 'Bike / Scooter', icon: Bike },
                    { id: 'four_wheeler', label: 'Four-Wheeler', sub: 'Car / SUV / Van', icon: Car },
                  ].map((v) => {
                    const Icon = v.icon;
                    const active = vehicleType === v.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => handleVehicleSwitch(v.id)}
                        className={`flex items-center gap-2.5 rounded-xl border-2 px-3 py-2.5 text-left transition cursor-pointer ${
                          active
                            ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <Icon
                          className={`h-5 w-5 shrink-0 ${
                            active ? 'text-orange-400' : 'text-slate-500'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold leading-tight">{v.label}</div>
                          <div
                            className={`text-[10px] ${
                              active ? 'text-slate-300' : 'text-slate-500'
                            }`}
                          >
                            {v.sub}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Service Selection */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                  Assistance Needed
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setServiceType('fuel')}
                    className={`flex flex-col items-start rounded-xl border-2 p-3 transition cursor-pointer ${
                      serviceType === 'fuel'
                        ? 'border-orange-500 bg-orange-50 text-orange-950 shadow-xs'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-orange-200'
                    }`}
                  >
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                        serviceType === 'fuel'
                          ? 'bg-orange-600 text-white'
                          : 'bg-orange-100 text-orange-600'
                      }`}
                    >
                      <Fuel className="h-4 w-4" />
                    </span>
                    <span className="mt-2 text-xs font-extrabold">Fuel Assistance</span>
                    <span className="text-[10px] text-slate-500">Petrol / Diesel delivery</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setServiceType('repair')}
                    className={`flex flex-col items-start rounded-xl border-2 p-3 transition cursor-pointer ${
                      serviceType === 'repair'
                        ? 'border-blue-600 bg-blue-50 text-blue-950 shadow-xs'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-blue-200'
                    }`}
                  >
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                        serviceType === 'repair'
                          ? 'bg-blue-600 text-white'
                          : 'bg-blue-100 text-blue-600'
                      }`}
                    >
                      <Wrench className="h-4 w-4" />
                    </span>
                    <span className="mt-2 text-xs font-extrabold">Vehicle Repair</span>
                    <span className="text-[10px] text-slate-500">Puncture, battery, engine</span>
                  </button>
                </div>
              </div>

              {/* 4. Service Details */}
              {serviceType === 'fuel' ? (
                <div className="rounded-2xl border border-orange-200/80 bg-orange-50/40 p-3 space-y-3">
                  <div className="flex items-center gap-2">
                    {[
                      { id: 'petrol', label: 'Petrol' },
                      { id: 'diesel', label: 'Diesel' },
                    ].map((f) => {
                      const active = fuelType === f.id;
                      const isDieselOn2W = f.id === 'diesel' && vehicleType === 'two_wheeler';
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setFuelType(f.id)}
                          disabled={isDieselOn2W}
                          title={
                            isDieselOn2W
                              ? 'Diesel is available for four-wheelers only'
                              : undefined
                          }
                          className={`flex-1 rounded-xl border py-2 text-xs font-extrabold transition cursor-pointer ${
                            active
                              ? 'border-orange-600 bg-orange-600 text-white shadow-xs'
                              : isDieselOn2W
                                ? 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
                                : 'border-orange-200 bg-white text-slate-700 hover:border-orange-300'
                          }`}
                        >
                          {f.label}
                          {isDieselOn2W && (
                            <span className="block text-[9px] font-medium">4-Wheeler only</span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[11px] font-bold text-slate-700">Quantity</span>
                      <span className="text-xs font-extrabold text-orange-700 tabular-nums">
                        {fuelLiters} Litres · ~₹{previewEstimate.unitPrice}/L
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(vehicleType === 'two_wheeler' ? [1, 2, 3, 5] : [2, 5, 10, 15]).map(
                        (ltr) => (
                          <button
                            key={ltr}
                            type="button"
                            onClick={() => setFuelLiters(ltr)}
                            className={`rounded-lg border py-1.5 text-xs font-extrabold tabular-nums transition cursor-pointer ${
                              fuelLiters === ltr
                                ? 'border-slate-900 bg-slate-900 text-white'
                                : 'border-orange-200 bg-white text-slate-700 hover:border-orange-400'
                            }`}
                          >
                            {ltr}L
                          </button>
                        )
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-blue-200/80 bg-blue-50/40 p-3 space-y-2.5">
                  <span className="text-[11px] font-bold text-slate-700 block">
                    What&apos;s the issue?
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {REPAIR_ISSUES.map((issue) => {
                      const active = issueType === issue.id;
                      return (
                        <button
                          key={issue.id}
                          type="button"
                          onClick={() => setIssueType(issue.id)}
                          className={`rounded-xl border px-2.5 py-2 text-left transition cursor-pointer ${
                            active
                              ? 'border-blue-600 bg-blue-600 text-white shadow-xs'
                              : 'border-blue-100 bg-white text-slate-800 hover:border-blue-300'
                          }`}
                        >
                          <div className="text-[11px] font-extrabold leading-tight">
                            {issue.label}
                          </div>
                          <div
                            className={`text-[9px] mt-0.5 tabular-nums ${
                              active ? 'text-blue-100' : 'text-slate-500'
                            }`}
                          >
                            From{' '}
                            {formatINR(
                              vehicleType === 'four_wheeler'
                                ? issue.fourWheelerFee
                                : issue.twoWheelerFee
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <textarea
                    rows={2}
                    value={issueNotes}
                    onChange={(e) => setIssueNotes(e.target.value)}
                    placeholder="Optional note for mechanic (e.g., Rear tyre flat, tubeless)"
                    className="w-full rounded-xl border border-blue-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none resize-none"
                  />
                </div>
              )}

              {/* Optional Contact & Vehicle Tag */}
              {!compact && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Your Name"
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium focus:border-slate-400 focus:bg-white focus:outline-none"
                  />
                  <input
                    type="text"
                    value={vehicleLabel}
                    onChange={(e) => setVehicleLabel(e.target.value)}
                    placeholder="Vehicle No. / Model"
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium focus:border-slate-400 focus:bg-white focus:outline-none"
                  />
                </div>
              )}

              {/* Nearby Matched Providers Preview */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                    Nearby {serviceType === 'fuel' ? 'Stations' : 'Mechanics'}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      eligibleOnline.length > 0
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {eligibleOnline.length} online ready
                  </span>
                </div>

                {eligibleOnline.length === 0 ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11px] text-amber-800">
                    No matching providers are currently online. Switch to the Provider tab and toggle one online.
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {eligibleOnline.slice(0, compact ? 2 : 3).map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 truncate">{p.shortName}</p>
                          <p className="text-[10px] text-slate-500 flex items-center gap-1.5 tabular-nums">
                            <span>{p.distanceKm.toFixed(1)} km</span>
                            <span>•</span>
                            <span className="inline-flex items-center gap-0.5 text-emerald-700 font-semibold">
                              <Clock className="h-2.5 w-2.5" />~{p.etaMinutes} min
                            </span>
                            <span>•</span>
                            <span className="inline-flex items-center gap-0.5 text-amber-600 font-semibold">
                              <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" />
                              {p.rating.toFixed(1)}
                            </span>
                          </p>
                        </div>
                        <span className="text-xs font-extrabold text-slate-900 tabular-nums shrink-0 pl-2">
                          {formatINR(p.estimate.total)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </form>
          )}
        </div>

        {/* Pinned CTA Footer (always visible without scrolling!) */}
        {panelTab === 'request' && !activeRequest && (
          <div className="shrink-0 border-t border-slate-200/80 bg-white px-3.5 py-2.5 shadow-[0_-6px_16px_-6px_rgba(15,23,42,0.08)]">
            <button
              type="submit"
              form="roadresq-request-form"
              disabled={submitting || eligibleOnline.length === 0}
              className={`w-full flex items-center justify-between rounded-2xl px-4 py-3 text-sm font-extrabold text-white shadow-lg transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                serviceType === 'fuel'
                  ? 'bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-500 hover:to-red-500 shadow-orange-500/25'
                  : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 shadow-blue-500/25'
              }`}
            >
              <span className="flex items-center gap-2">
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Navigation className="h-4 w-4" />
                )}
                Request {serviceType === 'fuel' ? 'Fuel Now' : 'Mechanic Now'}
              </span>
              <span className="flex items-center gap-1 rounded-lg bg-white/20 px-2.5 py-1 text-xs tabular-nums">
                ~{formatINR(previewEstimate.total)}
                <ChevronRight className="h-3.5 w-3.5" />
              </span>
            </button>
          </div>
        )}
      </aside>

      {/* Interactive Live Map */}
      <main className={`relative flex-1 ${compact ? 'h-[40%]' : 'h-[44vh] lg:h-full'}`}>
        <MapView
          providers={providers}
          eligibleProviderIds={eligibleIdSet}
          customerLocation={location}
          draggableCustomer={!activeRequest}
          onCustomerLocationChange={handleMapLocationChange}
          activeRequest={activeRequest}
          liveProviderPos={livePos}
          mode="customer"
          heightClass="h-full"
          showLegend={!compact}
        />

        {/* Floating hint pill */}
        {!activeRequest && (
          <div className="pointer-events-none absolute top-3 left-3 z-[400] max-w-[260px] rounded-xl border border-slate-200/90 bg-white/94 px-3 py-2 shadow-md backdrop-blur-sm">
            <p className="text-[11px] font-extrabold text-slate-900 flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-orange-500" />
              {eligibleOnline.length} {serviceType === 'fuel' ? 'petrol stations' : 'mechanics'} nearby
            </p>
            <p className="text-[10px] text-slate-500 mt-0.5">
              Click anywhere on map or drag the black pin to set breakdown location.
            </p>
          </div>
        )}

        {/* Live ETA Banner on Map when responder en route */}
        {activeRequest && ['accepted', 'en_route', 'arrived'].includes(activeRequest.status) && (
          <div className="absolute top-3 left-3 z-[400] rounded-2xl border border-slate-700/80 bg-slate-950/92 px-3.5 py-2.5 text-white shadow-xl backdrop-blur-md">
            <div className="flex items-center gap-3">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  activeRequest.status === 'arrived'
                    ? 'bg-emerald-400'
                    : 'bg-orange-400 animate-ping'
                }`}
              />
              <div>
                <p className="text-xs font-extrabold leading-tight">
                  {activeRequest.status === 'arrived'
                    ? `${activeRequest.assignedProvider?.shortName} has arrived!`
                    : activeRequest.status === 'en_route'
                      ? `${activeRequest.assignedProvider?.shortName} is moving toward you`
                      : `${activeRequest.assignedProvider?.shortName} accepted`}
                </p>
                <p className="text-[10px] text-slate-300 tabular-nums mt-0.5">
                  {activeRequest.status === 'arrived'
                    ? `Share OTP ${activeRequest.otpCode} to begin service`
                    : `${Number(liveDistance ?? 0).toFixed(2)} km away · ETA ~${liveEta ?? '—'} min`}
                </p>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
