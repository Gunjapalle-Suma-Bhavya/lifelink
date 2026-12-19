import React from 'react';

const STATUS_STYLES = {
  Verified: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Available: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Accepted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Confirmed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Fulfilled: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Attended: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Published: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Open: 'bg-emerald-50 text-emerald-700 border-emerald-200',

  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  'Partially Fulfilled': 'bg-amber-50 text-amber-700 border-amber-200',
  Draft: 'bg-slate-100 text-slate-600 border-slate-200',
  'Not Marked': 'bg-slate-100 text-slate-600 border-slate-200',
  'Temporarily Unavailable': 'bg-amber-50 text-amber-700 border-amber-200',
  Interested: 'bg-sky-50 text-sky-700 border-sky-200',
  Normal: 'bg-slate-100 text-slate-700 border-slate-200',
  Standard: 'bg-slate-100 text-slate-700 border-slate-200',
  inactive: 'bg-slate-100 text-slate-600 border-slate-200',

  High: 'bg-orange-50 text-orange-700 border-orange-200',
  Critical: 'bg-rose-50 text-rose-700 border-rose-200',
  Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  Suspended: 'bg-rose-50 text-rose-700 border-rose-200',
  suspended: 'bg-rose-50 text-rose-700 border-rose-200',
  Cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
  Withdrawn: 'bg-rose-50 text-rose-700 border-rose-200',
  'Did Not Attend': 'bg-rose-50 text-rose-700 border-rose-200',

  Government: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Private: 'bg-violet-50 text-violet-700 border-violet-200',
};

export function StatusBadge({ status, dot = false, className = '' }) {
  const styles = STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${styles} ${className}`}
    >
      {dot && <span className="w-1.5 h-1.5 rounded-full bg-current" />}
      {status}
    </span>
  );
}

export function BloodGroupBadge({ group, size = 'md' }) {
  const sizeClass =
    size === 'lg'
      ? 'w-12 h-12 text-base rounded-2xl'
      : size === 'sm'
      ? 'px-2 py-0.5 text-xs rounded-lg'
      : 'w-9 h-9 text-xs rounded-xl';

  return (
    <span
      className={`inline-flex items-center justify-center font-display font-bold bg-[#FFF1F2] text-[#D93844] border border-[#FECDD3] shrink-0 ${sizeClass}`}
    >
      {group || '—'}
    </span>
  );
}
