import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { createSeedData } from '../data/seedData';
import {
  Borrower,
  CatalogItem,
  GlobalAuditEntry,
  LedgerState,
  LoanKind,
  LoanRecord,
  PaymentMethod,
  ReturnCondition,
} from '../types/ledger';
import {
  formatCurrency,
  generateId,
  generateReferenceCode,
  getCashBalanceRemaining,
  getItemUnitsRemaining,
  getTodayIsoDate,
} from '../utils/ledger';

const STORAGE_KEY = 'borrowers_log_ledger_v1';

export interface CreateLoanInput {
  borrowerId: string;
  kind: LoanKind;
  title: string;
  category: string;
  catalogItemId?: string;
  quantity: number;
  principalAmount: number;
  interestOrFee: number;
  issuedAt: string;
  dueDate: string;
  collateralOrIdCheck?: string;
  notes: string;
}

export interface CreateBorrowerInput {
  name: string;
  email: string;
  phone: string;
  organization: string;
  notes: string;
}

export interface CreateCatalogItemInput {
  sku: string;
  name: string;
  category: string;
  totalQuantity: number;
  unitValue: number;
  location: string;
  notes: string;
}

interface LedgerContextValue {
  state: LedgerState;
  borrowersMap: Record<string, Borrower>;
  addLoan: (input: CreateLoanInput) => LoanRecord;
  recordPayment: (
    loanId: string,
    amount: number,
    method: PaymentMethod,
    date: string,
    note: string
  ) => void;
  recordItemReturn: (
    loanId: string,
    unitsToReturn: number,
    condition: ReturnCondition,
    note: string
  ) => void;
  markLoanSettled: (loanId: string, condition: ReturnCondition, note: string) => void;
  extendDueDate: (loanId: string, newDueDate: string, reason: string) => void;
  updateLoanNotes: (loanId: string, notes: string) => void;
  deleteLoan: (loanId: string) => void;
  addBorrower: (input: CreateBorrowerInput) => Borrower;
  updateBorrower: (id: string, input: CreateBorrowerInput) => void;
  deleteBorrower: (id: string) => boolean;
  addCatalogItem: (input: CreateCatalogItemInput) => CatalogItem;
  updateCatalogItem: (id: string, input: CreateCatalogItemInput) => void;
  deleteCatalogItem: (id: string) => void;
  setCurrencyCode: (code: string) => void;
  importLedgerState: (imported: LedgerState) => void;
  resetToDemoData: () => void;
  clearAllData: () => void;
}

const LedgerContext = createContext<LedgerContextValue | null>(null);

function loadInitialState(): LedgerState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LedgerState;
      if (
        parsed &&
        Array.isArray(parsed.borrowers) &&
        Array.isArray(parsed.loans) &&
        Array.isArray(parsed.catalog) &&
        Array.isArray(parsed.auditLog)
      ) {
        return parsed;
      }
    }
  } catch (err) {
    console.error('Failed to read local ledger storage:', err);
  }
  return createSeedData();
}

