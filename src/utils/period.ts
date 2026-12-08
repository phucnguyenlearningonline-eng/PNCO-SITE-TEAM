// Tiện ích kỳ xem (tháng) dùng chung cho bộ lọc đơn hàng & báo cáo.

/** Tháng hiện tại theo định dạng 'YYYY-MM' (giờ máy người dùng). */
export function currentMonthValue(now: Date = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

/** Nhãn tiếng Việt cho 'YYYY-MM', ví dụ 'Tháng 12/2026'. */
export function monthLabel(value: string): string {
  if (!value || value === 'all') return 'Toàn bộ các tháng';
  const [y, m] = value.split('-');
  return `Tháng ${Number(m)}/${y}`;
}

/**
 * Danh sách kỳ xem: 12 tháng gần nhất + mọi tháng có dữ liệu, sắp xếp mới nhất trước.
 */
export function buildMonthOptions(dates: Array<string | undefined>, now: Date = new Date()): string[] {
  const set = new Set<string>();
  for (let i = 0; i < 12; i++) {
    set.add(currentMonthValue(new Date(now.getFullYear(), now.getMonth() - i, 1)));
  }
  for (const d of dates) {
    if (d && /^\d{4}-\d{2}/.test(d)) set.add(d.slice(0, 7));
  }
  return Array.from(set).sort((a, b) => (a < b ? 1 : -1));
}
