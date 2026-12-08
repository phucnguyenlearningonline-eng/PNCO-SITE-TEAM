// ================================================================
// BỘ HÀM TÍNH TOÁN TÀI CHÍNH DÙNG CHUNG
// ----------------------------------------------------------------
// Bảng dữ liệu trộn lẫn 4 loại chứng từ: Phiếu Thu (PT), Phiếu Chi (PC),
// Đơn hàng PO (DH ...) và các khoản chi/hợp đồng khác. Trước đây mỗi màn hình
// tự cộng totalAmount của toàn bộ danh sách nên:
//   - Phiếu Thu bị cộng vào "Tổng chi"
//   - PO và Phiếu Chi tất toán PO đó bị tính 2 lần
// Mọi màn hình nên dùng các hàm dưới đây để số liệu khớp nhau.
// ================================================================
import { ExpenseItem } from '../types';

const amountOf = (e: ExpenseItem) => Number(e?.totalAmount) || 0;
const normCode = (s?: string) => (s || '').toUpperCase().replace(/\s+/g, ' ').trim();

/** Phiếu Thu: tiền thu về từ CĐT */
export function isReceipt(e?: ExpenseItem | null): boolean {
  if (!e) return false;
  if (e.type === 'revenue') return true;
  return /^(PNCO-)?PT-/i.test((e.code || '').trim());
}

/** Đơn hàng mua vật tư (PO / DH) */
export function isPurchaseOrder(e?: ExpenseItem | null): boolean {
  if (!e) return false;
  return e.type === 'po' || /^PO-/i.test((e.code || '').trim());
}

/** Phiếu Chi: tiền thực chi ra */
export function isPayment(e?: ExpenseItem | null): boolean {
  if (!e || isPurchaseOrder(e) || isReceipt(e)) return false;
  return /^(PNCO-)?PC-/i.test((e.code || '').trim());
}

export interface FinanceIndex {
  /** id Phiếu Chi -> PO mà phiếu đó thanh toán */
  paymentToPo: Map<string, ExpenseItem>;
  /** id PO -> tổng tiền đã chi qua các Phiếu Chi liên kết */
  paidByPo: Map<string, number>;
}

/** Tìm PO mà một Phiếu Chi thanh toán: theo linkedPoId, linkedPoCode, hoặc mã "[DH 0025]" trong nội dung */
export function buildFinanceIndex(expenses: ExpenseItem[]): FinanceIndex {
  const list = (expenses || []).filter(Boolean);
  const poById = new Map<string, ExpenseItem>();
  const poByCode = new Map<string, ExpenseItem>();
  list.forEach((e) => {
    if (!isPurchaseOrder(e)) return;
    poById.set(e.id, e);
    if (e.code) poByCode.set(normCode(e.code), e);
  });

  const paymentToPo = new Map<string, ExpenseItem>();
  const paidByPo = new Map<string, number>();
  list.forEach((e) => {
    if (!isPayment(e) || e.status === 'rejected') return;
    let po: ExpenseItem | undefined;
    if (e.linkedPoId) po = poById.get(e.linkedPoId);
    if (!po && e.linkedPoCode) po = poByCode.get(normCode(e.linkedPoCode));
    if (!po) {
      const m = `${e.title || ''} ${e.subDescription || ''}`.match(/\[\s*(DH\s*\d+|PO-[\w-]+)\s*\]/i);
      if (m) po = poByCode.get(normCode(m[1]));
    }
    if (po) {
      paymentToPo.set(e.id, po);
      paidByPo.set(po.id, (paidByPo.get(po.id) || 0) + amountOf(e));
    }
  });
  return { paymentToPo, paidByPo };
}

/** Số tiền đã trả cho một PO */
export function getPoPaid(po: ExpenseItem, index: FinanceIndex): number {
  const viaPayments = index.paidByPo.get(po.id) || 0;
  const recorded = Number(po.paidAmount) || 0;
  let paid = Math.max(viaPayments, recorded);
  // PO được đánh dấu "đã thanh toán" nhưng chưa có phiếu chi: coi như đã trả đủ
  if (paid === 0 && po.status === 'paid') paid = amountOf(po);
  return paid;
}

/** Số tiền PO còn phải trả */
export function getPoRemaining(po: ExpenseItem, index: FinanceIndex): number {
  if (po.status === 'rejected') return 0;
  // Đơn chưa phân bổ dự án chưa phải khoản cần chi
  if (!(po.projectId || '').trim()) return 0;
  return Math.max(0, amountOf(po) - getPoPaid(po, index));
}

/**
 * Chi phí (cam kết) của dự án: PO + hợp đồng + các khoản chi khác.
 * KHÔNG gồm Phiếu Thu và KHÔNG gồm Phiếu Chi dùng để trả PO (đã nằm trong giá trị PO).
 */
export function isCostItem(e: ExpenseItem, index: FinanceIndex): boolean {
  if (!e || e.status === 'rejected') return false;
  if (isReceipt(e)) return false;
  if (isPayment(e) && index.paymentToPo.has(e.id)) return false;
  // Đơn từ app mua hàng chưa gán dự án: chưa ghi nhận chi phí
  if (isPurchaseOrder(e) && !(e.projectId || '').trim()) return false;
  return true;
}

export const sumAmount = (items: ExpenseItem[]) => items.reduce((s, e) => s + amountOf(e), 0);

/** Tiền thực đã chi ra: Phiếu Chi + PO đã thanh toán mà chưa có phiếu chi */
export function isCashOut(e: ExpenseItem, index: FinanceIndex): boolean {
  if (!e || e.status === 'rejected') return false;
  if (isPayment(e)) return true;
  if (isPurchaseOrder(e)) return e.status === 'paid' && !((index.paidByPo.get(e.id) || 0) > 0);
  return false;
}
