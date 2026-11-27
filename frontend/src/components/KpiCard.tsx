'use client';

import type { ReactNode } from 'react';

interface KpiCardProps {
  label: string;
  value: string;
  hint: string;
  icon: ReactNode;
}

export function KpiCard({ label, value, hint, icon }: KpiCardProps) {
  return (
    <div className="min-w-0 bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium uppercase tracking-wider text-slate-500 truncate">
          {label}
        </span>
        <span className="text-slate-400 shrink-0">{icon}</span>
      </div>
      <div className="min-w-0">
        <div className="text-2xl font-semibold tracking-tight text-slate-900 tabular-nums truncate">
          {value}
        </div>
        <p className="text-xs text-slate-500 mt-1 truncate">{hint}</p>
      </div>
    </div>
  );
}
