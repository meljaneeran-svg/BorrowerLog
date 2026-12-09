import { ArrowUpDown, Download, Plus, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useLedger } from '../context/LedgerContext';
import { ComputedLoanStatus, LoanKind, LoanRecord } from '../types/ledger';
import {
  exportLoansToCsv,
  formatCurrency,
  formatShortDate,
  getCashBalanceRemaining,
  getComputedStatus,
  getItemUnitsRemaining,
  getTimingText,
  getTodayIsoDate,
} from '../utils/ledger';
import { StatusText } from './StatusText';

interface LedgerViewProps {
  onSelectLoan: (loan: LoanRecord) => void;
  onOpenNewLoan: () => void;
  onNotify: (msg: string) => void;
}

type StatusFilter = 'all' | ComputedLoanStatus;
type KindFilter = 'all' | LoanKind;
type SortField = 'dueDate' | 'issuedAt' | 'borrower' | 'value';

export function LedgerView({ onSelectLoan, onOpenNewLoan, onNotify }: LedgerViewProps) {
  const { state, borrowersMap } = useLedger();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [kindFilter, setKindFilter] = useState<KindFilter>('all');
  const [sortField, setSortField] = useState<SortField>('dueDate');
  const [sortAsc, setSortAsc] = useState(true);

  const today = getTodayIsoDate();

  const statusCounts = useMemo(() => {
    const counts: Record<StatusFilter, number> = {
      all: state.loans.length,
      overdue: 0,
      due_soon: 0,
      active: 0,
      returned: 0,
    };
    for (const loan of state.loans) {
      const s = getComputedStatus(loan, today);
      counts[s] += 1;
    }
    return counts;
  }, [state.loans, today]);

  const filteredLoans = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = state.loans.filter((loan) => {
      if (kindFilter !== 'all' && loan.kind !== kindFilter) return false;
      const computed = getComputedStatus(loan, today);
      if (statusFilter !== 'all' && computed !== statusFilter) return false;
      if (!q) return true;
      const borrower = borrowersMap[loan.borrowerId];
      const haystack = [
        loan.referenceCode,
        loan.title,
        loan.category,
        loan.notes,
        loan.collateralOrIdCheck || '',
        borrower?.name || '',
        borrower?.organization || '',
        borrower?.email || '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'dueDate') {
        cmp = a.dueDate.localeCompare(b.dueDate);
      } else if (sortField === 'issuedAt') {
        cmp = a.issuedAt.localeCompare(b.issuedAt);
      } else if (sortField === 'borrower') {
        const na = borrowersMap[a.borrowerId]?.name || '';
        const nb = borrowersMap[b.borrowerId]?.name || '';
        cmp = na.localeCompare(nb);
      } else if (sortField === 'value') {
        const va = a.kind === 'cash' ? getCashBalanceRemaining(a) : a.principalAmount;
        const vb = b.kind === 'cash' ? getCashBalanceRemaining(b) : b.principalAmount;
        cmp = va - vb;
      }
      return sortAsc ? cmp : -cmp;
    });

    return list;
  }, [state.loans, borrowersMap, query, statusFilter, kindFilter, sortField, sortAsc, today]);

  const handleExportFilteredCsv = () => {
    const csv = exportLoansToCsv(filteredLoans, borrowersMap, state.currencyCode);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `borrowers-log-${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`Exported ${filteredLoans.length} record(s) to CSV`);
  };

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc((v) => !v);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const statusTabs: { id: StatusFilter; label: string }[] = [
    { id: 'all', label: `All (${statusCounts.all})` },
    { id: 'overdue', label: `Overdue (${statusCounts.overdue})` },
    { id: 'due_soon', label: `Due Soon (${statusCounts.due_soon})` },
    { id: 'active', label: `Active (${statusCounts.active})` },
    { id: 'returned', label: `Returned (${statusCounts.returned})` },
  ];

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {statusTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:w-64 sm:flex-initial">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              placeholder="Search borrower, ref, item..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by loan type"
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value as KindFilter)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
          >
            <option value="all">All Types</option>
            <option value="item">Items &amp; Equipment</option>
            <option value="cash">Cash &amp; Credit</option>
          </select>

          <button
            type="button"
            onClick={handleExportFilteredCsv}
            disabled={filteredLoans.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Master Data Grid */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {filteredLoans.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <h3 className="text-sm font-semibold text-slate-900">No Matching Loan Records</h3>
            <p className="mt-1 text-xs text-slate-500">
              {state.loans.length === 0
                ? 'Your borrowers ledger is currently empty.'
                : 'Try clearing your search query or adjusting the status filter.'}
            </p>
            <div className="mt-5 flex items-center justify-center gap-3">
              {state.loans.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setStatusFilter('all');
                    setKindFilter('all');
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Reset Filters
                </button>
              ) : null}
              <button
                type="button"
                onClick={onOpenNewLoan}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <Plus className="h-3.5 w-3.5" />
                New Loan
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 pl-5 pr-3 whitespace-nowrap">Ref</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('borrower')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      Borrower
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Item / Loan Title</th>
                  <th className="py-2.5 px-3 whitespace-nowrap text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('value')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      Qty / Balance
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('issuedAt')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      Issued
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('dueDate')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      Due Date
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-2.5 pl-3 pr-5 whitespace-nowrap">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {filteredLoans.map((loan) => {
                  const borrower = borrowersMap[loan.borrowerId];
                  const computed = getComputedStatus(loan, today);
                  const timing = getTimingText(loan, today);

                  return (
                    <tr
                      key={loan.id}
                      onClick={() => onSelectLoan(loan)}
                      className="cursor-pointer transition-colors hover:bg-slate-50"
                    >
                      <td className="py-3 pl-5 pr-3 font-mono font-medium text-slate-600 tabular-nums whitespace-nowrap">
                        {loan.referenceCode}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-slate-900 truncate max-w-[180px]">
                          {borrower?.name || 'Unknown'}
                        </div>
                        {borrower?.organization ? (
                          <div className="text-[11px] text-slate-500 truncate max-w-[180px]">
                            {borrower.organization}
                          </div>
                        ) : null}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-medium text-slate-900 truncate max-w-[260px]">
                          {loan.title}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {loan.kind === 'cash' ? 'Cash Loan' : 'Equipment / Item'}
                          <span className="mx-1 text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          {loan.category}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {loan.kind === 'cash' ? (
                          <div>
                            <div className="font-semibold text-slate-900">
                              {formatCurrency(getCashBalanceRemaining(loan), state.currencyCode)}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              of{' '}
                              {formatCurrency(
                                loan.principalAmount + loan.interestOrFee,
                                state.currencyCode
                              )}
                            </div>
                          </div>
                        ) : (
                          <div>
                            <div className="font-semibold text-slate-900">
                              {getItemUnitsRemaining(loan)} / {loan.quantity} out
                            </div>
                            {loan.principalAmount > 0 ? (
                              <div className="text-[11px] text-slate-500">
                                {formatCurrency(loan.principalAmount, state.currencyCode)} val
                              </div>
                            ) : null}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-slate-600 tabular-nums whitespace-nowrap">
                        {formatShortDate(loan.issuedAt)}
                      </td>
                      <td className="py-3 px-3 text-slate-700 font-medium tabular-nums whitespace-nowrap">
                        {formatShortDate(loan.dueDate)}
                      </td>
                      <td className="py-3 pl-3 pr-5 whitespace-nowrap">
                        <StatusText status={computed} timingText={timing} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
