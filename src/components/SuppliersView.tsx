import React, { useState, useMemo } from 'react';
import { 
  Users, 
  Truck, 
  Package, 
  Utensils, 
  Phone, 
  MapPin, 
  PlusCircle, 
  Building2, 
  Edit3, 
  Trash2, 
  X,
  ArrowUpDown,
  ArrowUp,
  ArrowDown
} from 'lucide-react';
import { Supplier, ExpenseItem } from '../types';
import { formatVND } from '../utils/formatters';
import { buildFinanceIndex, getPoRemaining, isCostItem, isPurchaseOrder, sumAmount } from '../utils/finance';

interface SuppliersViewProps {
  suppliers: Supplier[];
  expenses: ExpenseItem[];
  onAddSupplier: (supplier: Supplier) => void;
  onEditSupplier?: (supplier: Supplier) => void;
  onDeleteSupplier?: (supplierId: string) => void;
}

export const SuppliersView: React.FC<SuppliersViewProps> = ({
  suppliers,
  expenses,
  onAddSupplier,
  onEditSupplier,
  onDeleteSupplier,
}) => {
  const [filterType, setFilterType] = useState<string>('in_expenses');
  const [showModal, setShowModal] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);

  const [name, setName] = useState('');
  const [type, setType] = useState<'material' | 'transport' | 'food' | 'other'>('material');
  const [phone, setPhone] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [address, setAddress] = useState('');

  // Danh sách nhà cung cấp thực tế có trong bản chi tiết giao dịch
  const suppliersWithExpenses = suppliers.filter((s) =>
    expenses.some((e) => e.supplier.trim().toLowerCase() === s.name.trim().toLowerCase())
  );

  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const filteredSuppliers = filterType === 'in_expenses'
    ? suppliersWithExpenses
    : filterType === 'all'
    ? suppliers
    : suppliers.filter((s) => s.type === filterType);

  const financeIndex = useMemo(() => buildFinanceIndex(expenses), [expenses]);

  const sortedSuppliers = useMemo(() => {
    const list = [...filteredSuppliers];
    return list.sort((a, b) => {
      const cmp = (a.name || '').localeCompare(b.name || '', 'vi');
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [filteredSuppliers, sortDirection]);

  const openAddModal = () => {
    setName('');
    setType('material');
    setPhone('');
    setContactPerson('');
    setAddress('');
    setEditingSupplier(null);
    setShowModal(true);
  };

  const openEditModal = (sup: Supplier) => {
    setEditingSupplier(sup);
    setName(sup.name);
    setType(sup.type);
    setPhone(sup.phone);
    setContactPerson(sup.contactPerson);
    setAddress(sup.address);
    setShowModal(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    if (editingSupplier && onEditSupplier) {
      const updated: Supplier = {
        ...editingSupplier,
        name: name.trim(),
        type,
        phone: phone.trim() || '0900.000.000',
        contactPerson: contactPerson.trim() || 'Liên hệ mua hàng',
        address: address.trim() || 'TP. Hồ Chí Minh',
      };
      onEditSupplier(updated);
    } else {
      const newSupplier: Supplier = {
        id: `sup-${Date.now()}`,
        name: name.trim(),
        type,
        phone: phone.trim() || '0900.000.000',
        contactPerson: contactPerson.trim() || 'Liên hệ mua hàng',
        address: address.trim() || 'TP. Hồ Chí Minh',
        unpaidBalance: 0,
      };
      onAddSupplier(newSupplier);
    }

    setShowModal(false);
    setEditingSupplier(null);
  };

  const handleDelete = (sup: Supplier) => {
    if (!onDeleteSupplier) return;
    if (confirm(`Bạn có chắc chắn muốn xóa đối tác / nhà cung cấp "${sup.name}"?`)) {
      onDeleteSupplier(sup.id);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-5 h-5 text-sky-600" />
            <span>DANH BẠ NHÀ CUNG CẤP VẬT TƯ, NHÀ XE & ĐƠN VỊ SUẤT ĂN SITE</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Quản lý thông tin liên lạc, xe cẩu kéo, nhà cung cấp thiết bị M&E và nhà hàng/quán ăn phục vụ tăng ca.
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all"
        >
          <PlusCircle className="w-4 h-4" />
          <span>+ Thêm Đối Tác / Nhà Xe</span>
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          onClick={() => setFilterType('in_expenses')}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
            filterType === 'in_expenses'
              ? 'bg-sky-700 text-white shadow-xs'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Building2 className="w-3.5 h-3.5" />
          Trong bản chi tiết ({suppliersWithExpenses.length})
        </button>
        <button
          onClick={() => setFilterType('all')}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
            filterType === 'all'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          Tất cả danh bạ ({suppliers.length})
        </button>
        <button
          onClick={() => setFilterType('material')}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
            filterType === 'material'
              ? 'bg-blue-600 text-white'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Package className="w-3.5 h-3.5" />
          Nhà cung cấp vật tư
        </button>
        <button
          onClick={() => setFilterType('transport')}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
            filterType === 'transport'
              ? 'bg-amber-600 text-white'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Truck className="w-3.5 h-3.5" />
          Nhà xe cẩu / vận tải
        </button>
        <button
          onClick={() => setFilterType('food')}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
            filterType === 'food'
              ? 'bg-emerald-600 text-white'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Utensils className="w-3.5 h-3.5" />
          Cơm ca / Suất ăn site
        </button>

        {/* Nút Đảo Chiều Thứ Tự */}
        <button
          type="button"
          onClick={() => setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
          className={`ml-auto px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 border transition-all cursor-pointer shadow-2xs ${
            sortDirection === 'desc'
              ? 'bg-rose-50 text-rose-800 border-rose-300 hover:bg-rose-100'
              : 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
          }`}
          title="Bấm để đảo chiều: Từ trên xuống (Z-A ⬇️) hoặc Từ dưới lên (A-Z ⬆️)"
        >
          {sortDirection === 'desc' ? (
            <>
              <ArrowDown className="w-3.5 h-3.5 text-rose-600 stroke-[2.8]" />
              <span>Thứ tự: Từ trên xuống (Z → A) ▼</span>
            </>
          ) : (
            <>
              <ArrowUp className="w-3.5 h-3.5 text-emerald-600 stroke-[2.8]" />
              <span>Thứ tự: Từ dưới lên (A → Z) ▲</span>
            </>
          )}
        </button>
      </div>

      {/* Grid Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {sortedSuppliers.map((supplier, idx) => {
          const supplierExpenses = expenses.filter((e) => e.supplier === supplier.name && isCostItem(e, financeIndex));
          // Tổng giá trị mua/chi (không tính trùng phiếu chi trả PO) và số còn nợ theo PO
          const totalSpent = sumAmount(supplierExpenses);
          const owed = supplierExpenses
            .filter((e) => isPurchaseOrder(e))
            .reduce((sum, e) => sum + getPoRemaining(e, financeIndex), 0);

          return (
            <div
              key={supplier.id}
              className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono font-bold text-xs bg-slate-900 text-white px-2 py-0.5 rounded">
                      STT #{idx + 1}
                    </span>
                    <span
                      className={`text-[10.5px] font-bold px-2 py-0.5 rounded-full ${
                        supplier.type === 'material'
                          ? 'bg-blue-100 text-blue-800'
                          : supplier.type === 'transport'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {supplier.type === 'material'
                        ? 'Vật tư thiết bị'
                        : supplier.type === 'transport'
                        ? 'Xe cẩu & Vận chuyển'
                        : 'Cơm tăng ca'}
                    </span>
                  </div>
                  
                  <div className="flex items-center gap-1">
                    {onEditSupplier && (
                      <button
                        onClick={() => openEditModal(supplier)}
                        className="p-1 rounded text-slate-400 hover:text-amber-600 hover:bg-amber-50 transition-colors"
                        title="Chỉnh sửa thông tin đối tác"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {onDeleteSupplier && (
                      <button
                        onClick={() => handleDelete(supplier)}
                        className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                        title="Xóa đối tác"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <h3 className="font-bold text-slate-900 text-base mt-2 line-clamp-1" title={supplier.name}>
                  {supplier.name}
                </h3>
                <div className="text-xs text-slate-600 mt-1 font-medium">{supplier.contactPerson}</div>

                <div className="mt-3 pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                  <div className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    <span className="font-mono">{supplier.phone}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                    <span className="truncate">{supplier.address}</span>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                <div className="text-xs text-slate-500">
                  <span>Bản chi tiết:</span>
                  <span className="font-bold text-slate-800 ml-1">{supplierExpenses.length} giao dịch</span>
                </div>
                <div className="text-right">
                  <div className="font-mono font-bold text-slate-900 text-xs sm:text-sm">{formatVND(totalSpent)}</div>
                  {owed > 0 && (
                    <div className="font-mono text-[11px] font-semibold text-amber-700">Còn nợ: {formatVND(owed)}</div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/70 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95">
            <div className="bg-[#102742] text-white px-5 py-4 flex items-center justify-between">
              <h3 className="font-bold text-base">
                {editingSupplier ? 'Chỉnh Sửa Nhà Cung Cấp / Đối Tác' : 'Thêm Nhà Cung Cấp / Đội Xe / Quán Cơm'}
              </h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">
                  Tên Đơn Vị / Đối Tác <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="VD: Cáp CADIVI / Đội Xe Cẩu Hoàng Long / Quán Cơm Cô Sáu"
                  required
                  className="w-full py-2 px-3 border border-slate-300 rounded focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Lĩnh Vực Hoạt Động</label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as any)}
                  className="w-full py-2 px-3 border border-slate-300 rounded bg-white"
                >
                  <option value="material">🧱 Nhà cung cấp vật tư & thiết bị M&E</option>
                  <option value="transport">🚚 Đội xe cẩu kéo, container & vận chuyển</option>
                  <option value="food">🍱 Quán cơm, bánh mì, đồ ăn bồi dưỡng tăng ca</option>
                  <option value="other">📌 Dịch vụ khác</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase mb-1">Người Liên Hệ</label>
                  <input
                    type="text"
                    value={contactPerson}
                    onChange={(e) => setContactPerson(e.target.value)}
                    placeholder="Anh Tuấn (Điều phối xe)"
                    className="w-full py-2 px-3 border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 uppercase mb-1">Số Điện Thoại</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="09xx.xxx.xxx"
                    className="w-full py-2 px-3 border border-slate-300 rounded"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Địa Chỉ / Bãi Xe / Vị Trí Gần Site</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Khu công nghiệp VSIP II hoặc gần công trường"
                  className="w-full py-2 px-3 border border-slate-300 rounded"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 font-bold text-slate-600 hover:bg-slate-100 rounded"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded shadow-sm"
                >
                  {editingSupplier ? 'Lưu Cập Nhật' : 'Lưu Đơn Vị'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