export function LedgerProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<LedgerState>(loadInitialState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.error('Failed to save local ledger storage:', err);
    }
  }, [state]);

  const borrowersMap = useMemo(() => {
    const map: Record<string, Borrower> = {};
    for (const b of state.borrowers) {
      map[b.id] = b;
    }
    return map;
  }, [state.borrowers]);

  const addLoan = (input: CreateLoanInput): LoanRecord => {
    const nowIso = new Date().toISOString();
    const referenceCode = generateReferenceCode(state.loans);
    const borrowerName = borrowersMap[input.borrowerId]?.name || 'Borrower';
    const summaryText =
      input.kind === 'cash'
        ? `Issued ${formatCurrency(input.principalAmount, state.currencyCode)} loan${
            input.interestOrFee > 0
              ? ` (+${formatCurrency(input.interestOrFee, state.currencyCode)} fee)`
              : ''
          } to ${borrowerName}.`
        : `Issued ${input.quantity} ${input.quantity === 1 ? 'unit' : 'units'} of ${
            input.title
          } (${referenceCode}) to ${borrowerName}.`;

    const newLoan: LoanRecord = {
      id: generateId('ln'),
      referenceCode,
      borrowerId: input.borrowerId,
      kind: input.kind,
      title: input.title.trim(),
      category: input.category.trim() || (input.kind === 'cash' ? 'Cash Loan' : 'Equipment'),
      catalogItemId: input.catalogItemId,
      quantity: input.kind === 'item' ? Math.max(1, Math.round(input.quantity)) : 1,
      returnedQuantity: 0,
      principalAmount: Math.max(0, Number(input.principalAmount) || 0),
      interestOrFee: input.kind === 'cash' ? Math.max(0, Number(input.interestOrFee) || 0) : 0,
      amountPaid: 0,
      payments: [],
      issuedAt: input.issuedAt || getTodayIsoDate(),
      dueDate: input.dueDate || getTodayIsoDate(),
      collateralOrIdCheck: input.collateralOrIdCheck?.trim() || '',
      notes: input.notes.trim(),
      status: 'active',
      events: [
        {
          id: generateId('ev'),
          type: 'issued',
          timestamp: nowIso,
          summary: summaryText,
        },
      ],
    };

    const auditEntry: GlobalAuditEntry = {
      id: generateId('aud'),
      timestamp: nowIso,
      category: 'loan',
      referenceCode,
      actorName: borrowerName,
      summary: `New ${input.kind === 'cash' ? 'cash loan' : 'item loan'}: ${newLoan.title}`,
      detail: summaryText,
    };

    setState((prev) => ({
      ...prev,
      loans: [newLoan, ...prev.loans],
      auditLog: [auditEntry, ...prev.auditLog],
    }));

    return newLoan;
  };

  const recordPayment = (
    loanId: string,
    amount: number,
    method: PaymentMethod,
    date: string,
    note: string
  ) => {
    if (amount <= 0) return;
    const nowIso = new Date().toISOString();
    const today = getTodayIsoDate();

    setState((prev) => {
      let createdAudit: GlobalAuditEntry | null = null;
      const loans = prev.loans.map((loan) => {
        if (loan.id !== loanId) return loan;
        const borrowerName =
          prev.borrowers.find((b) => b.id === loan.borrowerId)?.name || 'Borrower';
        const remainingBefore = getCashBalanceRemaining(loan);
        const appliedAmount = Math.min(amount, remainingBefore || amount);
        const newAmountPaid = Math.round((loan.amountPaid + appliedAmount) * 100) / 100;
        const totalDue = loan.principalAmount + loan.interestOrFee;
        const isFullySettled = newAmountPaid >= totalDue - 0.005;

        const payment = {
          id: generateId('pay'),
          amount: appliedAmount,
          date: date || today,
          method,
          note: note.trim(),
        };

        const eventSummary = isFullySettled
          ? `Recorded final ${formatCurrency(appliedAmount, prev.currencyCode)} repayment via ${method}. Balance settled.`
          : `Recorded ${formatCurrency(appliedAmount, prev.currencyCode)} repayment via ${method}.`;

        createdAudit = {
          id: generateId('aud'),
          timestamp: nowIso,
          category: isFullySettled ? 'return' : 'payment',
          referenceCode: loan.referenceCode,
          actorName: borrowerName,
          summary: `${isFullySettled ? 'Settled' : 'Repayment on'} ${loan.title}`,
          detail: eventSummary,
        };

        return {
          ...loan,
          amountPaid: isFullySettled ? totalDue : newAmountPaid,
          payments: [payment, ...loan.payments],
          status: isFullySettled ? ('returned' as const) : loan.status,
          returnedAt: isFullySettled ? date || today : loan.returnedAt,
          returnCondition: isFullySettled ? ('Settled' as const) : loan.returnCondition,
          events: [
            {
              id: generateId('ev'),
              type: isFullySettled ? ('returned' as const) : ('payment' as const),
              timestamp: nowIso,
              summary: eventSummary,
              note: note.trim() || undefined,
            },
            ...loan.events,
          ],
        };
      });

      return {
        ...prev,
        loans,
        auditLog: createdAudit ? [createdAudit, ...prev.auditLog] : prev.auditLog,
      };
    });
  };

  const recordItemReturn = (
    loanId: string,
    unitsToReturn: number,
    condition: ReturnCondition,
    note: string
  ) => {
    if (unitsToReturn <= 0) return;
    const nowIso = new Date().toISOString();
    const today = getTodayIsoDate();

    setState((prev) => {
      let createdAudit: GlobalAuditEntry | null = null;
      const loans = prev.loans.map((loan) => {
        if (loan.id !== loanId) return loan;
        const borrowerName =
          prev.borrowers.find((b) => b.id === loan.borrowerId)?.name || 'Borrower';
        const remaining = getItemUnitsRemaining(loan);
        const returning = Math.min(Math.round(unitsToReturn), remaining);
        if (returning <= 0) return loan;

        const nextReturnedQty = loan.returnedQuantity + returning;
        const isComplete = nextReturnedQty >= loan.quantity;

        const summary = isComplete
          ? `Returned final ${returning} ${returning === 1 ? 'unit' : 'units'} (${condition} condition).`
          : `Partial return: ${returning} of ${loan.quantity} units checked in (${condition} condition).`;

        createdAudit = {
          id: generateId('aud'),
          timestamp: nowIso,
          category: 'return',
          referenceCode: loan.referenceCode,
          actorName: borrowerName,
          summary: `${isComplete ? 'Completed return' : 'Partial return'}: ${loan.title}`,
          detail: summary,
        };

        return {
          ...loan,
          returnedQuantity: nextReturnedQty,
          status: isComplete ? ('returned' as const) : loan.status,
          returnedAt: isComplete ? today : loan.returnedAt,
          returnCondition: condition,
          events: [
            {
              id: generateId('ev'),
              type: isComplete ? ('returned' as const) : ('partial_return' as const),
              timestamp: nowIso,
              summary,
              note: note.trim() || undefined,
            },
            ...loan.events,
          ],
        };
      });

      return {
        ...prev,
        loans,
        auditLog: createdAudit ? [createdAudit, ...prev.auditLog] : prev.auditLog,
      };
    });
  };

  const markLoanSettled = (loanId: string, condition: ReturnCondition, note: string) => {
    const nowIso = new Date().toISOString();
    const today = getTodayIsoDate();

    setState((prev) => {
      let createdAudit: GlobalAuditEntry | null = null;
      const loans = prev.loans.map((loan) => {
        if (loan.id !== loanId) return loan;
        const borrowerName =
          prev.borrowers.find((b) => b.id === loan.borrowerId)?.name || 'Borrower';
        const totalDue = loan.principalAmount + loan.interestOrFee;
        const remainingCash = getCashBalanceRemaining(loan);
        const payments =
          loan.kind === 'cash' && remainingCash > 0
            ? [
                {
                  id: generateId('pay'),
                  amount: remainingCash,
                  date: today,
                  method: 'Cash' as const,
                  note: note.trim() || 'Marked settled in full',
                },
                ...loan.payments,
              ]
            : loan.payments;

        const summary =
          loan.kind === 'cash'
            ? `Marked settled in full (${formatCurrency(totalDue, prev.currencyCode)}).`
            : `All ${loan.quantity} ${loan.quantity === 1 ? 'unit' : 'units'} marked returned (${condition}).`;

        createdAudit = {
          id: generateId('aud'),
          timestamp: nowIso,
          category: 'return',
          referenceCode: loan.referenceCode,
          actorName: borrowerName,
          summary: `Closed loan: ${loan.title}`,
          detail: summary,
        };

        return {
          ...loan,
          returnedQuantity: loan.kind === 'item' ? loan.quantity : loan.returnedQuantity,
          amountPaid: loan.kind === 'cash' ? totalDue : loan.amountPaid,
          payments,
          status: 'returned' as const,
          returnedAt: today,
          returnCondition: condition,
          events: [
            {
              id: generateId('ev'),
              type: 'returned' as const,
              timestamp: nowIso,
              summary,
              note: note.trim() || undefined,
            },
            ...loan.events,
          ],
        };
      });

      return {
        ...prev,
        loans,
        auditLog: createdAudit ? [createdAudit, ...prev.auditLog] : prev.auditLog,
      };
    });
  };

  const extendDueDate = (loanId: string, newDueDate: string, reason: string) => {
    if (!newDueDate) return;
    const nowIso = new Date().toISOString();

    setState((prev) => {
      let createdAudit: GlobalAuditEntry | null = null;
      const loans = prev.loans.map((loan) => {
        if (loan.id !== loanId) return loan;
        const borrowerName =
          prev.borrowers.find((b) => b.id === loan.borrowerId)?.name || 'Borrower';
        const summary = `Extended due date from ${loan.dueDate} to ${newDueDate}.`;

        createdAudit = {
          id: generateId('aud'),
          timestamp: nowIso,
          category: 'loan',
          referenceCode: loan.referenceCode,
          actorName: borrowerName,
          summary: `Extended due date for ${loan.title}`,
          detail: reason.trim() ? `${summary} Reason: ${reason.trim()}` : summary,
        };

        return {
          ...loan,
          dueDate: newDueDate,
          events: [
            {
              id: generateId('ev'),
              type: 'extended' as const,
              timestamp: nowIso,
              summary,
              note: reason.trim() || undefined,
            },
            ...loan.events,
          ],
        };
      });

      return {
        ...prev,
        loans,
        auditLog: createdAudit ? [createdAudit, ...prev.auditLog] : prev.auditLog,
      };
    });
  };

  const updateLoanNotes = (loanId: string, notes: string) => {
    setState((prev) => ({
      ...prev,
      loans: prev.loans.map((loan) => (loan.id === loanId ? { ...loan, notes } : loan)),
    }));
  };

  const deleteLoan = (loanId: string) => {
    const nowIso = new Date().toISOString();
    setState((prev) => {
      const target = prev.loans.find((l) => l.id === loanId);
      const borrowerName =
        (target && prev.borrowers.find((b) => b.id === target.borrowerId)?.name) || 'System';
      const auditEntry: GlobalAuditEntry | null = target
        ? {
            id: generateId('aud'),
            timestamp: nowIso,
            category: 'system',
            referenceCode: target.referenceCode,
            actorName: borrowerName,
            summary: `Removed loan record ${target.referenceCode} (${target.title})`,
          }
        : null;

      return {
        ...prev,
        loans: prev.loans.filter((l) => l.id !== loanId),
        auditLog: auditEntry ? [auditEntry, ...prev.auditLog] : prev.auditLog,
      };
    });
  };

  const addBorrower = (input: CreateBorrowerInput): Borrower => {
    const nowIso = new Date().toISOString();
    const newBorrower: Borrower = {
      id: generateId('brw'),
      name: input.name.trim(),
      email: input.email.trim(),
      phone: input.phone.trim(),
      organization: input.organization.trim(),
      notes: input.notes.trim(),
      createdAt: nowIso,
    };

    const auditEntry: GlobalAuditEntry = {
      id: generateId('aud'),
      timestamp: nowIso,
      category: 'borrower',
      actorName: newBorrower.name,
      summary: `Registered borrower profile: ${newBorrower.name}`,
      detail: newBorrower.organization || newBorrower.email || undefined,
    };

    setState((prev) => ({
      ...prev,
      borrowers: [newBorrower, ...prev.borrowers],
      auditLog: [auditEntry, ...prev.auditLog],
    }));

    return newBorrower;
  };

  const updateBorrower = (id: string, input: CreateBorrowerInput) => {
    setState((prev) => ({
      ...prev,
      borrowers: prev.borrowers.map((b) =>
        b.id === id
          ? {
              ...b,
              name: input.name.trim(),
              email: input.email.trim(),
              phone: input.phone.trim(),
              organization: input.organization.trim(),
              notes: input.notes.trim(),
            }
          : b
      ),
    }));
  };

  const deleteBorrower = (id: string): boolean => {
    const hasLoans = state.loans.some((l) => l.borrowerId === id);
    if (hasLoans) return false;
    setState((prev) => ({
      ...prev,
      borrowers: prev.borrowers.filter((b) => b.id !== id),
    }));
    return true;
  };

  const addCatalogItem = (input: CreateCatalogItemInput): CatalogItem => {
    const nowIso = new Date().toISOString();
    const item: CatalogItem = {
      id: generateId('cat'),
      sku: input.sku.trim().toUpperCase(),
      name: input.name.trim(),
      category: input.category.trim() || 'Equipment',
      totalQuantity: Math.max(1, Math.round(input.totalQuantity)),
      unitValue: Math.max(0, Number(input.unitValue) || 0),
      location: input.location.trim(),
      notes: input.notes.trim(),
    };

    const auditEntry: GlobalAuditEntry = {
      id: generateId('aud'),
      timestamp: nowIso,
      category: 'catalog',
      actorName: 'Asset Catalog',
      summary: `Added catalog asset: ${item.name} (${item.totalQuantity} units)`,
      detail: `SKU: ${item.sku} · Location: ${item.location || 'Unassigned'}`,
    };

    setState((prev) => ({
      ...prev,
      catalog: [item, ...prev.catalog],
      auditLog: [auditEntry, ...prev.auditLog],
    }));

    return item;
  };

  const updateCatalogItem = (id: string, input: CreateCatalogItemInput) => {
    setState((prev) => ({
      ...prev,
      catalog: prev.catalog.map((c) =>
        c.id === id
          ? {
              ...c,
              sku: input.sku.trim().toUpperCase(),
              name: input.name.trim(),
              category: input.category.trim() || 'Equipment',
              totalQuantity: Math.max(1, Math.round(input.totalQuantity)),
              unitValue: Math.max(0, Number(input.unitValue) || 0),
              location: input.location.trim(),
              notes: input.notes.trim(),
            }
          : c
      ),
    }));
  };

  const deleteCatalogItem = (id: string) => {
    setState((prev) => ({
      ...prev,
      catalog: prev.catalog.filter((c) => c.id !== id),
    }));
  };

  const setCurrencyCode = (currencyCode: string) => {
    setState((prev) => ({ ...prev, currencyCode }));
  };

  const importLedgerState = (imported: LedgerState) => {
    const nowIso = new Date().toISOString();
    setState({
      ...imported,
      auditLog: [
        {
          id: generateId('aud'),
          timestamp: nowIso,
          category: 'system',
          actorName: 'System',
          summary: `Imported ledger backup (${imported.loans.length} loans, ${imported.borrowers.length} borrowers)`,
        },
        ...(imported.auditLog || []),
      ],
    });
  };

  const resetToDemoData = () => {
    setState(createSeedData());
  };

  const clearAllData = () => {
    setState({
      borrowers: [],
      catalog: [],
      loans: [],
      auditLog: [],
      currencyCode: state.currencyCode,
    });
  };

  return (
    <LedgerContext.Provider
      value={{
        state,
        borrowersMap,
        addLoan,
        recordPayment,
        recordItemReturn,
        markLoanSettled,
        extendDueDate,
        updateLoanNotes,
        deleteLoan,
        addBorrower,
        updateBorrower,
        deleteBorrower,
        addCatalogItem,
        updateCatalogItem,
        deleteCatalogItem,
        setCurrencyCode,
        importLedgerState,
        resetToDemoData,
        clearAllData,
      }}
    >
      {children}
    </LedgerContext.Provider>
  );
}

export function useLedger() {
  const ctx = useContext(LedgerContext);
  if (!ctx) {
    throw new Error('useLedger must be used inside LedgerProvider');
  }
  return ctx;
}
