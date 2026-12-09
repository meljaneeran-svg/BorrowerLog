export type LoanKind = 'item' | 'cash';

export type LoanRecordStatus = 'active' | 'returned';

export type ComputedLoanStatus = 'overdue' | 'due_soon' | 'active' | 'returned';

export type ReturnCondition = 'Good' | 'Fair' | 'Damaged' | 'Settled';

export type PaymentMethod = 'Cash' | 'Bank Transfer' | 'Card' | 'Digital Wallet' | 'Other';

export interface Borrower {
  id: string;
  name: string;
  email: string;
  phone: string;
  organization: string;
  notes: string;
  createdAt: string;
}

export interface CatalogItem {
  id: string;
  sku: string;
  name: string;
  category: string;
  totalQuantity: number;
  unitValue: number;
  location: string;
  notes: string;
}

export interface LoanPayment {
  id: string;
  amount: number;
  date: string;
  method: PaymentMethod;
  note: string;
}

export interface LoanEvent {
  id: string;
  type: 'issued' | 'payment' | 'partial_return' | 'extended' | 'returned' | 'edited';
  timestamp: string;
  summary: string;
  note?: string;
}

export interface LoanRecord {
  id: string;
  referenceCode: string;
  borrowerId: string;
  kind: LoanKind;
  title: string;
  category: string;
  catalogItemId?: string;
  quantity: number;
  returnedQuantity: number;
  principalAmount: number;
  interestOrFee: number;
  amountPaid: number;
  payments: LoanPayment[];
  issuedAt: string;
  dueDate: string;
  returnedAt?: string;
  returnCondition?: ReturnCondition;
  collateralOrIdCheck?: string;
  notes: string;
  status: LoanRecordStatus;
  events: LoanEvent[];
}

export interface GlobalAuditEntry {
  id: string;
  timestamp: string;
  category: 'loan' | 'payment' | 'return' | 'borrower' | 'catalog' | 'system';
  referenceCode?: string;
  actorName: string;
  summary: string;
  detail?: string;
}

export interface LedgerState {
  borrowers: Borrower[];
  catalog: CatalogItem[];
  loans: LoanRecord[];
  auditLog: GlobalAuditEntry[];
  currencyCode: string;
}
