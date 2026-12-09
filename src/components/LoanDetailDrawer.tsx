import React, { useEffect, useState } from 'react';
import {
  CalendarPlus,
  CheckCircle2,
  Copy,
  CreditCard,
  PackageCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import { LoanRecord, PaymentMethod, ReturnCondition } from '../types/ledger';
import {
  addDaysIsoDate,
  buildReminderMessage,
  formatCurrency,
  formatDateTime,
  formatShortDate,
  getCashBalanceRemaining,
  getCashTotalDue,
  getComputedStatus,
  getItemUnitsRemaining,
  getTimingText,
  getTodayIsoDate,
} from '../utils/ledger';
import { StatusText } from './StatusText';

interface LoanDetailDrawerProps {
  loan: LoanRecord | null;
  onClose: () => void;
  onNotify: (message: string) => void;
}

export function LoanDetailDrawer({ loan, onClose, onNotify }: LoanDetailDrawerProps) {
  const {
    state,
    borrowersMap,
    recordPayment,
    recordItemReturn,
    markLoanSettled,
    extendDueDate,
    updateLoanNotes,
    deleteLoan,
  } = useLedger();

  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Bank Transfer');
  const [paymentDate, setPaymentDate] = useState(getTodayIsoDate());
  const [paymentNote, setPaymentNote] = useState('');

  const [returnUnits, setReturnUnits] = useState('1');
  const [returnCondition, setReturnCondition] = useState<ReturnCondition>('Good');
  const [returnNote, setReturnNote] = useState('');

  const [newDueDate, setNewDueDate] = useState('');
  const [extendReason, setExtendReason] = useState('');

  const [notesDraft, setNotesDraft] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!loan) return;
    const cashLeft = getCashBalanceRemaining(loan);
    const unitsLeft = getItemUnitsRemaining(loan);
    setPaymentAmount(cashLeft > 0 ? String(cashLeft) : '');
    setPaymentDate(getTodayIsoDate());
    setPaymentNote('');
    setReturnUnits(unitsLeft > 0 ? String(unitsLeft) : '1');
    setReturnCondition('Good');
    setReturnNote('');
    setNewDueDate(addDaysIsoDate(loan.dueDate, 7));
    setExtendReason('');
    setNotesDraft(loan.notes || '');
    setConfirmDelete(false);
  }, [loan]);

  if (!loan) return null;

  const borrower = borrowersMap[loan.borrowerId];
  const computedStatus = getComputedStatus(loan);
  const timingText = getTimingText(loan);
  const cashTotal = getCashTotalDue(loan);
  const cashRemaining = getCashBalanceRemaining(loan);
  const unitsRemaining = getItemUnitsRemaining(loan);

  const handleCopyReminder = async () => {
    const msg = buildReminderMessage(loan, borrower, state.currencyCode);
    try {
      await navigator.clipboard.writeText(msg);
      onNotify(`Copied reminder message for ${borrower?.name || loan.referenceCode}`);
    } catch {
      onNotify('Reminder ready — copy manually from clipboard prompt unsupported.');
    }
  };

  const handlePaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number.parseFloat(paymentAmount);
    if (!Number.isFinite(num) || num <= 0) return;
    recordPayment(loan.id, num, paymentMethod, paymentDate, paymentNote);
    onNotify(`Recorded payment of ${formatCurrency(num, state.currencyCode)}`);
    setPaymentNote('');
  };

  const handleItemReturnSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number.parseInt(returnUnits, 10);
    if (!Number.isFinite(qty) || qty <= 0) return;
    recordItemReturn(loan.id, qty, returnCondition, returnNote);
    onNotify(`Checked in ${Math.min(qty, unitsRemaining)} unit(s)`);
    setReturnNote('');
  };

  const handleExtendSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDueDate || newDueDate === loan.dueDate) return;
    extendDueDate(loan.id, newDueDate, extendReason);
    onNotify(`Extended due date to ${formatShortDate(newDueDate)}`);
    setExtendReason('');
  };

  const handleSaveNotes = () => {
    if (notesDraft.trim() === loan.notes.trim()) return;
    updateLoanNotes(loan.id, notesDraft.trim());
    onNotify('Saved loan notes');
  };

  const handleDelete = () => {
    deleteLoan(loan.id);
    onNotify(`Removed record ${loan.referenceCode}`);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/35"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-loan-title"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <aside className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-slate-200 bg-white">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-mono font-medium text-slate-700 tabular-nums">
                {loan.referenceCode}
              </span>
              <span aria-hidden="true">·</span>
              <span>{loan.kind === 'cash' ? 'Cash Loan' : 'Item / Equipment'}</span>
              <span aria-hidden="true">·</span>
              <span>{loan.category}</span>
            </div>
            <h2
              id="drawer-loan-title"
              className="mt-1.5 text-lg font-semibold text-slate-900 text-balance"
            >
              {loan.title}
            </h2>
            <div className="mt-2">
              <StatusText status={computedStatus} timingText={timingText} />
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600"
            aria-label="Close loan details"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-7">
          {/* Summary Grid */}
          <section className="grid grid-cols-2 gap-x-6 gap-y-4 border-b border-slate-200 pb-6">
            <div>
              <div className="text-xs font-medium text-slate-500">Borrower</div>
              <div className="mt-1 text-sm font-semibold text-slate-900">
                {borrower?.name || 'Unknown Borrower'}
              </div>
              {borrower?.organization ? (
                <div className="text-xs text-slate-500">{borrower.organization}</div>
              ) : null}
              {borrower?.phone || borrower?.email ? (
                <div className="mt-0.5 text-xs text-slate-500 truncate">
                  {[borrower.phone, borrower.email].filter(Boolean).join(' · ')}
                </div>
              ) : null}
            </div>

            <div>
              <div className="text-xs font-medium text-slate-500">
                {loan.kind === 'cash' ? 'Balance Summary' : 'Quantity & Declared Value'}
              </div>
              {loan.kind === 'cash' ? (
                <div className="mt-1 space-y-0.5 tabular-nums">
                  <div className="text-sm font-semibold text-slate-900 font-mono">
                    {formatCurrency(cashRemaining, state.currencyCode)} remaining
                  </div>
                  <div className="text-xs text-slate-500">
                    {formatCurrency(loan.amountPaid, state.currencyCode)} paid of{' '}
                    {formatCurrency(cashTotal, state.currencyCode)}
                  </div>
                </div>
              ) : (
                <div className="mt-1 space-y-0.5 tabular-nums">
                  <div className="text-sm font-semibold text-slate-900 font-mono">
                    {unitsRemaining} of {loan.quantity} units out
                  </div>
                  <div className="text-xs text-slate-500">
                    Declared value: {formatCurrency(loan.principalAmount, state.currencyCode)}
                  </div>
                </div>
              )}
            </div>

            <div>
              <div className="text-xs font-medium text-slate-500">Schedule</div>
              <div className="mt-1 text-xs text-slate-700 tabular-nums">
                Issued {formatShortDate(loan.issuedAt)}
                <span className="mx-1.5 text-slate-300" aria-hidden="true">
                  ·
                </span>
                Due {formatShortDate(loan.dueDate)}
              </div>
              {loan.returnedAt ? (
                <div className="mt-0.5 text-xs text-emerald-700 tabular-nums">
                  Closed {formatShortDate(loan.returnedAt)}
                  {loan.returnCondition ? ` (${loan.returnCondition})` : ''}
                </div>
              ) : null}
            </div>

            <div>
              <div className="text-xs font-medium text-slate-500">Verification / Collateral</div>
              <div className="mt-1 text-xs text-slate-700">
                {loan.collateralOrIdCheck || 'None recorded'}
              </div>
            </div>
          </section>

          {/* Quick Actions for Active Loans */}
          {loan.status === 'active' ? (
            <section className="space-y-5 border-b border-slate-200 pb-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-slate-900">Record Action</h3>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyReminder}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy Reminder
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      markLoanSettled(
                        loan.id,
                        loan.kind === 'cash' ? 'Settled' : 'Good',
                        'Closed in full from detail drawer'
                      );
                      onNotify(`Marked ${loan.referenceCode} as closed`);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {loan.kind === 'cash' ? 'Settle Full Balance' : 'Mark All Returned'}
                  </button>
                </div>
              </div>

              {loan.kind === 'cash' ? (
                <form
                  onSubmit={handlePaymentSubmit}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3"
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                    <CreditCard className="h-3.5 w-3.5 text-blue-700" />
                    Record Repayment
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Amount ({state.currencyCode})
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        max={cashRemaining}
                        required
                        value={paymentAmount}
                        onChange={(e) => setPaymentAmount(e.target.value)}
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Method
                      </label>
                      <select
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                      >
                        <option value="Bank Transfer">Bank Transfer</option>
                        <option value="Cash">Cash</option>
                        <option value="Digital Wallet">Digital Wallet</option>
                        <option value="Card">Card</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">Date</label>
                      <input
                        type="date"
                        required
                        value={paymentDate}
                        onChange={(e) => setPaymentDate(e.target.value)}
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      placeholder="Receipt or payment note (optional)"
                      value={paymentNote}
                      onChange={(e) => setPaymentNote(e.target.value)}
                      className="flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="rounded-md bg-blue-700 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
                    >
                      Save Payment
                    </button>
                  </div>
                </form>
              ) : (
                <form
                  onSubmit={handleItemReturnSubmit}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3"
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                    <PackageCheck className="h-3.5 w-3.5 text-blue-700" />
                    Check In Returned Units
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Units Returning (max {unitsRemaining})
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={unitsRemaining}
                        required
                        value={returnUnits}
                        onChange={(e) => setReturnUnits(e.target.value)}
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Return Condition
                      </label>
                      <select
                        value={returnCondition}
                        onChange={(e) => setReturnCondition(e.target.value as ReturnCondition)}
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                      >
                        <option value="Good">Good — Intact</option>
                        <option value="Fair">Fair — Normal Wear</option>
                        <option value="Damaged">Damaged — Needs Review</option>
                      </select>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      placeholder="Inspection note (optional)"
                      value={returnNote}
                      onChange={(e) => setReturnNote(e.target.value)}
                      className="flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="rounded-md bg-blue-700 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
                    >
                      Check In Units
                    </button>
                  </div>
                </form>
              )}

              {/* Extend Due Date */}
              <form
                onSubmit={handleExtendSubmit}
                className="rounded-lg border border-slate-200 bg-white p-4 space-y-3"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                  <CalendarPlus className="h-3.5 w-3.5 text-slate-600" />
                  Extend Due Date
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="date"
                    required
                    value={newDueDate}
                    onChange={(e) => setNewDueDate(e.target.value)}
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder="Reason for extension"
                    value={extendReason}
                    onChange={(e) => setExtendReason(e.target.value)}
                    className="flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-md border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    Update Due Date
                  </button>
                </div>
              </form>
            </section>
          ) : null}

          {/* Payment History (if cash loan with payments) */}
          {loan.kind === 'cash' && loan.payments.length > 0 ? (
            <section className="border-b border-slate-200 pb-6">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">Repayment History</h3>
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                {loan.payments.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-4 px-3.5 py-2.5">
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-900">
                        {p.method}
                        <span className="mx-1.5 text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-slate-500 tabular-nums">
                          {formatShortDate(p.date)}
                        </span>
                      </div>
                      {p.note ? (
                        <div className="mt-0.5 text-xs text-slate-500 truncate">{p.note}</div>
                      ) : null}
                    </div>
                    <div className="text-xs font-mono font-semibold text-emerald-700 tabular-nums shrink-0">
                      +{formatCurrency(p.amount, state.currencyCode)}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {/* Editable Notes */}
          <section className="border-b border-slate-200 pb-6">
            <div className="flex items-center justify-between mb-2">
              <label htmlFor="drawer-notes" className="text-sm font-semibold text-slate-900">
                Ledger Notes
              </label>
              {notesDraft.trim() !== loan.notes.trim() ? (
                <button
                  type="button"
                  onClick={handleSaveNotes}
                  className="text-xs font-semibold text-blue-700 hover:text-blue-800"
                >
                  Save Changes
                </button>
              ) : null}
            </div>
            <textarea
              id="drawer-notes"
              rows={3}
              value={notesDraft}
              onChange={(e) => setNotesDraft(e.target.value)}
              onBlur={handleSaveNotes}
              placeholder="Add condition details, pickup notes, or agreement terms..."
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </section>

          {/* Audit Timeline */}
          <section>
            <h3 className="text-sm font-semibold text-slate-900 mb-3">Loan Audit Log</h3>
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
              {loan.events.map((ev) => (
                <div key={ev.id} className="px-3.5 py-2.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-xs font-medium text-slate-900">{ev.summary}</span>
                    <span className="text-xs text-slate-400 tabular-nums shrink-0">
                      {formatDateTime(ev.timestamp)}
                    </span>
                  </div>
                  {ev.note ? <p className="mt-0.5 text-xs text-slate-500">{ev.note}</p> : null}
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Footer Delete Zone */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 hover:text-red-800"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Record
            </button>
          ) : (
            <div className="flex items-center gap-3">
              <span className="text-xs text-red-700 font-medium">Permanently remove entry?</span>
              <button
                type="button"
                onClick={handleDelete}
                className="rounded-md bg-red-600 px-3 py-1 text-xs font-semibold text-white hover:bg-red-700"
              >
                Confirm Delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                Cancel
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Close
          </button>
        </div>
      </aside>
    </div>
  );
}
