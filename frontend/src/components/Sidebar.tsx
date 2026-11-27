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
  PanelLeftClose,
  PanelLeftOpen,
  PhoneCall,
  PhoneOutgoing,
  Settings,
  X,
} from 'lucide-react';
import { fetchHealth, prefetchRouteData } from '@/lib/api';

const NAV_ITEMS = [
  { href: '/', label: 'Overview & Analytics', shortLabel: 'Overview', icon: LayoutDashboard },
  { href: '/calls', label: 'Call Logs', shortLabel: 'Calls', icon: PhoneCall },
  { href: '/portals', label: 'Portals & Triggers', shortLabel: 'Portals', icon: KeyRound },
  { href: '/test', label: 'Live Test Caller', shortLabel: 'Test', icon: PhoneOutgoing },
  { href: '/settings', label: 'Platform Settings', shortLabel: 'Settings', icon: Settings },
  { href: '/guide', label: 'Integration Guide', shortLabel: 'Guide', icon: BookOpen },
];

const SIDEBAR_STORAGE_KEY = 'vh_sidebar_collapsed';

export function Sidebar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [connected, setConnected] = useState<boolean | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
      if (saved === 'true') {
        setCollapsed(true);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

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
    const warmup = setTimeout(() => prefetchRouteData(), 300);
    return () => {
      active = false;
      clearInterval(timer);
      clearTimeout(warmup);
    };
  }, []);

  const renderNavContent = (isCollapsedDesktop: boolean) => (
    <div
      className={`flex flex-col h-full bg-white border-r border-slate-200 transition-all duration-200 ${
        isCollapsedDesktop ? 'w-[76px]' : 'w-64'
      }`}
    >
      <div
        className={`h-16 border-b border-slate-200 flex items-center ${
          isCollapsedDesktop ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-sm shadow-indigo-600/20">
            <Activity className="w-4 h-4" />
          </div>
          {!isCollapsedDesktop && (
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 tracking-tight truncate">
                Voice Hub
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    connected === null
                      ? 'bg-slate-300'
                      : connected
                        ? 'bg-emerald-500'
                        : 'bg-rose-500'
                  }`}
                />
                <span className="text-[11px] font-medium text-slate-500 truncate">
                  {connected === null
                    ? 'Checking Plivo...'
                    : connected
                      ? 'Plivo Connected'
                      : 'Backend Offline'}
                </span>
              </div>
            </div>
          )}
        </div>

        {!isCollapsedDesktop && (
          <button
            type="button"
            onClick={toggleCollapsed}
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
            className="hidden lg:inline-flex p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        )}
      </div>

      {isCollapsedDesktop && (
        <div className="hidden lg:flex flex-col items-center pt-3 pb-1 gap-2">
          <button
            type="button"
            onClick={toggleCollapsed}
            title="Expand sidebar"
            aria-label="Expand sidebar"
            className="p-2 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
          <span
            title={
              connected === null
                ? 'Checking Plivo...'
                : connected
                  ? 'Plivo Connected'
                  : 'Backend Offline'
            }
            className={`w-2.5 h-2.5 rounded-full ${
              connected === null
                ? 'bg-slate-300'
                : connected
                  ? 'bg-emerald-500'
                  : 'bg-rose-500'
            }`}
          />
        </div>
      )}

      <nav className="flex-1 px-2.5 py-4 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              onMouseEnter={() => prefetchRouteData(item.href)}
              onFocus={() => prefetchRouteData(item.href)}
              title={isCollapsedDesktop ? item.label : undefined}
              className={`group flex items-center ${
                isCollapsedDesktop ? 'justify-center px-2 py-2.5' : 'gap-3 px-3 py-2.5'
              } rounded-xl text-sm font-medium transition-all ${
                isActive
                  ? 'bg-indigo-50 text-indigo-700 shadow-xs ring-1 ring-indigo-200/70'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  isActive ? 'text-indigo-600' : 'text-slate-400 group-hover:text-slate-600'
                }`}
              />
              {!isCollapsedDesktop && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      <div className="px-3 py-3.5 border-t border-slate-200 text-xs text-slate-500">
        {isCollapsedDesktop ? (
          <div className="text-center font-mono text-[10px] font-semibold text-slate-500" title="Plivo India IVR · ₹0.38/min">
            ₹0.38
          </div>
        ) : (
          <div className="px-1">
            <div className="font-medium text-slate-700">Plivo India IVR</div>
            <div className="mt-0.5 font-mono text-[11px] text-slate-400">
              ₹0.38/min · Plug &amp; Play Hub
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <div className="lg:hidden fixed top-0 left-0 right-0 z-30 bg-white border-b border-slate-200 px-4 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-md bg-indigo-600 text-white flex items-center justify-center">
            <Activity className="w-3.5 h-3.5" />
          </div>
          <span className="font-semibold text-sm text-slate-900">Voice Hub</span>
          <span
            className={`w-2 h-2 rounded-full ${
              connected === null ? 'bg-slate-300' : connected ? 'bg-emerald-500' : 'bg-rose-500'
            }`}
          />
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
          className="lg:hidden fixed inset-0 z-40 bg-slate-900/35 backdrop-blur-[1px]"
          onClick={() => setMobileOpen(false)}
        >
          <div className="h-full w-64" onClick={(e) => e.stopPropagation()}>
            {renderNavContent(false)}
          </div>
        </div>
      )}

      <aside className="hidden lg:block shrink-0 h-screen sticky top-0">
        {renderNavContent(collapsed)}
      </aside>
    </>
  );
}
