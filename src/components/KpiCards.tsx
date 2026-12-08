import React from 'react';
import { ShoppingBag, TrendingUp, DollarSign, PieChart, AlertCircle } from 'lucide-react';
import { ExpenseItem, Project } from '../types';
import { formatVND } from '../utils/formatters';
import { buildFinanceIndex, isCostItem, isReceipt, sumAmount } from '../utils/finance';

interface KpiCardsProps {
  expenses: ExpenseItem[];
  allExpenses: ExpenseItem[];
  projects: Project[];
  /** Nhãn kỳ đang lọc, ví dụ 'Tháng 12/2026' */
  periodLabel?: string;
}

export const KpiCards: React.FC<KpiCardsProps> = ({
  expenses = [],
  allExpenses = [],
  projects = [],
  periodLabel = 'Kỳ đang lọc',
}) => {
  const safeExpenses = Array.isArray(expenses) ? expenses.filter(Boolean) : [];
  const safeAllExpenses = Array.isArray(allExpenses) ? allExpenses.filter(Boolean) : [];
  const safeProjects = Array.isArray(projects) ? projects.filter(Boolean) : [];

  // Pending count
  const pendingCount = safeExpenses.filter((e) => e?.status === 'pending').length;
  const filteredCount = safeExpenses.length;
  const totalCount = safeAllExpenses.length;

  // Chỉ tính chi phí thật: bỏ Phiếu Thu và Phiếu Chi dùng để trả PO (tránh tính 2 lần)
  const index = React.useMemo(() => buildFinanceIndex(safeAllExpenses), [allExpenses]);
  const periodCostItems = safeExpenses.filter((e) => isCostItem(e, index));
  const totalFilteredExpense = sumAmount(periodCostItems);

  // Breakdown of categories in filtered items
  const materialCost = sumAmount(periodCostItems.filter((e) => e?.category === 'material'));
  const transportCost = sumAmount(periodCostItems.filter((e) => e?.category === 'transport'));
  const mealCost = sumAmount(periodCostItems.filter((e) => e?.category === 'overtime_meal'));
  const otherCost = totalFilteredExpense - materialCost - transportCost - mealCost;

  // Giá trị hợp đồng (sau phụ lục) của các dự án
  const totalContractValue = safeProjects.reduce((sum, p) => sum + (Number(p?.totalRevenue) || 0), 0);

  // Tiền thực thu = tổng Phiếu Thu (toàn bộ, không phụ thuộc kỳ lọc)
  const totalCollected = sumAmount(safeAllExpenses.filter((e) => isReceipt(e) && e.status !== 'rejected'));
  const collectedPct = totalContractValue > 0 ? ((totalCollected / totalContractValue) * 100).toFixed(1) : '0';

  // Lợi nhuận gộp dự kiến = Giá trị HĐ − Tổng chi phí cam kết lũy kế (PO + hợp đồng + chi khác)
  const totalAllExpensesCost = sumAmount(safeAllExpenses.filter((e) => isCostItem(e, index)));
  // Không ép về 0: dự án lỗ phải hiện số âm để còn cảnh báo
  const grossProfit = totalContractValue - totalAllExpensesCost;
  const profitMargin = totalContractValue > 0
    ? ((grossProfit / totalContractValue) * 100).toFixed(1)
    : '0';

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 mb-4">
      {/* CARD 1: Tổng đơn mua hàng / phiếu chi */}
      <div className="bg-white rounded-lg p-3.5 border border-slate-200/90 shadow-sm hover:shadow transition-shadow">
        <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider mb-1.5">
          <span>TỔNG ĐƠN MUA HÀNG & PHIẾU CHI</span>
          <ShoppingBag className="w-4 h-4 text-slate-400" />
        </div>
        <div className="flex items-baseline justify-between gap-2 mt-1">
          <div className="flex items-baseline gap-1">
            <span className="text-2xl font-black text-rose-600 font-mono">
              {filteredCount}
            </span>
            <span className="text-slate-400 font-semibold text-lg font-mono">
              / {totalCount}
            </span>
          </div>
          {pendingCount > 0 ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300">
              <AlertCircle className="w-3 h-3 text-amber-700" />
              Cần xử lý
            </span>
          ) : (
            <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
              Đã duyệt hết
            </span>
          )}
        </div>
        <div className="mt-2 text-xs text-slate-600 font-medium flex items-center justify-between">
          <span className="text-rose-600 font-semibold">{pendingCount} đơn chờ phê duyệt</span>
          <span className="text-slate-400 text-[11px]">{periodLabel}</span>
        </div>
      </div>

      {/* CARD 2: Tổng chi phí mua hàng & site */}
      <div className="bg-white rounded-lg p-3.5 border border-slate-200/90 shadow-sm hover:shadow transition-shadow">
        <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider mb-1.5">
          <span>TỔNG CHI PHÍ MUA HÀNG & SITE</span>
          <DollarSign className="w-4 h-4 text-slate-400" />
        </div>
        <div className="mt-1">
          <div className="text-xl sm:text-2xl font-black text-slate-900 font-mono tracking-tight">
            {formatVND(totalFilteredExpense)}
          </div>
        </div>
        <div className="mt-2 text-[11.5px] text-slate-500 leading-tight">
          <div className="flex items-center justify-between">
            <span>{periodLabel}</span>
          </div>
          <div className="text-[10.5px] text-slate-400 mt-0.5 truncate">
            VT: {formatVND(materialCost)} | VC: {formatVND(transportCost)} | Ăn: {formatVND(mealCost)}
            {otherCost !== 0 && <> | Khác: {formatVND(otherCost)}</>}
          </div>
        </div>
      </div>

      {/* CARD 3: Doanh thu thực thu dự án */}
      <div className="bg-white rounded-lg p-3.5 border border-slate-200/90 shadow-sm hover:shadow transition-shadow">
        <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider mb-1.5">
          <span>ĐÃ THU TỪ CĐT (PHIẾU THU)</span>
          <TrendingUp className="w-4 h-4 text-sky-500" />
        </div>
        <div className="mt-1">
          <div className="text-xl sm:text-2xl font-black text-sky-600 font-mono tracking-tight">
            {formatVND(totalCollected)}
          </div>
        </div>
        <div className="mt-2 text-xs text-slate-500 flex items-center justify-between">
          <span title="Tổng giá trị hợp đồng các dự án">{collectedPct}% của HĐ {formatVND(totalContractValue)}</span>
        </div>
      </div>

      {/* CARD 4: Lợi nhuận gộp dự án */}
      <div className="bg-white rounded-lg p-3.5 border border-slate-200/90 shadow-sm hover:shadow transition-shadow">
        <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider mb-1.5">
          <span>LỢI NHUẬN GỘP DỰ KIẾN</span>
          <PieChart className="w-4 h-4 text-emerald-500" />
        </div>
        <div className="mt-1">
          <div className={`text-xl sm:text-2xl font-black font-mono tracking-tight ${grossProfit < 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
            {formatVND(grossProfit)}
          </div>
        </div>
        <div className="mt-2 text-xs text-slate-600 flex items-center justify-between">
          <span className="font-semibold text-emerald-700">
            Tỷ suất: <span className="font-bold">{profitMargin}%</span> giá trị HĐ
          </span>
          <span className="text-slate-400 text-[11px]" title="Lợi nhuận gộp dự kiến = Giá trị HĐ − Chi phí lũy kế (PO + hợp đồng + chi khác, không tính trùng phiếu chi trả PO)">
            Chi lũy kế: {formatVND(totalAllExpensesCost)}
          </span>
        </div>
      </div>
    </div>
  );
};
