import React from 'react';
import { UserRound, LogOut, Wifi, WifiOff, RotateCcw, Home } from 'lucide-react';

export default function CustomerNavbar({
  connected,
  user,
  vehicleCount = 0,
  onOpenGarage,
  onLogout,
  onReset,
  resetting,
  onNavigate,
}) {
  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1920px] items-center justify-between gap-2 px-3 sm:px-5">
        {/* Brand */}
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="flex items-center gap-2.5 min-w-0 cursor-pointer text-left"
          title="Back to RoadResQ Home"
        >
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
              <span className="inline-flex items-center rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-extrabold text-orange-700 uppercase tracking-wider">
                Customer
              </span>
            </div>
            <p className="hidden md:block text-[11px] font-medium text-slate-500 -mt-0.5">
              Fuel &amp; Roadside Repair Assistance
            </p>
          </div>
        </button>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          <div
            className={`hidden sm:flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold border ${
              connected
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-rose-200 bg-rose-50 text-rose-700'
            }`}
          >
            {connected ? (
              <>
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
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
            onClick={onOpenGarage}
            className="flex items-center gap-1.5 rounded-lg border border-orange-200 bg-orange-50 px-2.5 py-1.5 text-xs font-bold text-orange-900 hover:bg-orange-100 transition cursor-pointer"
            title="Manage saved vehicles"
          >
            <UserRound className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline max-w-[110px] truncate">{user?.name || 'Garage'}</span>
            <span className="inline-flex items-center rounded-full bg-orange-600 px-1.5 text-[10px] font-extrabold text-white">
              {vehicleCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="hidden md:flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            title="Portal home"
          >
            <Home className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onReset}
            disabled={resetting}
            className="hidden sm:flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            title="Reset demo data"
          >
            <RotateCcw className={`h-3.5 w-3.5 ${resetting ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 transition cursor-pointer"
            title="Sign out of Customer Portal"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </div>
    </header>
  );
}
