# Bài Thực Hành Số 6 — Kết nối Quy trình & Kiểm thử các Dịch vụ (SOA / NestJS)

Hệ thống bán hàng theo kiến trúc **SOA / Microservices** sử dụng **NestJS**, kết nối đầy đủ quy trình giữa 3 dịch vụ nghiệp vụ (**Product**, **Order**, **Report**) thông qua **Sales Workflow Gateway** và giao diện **Web Client** thân thiện, kèm **Swagger UI** và **Postman Collection**.

## 1. Kiến trúc các dịch vụ

| Dịch vụ | Cổng | Swagger UI | Chức năng |
| --- | --- | --- | --- |
| **Product Service** | `3001` | `http://localhost:3001/api` | Quản lý danh mục & tồn kho sản phẩm (`/products`) |
| **Order Service** | `3002` | `http://localhost:3002/api` | Quản lý đơn hàng & chi tiết đơn (`/orders`, `/order_items`) |
| **Report Service** | `3003` | `http://localhost:3003/api` | Tạo báo cáo & thống kê doanh thu/lợi nhuận (`/reports/orders`, `/reports/products`) |
| **Sales Gateway + Web UI** | `3000` | `http://localhost:3000/api` | Điều phối quy trình SOA & giao diện người dùng (`http://localhost:3000`) |

> Nếu bạn đã có sẵn 3 dịch vụ từ Bài TH 3–5 chạy ở cổng khác, chỉ cần chỉnh biến môi trường `PRODUCT_SERVICE_URL`, `ORDER_SERVICE_URL`, `REPORT_SERVICE_URL` (xem `.env.example`).

## 2. Cách cài đặt và chạy

```bash
# Cài đặt thư viện
npm install

# Build và khởi động đồng thời cả 4 dịch vụ
npm start
```

Hoặc chạy từng dịch vụ trên từng terminal riêng:

```bash
npm run start:product
npm run start:order
npm run start:report
npm run start:gateway
```

## 3. Kiểm thử quy trình

### Cách 1: Gọi trực tiếp trên trình duyệt (Web Client UI)
Mở **`http://localhost:3000`**:
1. **Tab 1 — Mua hàng & Đặt đơn:** Chọn sản phẩm (`GET :3001/products`), nhập `customer_name`, `customer_email`, bấm đặt hàng (`POST :3002/orders` → `POST :3002/order_items` → `PUT :3001/products/:id`).
2. **Tab 2 — Đơn hàng & Thanh toán:** Xác nhận thanh toán & vận chuyển (`PUT :3002/orders/:id` với `status: "completed"` → `POST :3003/reports/orders` → `POST :3003/reports/products`).
3. **Tab 3 — Thống kê Bán hàng:** Xem doanh thu, giá vốn, lợi nhuận, biên lợi nhuận và chi tiết báo cáo theo ID (`GET :3003/reports/orders`, `/orders/:id`, `/products`, `/products/:id`).
4. **Tab 4 — Nhật ký API & Swagger:** Xem toàn bộ log request/response JSON theo thời gian thực giữa các service.

### Cách 2: Kiểm thử bằng Swagger UI
Mở trực tiếp:
- `http://localhost:3001/api`
- `http://localhost:3002/api`
- `http://localhost:3003/api`
- `http://localhost:3000/api`

### Cách 3: Kiểm thử bằng Postman
Import file `postman/SOA-Lab6-Collection.json` vào Postman rồi chạy lần lượt các request (hoặc dùng **Collection Runner**).

### Cách 4: Chạy kiểm thử tự động End-to-End
Khi 4 dịch vụ đang chạy, mở terminal khác và chạy:
```bash
npm run test:flow
```
