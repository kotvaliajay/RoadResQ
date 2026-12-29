import React, { useMemo, useState } from 'react';
import {
  Fuel,
  Wrench,
  Power,
  Star,
  MapPin,
  CheckCircle2,
  XCircle,
  Navigation,
  ShieldCheck,
  IndianRupee,
  Clock,
  Phone,
  BellRing,
  Bike,
  Car,
  AlertTriangle,
  Loader2,
  Flag,
} from 'lucide-react';
import MapView from './MapView.jsx';
import {
  ISSUE_LABELS,
  STATUS_META,
  ACTIVE_STATUSES,
  formatINR,
  timeAgo,
  haversineKm,
  estimateEtaMinutes,
} from '../lib/constants.js';

export default function ProviderView({
  providers,
  requests,
  selectedProviderId,
  onSelectProvider,
  livePositions,
  onToggleAvailability,
  onAcceptRequest,
  onRejectRequest,
  onAdvanceStatus,
  onCancelRequest,
  lockedMode = false,
  compact = false,
}) {
  const [busyId, setBusyId] = useState(null);
  const [otpInput, setOtpInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [showOtherRequests, setShowOtherRequests] = useState(false);

  const selectedProvider = useMemo(
    () => providers.find((p) => p.id === selectedProviderId) || providers[0] || null,
    [providers, selectedProviderId]
  );

  // Incoming searching requests targeted at this provider
  const { myIncoming, otherIncoming } = useMemo(() => {
    if (!selectedProvider) return { myIncoming: [], otherIncoming: [] };
    const searching = requests.filter((r) => r.status === 'searching');
    const mine = [];
    const others = [];

    for (const req of searching) {
      const rejected = req.rejectedIds?.includes(selectedProvider.id);
      const isCandidate = req.candidateIds?.includes(selectedProvider.id);
      if (isCandidate && !rejected) {
        mine.push(req);
      } else if (!rejected) {
        others.push(req);
      }
    }
    return { myIncoming: mine, otherIncoming: others };
  }, [requests, selectedProvider]);

  // Currently assigned active job for this provider
  const activeJob = useMemo(() => {
    if (!selectedProvider) return null;
    return (
      requests.find(
        (r) =>
          r.assignedProviderId === selectedProvider.id &&
          ACTIVE_STATUSES.includes(r.status)
      ) || null
    );
  }, [requests, selectedProvider]);

  const completedJobs = useMemo(() => {
    if (!selectedProvider) return [];
    return requests.filter(
      (r) => r.assignedProviderId === selectedProvider.id && r.status === 'completed'
    );
  }, [requests, selectedProvider]);

  const fuelProviders = providers.filter((p) => p.category === 'fuel');
  const repairProviders = providers.filter((p) => p.category === 'repair');

  const handleToggleOnline = async () => {
    if (!selectedProvider) return;
    setErrorMsg('');
    setBusyId('toggle');
    try {
      await onToggleAvailability(selectedProvider.id, !selectedProvider.isOnline);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleAccept = async (reqId) => {
    if (!selectedProvider) return;
    setErrorMsg('');
    setBusyId(reqId);
    try {
      await onAcceptRequest(reqId, selectedProvider.id);
      setOtpInput('');
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (reqId) => {
    if (!selectedProvider) return;
    setErrorMsg('');
    setBusyId(reqId);
    try {
      await onRejectRequest(reqId, selectedProvider.id);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleStatusStep = async (nextStatus, extraOtp = undefined) => {
    if (!activeJob || !selectedProvider) return;
    setErrorMsg('');
    setBusyId(activeJob.id);
    try {
      await onAdvanceStatus(activeJob.id, {
        status: nextStatus,
        providerId: selectedProvider.id,
        otp: extraOtp,
      });
      if (nextStatus === 'in_service') setOtpInput('');
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleCancelJob = async () => {
    if (!activeJob) return;
    setErrorMsg('');
    setBusyId(activeJob.id);
    try {
      await onCancelRequest(activeJob.id, 'Provider unable to reach location', 'provider');
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const livePos = activeJob ? livePositions[activeJob.id] : null;
  const liveDist = livePos?.distanceKm ?? activeJob?.distanceKm;
  const liveEta = livePos?.etaMinutes ?? activeJob?.etaMinutes;

  if (!selectedProvider) return null;

  const isFuelProvider = selectedProvider.category === 'fuel';

  return (
    <div
      className={`flex flex-col ${
        compact ? 'h-full' : 'lg:flex-row h-[calc(100vh-56px)]'
      } bg-slate-50 overflow-hidden`}
    >
      {/* Left Dispatch Console */}
      <aside
        className={`flex flex-col border-slate-200 bg-white ${
          compact
            ? 'h-[62%] border-b overflow-hidden'
            : 'w-full lg:w-[440px] xl:w-[460px] shrink-0 lg:border-r h-[58vh] lg:h-full overflow-hidden'
        }`}
      >
        {/* Partner Header & Duty Switch */}
        <div className="border-b border-slate-200 bg-slate-900 px-4 py-3 text-white space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                  isFuelProvider ? 'bg-orange-500' : 'bg-blue-600'
                }`}
              >
                {isFuelProvider ? (
                  <Fuel className="h-4 w-4 text-white" />
                ) : (
                  <Wrench className="h-4 w-4 text-white" />
                )}
              </span>
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-300">
                Provider Console
              </span>
            </div>

            <button
              type="button"
              onClick={handleToggleOnline}
              disabled={busyId === 'toggle'}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold transition cursor-pointer ${
                selectedProvider.isOnline
                  ? 'bg-emerald-500 text-white shadow-sm shadow-emerald-500/30 hover:bg-emerald-400'
                  : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
              }`}
            >
              <Power className="h-3 w-3" />
              {selectedProvider.isOnline ? 'ON DUTY' : 'OFFLINE'}
            </button>
          </div>

          {lockedMode ? (
            <div className="rounded-xl border border-slate-700/80 bg-slate-800/80 px-3 py-2">
              <p className="text-xs font-extrabold text-white truncate">{selectedProvider.name}</p>
              <p className="text-[10px] text-slate-400 truncate mt-0.5">
                {selectedProvider.phone} · {selectedProvider.landmark}
              </p>
            </div>
          ) : (
            <select
              value={selectedProvider.id}
              onChange={(e) => {
                onSelectProvider(e.target.value);
                setErrorMsg('');
              }}
              aria-label="Switch active service provider"
              className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-bold text-white focus:border-orange-500 focus:outline-none cursor-pointer"
            >
              <optgroup label="Petrol Stations (Fuel Assistance)">
                {fuelProviders.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.isOnline ? '● ' : '○ '}
                    {p.name}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Mechanics & Repair Shops">
                {repairProviders.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.isOnline ? '● ' : '○ '}
                    {p.name}
                  </option>
                ))}
              </optgroup>
            </select>
          )}

          {/* Compact Provider KPI Strip */}
          <div className="grid grid-cols-3 gap-2 pt-0.5">
            <div className="rounded-lg bg-slate-800/80 px-2.5 py-1.5">
              <p className="text-[10px] text-slate-400 font-semibold">Completed</p>
              <p className="text-sm font-extrabold tabular-nums">{selectedProvider.completedJobs}</p>
            </div>
            <div className="rounded-lg bg-slate-800/80 px-2.5 py-1.5">
              <p className="text-[10px] text-slate-400 font-semibold">Earnings</p>
              <p className="text-sm font-extrabold text-emerald-400 tabular-nums">
                {formatINR(selectedProvider.totalEarnings)}
              </p>
            </div>
            <div className="rounded-lg bg-slate-800/80 px-2.5 py-1.5">
              <p className="text-[10px] text-slate-400 font-semibold">Rating</p>
              <p className="text-sm font-extrabold text-amber-400 flex items-center gap-1 tabular-nums">
                <Star className="h-3 w-3 fill-amber-400" />
                {selectedProvider.rating.toFixed(2)}
              </p>
            </div>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Vehicle/Fuel Capability Badges */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-700">
              {isFuelProvider ? 'Fuel Delivery' : 'Mobile Repair'}
            </span>
            {selectedProvider.vehicleTypes.map((vt) => (
              <span
                key={vt}
                className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-700"
              >
                {vt === 'two_wheeler' ? (
                  <Bike className="h-3 w-3 text-slate-500" />
                ) : (
                  <Car className="h-3 w-3 text-slate-500" />
                )}
                {vt === 'two_wheeler' ? '2-Wheeler' : '4-Wheeler'}
              </span>
            ))}
            {isFuelProvider &&
              selectedProvider.fuelTypes.map((ft) => (
                <span
                  key={ft}
                  className="inline-flex items-center rounded-full bg-orange-50 border border-orange-200 px-2.5 py-1 text-[10px] font-bold text-orange-700 capitalize"
                >
                  {ft}
                </span>
              ))}
          </div>

          {/* ================= ACTIVE ASSIGNED JOB ================= */}
          {activeJob && (
            <div className="rounded-2xl border-2 border-slate-900 bg-white shadow-md overflow-hidden">
              <div className="bg-slate-900 px-3.5 py-2.5 flex items-center justify-between text-white">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-xs font-extrabold">Active Job · {activeJob.code}</span>
                </div>
                <span className="rounded-md bg-white/15 px-2 py-0.5 text-[10px] font-bold">
                  {STATUS_META[activeJob.status]?.short}
                </span>
              </div>

              <div className="p-3.5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-extrabold text-slate-900">
                      {activeJob.serviceType === 'fuel'
                        ? `${activeJob.fuelLiters}L ${
                            activeJob.fuelType === 'diesel' ? 'Diesel' : 'Petrol'
                          } Delivery`
                        : ISSUE_LABELS[activeJob.issueType] || 'Vehicle Repair'}
                    </p>
                    <p className="text-xs font-semibold text-slate-600 mt-0.5">
                      {activeJob.customerName} · {activeJob.vehicleLabel}
                    </p>
                    <p className="text-[11px] text-slate-500 flex items-start gap-1 mt-1">
                      <MapPin className="h-3.5 w-3.5 text-orange-500 shrink-0 mt-0.5" />
                      <span>{activeJob.landmark}</span>
                    </p>
                    {activeJob.issueNotes && (
                      <p className="mt-1.5 rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1.5 text-[11px] text-slate-700 italic">
                        &ldquo;{activeJob.issueNotes}&rdquo;
                      </p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-extrabold text-emerald-700 tabular-nums">
                      {formatINR(activeJob.estimatedTotal)}
                    </p>
                    <span
                      className={`mt-0.5 inline-flex rounded px-1.5 py-0.5 text-[9px] font-extrabold uppercase ${
                        activeJob.paymentStatus === 'paid'
                          ? 'bg-emerald-100 text-emerald-700'
                          : activeJob.paymentStatus === 'cash_on_delivery'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {activeJob.paymentStatus === 'paid'
                        ? `Paid · ${activeJob.paymentMethod}`
                        : activeJob.paymentStatus === 'cash_on_delivery'
                          ? 'Collect Cash'
                          : 'Unpaid'}
                    </span>
                    <div className="mt-1">
                      <a
                        href={`tel:${activeJob.customerPhone}`}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-200"
                      >
                        <Phone className="h-3 w-3" /> Call
                      </a>
                    </div>
                  </div>
                </div>

                {/* Live distance during en_route */}
                {activeJob.status === 'en_route' && (
                  <div className="flex items-center justify-between rounded-xl bg-indigo-50 border border-indigo-200 px-3 py-2 text-xs text-indigo-900">
                    <span className="font-bold flex items-center gap-1.5">
                      <Navigation className="h-3.5 w-3.5 text-indigo-600 animate-pulse" />
                      Live GPS streaming to customer
                    </span>
                    <span className="font-extrabold tabular-nums">
                      {Number(liveDist ?? 0).toFixed(2)} km · ~{liveEta ?? 1}m
                    </span>
                  </div>
                )}

                {/* Context-aware Next Step Controls */}
                {activeJob.status === 'accepted' && (
                  <button
                    type="button"
                    disabled={busyId === activeJob.id}
                    onClick={() => handleStatusStep('en_route')}
                    className="w-full flex items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-xs font-extrabold text-white hover:bg-indigo-700 shadow-sm transition cursor-pointer disabled:opacity-60"
                  >
                    {busyId === activeJob.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Navigation className="h-4 w-4" />
                    )}
                    Start Heading to Customer (Live GPS)
                  </button>
                )}

                {activeJob.status === 'en_route' && (
                  <button
                    type="button"
                    disabled={busyId === activeJob.id}
                    onClick={() => handleStatusStep('arrived')}
                    className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-xs font-extrabold text-white hover:bg-emerald-700 shadow-sm transition cursor-pointer disabled:opacity-60"
                  >
                    <Flag className="h-4 w-4" />
                    Mark Arrived Now
                  </button>
                )}

                {activeJob.status === 'arrived' && (
                  <div className="space-y-2 rounded-xl bg-emerald-50 border border-emerald-200 p-3">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-emerald-900">Enter Customer 4-digit OTP</span>
                      <button
                        type="button"
                        onClick={() => setOtpInput(activeJob.otpCode)}
                        className="font-extrabold text-orange-700 underline underline-offset-2 cursor-pointer"
                        title="Fill demo OTP for quick testing"
                      >
                        Demo OTP: {activeJob.otpCode}
                      </button>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        maxLength={4}
                        value={otpInput}
                        onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                        placeholder="____"
                        className="w-24 rounded-lg border border-emerald-300 bg-white px-2.5 py-2 text-center text-sm font-extrabold tracking-[0.2em] tabular-nums focus:border-emerald-600 focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={busyId === activeJob.id}
                        onClick={() => handleStatusStep('in_service', otpInput || undefined)}
                        className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2 text-xs font-extrabold text-white hover:bg-emerald-700 transition cursor-pointer disabled:opacity-60"
                      >
                        <ShieldCheck className="h-4 w-4" />
                        Verify &amp; Start
                      </button>
                    </div>
                  </div>
                )}

                {activeJob.status === 'in_service' && (
                  <button
                    type="button"
                    disabled={busyId === activeJob.id}
                    onClick={() => handleStatusStep('completed')}
                    className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-xs font-extrabold text-white hover:bg-emerald-700 shadow-sm transition cursor-pointer disabled:opacity-60"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {activeJob.paymentStatus === 'paid'
                      ? `Complete Job (Already Paid ${formatINR(activeJob.estimatedTotal)})`
                      : `Complete Job & Collect ${formatINR(activeJob.estimatedTotal)}`}
                  </button>
                )}

                {['accepted', 'en_route'].includes(activeJob.status) && (
                  <button
                    type="button"
                    onClick={handleCancelJob}
                    disabled={busyId === activeJob.id}
                    className="w-full rounded-lg border border-rose-200 py-1.5 text-[11px] font-bold text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                  >
                    Cancel Job
                  </button>
                )}
              </div>
            </div>
          )}

          {/* ================= INCOMING REQUESTS QUEUE ================= */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                <BellRing
                  className={`h-3.5 w-3.5 ${
                    myIncoming.length > 0 ? 'text-orange-600 animate-bounce' : 'text-slate-400'
                  }`}
                />
                Incoming Requests ({myIncoming.length})
              </h3>
              {!selectedProvider.isOnline && (
                <span className="text-[10px] font-bold text-rose-600">Go ON DUTY to receive</span>
              )}
            </div>

            {myIncoming.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-6 text-center">
                <p className="text-xs font-bold text-slate-600">
                  {selectedProvider.isOnline
                    ? 'Listening for nearby emergency pings...'
                    : 'You are currently offline'}
                </p>
                <p className="text-[11px] text-slate-400 mt-1">
                  {selectedProvider.isOnline
                    ? `Matching ${
                        isFuelProvider ? 'fuel delivery' : 'mechanical repair'
                      } requests will appear here instantaneously.`
                    : 'Switch ON DUTY above to receive new customer dispatches.'}
                </p>
              </div>
            ) : (
              myIncoming.map((req) => {
                const dist = haversineKm(
                  selectedProvider.baseLat ?? selectedProvider.lat,
                  selectedProvider.baseLng ?? selectedProvider.lng,
                  req.customerLat,
                  req.customerLng
                );
                const eta = estimateEtaMinutes(dist, selectedProvider.avgSpeedKmph);
                const isFuel = req.serviceType === 'fuel';

                return (
                  <div
                    key={req.id}
                    className={`rounded-2xl border-2 p-3.5 shadow-md space-y-3 transition ${
                      isFuel
                        ? 'border-orange-400 bg-gradient-to-b from-orange-50/90 to-white'
                        : 'border-blue-400 bg-gradient-to-b from-blue-50/90 to-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase text-white ${
                              isFuel ? 'bg-orange-600' : 'bg-blue-600'
                            }`}
                          >
                            {isFuel ? `${req.fuelLiters}L ${req.fuelType}` : ISSUE_LABELS[req.issueType]}
                          </span>
                          <span className="rounded-md bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-white">
                            {req.vehicleType === 'two_wheeler' ? '2W' : '4W'}
                          </span>
                          <span className="text-[10px] font-semibold text-slate-500">
                            {req.code} · {timeAgo(req.createdAt)}
                          </span>
                        </div>
                        <p className="text-sm font-extrabold text-slate-900 mt-1.5">
                          {req.customerName}
                        </p>
                        <p className="text-[11px] text-slate-600 flex items-center gap-1 mt-0.5">
                          <MapPin className="h-3 w-3 text-orange-500 shrink-0" />
                          {req.landmark}
                        </p>
                        {req.issueNotes && (
                          <p className="text-[11px] text-slate-600 mt-1 italic">
                            &ldquo;{req.issueNotes}&rdquo;
                          </p>
                        )}
                      </div>

                      <div className="text-right shrink-0">
                        <p className="text-base font-extrabold text-emerald-700 flex items-center justify-end tabular-nums">
                          <IndianRupee className="h-3.5 w-3.5" />
                          {Math.round(req.estimatedTotal)}
                        </p>
                        <p className="text-[10px] font-bold text-slate-600 tabular-nums mt-0.5">
                          {dist.toFixed(1)} km · ~{eta}m
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === req.id || !selectedProvider.isOnline}
                        onClick={() => handleAccept(req.id)}
                        className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-700 transition cursor-pointer disabled:opacity-50"
                      >
                        {busyId === req.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4" />
                        )}
                        Accept Request
                      </button>
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() => handleReject(req.id)}
                        className="flex items-center justify-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-bold text-slate-600 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 transition cursor-pointer disabled:opacity-50"
                      >
                        <XCircle className="h-4 w-4" />
                        Decline
                      </button>
                    </div>
                  </div>
                );
              })
            )}

            {/* Helpful note if there are other city requests for a different provider type */}
            {!lockedMode && otherIncoming.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                <button
                  type="button"
                  onClick={() => setShowOtherRequests((v) => !v)}
                  className="flex w-full items-center justify-between text-[11px] font-bold text-slate-600 cursor-pointer"
                >
                  <span>
                    {otherIncoming.length} open request(s) for other services/vehicles
                  </span>
                  <span className="text-orange-600">{showOtherRequests ? 'Hide' : 'Switch Hint'}</span>
                </button>
                {showOtherRequests && (
                  <div className="mt-2 space-y-1.5">
                    {otherIncoming.map((req) => {
                      const suggestedId = req.candidateIds[0];
                      const suggested = providers.find((p) => p.id === suggestedId);
                      return (
                        <div
                          key={req.id}
                          className="flex items-center justify-between rounded-lg bg-white border border-slate-200 px-2.5 py-1.5 text-[11px]"
                        >
                          <span className="text-slate-700 font-medium truncate pr-2">
                            {req.code}:{' '}
                            {req.serviceType === 'fuel'
                              ? `${req.fuelLiters}L ${req.fuelType}`
                              : ISSUE_LABELS[req.issueType]}{' '}
                            ({req.vehicleType === 'two_wheeler' ? '2W' : '4W'})
                          </span>
                          {suggested && (
                            <button
                              type="button"
                              onClick={() => onSelectProvider(suggested.id)}
                              className="shrink-0 rounded-md bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-slate-700 cursor-pointer"
                            >
                              Switch to {suggested.shortName}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Recent Completed Jobs for Selected Provider */}
          {completedJobs.length > 0 && (
            <div className="space-y-2 pt-1">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                Recent Completed Jobs
              </p>
              <div className="space-y-1.5">
                {completedJobs.slice(0, 4).map((job) => (
                  <div
                    key={job.id}
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-[11px]"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-800 truncate">
                        {job.code} · {job.customerName}
                      </p>
                      <p className="text-[10px] text-slate-500 flex items-center gap-1">
                        <Clock className="h-2.5 w-2.5" />
                        {timeAgo(job.completedAt || job.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {job.rating && (
                        <span className="inline-flex items-center gap-0.5 font-bold text-amber-600">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                          {job.rating}
                        </span>
                      )}
                      <span className="font-extrabold text-emerald-700 tabular-nums">
                        {formatINR(job.estimatedTotal)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Provider Dispatch Map */}
      <main className={`relative flex-1 ${compact ? 'h-[38%]' : 'h-[42vh] lg:h-full'}`}>
        <MapView
          providers={providers}
          highlightedProviderId={selectedProvider.id}
          customerLocation={
            activeJob
              ? { lat: activeJob.customerLat, lng: activeJob.customerLng }
              : null
          }
          activeRequest={activeJob}
          liveProviderPos={livePos}
          incomingRequests={myIncoming}
          onProviderClick={lockedMode ? undefined : (p) => onSelectProvider(p.id)}
          mode="provider"
          heightClass="h-full"
          showLegend={!compact}
        />

        <div className="pointer-events-none absolute top-3 left-3 z-[400] rounded-xl border border-slate-200/90 bg-white/94 px-3 py-2 shadow-md backdrop-blur-sm">
          <p className="text-[11px] font-extrabold text-slate-900">
            {selectedProvider.shortName}
          </p>
          <p className="text-[10px] text-slate-500 mt-0.5">
            {activeJob
              ? `Dispatched to ${activeJob.customerName}`
              : `${myIncoming.length} matching incoming request(s)`}
          </p>
        </div>
      </main>
    </div>
  );
}
