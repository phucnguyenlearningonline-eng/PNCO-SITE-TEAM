import React, { useMemo, useState } from 'react';
import { Inbox, CheckCircle2, Search, Building2, Truck, ClipboardCheck, Eye, X } from 'lucide-react';
import { ExpenseItem, Project, Supplier } from '../../types';
import { formatVND, formatDateVN } from '../../utils/formatters';
import { isPurchaseOrder } from '../../utils/finance';

/** Đơn chưa phân bổ = đơn PO chưa gắn dự án (thường do app mua hàng đổ về) */
export function isUnallocatedOrder(e: ExpenseItem): boolean {
  return isPurchaseOrder(e) && !(e.projectId || '').trim() && e.status !== 'rejected';
}

export const PURCHASING_APP_ROLE = 'purchasing_app';

interface OrderManagementViewProps {
  expenses: ExpenseItem[];
  projects: Project[];
  suppliers: Supplier[];
  /** Ghi nhận các đơn đã gán dự án / nhà cung cấp (App lưu lên Supabase) */
  onAllocate: (items: ExpenseItem[]) => Promise<void> | void;
  onViewDetails: (item: ExpenseItem) => void;
  currentUserName: string;
}

type Tab = 'unallocated' | 'allocated';

export const OrderManagementView: React.FC<OrderManagementViewProps> = ({
  expenses,
  projects,
  suppliers,
  onAllocate,
  onViewDetails,
  currentUserName,
}) => {
  const [tab, setTab] = useState<Tab>('unallocated');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  // Lựa chọn dự án / NCC riêng cho từng đơn (trước khi bấm Ghi nhận)
  const [draft, setDraft] = useState<Record<string, { projectId?: string; supplier?: string }>>({});
  const [bulkProjectId, setBulkProjectId] = useState('');
  const [bulkSupplier, setBulkSupplier] = useState('');
  const [saving, setSaving] = useState(false);

  const unallocated = useMemo(() => expenses.filter(isUnallocatedOrder), [expenses]);
  const allocatedCount = useMemo(
    () => expenses.filter((e) => isPurchaseOrder(e) && !isUnallocatedOrder(e)).length,
    [expenses]
  );

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return unallocated
      .filter((e) => {
        if (!q) return true;
        return [e.code, e.title, e.subDescription, e.supplier, e.createdByName]
          .filter(Boolean)
          .some((s) => String(s).toLowerCase().includes(q));
      })
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [unallocated, search]);

  const totalUnallocated = unallocated.reduce((s, e) => s + (Number(e.totalAmount) || 0), 0);

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const allChecked = list.length > 0 && list.every((e) => selected.has(e.id));
  const toggleAll = () => setSelected(allChecked ? new Set() : new Set(list.map((e) => e.id)));

  const buildAllocated = (e: ExpenseItem, projectId: string, supplierName?: string): ExpenseItem => {
    const prj = projects.find((p) => p.id === projectId);
    const stamp = `Ghi nhận chi phí cho dự án ${prj?.code || ''} bởi ${currentUserName} (${new Date().toLocaleDateString('vi-VN')})`;
    return {
      ...e,
      projectId,
      projectName: prj?.name || '',
      supplier: supplierName || e.supplier || '',
      // Đơn đã ghi nhận chi phí: coi là đã duyệt, chờ thanh toán
      status: e.status === 'pending' ? 'approved' : e.status,
      approvedBy: e.approvedBy || currentUserName,
      approvedAt: e.approvedAt || new Date().toISOString(),
      notes: e.notes ? `${e.notes} • ${stamp}` : stamp,
    };
  };

  const allocateOne = async (e: ExpenseItem) => {
    const d = draft[e.id] || {};
    if (!d.projectId) return;
    setSaving(true);
    try {
      await onAllocate([buildAllocated(e, d.projectId, d.supplier)]);
      setSelected((prev) => {
        const next = new Set(prev);
        next.delete(e.id);
        return next;
      });
    } finally {
      setSaving(false);
    }
  };

  const allocateBulk = async () => {
    if (!bulkProjectId || selected.size === 0) return;
    setSaving(true);
    try {
      const items = unallocated
        .filter((e) => selected.has(e.id))
        .map((e) => buildAllocated(e, bulkProjectId, bulkSupplier || draft[e.id]?.supplier));
      await onAllocate(items);
      setSelected(new Set());
      setBulkSupplier('');
    } finally {
      setSaving(false);
    }
  };

  const supplierOptions = useMemo(() => {
    const names = new Set<string>(suppliers.map((s) => s.name).filter(Boolean));
    unallocated.forEach((e) => e.supplier && names.add(e.supplier));
    return Array.from(names).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [suppliers, unallocated]);

  return (
    <div className="bg-white rounded-lg border border-slate-200 shadow-sm mb-4 overflow-hidden">
      {/* Tiêu đề */}
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/60 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-slate-800 flex items-center gap-2">
            <Inbox className="w-4 h-4 text-sky-600" />
            QUẢN LÝ ĐƠN HÀNG TỪ APP MUA HÀNG
          </h2>
          <p className="text-[11.5px] text-slate-500 mt-0.5">
            Đơn mới đổ về ở trạng thái <strong>Chưa phân bổ</strong>. Chọn dự án và nhà cung cấp rồi bấm{' '}
            <strong>Ghi nhận chi phí</strong> để đưa vào chi phí dự án, công nợ NCC và danh sách PO cần chi.
          </p>
        </div>
        <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => setTab('unallocated')}
            className={`px-3 py-1.5 rounded-md ${tab === 'unallocated' ? 'bg-amber-500 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
          >
            Chưa phân bổ ({unallocated.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('allocated')}
            className={`px-3 py-1.5 rounded-md ${tab === 'allocated' ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
          >
            Đã ghi nhận ({allocatedCount})
          </button>
        </div>
      </div>

      {tab === 'allocated' ? (
        <div className="px-4 py-3 text-xs text-slate-600 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          Các đơn đã ghi nhận chi phí nằm ở bảng <strong>Đơn hàng đã ghi nhận</strong> bên dưới (lọc theo kỳ, dự án, trạng thái).
        </div>
      ) : unallocated.length === 0 ? (
        <div className="px-4 py-8 text-center text-sm text-slate-500">
          <CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto mb-2" />
          Không có đơn nào chờ phân bổ. Đơn mới từ app mua hàng sẽ tự hiện ở đây.
        </div>
      ) : (
        <>
          {/* Thanh công cụ */}
          <div className="px-4 py-2.5 border-b border-slate-100 flex flex-wrap items-center gap-2 text-xs">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm mã đơn, nội dung, nhà cung cấp..."
                className="w-full pl-8 pr-2 py-1.5 border border-slate-200 rounded-md"
              />
            </div>
            <span className="text-slate-500">
              Tổng chờ phân bổ: <strong className="text-amber-700 font-mono">{formatVND(totalUnallocated)}</strong>
            </span>
          </div>

          {/* Gán hàng loạt */}
          {selected.size > 0 && (
            <div className="px-4 py-2.5 bg-sky-50 border-b border-sky-100 flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold text-sky-900">Đã chọn {selected.size} đơn:</span>
              <select
                value={bulkProjectId}
                onChange={(e) => setBulkProjectId(e.target.value)}
                className="border border-slate-300 rounded-md px-2 py-1.5 bg-white max-w-[260px]"
              >
                <option value="">— Chọn dự án —</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.code}] {p.name}
                  </option>
                ))}
              </select>
              <select
                value={bulkSupplier}
                onChange={(e) => setBulkSupplier(e.target.value)}
                className="border border-slate-300 rounded-md px-2 py-1.5 bg-white max-w-[220px]"
              >
                <option value="">— Giữ NCC của từng đơn —</option>
                {supplierOptions.map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
              <button
                type="button"
                disabled={!bulkProjectId || saving}
                onClick={allocateBulk}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-emerald-600 text-white font-bold disabled:opacity-50"
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                Ghi nhận chi phí {selected.size} đơn
              </button>
              <button type="button" onClick={() => setSelected(new Set())} className="text-slate-500 hover:text-slate-800 inline-flex items-center gap-1">
                <X className="w-3.5 h-3.5" /> Bỏ chọn
              </button>
            </div>
          )}

          {/* Bảng đơn chưa phân bổ */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10.5px]">
                <tr>
                  <th className="px-3 py-2 text-left w-8">
                    <input type="checkbox" checked={allChecked} onChange={toggleAll} />
                  </th>
                  <th className="px-3 py-2 text-left">Mã đơn / Ngày</th>
                  <th className="px-3 py-2 text-left">Nội dung</th>
                  <th className="px-3 py-2 text-left"><Building2 className="w-3 h-3 inline" /> Dự án</th>
                  <th className="px-3 py-2 text-left"><Truck className="w-3 h-3 inline" /> Nhà cung cấp</th>
                  <th className="px-3 py-2 text-right">Giá trị</th>
                  <th className="px-3 py-2 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {list.map((e) => {
                  const d = draft[e.id] || {};
                  const supplierValue = d.supplier ?? e.supplier ?? '';
                  return (
                    <tr key={e.id} className={selected.has(e.id) ? 'bg-sky-50/60' : ''}>
                      <td className="px-3 py-2">
                        <input type="checkbox" checked={selected.has(e.id)} onChange={() => toggle(e.id)} />
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <div className="font-mono font-bold text-slate-900">{e.code}</div>
                        <div className="text-slate-500">{formatDateVN(e.date)}</div>
                        {e.createdByRole === PURCHASING_APP_ROLE && (
                          <span className="inline-block mt-0.5 text-[10px] px-1.5 rounded bg-violet-100 text-violet-800 font-bold">App mua hàng</span>
                        )}
                      </td>
                      <td className="px-3 py-2 max-w-[320px]">
                        <div className="font-semibold text-slate-800 line-clamp-2">{e.title}</div>
                        {e.subDescription && <div className="text-slate-500 line-clamp-2">{e.subDescription}</div>}
                        {e.createdByName && <div className="text-[10.5px] text-slate-400">Người đặt: {e.createdByName}</div>}
                      </td>
                      <td className="px-3 py-2">
                        <select
                          value={d.projectId || ''}
                          onChange={(ev) => setDraft((prev) => ({ ...prev, [e.id]: { ...prev[e.id], projectId: ev.target.value } }))}
                          className="border border-slate-300 rounded-md px-1.5 py-1 bg-white max-w-[200px]"
                        >
                          <option value="">— Chọn dự án —</option>
                          {projects.map((p) => (
                            <option key={p.id} value={p.id}>[{p.code}] {p.name}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2">
                        <select
                          value={supplierValue}
                          onChange={(ev) => setDraft((prev) => ({ ...prev, [e.id]: { ...prev[e.id], supplier: ev.target.value } }))}
                          className="border border-slate-300 rounded-md px-1.5 py-1 bg-white max-w-[180px]"
                        >
                          <option value="">— Chọn NCC —</option>
                          {supplierOptions.map((n) => (
                            <option key={n} value={n}>{n}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                        {formatVND(e.totalAmount)}
                      </td>
                      <td className="px-3 py-2 text-right whitespace-nowrap">
                        <button
                          type="button"
                          title="Xem chi tiết đơn"
                          onClick={() => onViewDetails(e)}
                          className="p-1.5 rounded hover:bg-slate-100 text-slate-500"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={!d.projectId || saving}
                          onClick={() => allocateOne(e)}
                          className="ml-1 px-2.5 py-1 rounded-md bg-emerald-600 text-white font-bold disabled:opacity-40"
                          title={d.projectId ? 'Ghi nhận chi phí cho dự án đã chọn' : 'Chọn dự án trước'}
                        >
                          Ghi nhận
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};
