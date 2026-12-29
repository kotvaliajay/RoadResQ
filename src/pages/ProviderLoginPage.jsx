import React, { useEffect, useState } from 'react';
import {
  Phone,
  ShieldCheck,
  Loader2,
  ArrowLeft,
  Fuel,
  Wrench,
  Bike,
  Car,
  IndianRupee,
  BellRing,
  AlertTriangle,
  Building2,
} from 'lucide-react';
import { api } from '../lib/api.js';

export default function ProviderLoginPage({ presets = [], onProviderAuthSuccess, onNavigate }) {
  const [tab, setTab] = useState('login'); // 'login' | 'register'
  const [directory, setDirectory] = useState([]);
  const [step, setStep] = useState('phone'); // 'phone' | 'otp'
  const [phone, setPhone] = useState('+91 98450 11201');
  const [otp, setOtp] = useState('');
  const [demoOtp, setDemoOtp] = useState('');
  const [matchedName, setMatchedName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Register new partner fields
  const [regName, setRegName] = useState('');
  const [regCategory, setRegCategory] = useState('repair');
  const [regPhone, setRegPhone] = useState('');
  const [regLandmark, setRegLandmark] = useState('');
  const [regPresetId, setRegPresetId] = useState(presets[0]?.id || 'indiranagar');
  const [regVehicles, setRegVehicles] = useState(['two_wheeler', 'four_wheeler']);
  const [regFuels, setRegFuels] = useState(['petrol', 'diesel']);
  const [regFee, setRegFee] = useState('');

  useEffect(() => {
    api
      .getProviderDirectory()
      .then((list) => setDirectory(Array.isArray(list) ? list : []))
      .catch(() => {});
  }, []);

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await api.providerSendOtp(phone);
      setPhone(res.phone);
      setDemoOtp(res.demoOtp);
      setMatchedName(res.providerName);
      setStep('otp');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await api.providerVerifyOtp({ phone, otp });
      onProviderAuthSuccess(res);
      onNavigate('/provider');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const toggleVehicle = (type) => {
    setRegVehicles((prev) =>
      prev.includes(type) ? prev.filter((v) => v !== type) : [...prev, type]
    );
  };

  const toggleFuel = (type) => {
    setRegFuels((prev) =>
      prev.includes(type) ? prev.filter((f) => f !== type) : [...prev, type]
    );
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const preset = presets.find((p) => p.id === regPresetId) || presets[0];
      const res = await api.providerRegister({
        name: regName,
        category: regCategory,
        phone: regPhone,
        landmark: regLandmark || preset?.label || 'Bengaluru Partner Hub',
        address: preset ? `${preset.label}, ${preset.area}` : 'Bengaluru',
        lat: preset ? preset.lat + (Math.random() - 0.5) * 0.008 : 12.9716,
        lng: preset ? preset.lng + (Math.random() - 0.5) * 0.008 : 77.6245,
        vehicleTypes: regVehicles,
        fuelTypes: regCategory === 'fuel' ? regFuels : [],
        calloutFee: regFee ? Number(regFee) : undefined,
      });
      onProviderAuthSuccess(res);
      onNavigate('/provider');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const quickAccounts = directory.slice(0, 6);

  return (
    <div className="min-h-screen bg-slate-950 text-white grid grid-cols-1 lg:grid-cols-2">
      {/* Left Partner Showcase */}
      <div className="hidden lg:flex flex-col justify-between bg-gradient-to-br from-slate-900 via-slate-900 to-blue-950 border-r border-slate-800 p-10">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-2 text-xs font-bold text-slate-300 hover:text-white w-fit cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" /> Back to RoadResQ Home
        </button>

        <div className="max-w-md space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full bg-blue-500/20 border border-blue-400/30 px-3 py-1 text-xs font-bold text-blue-300">
            <Wrench className="h-3.5 w-3.5" /> Partner Dispatch Portal
          </div>
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight">
            Turn nearby breakdowns into steady earnings.
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Dedicated dashboard for petrol stations &amp; roadside mechanics. Go ON DUTY, receive
            targeted emergency requests matching your vehicle/fuel capabilities, dispatch live GPS,
            and verify jobs with OTP.
          </p>

          <div className="space-y-2.5 pt-2">
            {[
              { icon: BellRing, text: 'Instant incoming dispatch alerts over Socket.IO' },
              { icon: ShieldCheck, text: 'Atomic first-accept-wins & 4-digit customer OTP' },
              { icon: IndianRupee, text: 'Real-time UPI/Cash status badges & earnings tracker' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.text}
                  className="flex items-center gap-3 rounded-xl bg-white/5 border border-white/10 px-4 py-3 text-xs font-semibold text-slate-200"
                >
                  <Icon className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>{item.text}</span>
                </div>
              );
            })}
          </div>
        </div>

        <p className="text-xs text-slate-400">
          Need roadside help for your vehicle?{' '}
          <button
            type="button"
            onClick={() => onNavigate('/customer/login')}
            className="underline font-bold text-orange-400 cursor-pointer"
          >
            Go to Customer Login →
          </button>
        </p>
      </div>

      {/* Right Partner Auth Form */}
      <div className="flex flex-col justify-center items-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-5">
          <div className="flex items-center justify-between lg:hidden">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-300 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" /> Home
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/customer/login')}
              className="text-xs font-bold text-orange-400 cursor-pointer"
            >
              Customer Login →
            </button>
          </div>

          <div className="rounded-3xl border border-slate-800 bg-slate-900 p-6 sm:p-7 shadow-2xl space-y-5">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-md">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-xl font-extrabold">Provider Partner Portal</h2>
                <p className="text-xs text-slate-400">
                  Petrol stations &amp; vehicle mechanics sign-in
                </p>
              </div>
            </div>

            {/* Mode Switcher */}
            <div className="grid grid-cols-2 rounded-xl bg-slate-800 p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setError('');
                }}
                className={`rounded-lg py-2 transition cursor-pointer ${
                  tab === 'login' ? 'bg-slate-950 text-white shadow-sm' : 'text-slate-400'
                }`}
              >
                Partner Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('register');
                  setError('');
                }}
                className={`rounded-lg py-2 transition cursor-pointer ${
                  tab === 'register' ? 'bg-slate-950 text-white shadow-sm' : 'text-slate-400'
                }`}
              >
                Register Partner
              </button>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2.5 text-xs font-medium text-rose-200">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {tab === 'login' ? (
              step === 'phone' ? (
                <form onSubmit={handleSendOtp} className="space-y-4">
                  <div>
                    <label className="text-xs font-bold text-slate-300 block mb-1.5">
                      Registered Partner Mobile
                    </label>
                    <div className="relative">
                      <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98450 11201"
                        className="w-full rounded-xl border border-slate-700 bg-slate-800 pl-10 pr-3 py-3 text-sm font-semibold text-white focus:border-blue-500 focus:outline-none"
                        required
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 py-3.5 text-sm font-extrabold text-white shadow-md hover:from-blue-500 hover:to-indigo-500 transition cursor-pointer disabled:opacity-60"
                  >
                    {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                    Send Partner OTP
                  </button>

                  {/* Demo Partner Quick Picker */}
                  {quickAccounts.length > 0 && (
                    <div className="space-y-2 pt-1 border-t border-slate-800">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Quick Demo Partner Accounts (Click to Autofill)
                      </p>
                      <div className="grid grid-cols-1 gap-1.5 max-h-[164px] overflow-y-auto pr-1">
                        {quickAccounts.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              setPhone(p.phone);
                              setError('');
                            }}
                            className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition cursor-pointer ${
                              phone === p.phone
                                ? 'border-blue-500 bg-blue-500/15'
                                : 'border-slate-800 bg-slate-800/60 hover:border-slate-700'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
                                  p.category === 'fuel' ? 'bg-orange-600' : 'bg-blue-600'
                                }`}
                              >
                                {p.category === 'fuel' ? (
                                  <Fuel className="h-3.5 w-3.5 text-white" />
                                ) : (
                                  <Wrench className="h-3.5 w-3.5 text-white" />
                                )}
                              </span>
                              <div className="min-w-0">
                                <p className="font-bold text-white truncate">{p.shortName}</p>
                                <p className="text-[10px] text-slate-400 tabular-nums">{p.phone}</p>
                              </div>
                            </div>
                            <span
                              className={`text-[10px] font-bold ${
                                p.isOnline ? 'text-emerald-400' : 'text-slate-500'
                              }`}
                            >
                              {p.isOnline ? '● Online' : '○ Offline'}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-4">
                  <div className="flex items-center justify-between rounded-xl border border-blue-500/40 bg-blue-500/15 px-3.5 py-3">
                    <div className="min-w-0 pr-2">
                      <p className="text-xs font-bold text-blue-200 truncate">{matchedName}</p>
                      <p className="text-[11px] text-blue-300/80">{phone}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setOtp(demoOtp)}
                      className="shrink-0 rounded-lg bg-white px-3 py-1.5 text-xs font-extrabold tracking-widest text-slate-900 tabular-nums cursor-pointer"
                    >
                      Fill {demoOtp}
                    </button>
                  </div>

                  <input
                    type="text"
                    maxLength={4}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                    placeholder="••••"
                    className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-3 text-center text-xl font-extrabold tracking-[0.45em] text-white tabular-nums focus:border-blue-500 focus:outline-none"
                    required
                  />

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setStep('phone');
                        setError('');
                      }}
                      className="rounded-xl border border-slate-700 px-4 py-3 text-xs font-bold text-slate-300 hover:bg-slate-800 cursor-pointer"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={busy || otp.length < 4}
                      className="flex-1 flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3 text-sm font-extrabold text-white hover:bg-emerald-500 transition cursor-pointer disabled:opacity-50"
                    >
                      {busy ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <ShieldCheck className="h-4 w-4" />
                      )}
                      Verify &amp; Open Dashboard
                    </button>
                  </div>
                </form>
              )
            ) : (
              /* Register New Petrol Station / Mechanic Workshop */
              <form onSubmit={handleRegister} className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'fuel', label: 'Petrol Station', icon: Fuel },
                    { id: 'repair', label: 'Mechanic Shop', icon: Wrench },
                  ].map((c) => {
                    const Icon = c.icon;
                    const active = regCategory === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setRegCategory(c.id)}
                        className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-bold cursor-pointer ${
                          active
                            ? c.id === 'fuel'
                              ? 'border-orange-500 bg-orange-600 text-white'
                              : 'border-blue-500 bg-blue-600 text-white'
                            : 'border-slate-700 bg-slate-800 text-slate-300'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {c.label}
                      </button>
                    );
                  })}
                </div>

                <input
                  type="text"
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder={
                    regCategory === 'fuel'
                      ? 'Station name (e.g., Highway Fuel Hub)'
                      : 'Workshop name (e.g., SpeedFix Auto Care)'
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs font-semibold text-white focus:border-blue-500 focus:outline-none"
                  required
                />

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="tel"
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="Mobile (+91 ...)"
                    className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs font-semibold text-white focus:border-blue-500 focus:outline-none"
                    required
                  />
                  <input
                    type="number"
                    value={regFee}
                    onChange={(e) => setRegFee(e.target.value)}
                    placeholder={regCategory === 'fuel' ? 'Delivery ₹ (99)' : 'Callout ₹ (219)'}
                    className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs font-semibold text-white focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={regPresetId}
                    onChange={(e) => setRegPresetId(e.target.value)}
                    className="rounded-xl border border-slate-700 bg-slate-800 px-2.5 py-2.5 text-xs font-semibold text-white"
                  >
                    {presets.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={regLandmark}
                    onChange={(e) => setRegLandmark(e.target.value)}
                    placeholder="Landmark / Cross Rd"
                    className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs text-white focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                  <span className="text-slate-400">Vehicles:</span>
                  {[
                    { id: 'two_wheeler', label: '2-Wheeler', icon: Bike },
                    { id: 'four_wheeler', label: '4-Wheeler', icon: Car },
                  ].map((v) => {
                    const Icon = v.icon;
                    const active = regVehicles.includes(v.id);
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => toggleVehicle(v.id)}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 cursor-pointer ${
                          active
                            ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300'
                            : 'border-slate-700 text-slate-400'
                        }`}
                      >
                        <Icon className="h-3 w-3" /> {v.label}
                      </button>
                    );
                  })}
                </div>

                {regCategory === 'fuel' && (
                  <div className="flex items-center gap-2 text-[11px] font-bold">
                    <span className="text-slate-400">Fuel:</span>
                    {['petrol', 'diesel'].map((f) => {
                      const active = regFuels.includes(f);
                      return (
                        <button
                          key={f}
                          type="button"
                          onClick={() => toggleFuel(f)}
                          className={`rounded-full border px-2.5 py-1 capitalize cursor-pointer ${
                            active
                              ? 'border-orange-500 bg-orange-500/20 text-orange-300'
                              : 'border-slate-700 text-slate-400'
                          }`}
                        >
                          {f}
                        </button>
                      );
                    })}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3 text-sm font-extrabold text-white hover:bg-emerald-500 transition cursor-pointer disabled:opacity-60"
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  Create Partner Account &amp; Go Online
                </button>
              </form>
            )}
          </div>

          <p className="text-center text-xs text-slate-400">
            Looking for roadside assistance?{' '}
            <button
              type="button"
              onClick={() => onNavigate('/customer/login')}
              className="font-bold text-orange-400 underline cursor-pointer"
            >
              Sign in as Customer
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
