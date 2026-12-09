import React, { useMemo, useRef, useState } from 'react';
import { Download, RotateCcw, Trash2, Upload } from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import { GlobalAuditEntry, LedgerState } from '../types/ledger';
import { exportLoansToCsv, formatDateTime, getTodayIsoDate } from '../utils/ledger';

interface ReportsViewProps {
  onNotify: (msg: string) => void;
}

type AuditFilter = 'all' | GlobalAuditEntry['category'];

export function ReportsView({ onNotify }: ReportsViewProps) {
  const {
    state,
    borrowersMap,
    setCurrencyCode,
    importLedgerState,
    resetToDemoData,
    clearAllData,
  } = useLedger();

  const [auditFilter, setAuditFilter] = useState<AuditFilter>('all');
  const [confirmAction, setConfirmAction] = useState<'reset' | 'clear' | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredAudit = useMemo(() => {
    if (auditFilter === 'all') return state.auditLog;
    return state.auditLog.filter((a) => a.category === auditFilter);
  }, [state.auditLog, auditFilter]);

  const handleDownloadCsv = () => {
    const csv = exportLoansToCsv(state.loans, borrowersMap, state.currencyCode);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `borrowers-log-full-${getTodayIsoDate()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Downloaded full CSV ledger');
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `borrowers-log-backup-${getTodayIsoDate()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Downloaded JSON backup');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as LedgerState;
        if (
          !parsed ||
          !Array.isArray(parsed.loans) ||
          !Array.isArray(parsed.borrowers) ||
          !Array.isArray(parsed.catalog)
        ) {
          onNotify('Invalid backup format. Expected a Borrowers Log JSON export.');
          return;
        }
        importLedgerState(parsed);
        onNotify(`Restored ${parsed.loans.length} loan(s) and ${parsed.borrowers.length} borrower(s)`);
      } catch {
        onNotify('Could not parse JSON backup file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const filterTabs: { id: AuditFilter; label: string }[] = [
    { id: 'all', label: 'All Events' },
    { id: 'loan', label: 'Loans' },
    { id: 'payment', label: 'Repayments' },
    { id: 'return', label: 'Returns' },
    { id: 'borrower', label: 'Borrowers' },
    { id: 'catalog', label: 'Catalog' },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Audit Trail */}
      <section className="lg:col-span-8 rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">System Audit Log</h2>
            <p className="text-xs text-slate-500">
              Chronological record of issuances, repayments, returns, and directory edits.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {filteredAudit.length} events
          </span>
        </div>

        <div className="border-b border-slate-200 px-5 py-2.5 bg-slate-50/50">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
            {filterTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setAuditFilter(tab.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  auditFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredAudit.length === 0 ? (
          <div className="px-6 py-12 text-center text-xs text-slate-500">
            No audit entries found for this filter.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {filteredAudit.map((entry) => (
              <div key={entry.id} className="px-5 py-3.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {entry.referenceCode ? (
                      <span className="font-mono text-xs font-medium text-blue-700 tabular-nums shrink-0">
                        {entry.referenceCode}
                      </span>
                    ) : null}
                    <span className="text-xs font-semibold text-slate-900">{entry.summary}</span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-400 tabular-nums shrink-0">
                    {formatDateTime(entry.timestamp)}
                  </span>
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  <span className="font-medium text-slate-700">{entry.actorName}</span>
                  {entry.detail ? (
                    <>
                      <span className="mx-1.5 text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span>{entry.detail}</span>
                    </>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Right Column: Export, Backup & Settings */}
      <div className="lg:col-span-4 space-y-6">
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Ledger Currency</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Used for cash loan balances and asset replacement values.
            </p>
          </div>
          <select
            aria-label="Ledger currency"
            value={state.currencyCode}
            onChange={(e) => {
              setCurrencyCode(e.target.value);
              onNotify(`Currency updated to ${e.target.value}`);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          >
            <option value="USD">USD ($) — US Dollar</option>
            <option value="EUR">EUR (€) — Euro</option>
            <option value="GBP">GBP (£) — British Pound</option>
            <option value="CAD">CAD ($) — Canadian Dollar</option>
            <option value="AUD">AUD ($) — Australian Dollar</option>
            <option value="PHP">PHP (₱) — Philippine Peso</option>
            <option value="SGD">SGD ($) — Singapore Dollar</option>
            <option value="JPY">JPY (¥) — Japanese Yen</option>
          </select>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Export &amp; Backup</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Data persists locally in your browser. Export backups anytime.
            </p>
          </div>

          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export Ledger as CSV
            </button>

            <button
              type="button"
              onClick={handleDownloadJson}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Download Full JSON Backup
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportJson}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Upload className="h-3.5 w-3.5" />
              Restore From JSON Backup
            </button>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Workspace Data Controls</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Restore sample data or wipe the ledger to begin fresh.
            </p>
          </div>

          {confirmAction === null ? (
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmAction('reset')}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Load Sample Dataset
              </button>
              <button
                type="button"
                onClick={() => setConfirmAction('clear')}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-red-200 bg-white px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear All Ledger Data
              </button>
            </div>
          ) : (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-3">
              <p className="text-xs font-medium text-slate-800">
                {confirmAction === 'reset'
                  ? 'Replace current records with the sample Borrowers Log dataset?'
                  : 'Erase all borrowers, catalog items, loans, and audit history?'}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (confirmAction === 'reset') {
                      resetToDemoData();
                      onNotify('Loaded sample Borrowers Log dataset');
                    } else {
                      clearAllData();
                      onNotify('Cleared all ledger data');
                    }
                    setConfirmAction(null);
                  }}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold text-white ${
                    confirmAction === 'clear'
                      ? 'bg-red-600 hover:bg-red-700'
                      : 'bg-blue-700 hover:bg-blue-800'
                  }`}
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmAction(null)}
                  className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
