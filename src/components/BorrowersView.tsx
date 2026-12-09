import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, UserPlus, X } from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import { Borrower, LoanRecord } from '../types/ledger';
import {
  formatCurrency,
  formatShortDate,
  getCashBalanceRemaining,
  getComputedStatus,
  getTimingText,
  getTodayIsoDate,
} from '../utils/ledger';
import { StatusText } from './StatusText';

interface BorrowersViewProps {
  onSelectLoan: (loan: LoanRecord) => void;
  onIssueForBorrower: (borrowerId: string) => void;
  onNotify: (msg: string) => void;
}

export function BorrowersView({
  onSelectLoan,
  onIssueForBorrower,
  onNotify,
}: BorrowersViewProps) {
  const { state, addBorrower, updateBorrower, deleteBorrower } = useLedger();
  const [query, setQuery] = useState('');
  const [selectedBorrowerId, setSelectedBorrowerId] = useState<string | null>(
    state.borrowers[0]?.id ?? null
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBorrower, setEditingBorrower] = useState<Borrower | null>(null);

  const [name, setName] = useState('');
  const [organization, setOrganization] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [deleteError, setDeleteError] = useState('');

  const today = getTodayIsoDate();

  const borrowerStats = useMemo(() => {
    const stats: Record<
      string,
      {
        totalLoans: number;
        activeLoans: number;
        overdueLoans: number;
        cashDue: number;
        onTimeClosed: number;
        closedTotal: number;
      }
    > = {};

    for (const b of state.borrowers) {
      stats[b.id] = {
        totalLoans: 0,
        activeLoans: 0,
        overdueLoans: 0,
        cashDue: 0,
        onTimeClosed: 0,
        closedTotal: 0,
      };
    }

    for (const loan of state.loans) {
      const s = stats[loan.borrowerId];
      if (!s) continue;
      s.totalLoans += 1;
      if (loan.status === 'active') {
        s.activeLoans += 1;
        if (getComputedStatus(loan, today) === 'overdue') {
          s.overdueLoans += 1;
        }
        if (loan.kind === 'cash') {
          s.cashDue += getCashBalanceRemaining(loan);
        }
      } else {
        s.closedTotal += 1;
        if (!loan.returnedAt || loan.returnedAt <= loan.dueDate) {
          s.onTimeClosed += 1;
        }
      }
    }

    return stats;
  }, [state.borrowers, state.loans, today]);

  const filteredBorrowers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return state.borrowers;
    return state.borrowers.filter((b) =>
      [b.name, b.organization, b.email, b.phone, b.notes].join(' ').toLowerCase().includes(q)
    );
  }, [state.borrowers, query]);

  const activeBorrower =
    state.borrowers.find((b) => b.id === selectedBorrowerId) ?? filteredBorrowers[0] ?? null;

  const activeBorrowerLoans = useMemo(() => {
    if (!activeBorrower) return [];
    return state.loans
      .filter((l) => l.borrowerId === activeBorrower.id)
      .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt));
  }, [state.loans, activeBorrower]);

  const openCreateModal = () => {
    setEditingBorrower(null);
    setName('');
    setOrganization('');
    setPhone('');
    setEmail('');
    setNotes('');
    setModalOpen(true);
  };

  const openEditModal = (b: Borrower) => {
    setEditingBorrower(b);
    setName(b.name);
    setOrganization(b.organization);
    setPhone(b.phone);
    setEmail(b.email);
    setNotes(b.notes);
    setModalOpen(true);
  };

  const handleSaveBorrower = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (editingBorrower) {
      updateBorrower(editingBorrower.id, { name, organization, phone, email, notes });
      onNotify(`Updated ${name.trim()}`);
    } else {
      const created = addBorrower({ name, organization, phone, email, notes });
      setSelectedBorrowerId(created.id);
      onNotify(`Registered borrower ${created.name}`);
    }
    setModalOpen(false);
  };

  const handleDeleteBorrower = (b: Borrower) => {
    setDeleteError('');
    const ok = deleteBorrower(b.id);
    if (!ok) {
      setDeleteError('Cannot remove a borrower with existing loan history.');
      return;
    }
    setSelectedBorrowerId(null);
    onNotify(`Removed borrower ${b.name}`);
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="relative flex-1 max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            placeholder="Search borrowers by name, team, or email..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
          />
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
        >
          <UserPlus className="h-3.5 w-3.5" />
          Add Borrower
        </button>
      </div>

      {state.borrowers.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center">
          <h3 className="text-sm font-semibold text-slate-900">No Borrowers Registered</h3>
          <p className="mt-1 text-xs text-slate-500">
            Add people, team members, or clients to track their borrowing history and contact
            details.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Add First Borrower
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Borrowers Directory List */}
          <div className="lg:col-span-5 overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-4 py-3 text-xs font-semibold text-slate-600">
              Borrowers ({filteredBorrowers.length})
            </div>
            {filteredBorrowers.length === 0 ? (
              <div className="px-4 py-10 text-center text-xs text-slate-500">
                No borrowers match "{query}".
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {filteredBorrowers.map((b) => {
                  const s = borrowerStats[b.id];
                  const isSelected = activeBorrower?.id === b.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        setSelectedBorrowerId(b.id);
                        setDeleteError('');
                      }}
                      className={`w-full px-4 py-3.5 text-left transition-colors ${
                        isSelected ? 'bg-blue-50/60' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900 truncate">
                          {b.name}
                        </span>
                        <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                          {s?.activeLoans || 0} active
                        </span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                        {b.organization ? <span>{b.organization}</span> : null}
                        {b.organization && (s?.overdueLoans || 0) > 0 ? (
                          <span aria-hidden="true">·</span>
                        ) : null}
                        {(s?.overdueLoans || 0) > 0 ? (
                          <span className="font-medium text-red-700 tabular-nums">
                            {s.overdueLoans} overdue
                          </span>
                        ) : null}
                        {(s?.cashDue || 0) > 0 ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums text-slate-700">
                              {formatCurrency(s.cashDue, state.currencyCode)} due
                            </span>
                          </>
                        ) : null}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Borrower Profile & History */}
          {activeBorrower ? (
            <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 p-6">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">{activeBorrower.name}</h2>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                    {activeBorrower.organization ? (
                      <span className="font-medium text-slate-700">
                        {activeBorrower.organization}
                      </span>
                    ) : null}
                    {activeBorrower.phone ? (
                      <>
                        {activeBorrower.organization ? <span aria-hidden="true">·</span> : null}
                        <span className="tabular-nums">{activeBorrower.phone}</span>
                      </>
                    ) : null}
                    {activeBorrower.email ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{activeBorrower.email}</span>
                      </>
                    ) : null}
                  </div>
                  {activeBorrower.notes ? (
                    <p className="mt-2.5 text-xs text-slate-600">{activeBorrower.notes}</p>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditModal(activeBorrower)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onIssueForBorrower(activeBorrower.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    New Loan
                  </button>
                </div>
              </div>

              {/* Borrower Metrics Strip */}
              <div className="grid grid-cols-3 divide-x divide-slate-200 border-b border-slate-200 bg-slate-50/50">
                <div className="px-5 py-3.5">
                  <div className="text-[11px] font-medium text-slate-500">Active Loans</div>
                  <div className="mt-1 text-base font-bold font-mono tabular-nums text-slate-900">
                    {borrowerStats[activeBorrower.id]?.activeLoans ?? 0}
                  </div>
                </div>
                <div className="px-5 py-3.5">
                  <div className="text-[11px] font-medium text-slate-500">Cash Balance</div>
                  <div className="mt-1 text-base font-bold font-mono tabular-nums text-slate-900">
                    {formatCurrency(
                      borrowerStats[activeBorrower.id]?.cashDue ?? 0,
                      state.currencyCode
                    )}
                  </div>
                </div>
                <div className="px-5 py-3.5">
                  <div className="text-[11px] font-medium text-slate-500">On-Time Returns</div>
                  <div className="mt-1 text-base font-bold font-mono tabular-nums text-slate-900">
                    {(() => {
                      const st = borrowerStats[activeBorrower.id];
                      if (!st || st.closedTotal === 0) return '—';
                      return `${Math.round((st.onTimeClosed / st.closedTotal) * 100)}%`;
                    })()}
                  </div>
                </div>
              </div>

              {/* Borrower Loans List */}
              <div className="p-6">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-semibold text-slate-700">
                    Lending History ({activeBorrowerLoans.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => handleDeleteBorrower(activeBorrower)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-red-700 hover:text-red-800"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove Borrower
                  </button>
                </div>

                {deleteError ? (
                  <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {deleteError}
                  </div>
                ) : null}

                {activeBorrowerLoans.length === 0 ? (
                  <p className="rounded-lg border border-slate-200 px-4 py-8 text-center text-xs text-slate-500">
                    No loans recorded for {activeBorrower.name} yet.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
                    {activeBorrowerLoans.map((loan) => {
                      const computed = getComputedStatus(loan, today);
                      const timing = getTimingText(loan, today);
                      return (
                        <button
                          key={loan.id}
                          type="button"
                          onClick={() => onSelectLoan(loan)}
                          className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left transition-colors hover:bg-slate-50"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs text-slate-500 tabular-nums">
                                {loan.referenceCode}
                              </span>
                              <span className="text-xs font-semibold text-slate-900 truncate">
                                {loan.title}
                              </span>
                            </div>
                            <div className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                              Issued {formatShortDate(loan.issuedAt)}
                              <span className="mx-1.5 text-slate-300" aria-hidden="true">
                                ·
                              </span>
                              Due {formatShortDate(loan.dueDate)}
                            </div>
                          </div>
                          <StatusText status={computed} timingText={timing} />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* Add/Edit Borrower Modal */}
      {modalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="fixed inset-0" onClick={() => setModalOpen(false)} aria-hidden="true" />
          <div className="relative z-10 w-full max-w-md rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h3 className="text-sm font-semibold text-slate-900">
                {editingBorrower ? 'Edit Borrower Profile' : 'Register New Borrower'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveBorrower} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Organization / Department
                </label>
                <input
                  type="text"
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-blue-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  {editingBorrower ? 'Save Changes' : 'Add Borrower'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
