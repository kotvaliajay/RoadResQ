import React, { useState } from 'react';
import {
  X,
  Phone,
  ShieldCheck,
  Bike,
  Car,
  Plus,
  Trash2,
  Star,
  LogOut,
  Loader2,
  UserRound,
  AlertTriangle,
} from 'lucide-react';
import { api } from '../lib/api.js';

export default function AuthModal({
  open,
  onClose,
  user,
  vehicles,
  onAuthSuccess,
  onLogout,
  onVehiclesChange,
  onPickVehicle,
}) {
  const [step, setStep] = useState('phone'); // 'phone' | 'otp'
  const [phone, setPhone] = useState('+91 98451 60234');
  const [name, setName] = useState('');
  const [otp, setOtp] = useState('');
  const [demoOtp, setDemoOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Add vehicle form
  const [showAddVehicle, setShowAddVehicle] = useState(false);
  const [vehType, setVehType] = useState('two_wheeler');
  const [vehLabel, setVehLabel] = useState('');
  const [vehReg, setVehReg] = useState('');
  const [vehFuel, setVehFuel] = useState('petrol');

  if (!open) return null;

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await api.sendOtp(phone);
      setDemoOtp(res.demoOtp);
      setPhone(res.phone);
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
      const res = await api.verifyOtp({ phone, otp, name });
      onAuthSuccess(res);
      setStep('phone');
      setOtp('');
      setDemoOtp('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleAddVehicle = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const updated = await api.addVehicle({
        vehicleType: vehType,
        label: vehLabel,
        regNumber: vehReg,
        fuelType: vehType === 'two_wheeler' ? 'petrol' : vehFuel,
      });
      onVehiclesChange(updated);
      setVehLabel('');
      setVehReg('');
      setShowAddVehicle(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteVehicle = async (id) => {
    setError('');
    try {
      const updated = await api.deleteVehicle(id);
      onVehiclesChange(updated);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSetDefault = async (id) => {
    setError('');
    try {
      const updated = await api.setDefaultVehicle(id);
      onVehiclesChange(updated);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[2000] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between bg-slate-900 px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-500 text-white">
              <UserRound className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm font-extrabold">
                {user ? user.name : 'Sign in to RoadResQ'}
              </h2>
              <p className="text-[11px] text-slate-300">
                {user
                  ? `${user.phone} · Saved Garage`
                  : 'Quick mock OTP login for saved vehicles & history'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {!user ? (
            step === 'phone' ? (
              <form onSubmit={handleSendOtp} className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700">Mobile Number</label>
                  <button
                    type="button"
                    onClick={() => {
                      setPhone('+91 98451 60234');
                      setName('Rohan Verma');
                    }}
                    className="text-[11px] font-bold text-orange-600 hover:underline cursor-pointer"
                  >
                    Use Demo Account
                  </button>
                </div>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98451 60234"
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 pl-10 pr-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-orange-500 focus:bg-white focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Full Name <span className="font-normal text-slate-400">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Rohan Verma"
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-900 focus:border-orange-500 focus:bg-white focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 text-sm font-extrabold text-white hover:bg-slate-800 transition cursor-pointer disabled:opacity-50"
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  Send Mock OTP
                </button>
                <p className="text-center text-[11px] text-slate-400">
                  Demo auth — OTP is shown on the next screen, no SMS sent.
                </p>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-3.5">
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-bold text-amber-900">Mock OTP generated</p>
                    <p className="text-[10px] text-amber-700">Sent for {phone}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOtp(demoOtp)}
                    className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-extrabold tracking-widest text-orange-400 tabular-nums cursor-pointer"
                  >
                    Fill {demoOtp}
                  </button>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Enter 4-Digit Code
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                    placeholder="••••"
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-3 text-center text-lg font-extrabold tracking-[0.4em] tabular-nums focus:border-orange-500 focus:bg-white focus:outline-none"
                    required
                  />
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setStep('phone');
                      setError('');
                    }}
                    className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={busy || otp.length < 4}
                    className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-sm font-extrabold text-white hover:bg-emerald-700 transition cursor-pointer disabled:opacity-50"
                  >
                    {busy ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ShieldCheck className="h-4 w-4" />
                    )}
                    Verify &amp; Sign In
                  </button>
                </div>
              </form>
            )
          ) : (
            /* Signed-in Saved Vehicles Garage */
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                  Saved Vehicles ({vehicles.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setShowAddVehicle((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-slate-800 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Vehicle
                </button>
              </div>

              {showAddVehicle && (
                <form
                  onSubmit={handleAddVehicle}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2.5"
                >
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'two_wheeler', label: 'Two-Wheeler', icon: Bike },
                      { id: 'four_wheeler', label: 'Four-Wheeler', icon: Car },
                    ].map((opt) => {
                      const Icon = opt.icon;
                      const active = vehType === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setVehType(opt.id);
                            if (opt.id === 'two_wheeler') setVehFuel('petrol');
                          }}
                          className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-bold cursor-pointer ${
                            active
                              ? 'border-slate-900 bg-slate-900 text-white'
                              : 'border-slate-300 bg-white text-slate-700'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    value={vehLabel}
                    onChange={(e) => setVehLabel(e.target.value)}
                    placeholder="Model (e.g., Royal Enfield Classic 350)"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-orange-500 focus:outline-none"
                    required
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={vehReg}
                      onChange={(e) => setVehReg(e.target.value)}
                      placeholder="KA-03-AB-1234"
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs uppercase focus:border-orange-500 focus:outline-none"
                      required
                    />
                    <select
                      value={vehType === 'two_wheeler' ? 'petrol' : vehFuel}
                      onChange={(e) => setVehFuel(e.target.value)}
                      disabled={vehType === 'two_wheeler'}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold capitalize disabled:bg-slate-100"
                    >
                      <option value="petrol">Petrol</option>
                      {vehType === 'four_wheeler' && <option value="diesel">Diesel</option>}
                    </select>
                  </div>
                  <div className="flex gap-2 justify-end">
                    <button
                      type="button"
                      onClick={() => setShowAddVehicle(false)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-orange-700 cursor-pointer"
                    >
                      Save Vehicle
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-2">
                {vehicles.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500">
                    No saved vehicles yet. Add your bike or car for one-tap emergency requests!
                  </p>
                ) : (
                  vehicles.map((v) => (
                    <div
                      key={v.id}
                      className={`flex items-center justify-between gap-2 rounded-xl border p-3 ${
                        v.isDefault
                          ? 'border-orange-300 bg-orange-50/50'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                            v.vehicleType === 'two_wheeler'
                              ? 'bg-slate-900 text-orange-400'
                              : 'bg-blue-600 text-white'
                          }`}
                        >
                          {v.vehicleType === 'two_wheeler' ? (
                            <Bike className="h-4 w-4" />
                          ) : (
                            <Car className="h-4 w-4" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-slate-900 truncate">
                            {v.label}
                          </p>
                          <p className="text-[11px] text-slate-500 capitalize tabular-nums">
                            {v.regNumber} · {v.fuelType}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {onPickVehicle && (
                          <button
                            type="button"
                            onClick={() => {
                              onPickVehicle(v);
                              onClose();
                            }}
                            className="rounded-lg bg-slate-900 px-2 py-1 text-[10px] font-bold text-white hover:bg-slate-700 cursor-pointer"
                          >
                            Use
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleSetDefault(v.id)}
                          title={v.isDefault ? 'Default vehicle' : 'Set as default'}
                          className={`rounded-lg p-1.5 cursor-pointer ${
                            v.isDefault
                              ? 'text-amber-500'
                              : 'text-slate-400 hover:bg-slate-100 hover:text-amber-500'
                          }`}
                        >
                          <Star className={`h-3.5 w-3.5 ${v.isDefault ? 'fill-amber-400' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteVehicle(v.id)}
                          title="Remove vehicle"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <button
                type="button"
                onClick={async () => {
                  await onLogout();
                  onClose();
                }}
                className="w-full flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50/70 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100 transition cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
