import React from 'react';
import { UserRound, Wrench, Columns2, RotateCcw, Wifi, WifiOff } from 'lucide-react';

export default function Navbar({
  viewMode,
  onChangeMode,
  connected,
  incomingCount,
  onReset,
  resetting,
  user,
  vehicleCount = 0,
  onOpenAuth,
}) {
  const tabs = [
    { id: 'customer', label: 'Customer', icon: UserRound },
    { id: 'provider', label: 'Provider', icon: Wrench, badge: incomingCount },
    { id: 'split', label: 'Split Demo', icon: Columns2 },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1920px] items-center justify-between gap-2 px-3 sm:px-5">
        {/* Brand */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-red-600 shadow-sm shadow-orange-500/30">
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
            <div className="flex items-center gap-1.5">
              <span className="text-base font-extrabold tracking-tight text-slate-900">
                Road<span className="text-orange-600">ResQ</span>
              </span>
              <span className="hidden sm:inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 uppercase tracking-wider">
                24×7 Dispatch
              </span>
            </div>
            <p className="hidden md:block text-[11px] font-medium text-slate-500 -mt-0.5">
              Fuel &amp; Roadside Mechanic Assistance
            </p>
          </div>
        </div>

        {/* Role Switcher */}
        <nav
          aria-label="Portal View Switcher"
          className="flex items-center rounded-xl bg-slate-100 p-1 border border-slate-200/70"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = viewMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeMode(tab.id)}
                className={`relative flex items-center gap-1.5 rounded-lg px-2.5 sm:px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                } ${tab.id === 'split' ? 'hidden lg:flex' : 'flex'}`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{tab.label}</span>
                {tab.badge > 0 && (
                  <span className="ml-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-orange-500 px-1 text-[10px] font-extrabold text-white animate-pulse">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Live Status & Reset */}
        <div className="flex items-center gap-2">
          <div
            className={`hidden sm:flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold border ${
              connected
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-rose-200 bg-rose-50 text-rose-700'
            }`}
            title={connected ? 'Real-time Socket.IO connected' : 'Reconnecting to server...'}
          >
            {connected ? (
              <>
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
                <Wifi className="h-3 w-3" />
                <span>Live</span>
              </>
            ) : (
              <>
                <WifiOff className="h-3 w-3" />
                <span>Offline</span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenAuth}
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
              user
                ? 'border-orange-200 bg-orange-50 text-orange-900 hover:bg-orange-100'
                : 'border-slate-900 bg-slate-900 text-white hover:bg-slate-800'
            }`}
            title={user ? 'Manage account and saved vehicles' : 'Sign in with mock OTP'}
          >
            <UserRound className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline max-w-[100px] truncate">
              {user ? user.name.split(' ')[0] : 'Sign In'}
            </span>
            {user && vehicleCount > 0 && (
              <span className="hidden md:inline-flex items-center rounded-full bg-orange-600 px-1.5 text-[10px] font-extrabold text-white">
                {vehicleCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onReset}
            disabled={resetting}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition disabled:opacity-50 cursor-pointer"
            title="Reset demo stations, mechanics, and requests to initial state"
          >
            <RotateCcw className={`h-3.5 w-3.5 ${resetting ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Reset Demo</span>
          </button>
        </div>
      </div>
    </header>
  );
}
