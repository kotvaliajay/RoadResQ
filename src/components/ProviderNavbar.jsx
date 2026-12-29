import React from 'react';
import { Fuel, Wrench, LogOut, Wifi, WifiOff, Bell, Home } from 'lucide-react';

export default function ProviderNavbar({
  connected,
  provider,
  incomingCount = 0,
  onLogout,
  onNavigate,
}) {
  const isFuel = provider?.category === 'fuel';

  return (
    <header className="sticky top-0 z-50 border-b border-slate-800 bg-slate-950 text-white">
      <div className="mx-auto flex h-14 max-w-[1920px] items-center justify-between gap-2 px-3 sm:px-5">
        {/* Partner Brand */}
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="flex items-center gap-2.5 min-w-0 cursor-pointer text-left"
          title="Back to RoadResQ Home"
        >
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-sm ${
              isFuel
                ? 'bg-gradient-to-br from-orange-500 to-red-600'
                : 'bg-gradient-to-br from-blue-500 to-indigo-600'
            }`}
          >
            {isFuel ? (
              <Fuel className="h-5 w-5 text-white" />
            ) : (
              <Wrench className="h-5 w-5 text-white" />
            )}
          </div>
          <div className="leading-tight min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-base font-extrabold tracking-tight text-white">
                Road<span className="text-orange-400">ResQ</span>
              </span>
              <span className="inline-flex items-center rounded-full bg-blue-500/20 border border-blue-400/30 px-2 py-0.5 text-[10px] font-extrabold text-blue-300 uppercase tracking-wider">
                Partner
              </span>
            </div>
            <p className="hidden md:block text-[11px] font-medium text-slate-400 truncate max-w-[240px] -mt-0.5">
              {provider?.name}
            </p>
          </div>
        </button>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          {incomingCount > 0 && (
            <div className="flex items-center gap-1.5 rounded-full bg-orange-500/20 border border-orange-400/40 px-2.5 py-1 text-[11px] font-extrabold text-orange-300 animate-pulse">
              <Bell className="h-3.5 w-3.5" />
              <span>{incomingCount} incoming</span>
            </div>
          )}

          <div
            className={`hidden sm:flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold border ${
              connected
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
            }`}
          >
            {connected ? (
              <>
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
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
            onClick={() => onNavigate('/')}
            className="hidden md:flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 cursor-pointer"
            title="Portal home"
          >
            <Home className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-slate-200 hover:border-rose-500/50 hover:bg-rose-500/15 hover:text-rose-200 transition cursor-pointer"
            title="Sign out of Partner Portal"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </div>
    </header>
  );
}
