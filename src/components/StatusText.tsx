import { AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import { ComputedLoanStatus } from '../types/ledger';
import { getStatusLabel } from '../utils/ledger';

interface StatusTextProps {
  status: ComputedLoanStatus;
  timingText?: string;
}

export function StatusText({ status, timingText }: StatusTextProps) {
  const label = getStatusLabel(status);

  const toneClass =
    status === 'overdue'
      ? 'text-red-700'
      : status === 'due_soon'
        ? 'text-amber-700'
        : status === 'returned'
          ? 'text-emerald-700'
          : 'text-slate-700';

  const Icon =
    status === 'overdue'
      ? AlertCircle
      : status === 'returned'
        ? CheckCircle2
        : Clock;

  return (
    <div className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <Icon className={`h-3.5 w-3.5 shrink-0 ${toneClass}`} aria-hidden="true" />
      <span className={`text-xs font-semibold ${toneClass}`}>{label}</span>
      {timingText ? (
        <>
          <span className="text-slate-300" aria-hidden="true">
            ·
          </span>
          <span className="text-xs text-slate-500 tabular-nums">{timingText}</span>
        </>
      ) : null}
    </div>
  );
}
