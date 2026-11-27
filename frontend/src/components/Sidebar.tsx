'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  BookOpen,
  KeyRound,
  LayoutDashboard,
  Menu,
  PhoneCall,
  PhoneOutgoing,
  Settings,
  X,
} from 'lucide-react';
import { fetchHealth } from '@/lib/api';

const NAV_ITEMS = [
  { href: '/', label: 'Overview', icon: LayoutDashboard },
  { href: '/calls', label: 'Call Logs', icon: PhoneCall },
  { href: '/portals', label: 'Portals & Keys', icon: KeyRound },
  { href: '/test', label: 'Test Caller', icon: PhoneOutgoing },
  { href: '/settings', label: 'Settings', icon: Settings },
  { href: '/guide', label: 'Integration Guide', icon: BookOpen },
];

export function Sidebar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [connected, setConnected] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    const check = async () => {
      try {
        const res = await fetchHealth();
        if (active) {
          setConnected(res.status === 'ok');
        }
      } catch {
        if (active) {
          setConnected(false);
        }
      }
    };
    void check();
    const timer = setInterval(() => void check(), 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const navContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-60">
      <div className="px-5 py-5 border-b border-slate-200">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
            <Activity className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-semibold text-slate-900 tracking-tight">Voice Hub</div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  connected === null
                    ? 'bg-slate-300'
                    : connected
                      ? 'bg-emerald-500'
                      : 'bg-rose-500'
                }`}
              />
              <span className="text-[11px] font-medium text-slate-500">
                {connected === null
                  ? 'Checking Plivo...'
                  : connected
                    ? 'Plivo Connected'
                    : 'Backend Offline'}
              </span>
            </div>
          </div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon
                className={`w-4 h-4 ${isActive ? 'text-indigo-600' : 'text-slate-400'}`}
              />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="px-5 py-4 border-t border-slate-200 text-xs text-slate-500">
        <div className="font-medium text-slate-700">Plivo India IVR</div>
        <div className="mt-0.5 font-mono text-[11px] text-slate-400">
          ₹0.38/min · Cloud Run
        </div>
      </div>
    </div>
  );

  return (
    <>
      <div className="lg:hidden fixed top-0 left-0 right-0 z-30 bg-white border-b border-slate-200 px-4 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-md bg-indigo-600 text-white flex items-center justify-center">
            <Activity className="w-3.5 h-3.5" />
          </div>
          <span className="font-semibold text-sm text-slate-900">Voice Hub</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
          aria-label="Toggle navigation"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-slate-900/30"
          onClick={() => setMobileOpen(false)}
        >
          <div className="h-full w-60" onClick={(e) => e.stopPropagation()}>
            {navContent}
          </div>
        </div>
      )}

      <aside className="hidden lg:block shrink-0 h-screen sticky top-0">{navContent}</aside>
    </>
  );
}
