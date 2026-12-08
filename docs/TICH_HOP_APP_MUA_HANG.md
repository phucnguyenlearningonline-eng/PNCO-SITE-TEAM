# Tích hợp App Mua Hàng → App Quản Lý Tài Chính

App mua hàng ghi đơn hàng **thẳng vào Supabase của app tài chính** (project `phuc-nguyen-me-finance`),
bảng `public.expenses`. Không cần tạo bảng mới, không cần đổi cấu trúc database.

Đơn mới sẽ tự hiện (realtime) trong mục **Đơn hàng PO → Quản lý đơn hàng từ app mua hàng**
ở trạng thái **Chưa phân bổ**. Kế toán chọn dự án + nhà cung cấp rồi bấm **Ghi nhận chi phí**.

## 1. Kết nối

| Biến | Giá trị |
|---|---|
| `SUPABASE_URL` | URL project `phuc-nguyen-me-finance` (Supabase → Project Settings → API) |
| `SUPABASE_ANON_KEY` | anon key của cùng project |

Dùng `@supabase/supabase-js` như app tài chính.

## 2. Các cột cần ghi khi tạo đơn

| Cột | Bắt buộc | Giá trị | Ghi chú |
|---|---|---|---|
| `id` | ✔ | `mh-<id đơn bên app mua hàng>` | Duy nhất. Dùng lại đúng id này khi cập nhật đơn (upsert). |
| `code` | ✔ | Mã đơn của app mua hàng, vd `MH-2026-0001` | Không trùng với mã `DH xxxx` của app tài chính. |
| `type` | ✔ | `'po'` | Luôn là `po`. |
| `category` | ✔ | `'material'` | Hoặc `transport` / `other` nếu là dịch vụ. |
| `title` | ✔ | Tên ngắn của đơn | vd `Cáp điện CADIVI CV 2.5 – 500m` |
| `sub_description` | | Danh sách mặt hàng dạng text | vd `CV 2.5 x 500m; Ống luồn D20 x 200 cây` |
| `project_id` | ✘ **để NULL** | — | App tài chính sẽ gán khi ghi nhận chi phí. Đơn có `project_id` NULL = **Chưa phân bổ**. |
| `project_name` | | `''` | Có thể ghi tên dự án *gợi ý* nếu người đặt đã biết; kế toán vẫn phải chọn lại. |
| `supplier` | | Tên nhà cung cấp | Nên trùng tên trong danh mục NCC của app tài chính. |
| `created_by_id` / `created_by_name` | | Người đặt hàng | |
| `created_by_role` | ✔ | `'purchasing_app'` | Đánh dấu đơn đến từ app mua hàng (hiện nhãn "App mua hàng"). |
| `date` | ✔ | `YYYY-MM-DD` | Ngày đặt hàng. |
| `amount` | ✔ | Tiền hàng trước VAT (số nguyên VNĐ) | |
| `vat_rate` | ✔ | `0`, `8` hoặc `10` | |
| `vat_amount` | ✔ | Tiền VAT | |
| `total_amount` | ✔ | Tổng thanh toán = amount + vat_amount | Đây là số được tính vào chi phí. |
| `status` | ✔ | `'pending'` | App tài chính đổi sang `approved` khi ghi nhận, `paid` khi đã chi. |
| `priority` | | `'normal'` / `'high'` / `'urgent'` | |
| `payment_method` | | `'transfer'` | |
| `notes` | | Ghi chú tự do | |

## 3. Ví dụ code

```ts
import { createClient } from '@supabase/supabase-js';

const finance = createClient(process.env.FIN_SUPABASE_URL!, process.env.FIN_SUPABASE_ANON_KEY!);

export async function pushOrderToFinance(order: {
  id: string; code: string; title: string; itemsText: string;
  supplier?: string; buyerName: string; date: string;
  amount: number; vatRate: number;
}) {
  const vat = Math.round(order.amount * order.vatRate / 100);
  const { error } = await finance.from('expenses').upsert({
    id: `mh-${order.id}`,
    code: order.code,
    type: 'po',
    category: 'material',
    title: order.title,
    sub_description: order.itemsText,
    project_id: null,
    project_name: '',
    supplier: order.supplier ?? '',
    created_by_name: order.buyerName,
    created_by_role: 'purchasing_app',
    date: order.date,
    amount: order.amount,
    vat_rate: order.vatRate,
    vat_amount: vat,
    total_amount: order.amount + vat,
    status: 'pending',
    priority: 'normal',
    payment_method: 'transfer',
  });
  if (error) throw error;
}
```

## 4. Quy tắc

1. **Chỉ cập nhật đơn khi còn "Chưa phân bổ"** (`project_id IS NULL`). Sau khi kế toán ghi nhận chi phí,
   app mua hàng không ghi đè đơn nữa (nếu cần sửa → tạo đơn điều chỉnh mới).
2. **Không xóa** đơn đã ghi nhận. Đơn huỷ: đặt `status = 'rejected'`.
3. Không ghi vào các cột `approved_by`, `approved_at` – app tài chính tự điền.
4. Số tiền là **số nguyên VNĐ**, không có dấu chấm/phẩy.

## 5. Lưu ý bảo mật

Hiện bảng `expenses` chưa bật RLS nên anon key ghi được mọi thứ. Khi bật Supabase Auth + RLS cho app tài chính,
cần tạo một policy riêng cho app mua hàng (chỉ cho INSERT/UPDATE đơn `type = 'po'` có `project_id IS NULL`).
