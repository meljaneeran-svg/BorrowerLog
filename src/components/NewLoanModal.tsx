import React, { useEffect, useState } from 'react';
import { UserPlus, X } from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import { LoanKind } from '../types/ledger';
import { addDaysIsoDate, getAvailableStock, getTodayIsoDate } from '../utils/ledger';

interface NewLoanModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultBorrowerId?: string;
  defaultCatalogItemId?: string;
  onCreated: (refCode: string) => void;
}

export function NewLoanModal({
  isOpen,
  onClose,
  defaultBorrowerId,
  defaultCatalogItemId,
  onCreated,
}: NewLoanModalProps) {
  const { state, addLoan, addBorrower } = useLedger();

  const [kind, setKind] = useState<LoanKind>('item');
  const [borrowerId, setBorrowerId] = useState('');
  const [showQuickBorrower, setShowQuickBorrower] = useState(false);
  const [quickName, setQuickName] = useState('');
  const [quickPhone, setQuickPhone] = useState('');
  const [quickEmail, setQuickEmail] = useState('');
  const [quickOrg, setQuickOrg] = useState('');

  const [catalogItemId, setCatalogItemId] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Equipment');
  const [quantity, setQuantity] = useState('1');
  const [principalAmount, setPrincipalAmount] = useState('0');
  const [interestOrFee, setInterestOrFee] = useState('0');
  const [issuedAt, setIssuedAt] = useState(getTodayIsoDate());
  const [dueDate, setDueDate] = useState(addDaysIsoDate(getTodayIsoDate(), 7));
  const [collateralOrIdCheck, setCollateralOrIdCheck] = useState('');
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const today = getTodayIsoDate();
    setIssuedAt(today);
    setDueDate(addDaysIsoDate(today, 7));
    setErrorMsg('');
    setNotes('');
    setCollateralOrIdCheck('');
    setShowQuickBorrower(state.borrowers.length === 0);
    setQuickName('');
    setQuickPhone('');
    setQuickEmail('');
    setQuickOrg('');

    if (defaultBorrowerId) {
      setBorrowerId(defaultBorrowerId);
    } else if (state.borrowers.length > 0) {
      setBorrowerId(state.borrowers[0].id);
    } else {
      setBorrowerId('');
    }

    if (defaultCatalogItemId) {
      const cat = state.catalog.find((c) => c.id === defaultCatalogItemId);
      if (cat) {
        setKind('item');
        setCatalogItemId(cat.id);
        setTitle(cat.name);
        setCategory(cat.category);
        setQuantity('1');
        setPrincipalAmount(String(cat.unitValue));
        return;
      }
    }

    setKind('item');
    setCatalogItemId('');
    setTitle('');
    setCategory('Equipment');
    setQuantity('1');
    setPrincipalAmount('0');
    setInterestOrFee('0');
  }, [isOpen, defaultBorrowerId, defaultCatalogItemId, state.borrowers, state.catalog]);

  if (!isOpen) return null;

  const handleCatalogSelect = (selectedId: string) => {
    setCatalogItemId(selectedId);
    if (!selectedId) return;
    const item = state.catalog.find((c) => c.id === selectedId);
    if (item) {
      setTitle(item.name);
      setCategory(item.category);
      const qtyNum = Math.max(1, Number.parseInt(quantity, 10) || 1);
      setPrincipalAmount(String(item.unitValue * qtyNum));
    }
  };

  const handleQuantityChange = (val: string) => {
    setQuantity(val);
    if (catalogItemId) {
      const item = state.catalog.find((c) => c.id === catalogItemId);
      const qtyNum = Math.max(1, Number.parseInt(val, 10) || 1);
      if (item) {
        setPrincipalAmount(String(item.unitValue * qtyNum));
      }
    }
  };

  const handleKindSwitch = (nextKind: LoanKind) => {
    setKind(nextKind);
    setErrorMsg('');
    if (nextKind === 'cash') {
      setCatalogItemId('');
      setCategory('Cash Advance');
      if (principalAmount === '0') setPrincipalAmount('500');
    } else {
      setCategory('Equipment');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    let targetBorrowerId = borrowerId;
    if (showQuickBorrower) {
      if (!quickName.trim()) {
        setErrorMsg('Please enter the new borrower name.');
        return;
      }
      const created = addBorrower({
        name: quickName,
        phone: quickPhone,
        email: quickEmail,
        organization: quickOrg,
        notes: '',
      });
      targetBorrowerId = created.id;
    }

    if (!targetBorrowerId) {
      setErrorMsg('Please select or register a borrower.');
      return;
    }

    if (!title.trim()) {
      setErrorMsg(
        kind === 'cash'
          ? 'Please enter a loan title or purpose.'
          : 'Please enter the borrowed item name.'
      );
      return;
    }

    const parsedQty = Math.max(1, Number.parseInt(quantity, 10) || 1);
    const parsedPrincipal = Math.max(0, Number.parseFloat(principalAmount) || 0);
    const parsedFee = Math.max(0, Number.parseFloat(interestOrFee) || 0);

    if (kind === 'cash' && parsedPrincipal <= 0) {
      setErrorMsg('Cash loan principal amount must be greater than zero.');
      return;
    }

    if (kind === 'item' && catalogItemId) {
      const catItem = state.catalog.find((c) => c.id === catalogItemId);
      if (catItem) {
        const available = getAvailableStock(catItem, state.loans);
        if (parsedQty > available) {
          setErrorMsg(
            `Only ${available} unit(s) of "${catItem.name}" currently available in stock.`
          );
          return;
        }
      }
    }

    if (dueDate < issuedAt) {
      setErrorMsg('Due date cannot be earlier than the issue date.');
      return;
    }

    const createdLoan = addLoan({
      borrowerId: targetBorrowerId,
      kind,
      title,
      category,
      catalogItemId: kind === 'item' && catalogItemId ? catalogItemId : undefined,
      quantity: parsedQty,
      principalAmount: parsedPrincipal,
      interestOrFee: parsedFee,
      issuedAt,
      dueDate,
      collateralOrIdCheck,
      notes,
    });

    onCreated(createdLoan.referenceCode);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-loan-title"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="new-loan-title" className="text-base font-semibold text-slate-900">
              Log New Borrower Entry
            </h2>
            <p className="text-xs text-slate-500">
              Issue equipment, items, or cash loans with due-date tracking.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-900"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Loan Kind Segmented Selector */}
          <div>
            <span className="block text-xs font-medium text-slate-600 mb-2">Entry Type</span>
            <div className="inline-flex rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => handleKindSwitch('item')}
                className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  kind === 'item'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Item / Equipment
              </button>
              <button
                type="button"
                onClick={() => handleKindSwitch('cash')}
                className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  kind === 'cash'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Cash / Credit Loan
              </button>
            </div>
          </div>

          {/* Borrower Selection or Quick Registration */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-700">Borrower</label>
              {state.borrowers.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setShowQuickBorrower((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  {showQuickBorrower ? 'Choose Existing Borrower' : 'Register New Borrower'}
                </button>
              ) : null}
            </div>

            {!showQuickBorrower ? (
              <select
                value={borrowerId}
                onChange={(e) => setBorrowerId(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {state.borrowers.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                    {b.organization ? ` (${b.organization})` : ''}
                  </option>
                ))}
              </select>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Jordan Alvarez"
                    value={quickName}
                    onChange={(e) => setQuickName(e.target.value)}
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Department / Group
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Operations"
                    value={quickOrg}
                    onChange={(e) => setQuickOrg(e.target.value)}
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Phone</label>
                  <input
                    type="tel"
                    placeholder="+1 (555) 010-2200"
                    value={quickPhone}
                    onChange={(e) => setQuickPhone(e.target.value)}
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Email</label>
                  <input
                    type="email"
                    placeholder="name@company.com"
                    value={quickEmail}
                    onChange={(e) => setQuickEmail(e.target.value)}
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Item Catalog Picker if item loan */}
          {kind === 'item' && state.catalog.length > 0 ? (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Select From Asset Catalog (Optional)
              </label>
              <select
                value={catalogItemId}
                onChange={(e) => handleCatalogSelect(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value="">Custom / Unlisted Item</option>
                {state.catalog.map((item) => {
                  const avail = getAvailableStock(item, state.loans);
                  return (
                    <option key={item.id} value={item.id} disabled={avail === 0}>
                      {item.sku} — {item.name} ({avail} of {item.totalQuantity} available)
                    </option>
                  );
                })}
              </select>
            </div>
          ) : null}

          {/* Core Loan Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {kind === 'cash' ? 'Loan Purpose / Title *' : 'Item / Asset Name *'}
              </label>
              <input
                type="text"
                required
                placeholder={
                  kind === 'cash'
                    ? 'e.g. Petty Cash Travel Advance'
                    : 'e.g. Canon EOS R5 Camera Body'
                }
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {kind === 'cash' ? (
                  <>
                    <option value="Cash Advance">Cash Advance</option>
                    <option value="Short-Term Loan">Short-Term Loan</option>
                    <option value="Petty Cash">Petty Cash</option>
                    <option value="Deposit / Bond">Deposit / Bond</option>
                    <option value="Other">Other</option>
                  </>
                ) : (
                  <>
                    <option value="Equipment">Equipment</option>
                    <option value="Tools">Tools</option>
                    <option value="Electronics">Electronics</option>
                    <option value="Keys & Access">Keys &amp; Access</option>
                    <option value="Books & Media">Books &amp; Media</option>
                    <option value="Other">Other</option>
                  </>
                )}
              </select>
            </div>

            {kind === 'item' ? (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Quantity</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={quantity}
                  onChange={(e) => handleQuantityChange(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Principal Amount ({state.currencyCode}) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  required
                  value={principalAmount}
                  onChange={(e) => setPrincipalAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            )}

            {kind === 'item' ? (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Declared Replacement Value ({state.currencyCode})
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={principalAmount}
                  onChange={(e) => setPrincipalAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Interest / Handling Fee ({state.currencyCode})
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={interestOrFee}
                  onChange={(e) => setInterestOrFee(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Verification / Collateral
              </label>
              <input
                type="text"
                placeholder="e.g. Staff ID #412 or Signed Receipt"
                value={collateralOrIdCheck}
                onChange={(e) => setCollateralOrIdCheck(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Issue Date</label>
              <input
                type="date"
                required
                value={issuedAt}
                onChange={(e) => setIssuedAt(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Due Date</label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
              <textarea
                rows={2}
                placeholder="Condition before checkout, project reference, or repayment schedule..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          {errorMsg ? (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {errorMsg}
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-700 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800"
            >
              Create Log Entry
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
