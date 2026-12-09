import { Borrower, CatalogItem, ComputedLoanStatus, LoanRecord } from '../types/ledger';

export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysIsoDate(baseIsoDate: string, days: number): string {
  const [y, m, d] = baseIsoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  const year = dt.getFullYear();
  const month = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function daysBetweenIso(fromIso: string, toIso: string): number {
  const [y1, m1, d1] = fromIso.split('-').map(Number);
  const [y2, m2, d2] = toIso.split('-').map(Number);
  const utc1 = Date.UTC(y1, m1 - 1, d1);
  const utc2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((utc2 - utc1) / (1000 * 60 * 60 * 24));
}

export function formatShortDate(isoDate: string): string {
  if (!isoDate) return '—';
  const datePart = isoDate.slice(0, 10);
  const [y, m, d] = datePart.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDateTime(isoTimestamp: string): string {
  if (!isoTimestamp) return '—';
  const dt = new Date(isoTimestamp);
  if (Number.isNaN(dt.getTime())) return isoTimestamp;
  return dt.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatCurrency(amount: number, currencyCode = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currencyCode,
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function getComputedStatus(loan: LoanRecord, todayIso = getTodayIsoDate()): ComputedLoanStatus {
  if (loan.status === 'returned') {
    return 'returned';
  }
  const diff = daysBetweenIso(todayIso, loan.dueDate);
  if (diff < 0) return 'overdue';
  if (diff <= 3) return 'due_soon';
  return 'active';
}

export function getStatusLabel(status: ComputedLoanStatus): string {
  switch (status) {
    case 'overdue':
      return 'Overdue';
    case 'due_soon':
      return 'Due Soon';
    case 'active':
      return 'Active';
    case 'returned':
      return 'Returned';
  }
}

export function getTimingText(loan: LoanRecord, todayIso = getTodayIsoDate()): string {
  if (loan.status === 'returned') {
    return loan.returnedAt ? `Closed ${formatShortDate(loan.returnedAt)}` : 'Closed';
  }
  const diff = daysBetweenIso(todayIso, loan.dueDate);
  if (diff < 0) {
    const abs = Math.abs(diff);
    return `${abs}d overdue`;
  }
  if (diff === 0) return 'Due today';
  if (diff === 1) return 'Due tomorrow';
  return `${diff}d left`;
}

export function getCashTotalDue(loan: LoanRecord): number {
  return Math.max(0, loan.principalAmount + loan.interestOrFee);
}

export function getCashBalanceRemaining(loan: LoanRecord): number {
  if (loan.kind !== 'cash') return 0;
  return Math.max(0, getCashTotalDue(loan) - loan.amountPaid);
}

export function getItemUnitsRemaining(loan: LoanRecord): number {
  if (loan.kind !== 'item') return 0;
  return Math.max(0, loan.quantity - loan.returnedQuantity);
}

export function getLoanEstimatedExposure(loan: LoanRecord): number {
  if (loan.status === 'returned') return 0;
  if (loan.kind === 'cash') {
    return getCashBalanceRemaining(loan);
  }
  const remainingRatio = loan.quantity > 0 ? getItemUnitsRemaining(loan) / loan.quantity : 1;
  return Math.round(loan.principalAmount * remainingRatio * 100) / 100;
}

export function getAvailableStock(item: CatalogItem, loans: LoanRecord[]): number {
  const checkedOut = loans
    .filter((l) => l.status === 'active' && l.kind === 'item' && l.catalogItemId === item.id)
    .reduce((sum, l) => sum + getItemUnitsRemaining(l), 0);
  return Math.max(0, item.totalQuantity - checkedOut);
}

export function generateReferenceCode(existingLoans: LoanRecord[]): string {
  const year = new Date().getFullYear();
  const maxNum = existingLoans.reduce((max, loan) => {
    const match = loan.referenceCode.match(/BL-\d{4}-(\d+)/);
    if (!match) return max;
    const n = Number.parseInt(match[1], 10);
    return Number.isNaN(n) ? max : Math.max(max, n);
  }, 100);
  return `BL-${year}-${String(maxNum + 1).padStart(4, '0')}`;
}

export function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function buildReminderMessage(
  loan: LoanRecord,
  borrower: Borrower | undefined,
  currencyCode: string,
  todayIso = getTodayIsoDate()
): string {
  const name = borrower?.name || 'there';
  const status = getComputedStatus(loan, todayIso);
  const dueFormatted = formatShortDate(loan.dueDate);

  if (loan.kind === 'cash') {
    const remaining = formatCurrency(getCashBalanceRemaining(loan), currencyCode);
    if (status === 'overdue') {
      return `Hi ${name}, this is a friendly reminder regarding loan ${loan.referenceCode} (${loan.title}). The remaining balance of ${remaining} was due on ${dueFormatted}. Please let us know when we can expect settlement. Thank you.`;
    }
    return `Hi ${name}, quick reminder that loan ${loan.referenceCode} (${loan.title}) has a remaining balance of ${remaining} due on ${dueFormatted}. Please reach out if you need an extension.`;
  }

  const unitsLeft = getItemUnitsRemaining(loan);
  const unitLabel = unitsLeft === 1 ? 'unit' : 'units';
  if (status === 'overdue') {
    return `Hi ${name}, reminder regarding borrowed item ${loan.title} (${unitsLeft} ${unitLabel}, Ref ${loan.referenceCode}). It was due back on ${dueFormatted}. Please arrange its return at your earliest convenience.`;
  }
  return `Hi ${name}, quick reminder that ${loan.title} (${unitsLeft} ${unitLabel}, Ref ${loan.referenceCode}) is scheduled for return on ${dueFormatted}. Thank you!`;
}

export function exportLoansToCsv(
  loans: LoanRecord[],
  borrowersMap: Record<string, Borrower>,
  currencyCode: string
): string {
  const headers = [
    'Reference Code',
    'Borrower Name',
    'Organization',
    'Borrower Phone',
    'Borrower Email',
    'Type',
    'Title / Item',
    'Category',
    'Quantity',
    'Returned Quantity',
    'Principal / Declared Value',
    'Fee / Interest',
    'Amount Paid',
    'Remaining Cash Balance',
    'Issued Date',
    'Due Date',
    'Returned Date',
    'Status',
    'Condition',
    'Verification / Collateral',
    'Notes',
  ];

  const escapeCsv = (val: string | number | undefined): string => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const today = getTodayIsoDate();
  const rows = loans.map((loan) => {
    const b = borrowersMap[loan.borrowerId];
    const computed = getStatusLabel(getComputedStatus(loan, today));
    return [
      loan.referenceCode,
      b?.name || 'Unknown Borrower',
      b?.organization || '',
      b?.phone || '',
      b?.email || '',
      loan.kind === 'cash' ? `Cash (${currencyCode})` : 'Item / Equipment',
      loan.title,
      loan.category,
      loan.quantity,
      loan.returnedQuantity,
      loan.principalAmount,
      loan.interestOrFee,
      loan.amountPaid,
      getCashBalanceRemaining(loan),
      loan.issuedAt,
      loan.dueDate,
      loan.returnedAt || '',
      computed,
      loan.returnCondition || '',
      loan.collateralOrIdCheck || '',
      loan.notes,
    ]
      .map(escapeCsv)
      .join(',');
  });

  return [headers.map(escapeCsv).join(','), ...rows].join('\n');
}
