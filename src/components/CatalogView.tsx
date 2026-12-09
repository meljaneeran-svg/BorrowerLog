import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import { CatalogItem } from '../types/ledger';
import { formatCurrency, getAvailableStock } from '../utils/ledger';

interface CatalogViewProps {
  onIssueCatalogItem: (catalogItemId: string) => void;
  onNotify: (msg: string) => void;
}

export function CatalogView({ onIssueCatalogItem, onNotify }: CatalogViewProps) {
  const { state, addCatalogItem, updateCatalogItem, deleteCatalogItem } = useLedger();
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<CatalogItem | null>(null);

  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Equipment');
  const [totalQuantity, setTotalQuantity] = useState('1');
  const [unitValue, setUnitValue] = useState('0');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return state.catalog;
    return state.catalog.filter((c) =>
      [c.sku, c.name, c.category, c.location, c.notes].join(' ').toLowerCase().includes(q)
    );
  }, [state.catalog, query]);

  const openCreateModal = () => {
    setEditingItem(null);
    setSku('');
    setName('');
    setCategory('Equipment');
    setTotalQuantity('1');
    setUnitValue('0');
    setLocation('');
    setNotes('');
    setModalOpen(true);
  };

  const openEditModal = (item: CatalogItem) => {
    setEditingItem(item);
    setSku(item.sku);
    setName(item.name);
    setCategory(item.category);
    setTotalQuantity(String(item.totalQuantity));
    setUnitValue(String(item.unitValue));
    setLocation(item.location);
    setNotes(item.notes);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const payload = {
      sku: sku || `AST-${Math.floor(100 + Math.random() * 900)}`,
      name,
      category,
      totalQuantity: Math.max(1, Number.parseInt(totalQuantity, 10) || 1),
      unitValue: Math.max(0, Number.parseFloat(unitValue) || 0),
      location,
      notes,
    };

    if (editingItem) {
      updateCatalogItem(editingItem.id, payload);
      onNotify(`Updated asset "${payload.name}"`);
    } else {
      addCatalogItem(payload);
      onNotify(`Added asset "${payload.name}" to catalog`);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="relative flex-1 max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            placeholder="Search catalog by SKU, item name, or shelf..."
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
          <Plus className="h-3.5 w-3.5" />
          Add Catalog Asset
        </button>
      </div>

      {filteredItems.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center">
          <h3 className="text-sm font-semibold text-slate-900">
            {state.catalog.length === 0 ? 'Asset Catalog Empty' : 'No Matching Assets'}
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Register lendable equipment, keys, or tools to track live stock availability across
            checkouts.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
          >
            <Plus className="h-3.5 w-3.5" />
            Add First Asset
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 pl-5 pr-3 whitespace-nowrap">SKU</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Asset Name</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Storage Location</th>
                  <th className="py-2.5 px-3 whitespace-nowrap text-right">Available</th>
                  <th className="py-2.5 px-3 whitespace-nowrap text-right">Unit Value</th>
                  <th className="py-2.5 pl-3 pr-5 whitespace-nowrap text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {filteredItems.map((item) => {
                  const avail = getAvailableStock(item, state.loans);
                  const checkedOut = item.totalQuantity - avail;

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pl-5 pr-3 font-mono font-medium text-slate-600 tabular-nums whitespace-nowrap">
                        {item.sku}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-slate-900">{item.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {item.category}
                          {item.notes ? (
                            <>
                              <span className="mx-1 text-slate-300" aria-hidden="true">
                                ·
                              </span>
                              <span className="truncate">{item.notes}</span>
                            </>
                          ) : null}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                        {item.location || '—'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        <span
                          className={`font-semibold ${
                            avail === 0 ? 'text-red-700' : 'text-emerald-700'
                          }`}
                        >
                          {avail}
                        </span>
                        <span className="text-slate-400"> / {item.totalQuantity}</span>
                        {checkedOut > 0 ? (
                          <div className="text-[11px] text-slate-500">{checkedOut} out</div>
                        ) : null}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {formatCurrency(item.unitValue, state.currencyCode)}
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={avail === 0}
                            onClick={() => onIssueCatalogItem(item.id)}
                            className="rounded-md bg-blue-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-800 disabled:bg-slate-200 disabled:text-slate-500"
                          >
                            Issue
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50"
                            aria-label={`Edit ${item.name}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              deleteCatalogItem(item.id);
                              onNotify(`Removed ${item.name} from catalog`);
                            }}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-red-700 hover:bg-red-50"
                            aria-label={`Delete ${item.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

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
                {editingItem ? 'Edit Catalog Asset' : 'Add Catalog Asset'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">SKU / Tag</label>
                  <input
                    type="text"
                    placeholder="CAM-01"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Asset Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    <option value="Equipment">Equipment</option>
                    <option value="Tools">Tools</option>
                    <option value="Electronics">Electronics</option>
                    <option value="Keys & Access">Keys &amp; Access</option>
                    <option value="Books & Media">Books &amp; Media</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Storage Location
                  </label>
                  <input
                    type="text"
                    placeholder="Cabinet A2"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Total Stock Qty *
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={totalQuantity}
                    onChange={(e) => setTotalQuantity(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Unit Value ({state.currencyCode})
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={unitValue}
                    onChange={(e) => setUnitValue(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Inspection &amp; Accessory Notes
                </label>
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
                  {editingItem ? 'Save Asset' : 'Add Asset'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
