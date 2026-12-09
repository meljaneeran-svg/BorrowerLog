import {
  BookOpen,
  ClipboardList,
  FileSpreadsheet,
  LayoutDashboard,
  Menu,
  Package,
  Plus,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { BorrowersView } from './components/BorrowersView';
import { CatalogView } from './components/CatalogView';
import { LedgerView } from './components/LedgerView';
import { LoanDetailDrawer } from './components/LoanDetailDrawer';
import { NewLoanModal } from './components/NewLoanModal';
import { OverviewView } from './components/OverviewView';
import { ReportsView } from './components/ReportsView';
import { LedgerProvider, useLedger } from './context/LedgerContext';
import { LoanRecord } from './types/ledger';
import { getComputedStatus, getTodayIsoDate } from './utils/ledger';

type NavTab = 'overview' | 'ledger' | 'borrowers' | 'catalog' | 'reports';

const NAV_ITEMS: { id: NavTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'ledger', label: 'Master Ledger', icon: ClipboardList },
  { id: 'borrowers', label: 'Borrowers', icon: Users },
  { id: 'catalog', label: 'Asset Catalog', icon: Package },
  { id: 'reports', label: 'Audit & Export', icon: FileSpreadsheet },
];

function BorrowersLogShell() {
  const { state } = useLedger();
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [selectedLoanId, setSelectedLoanId] = useState<string | null>(null);
  const [newLoanOpen, setNewLoanOpen] = useState(false);
  const [defaultBorrowerId, setDefaultBorrowerId] = useState<string | undefined>(undefined);
  const [defaultCatalogItemId, setDefaultCatalogItemId] = useState<string | undefined>(undefined);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const today = getTodayIsoDate();

  const overdueCount = useMemo(
    () =>
      state.loans.filter(
        (l) => l.status === 'active' && getComputedStatus(l, today) === 'overdue'
      ).length,
    [state.loans, today]
  );

  const selectedLoan = useMemo(
    () => state.loans.find((l) => l.id === selectedLoanId) ?? null,
    [state.loans, selectedLoanId]
  );

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const handleOpenNewLoan = (opts?: { borrowerId?: string; catalogItemId?: string }) => {
    setDefaultBorrowerId(opts?.borrowerId);
    setDefaultCatalogItemId(opts?.catalogItemId);
    setNewLoanOpen(true);
  };

  const handleSelectLoan = (loan: LoanRecord) => {
    setSelectedLoanId(loan.id);
  };

  const currentTabMeta = NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0];

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-700 text-white shrink-0">
          <BookOpen className="h-4 w-4" />
        </div>
        <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
          Borrowers Log
        </span>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Primary navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileNavOpen(false);
              }}
              className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-blue-50 text-blue-800'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon
                  className={`h-4 w-4 shrink-0 ${isActive ? 'text-blue-700' : 'text-slate-400'}`}
                />
                <span>{item.label}</span>
              </span>
              {item.id === 'ledger' && overdueCount > 0 ? (
                <span className="font-mono text-xs font-semibold text-red-700 tabular-nums">
                  {overdueCount}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 p-4 text-xs text-slate-500">
        <div className="flex items-center justify-between">
          <span>Tracked Loans</span>
          <span className="font-mono font-semibold text-slate-800 tabular-nums">
            {state.loans.length}
          </span>
        </div>
        <div className="mt-1.5 flex items-center justify-between">
          <span>Borrowers</span>
          <span className="font-mono font-semibold text-slate-800 tabular-nums">
            {state.borrowers.length}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/35"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[80vw] h-full">
            {renderSidebarContent()}
          </aside>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400">Borrowers Log</span>
              <span className="hidden sm:inline text-slate-300" aria-hidden="true">
                /
              </span>
              <h1 className="font-display text-base font-semibold text-slate-900 truncate">
                {currentTabMeta.label}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleOpenNewLoan()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            New Loan
          </button>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-8 sm:py-7 max-w-[1440px] w-full mx-auto">
          {activeTab === 'overview' ? (
            <OverviewView
              onSelectLoan={handleSelectLoan}
              onNavigateTab={(tab) => setActiveTab(tab)}
              onOpenNewLoan={() => handleOpenNewLoan()}
              onNotify={(msg) => setToastMessage(msg)}
            />
          ) : null}

          {activeTab === 'ledger' ? (
            <LedgerView
              onSelectLoan={handleSelectLoan}
              onOpenNewLoan={() => handleOpenNewLoan()}
              onNotify={(msg) => setToastMessage(msg)}
            />
          ) : null}

          {activeTab === 'borrowers' ? (
            <BorrowersView
              onSelectLoan={handleSelectLoan}
              onIssueForBorrower={(bId) => handleOpenNewLoan({ borrowerId: bId })}
              onNotify={(msg) => setToastMessage(msg)}
            />
          ) : null}

          {activeTab === 'catalog' ? (
            <CatalogView
              onIssueCatalogItem={(cId) => handleOpenNewLoan({ catalogItemId: cId })}
              onNotify={(msg) => setToastMessage(msg)}
            />
          ) : null}

          {activeTab === 'reports' ? (
            <ReportsView onNotify={(msg) => setToastMessage(msg)} />
          ) : null}
        </main>
      </div>

      {/* Loan Detail Drawer */}
      <LoanDetailDrawer
        loan={selectedLoan}
        onClose={() => setSelectedLoanId(null)}
        onNotify={(msg) => setToastMessage(msg)}
      />

      {/* New Loan Modal */}
      <NewLoanModal
        isOpen={newLoanOpen}
        onClose={() => setNewLoanOpen(false)}
        defaultBorrowerId={defaultBorrowerId}
        defaultCatalogItemId={defaultCatalogItemId}
        onCreated={(refCode) => {
          setToastMessage(`Logged entry ${refCode}`);
          setActiveTab('ledger');
        }}
      />

      {/* Action Confirmation Toast */}
      {toastMessage ? (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-lg border border-slate-800 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg"
        >
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-slate-400 hover:text-white"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}
    </div>
  );
}

export default function App() {
  return (
    <LedgerProvider>
      <BorrowersLogShell />
    </LedgerProvider>
  );
}
