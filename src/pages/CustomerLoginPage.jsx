import React, { useState } from 'react';
import {
  Phone,
  ShieldCheck,
  Loader2,
  ArrowLeft,
  Fuel,
  Wrench,
  MapPin,
  CreditCard,
  AlertTriangle,
  UserRound,
} from 'lucide-react';
import { api } from '../lib/api.js';

export default function CustomerLoginPage({ onAuthSuccess, onNavigate }) {
  const [step, setStep] = useState('phone'); // 'phone' | 'otp'
  const [phone, setPhone] = useState('+91 98451 60234');
  const [name, setName] = useState('Rohan Verma');
  const [otp, setOtp] = useState('');
  const [demoOtp, setDemoOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await api.sendOtp(phone);
      setPhone(res.phone);
      setDemoOtp(res.demoOtp);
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
      onNavigate('/customer');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 grid grid-cols-1 lg:grid-cols-2">
      {/* Left Brand Showcase */}
      <div className="hidden lg:flex flex-col justify-between bg-gradient-to-br from-orange-600 via-orange-600 to-red-700 p-10 text-white">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-2 text-xs font-bold text-white/90 hover:text-white w-fit cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" /> Back to RoadResQ Home
        </button>

        <div className="max-w-md space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-bold">
            <UserRound className="h-3.5 w-3.5" /> Customer Portal
          </div>
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight">
            Emergency fuel &amp; mechanic help, right where you are.
          </h1>
          <p className="text-sm text-orange-100 leading-relaxed">
            Sign in to save your bikes &amp; cars, request assistance in seconds, track your
            responder live, verify with a 4-digit OTP, and pay smoothly via UPI, Card, or Cash.
          </p>

          <div className="grid grid-cols-2 gap-3 pt-2">
            {[
              { icon: Fuel, label: 'Petrol & Diesel Delivery' },
              { icon: Wrench, label: 'Puncture, Battery & Towing' },
              { icon: MapPin, label: 'Live GPS Tracking' },
              { icon: CreditCard, label: 'UPI / Card / Cash Pay' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="flex items-center gap-2.5 rounded-xl bg-white/12 px-3 py-2.5 text-xs font-bold backdrop-blur-xs"
                >
                  <Icon className="h-4 w-4 text-orange-200 shrink-0" />
                  <span>{item.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <p className="text-xs text-orange-200/90">
          Are you a petrol station or mechanic?{' '}
          <button
            type="button"
            onClick={() => onNavigate('/provider/login')}
            className="underline font-bold text-white cursor-pointer"
          >
            Go to Provider Partner Login →
          </button>
        </p>
      </div>

      {/* Right Login Card */}
      <div className="flex flex-col justify-center items-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="flex items-center justify-between lg:hidden">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" /> Home
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/provider/login')}
              className="text-xs font-bold text-blue-600 cursor-pointer"
            >
              Provider Login →
            </button>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-xl shadow-slate-200/60 space-y-5">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 to-red-600 text-white shadow-sm">
                <UserRound className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">Customer Sign In</h2>
                <p className="text-xs text-slate-500">
                  Log in or create your rider account with mobile OTP
                </p>
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {step === 'phone' ? (
              <form onSubmit={handleSendOtp} className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold text-slate-700">Mobile Number</label>
                    <button
                      type="button"
                      onClick={() => {
                        setPhone('+91 98451 60234');
                        setName('Rohan Verma');
                      }}
                      className="text-[11px] font-bold text-orange-600 hover:underline cursor-pointer"
                    >
                      Fill Demo Rider
                    </button>
                  </div>
                  <div className="relative">
                    <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98451 60234"
                      className="w-full rounded-xl border border-slate-300 bg-slate-50 pl-10 pr-3 py-3 text-sm font-semibold text-slate-900 focus:border-orange-500 focus:bg-white focus:outline-none"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1.5">
                    Your Name
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter your name"
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-3 text-sm font-medium text-slate-900 focus:border-orange-500 focus:bg-white focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-orange-600 to-red-600 py-3.5 text-sm font-extrabold text-white shadow-md shadow-orange-500/20 hover:from-orange-500 hover:to-red-500 transition cursor-pointer disabled:opacity-60"
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  Continue with Mock OTP
                </button>

                <div className="rounded-xl border border-orange-100 bg-orange-50/70 px-3.5 py-2.5 text-[11px] text-orange-900">
                  <strong>Demo tip:</strong> Sign in with <strong>+91 98451 60234</strong> (Rohan
                  Verma) to get 2 pre-saved vehicles (Activa 6G &amp; Creta) and sample rescue history.
                </div>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3">
                  <div>
                    <p className="text-xs font-bold text-amber-900">Demo OTP generated</p>
                    <p className="text-[11px] text-amber-700">{phone}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOtp(demoOtp)}
                    className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-extrabold tracking-widest text-orange-400 tabular-nums cursor-pointer"
                  >
                    Fill {demoOtp}
                  </button>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1.5">
                    Enter 4-digit OTP
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                    placeholder="••••"
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-3 text-center text-xl font-extrabold tracking-[0.45em] tabular-nums focus:border-orange-500 focus:bg-white focus:outline-none"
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
                    className="rounded-xl border border-slate-300 px-4 py-3 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={busy || otp.length < 4}
                    className="flex-1 flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3 text-sm font-extrabold text-white hover:bg-emerald-700 transition cursor-pointer disabled:opacity-50"
                  >
                    {busy ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ShieldCheck className="h-4 w-4" />
                    )}
                    Verify &amp; Enter Portal
                  </button>
                </div>
              </form>
            )}
          </div>

          <p className="text-center text-xs text-slate-500">
            Service partner (petrol station / mechanic)?{' '}
            <button
              type="button"
              onClick={() => onNavigate('/provider/login')}
              className="font-bold text-slate-900 underline hover:text-blue-600 cursor-pointer"
            >
              Sign in to Provider Portal
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
