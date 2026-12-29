import React from 'react';
import {
  Fuel,
  Wrench,
  UserRound,
  ArrowRight,
  MapPin,
  ShieldCheck,
  Zap,
  Bike,
  Car,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';

export default function LandingPage({
  customerUser,
  providerUser,
  onNavigate,
  onlineCount = 0,
}) {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Bar */}
      <header className="border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-red-600 shadow-sm shadow-orange-500/30">
              <svg viewBox="0 0 36 36" className="h-6 w-6" fill="none">
                <path
                  d="M18 5L7.5 9.8v7.6c0 6.7 4.5 12.6 10.5 14.6 6-2 10.5-7.9 10.5-14.6V9.8L18 5z"
                  fill="white"
                  fillOpacity="0.22"
                />
                <path d="M20 9.5L12.5 19h4.8l-1.3 7.5L23.5 17h-4.8L20 9.5z" fill="#FFFFFF" />
              </svg>
            </div>
            <div className="leading-tight">
              <span className="text-lg font-extrabold tracking-tight text-slate-900">
                Road<span className="text-orange-600">ResQ</span>
              </span>
              <p className="text-[11px] font-medium text-slate-500 -mt-0.5">
                24×7 Vehicle Emergency Assistance
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate(customerUser ? '/customer' : '/customer/login')}
              className="rounded-xl px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
            >
              {customerUser ? 'Customer Portal' : 'Customer Login'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate(providerUser ? '/provider' : '/provider/login')}
              className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800 transition cursor-pointer"
            >
              {providerUser ? 'Partner Dashboard' : 'Provider Login'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 sm:px-6 py-10 sm:py-14">
          {/* Hero Heading */}
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              {onlineCount} verified petrol stations &amp; mechanics online now
            </div>
            <h1 className="mt-5 text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-tight">
              Stranded on the road?
              <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-orange-600 to-red-600">
                Help reaches you in minutes.
              </span>
            </h1>
            <p className="mt-4 text-sm sm:text-base text-slate-600 max-w-2xl mx-auto">
              Separate, dedicated portals for stranded riders and verified service partners — supporting
              emergency fuel delivery and roadside repair for both two-wheelers and four-wheelers.
            </p>
            <div className="mt-4 flex items-center justify-center gap-4 text-xs font-bold text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <Bike className="h-4 w-4 text-orange-600" /> Two-Wheelers
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Car className="h-4 w-4 text-blue-600" /> Four-Wheelers
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Fuel className="h-4 w-4 text-orange-600" /> Petrol &amp; Diesel
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Wrench className="h-4 w-4 text-blue-600" /> Repairs &amp; Towing
              </span>
            </div>
          </div>

          {/* Dual Portal Cards */}
          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
            {/* Customer Portal Card */}
            <div className="group flex flex-col rounded-3xl border-2 border-orange-200 bg-white p-7 shadow-lg shadow-orange-500/5 hover:border-orange-400 hover:shadow-xl transition">
              <div className="flex items-center justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 to-red-600 text-white shadow-md shadow-orange-500/25">
                  <UserRound className="h-6 w-6" />
                </div>
                {customerUser && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Signed in as {customerUser.name.split(' ')[0]}
                  </span>
                )}
              </div>

              <h2 className="mt-5 text-xl font-extrabold text-slate-900">
                Customer Portal
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Ran out of fuel or hit a breakdown? Sign in with your mobile OTP to request nearby help
                and track your responder live on the map.
              </p>

              <ul className="mt-5 space-y-2 text-xs font-semibold text-slate-700 flex-1">
                <li className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-orange-600 shrink-0" />
                  Live GPS pin &amp; real nearby OpenStreetMap discovery
                </li>
                <li className="flex items-center gap-2">
                  <Zap className="h-4 w-4 text-orange-600 shrink-0" />
                  Instant Fuel Delivery &amp; Breakdown Repair dispatch
                </li>
                <li className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-orange-600 shrink-0" />
                  Saved 2W/4W vehicles, OTP safety &amp; UPI/Card checkout
                </li>
              </ul>

              <div className="mt-6 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate(customerUser ? '/customer' : '/customer/login')}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-orange-600 to-red-600 py-3.5 text-sm font-extrabold text-white shadow-md shadow-orange-500/20 hover:from-orange-500 hover:to-red-500 transition cursor-pointer"
                >
                  {customerUser ? 'Open Customer Portal' : 'Customer Login / Sign Up'}
                  <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
                </button>
                <a
                  href={customerUser ? '/customer' : '/customer/login'}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-1 text-[11px] font-bold text-slate-500 hover:text-orange-600"
                >
                  Open in new tab <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>

            {/* Provider Partner Portal Card */}
            <div className="group flex flex-col rounded-3xl border-2 border-slate-800 bg-slate-900 p-7 text-white shadow-xl hover:border-blue-500 transition">
              <div className="flex items-center justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-md shadow-blue-500/30">
                  <Wrench className="h-6 w-6" />
                </div>
                {providerUser && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" /> {providerUser.shortName}
                  </span>
                )}
              </div>

              <h2 className="mt-5 text-xl font-extrabold">
                Service Provider Portal
              </h2>
              <p className="mt-1.5 text-sm text-slate-300">
                For petrol stations, fuel delivery hubs, and roadside mechanics. Log in to your own
                partner dashboard to accept jobs and manage earnings.
              </p>

              <ul className="mt-5 space-y-2 text-xs font-semibold text-slate-200 flex-1">
                <li className="flex items-center gap-2">
                  <Zap className="h-4 w-4 text-emerald-400 shrink-0" />
                  Receive matching emergency pings with Accept / Decline
                </li>
                <li className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-blue-400 shrink-0" />
                  One-tap live GPS dispatch &amp; customer OTP verification
                </li>
                <li className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-orange-400 shrink-0" />
                  Own partner login, duty toggle, job log &amp; earnings
                </li>
              </ul>

              <div className="mt-6 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate(providerUser ? '/provider' : '/provider/login')}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 py-3.5 text-sm font-extrabold text-white shadow-md shadow-blue-500/25 hover:from-blue-500 hover:to-indigo-500 transition cursor-pointer"
                >
                  {providerUser ? 'Open Partner Dashboard' : 'Provider Login / Register'}
                  <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
                </button>
                <a
                  href={providerUser ? '/provider' : '/provider/login'}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-1 text-[11px] font-bold text-slate-400 hover:text-blue-400"
                >
                  Open in new tab <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          </div>

          {/* 3-Step Flow */}
          <div className="mt-12 grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-4xl mx-auto">
            {[
              {
                step: '01',
                title: 'Customer Requests Help',
                desc: 'Choose 2-wheeler or 4-wheeler, select Fuel or Repair, and pin the breakdown spot.',
              },
              {
                step: '02',
                title: 'Nearby Provider Accepts',
                desc: 'Eligible online petrol stations or mechanics receive the ping and accept first-come.',
              },
              {
                step: '03',
                title: 'Live Tracking, OTP & Pay',
                desc: 'Track the responder live, share the 4-digit OTP on arrival, pay via UPI/Card/Cash & rate.',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
              >
                <span className="text-xs font-extrabold text-orange-600 tabular-nums">
                  {item.step}
                </span>
                <h3 className="mt-1 text-sm font-extrabold text-slate-900">{item.title}</h3>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-4">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6 text-xs text-slate-500">
          <span>
            <strong className="text-slate-700">Tip:</strong> Open{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-700">/customer</code> and{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-700">/provider</code> in two separate browser tabs — sessions stay completely independent.
          </span>
          <span className="font-semibold text-slate-400">RoadResQ MVP</span>
        </div>
      </footer>
    </div>
  );
}
