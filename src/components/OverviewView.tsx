import { ArrowRight, CheckCircle2, Copy, Plus } from 'lucide-react';
import { useMemo } from 'react';
import { useLedger } from '../context/LedgerContext';
import { LoanRecord } from '../types/ledger';
import {
  buildReminderMessage,
  formatCurrency,
  formatDateTime,
  formatShortDate,
  getCashBalanceRemaining,
  getComputedStatus,
  getItemUnitsRemaining,
  getLoanEstimatedExposure,
  getTimingText,
  getTodayIsoDate,
} from '../utils/ledger';
import { StatusText } from './StatusText';

interface OverviewViewProps {
  onSelectLoan: (loan: LoanRecord) => void;
  onNavigateTab: (tab: 'ledger' | 'borrowers' | 'catalog' | 'reports') => void;
  onOpenNewLoan: () => void;
  onNotify: (msg: string) => void;
}

export function OverviewView({
  onSelectLoan,
  onNavigateTab,
  onOpenNewLoan,
  onNotify,
}: OverviewViewProps) {
  const { state, borrowersMap, markLoanSettled } = useLedger();
  const today = getTodayIsoDate();

  const metrics = useMemo(() => {
    const activeLoans = state.loans.filter((l) => l.status === 'active');
    const overdueLoans = activeLoans.filter((l) => getComputedStatus(l, today) === 'overdue');
    const dueSoonLoans = activeLoans.filter((l) => getComputedStatus(l, today) === 'due_soon');
    const returnedLoans = state.loans.filter((l) => l.status === 'returned');

    const cashOutstanding = activeLoans
      .filter((l) => l.kind === 'cash')
      .reduce((sum, l) => sum + getCashBalanceRemaining(l), 0);

    const itemExposure = activeLoans
      .filter((l) => l.kind === 'item')
      .reduce((sum, l) => sum + getLoanEstimatedExposure(l), 0);

    const totalUnitsOut = activeLoans
      .filter((l) => l.kind === 'item')
      .reduce((sum, l) => sum + getItemUnitsRemaining(l), 0);

    const returnRate =
      state.loans.length > 0 ? Math.round((returnedLoans.length / state.loans.length) * 100) : 100;

    return {
      activeCount: activeLoans.length,
      overdueCount: overdueLoans.length,
      dueSoonCount: dueSoonLoans.length,
      returnedCount: returnedLoans.length,
      cashOutstanding,
      itemExposure,
      totalUnitsOut,
      returnRate,
    };
  }, [state.loans, today]);

  const priorityQueue = useMemo(() => {
    return state.loans
      .filter((l) => l.status === 'active')
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 6);
  }, [state.loans]);

  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, { count: number; exposure: number }>();
    for (const loan of state.loans) {
      if (loan.status !== 'active') continue;
      const existing = map.get(loan.category) || { count: 0, exposure: 0 };
      existing.count += 1;
      existing.exposure += getLoanEstimatedExposure(loan);
      map.set(loan.category, existing);
    }
    return Array.from(map.entries())
      .map(([category, data]) => ({ category, ...data }))
      .sort((a, b) => b.count - a.count);
  }, [state.loans]);

  const recentAudit = state.auditLog.slice(0, 6);

  const handleCopyReminder = async (loan: LoanRecord) => {
    const borrower = borrowersMap[loan.borrowerId];
    const msg = buildReminderMessage(loan, borrower, state.currencyCode, today);
    try {
      await navigator.clipboard.writeText(msg);
      onNotify(`Copied reminder for ${borrower?.name || loan.referenceCode}`);
    } catch {
      onNotify('Unable to access clipboard automatically.');
    }
  };

  if (state.loans.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white px-8 py-16 text-center">
        <h2 className="text-lg font-semibold text-slate-900">No Borrowers Logged Yet</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
          Start tracking equipment checkouts, cash advances, partial repayments, and return
          deadlines in one ledger.
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={onOpenNewLoan}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
          >
            <Plus className="h-4 w-4" />
            Log First Entry
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('borrowers')}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Add Borrowers
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 rounded-xl border border-slate-200 bg-white">
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Active Loans</div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {metrics.activeCount}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              {metrics.totalUnitsOut} item units out
            </span>
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Overdue &amp; Due Soon</div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span
              className={`text-2xl font-bold font-mono tabular-nums ${
                metrics.overdueCount > 0 ? 'text-red-700' : 'text-slate-900'
              }`}
            >
              {metrics.overdueCount}
            </span>
            <span className="text-xs text-amber-700 tabular-nums">
              {metrics.dueSoonCount} due within 3d
            </span>
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Cash Balance Receivable</div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {formatCurrency(metrics.cashOutstanding, state.currencyCode)}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              +{formatCurrency(metrics.itemExposure, state.currencyCode)} assets
            </span>
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Settled / Returned</div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {metrics.returnRate}%
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              {metrics.returnedCount} of {state.loans.length} closed
            </span>
          </div>
        </div>
      </section>

      {/* Main Split: Priority Return Queue + Sidebar Summaries */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Priority Due & Overdue Queue */}
        <section className="lg:col-span-8 rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Upcoming &amp; Overdue Queue</h2>
              <p className="text-xs text-slate-500">
                Active loans sorted by earliest return deadline.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('ledger')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
            >
              Open Full Ledger
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {priorityQueue.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-slate-500">
              All logged loans have been returned or settled.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {priorityQueue.map((loan) => {
                const borrower = borrowersMap[loan.borrowerId];
                const computed = getComputedStatus(loan, today);
                const timing = getTimingText(loan, today);

                return (
                  <div
                    key={loan.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50/80"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectLoan(loan)}
                      className="min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-blue-600 rounded"
                    >
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-mono text-xs text-slate-500 tabular-nums">
                          {loan.referenceCode}
                        </span>
                        <span className="text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-sm font-semibold text-slate-900 truncate">
                          {loan.title}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                        <span className="font-medium text-slate-700">
                          {borrower?.name || 'Unknown'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {loan.kind === 'cash'
                            ? `${formatCurrency(getCashBalanceRemaining(loan), state.currencyCode)} due`
                            : `${getItemUnitsRemaining(loan)} unit(s) out`}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">Due {formatShortDate(loan.dueDate)}</span>
                      </div>
                    </button>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <StatusText status={computed} timingText={timing} />
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopyReminder(loan)}
                          title="Copy reminder message"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                          aria-label={`Copy reminder for ${loan.referenceCode}`}
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            markLoanSettled(
                              loan.id,
                              loan.kind === 'cash' ? 'Settled' : 'Good',
                              'Settled from Overview queue'
                            );
                            onNotify(`Closed ${loan.referenceCode}`);
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-emerald-50 hover:border-emerald-200 hover:text-emerald-800 whitespace-nowrap shrink-0"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {loan.kind === 'cash' ? 'Settle' : 'Return'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Column: Active Mix & Recent Audit Feed */}
        <div className="lg:col-span-4 space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-900">Active Loans by Category</h2>
            <p className="mt-0.5 text-xs text-slate-500">Distribution of open entries.</p>

            {categoryBreakdown.length === 0 ? (
              <p className="mt-4 text-xs text-slate-500">No active loans right now.</p>
            ) : (
              <div className="mt-4 space-y-3.5">
                {categoryBreakdown.map((item) => {
                  const pct =
                    metrics.activeCount > 0
                      ? Math.round((item.count / metrics.activeCount) * 100)
                      : 0;
                  return (
                    <div key={item.category}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700">{item.category}</span>
                        <span className="font-mono tabular-nums text-slate-500">
                          {item.count} ({pct}%)
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-blue-700"
                          style={{ width: `${Math.max(8, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-900">Recent Activity</h2>
              <button
                type="button"
                onClick={() => onNavigateTab('reports')}
                className="text-xs font-semibold text-blue-700 hover:text-blue-800"
              >
                Full Log
              </button>
            </div>
            {recentAudit.length === 0 ? (
              <p className="px-5 py-6 text-xs text-slate-500">No activity recorded yet.</p>
            ) : (
              <div className="divide-y divide-slate-200">
                {recentAudit.map((entry) => (
                  <div key={entry.id} className="px-5 py-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-medium text-slate-900 truncate">
                        {entry.summary}
                      </span>
                      <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                        {formatDateTime(entry.timestamp)}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 truncate">
                      {entry.actorName}
                      {entry.referenceCode ? ` · ${entry.referenceCode}` : ''}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
