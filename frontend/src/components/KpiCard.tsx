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
    <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
          {label}
        </span>
        <span className="text-slate-400">{icon}</span>
      </div>
      <div>
        <div className="text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
          {value}
        </div>
        <p className="text-xs text-slate-500 mt-1">{hint}</p>
      </div>
    </div>
  );
}
