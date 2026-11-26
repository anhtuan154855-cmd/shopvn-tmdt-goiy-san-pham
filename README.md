# ShopVN — Website Thương Mại Điện Tử Tích Hợp Gợi Ý Sản Phẩm

**Bản đang chạy công khai:** <https://shopvn-production.up.railway.app> (triển khai trên Railway, xem mục 8).
Tài khoản demo: `user@shop.vn / 123456` và `admin@shop.vn / 123456`.

Đề tài thực tập: xây dựng website thương mại điện tử hoàn chỉnh cho người dùng và quản trị viên,
có chức năng **gợi ý sản phẩm** dựa trên danh mục yêu thích, mức độ phổ biến và lịch sử xem của người dùng.

## 1. Công nghệ sử dụng

| Tầng        | Công nghệ                                              |
| ----------- | ------------------------------------------------------ |
| Frontend    | React 18 + TypeScript, Vite, React Router, CSS thuần (responsive) |
| Backend     | Node.js + Express + TypeScript, xác thực JWT, kiểm tra dữ liệu Zod |
| Cơ sở dữ liệu | SQLite (module `node:sqlite` tích hợp sẵn, không cần cài DB server) |
| Bảo mật     | Băm mật khẩu bcrypt, JWT, phân quyền user/admin, kiểm tra dữ liệu đầu vào cả client lẫn server |

> Yêu cầu: **Node.js >= 22.5** (khuyến nghị Node 24) vì dùng module `node:sqlite` có sẵn.
> Có thể thay bằng PostgreSQL/Supabase bằng cách đổi tầng truy vấn trong `server/src/db.ts`
> (schema SQL đã viết chuẩn, xem mục 6).

## 2. Chức năng

### Người dùng
- Đăng ký / đăng nhập / đăng xuất (JWT lưu trong localStorage).
- Trang chủ: gợi ý sản phẩm "Dành riêng cho bạn", sản phẩm phổ biến, sản phẩm mới, danh mục.
- Danh sách sản phẩm: tìm kiếm theo tên/mô tả, lọc danh mục, lọc khoảng giá, sắp xếp
  (mới nhất / phổ biến / giá tăng giảm / đánh giá cao), phân trang.
- Chi tiết sản phẩm: mô tả, tồn kho, đánh giá trung bình, sản phẩm liên quan;
  hệ thống **ghi nhận lịch sử xem** khi người dùng đã đăng nhập.
- Đánh giá sản phẩm 1–5 sao kèm bình luận (mỗi người một đánh giá, gửi lại sẽ cập nhật).
- Giỏ hàng lưu ở trình duyệt: thêm / sửa số lượng / xóa / tổng tiền.
- Đặt hàng: kiểm tra dữ liệu giao hàng, kiểm tra tồn kho và trừ kho theo transaction.
- Theo dõi danh sách đơn hàng và trạng thái (Chờ xác nhận → Đã xác nhận → Đang giao → Hoàn thành / Đã hủy).
- Chatbot trợ lý mua hàng (nút tròn góc phải dưới): hội thoại định hướng nhiệm vụ, khớp ý định không phân
  biệt dấu tiếng Việt — gợi ý sản phẩm, tìm theo tên/danh mục, tra trạng thái đơn (cần đăng nhập), giải đáp
  chính sách; trả kèm thẻ sản phẩm bấm được để mở trang chi tiết.

### Quản trị viên
- Thống kê: doanh thu (không tính đơn hủy), số đơn, số sản phẩm, số người dùng, cảnh báo sắp hết hàng.
- Quản lý sản phẩm: thêm / sửa / xóa (có kiểm tra dữ liệu đầu vào).
- Quản lý đơn hàng: lọc theo trạng thái, đổi trạng thái; hủy đơn sẽ **tự hoàn lại tồn kho**.
- Quản lý người dùng: nâng/hạ quyền admin, khóa/mở khóa tài khoản.

### Hệ thống gợi ý sản phẩm
Điểm gợi ý của mỗi sản phẩm = `3 × sở thích danh mục + 2 × độ phổ biến + điểm đánh giá`, trong đó:
- **Sở thích danh mục**: đếm từ lịch sử xem (`product_views`) và sản phẩm đã mua (trọng số ×2).
- **Độ phổ biến**: lượt xem + số lượng đã bán (trọng số ×2).
- **Đánh giá**: trung bình sao của sản phẩm.

Người dùng chưa đăng nhập nhận gợi ý theo độ phổ biến + đánh giá.
Mã nguồn: `server/src/recommend.ts`.

## 3. Chạy dự án

Mở 2 cửa sổ terminal tại thư mục dự án:

```bash
# Terminal 1 — API server (cổng 4000, tự tạo CSDL + dữ liệu mẫu lần đầu)
cd server
npm install
npm run dev

# Terminal 2 — Giao diện (cổng 5180, proxy /api sang cổng 4000)
cd client
npm install
npm run dev
```

Mở trình duyệt: **http://localhost:5180**

### Tài khoản demo
| Vai trò     | Email           | Mật khẩu |
| ----------- | --------------- | -------- |
| Quản trị    | admin@shop.vn   | 123456   |
| Người dùng  | user@shop.vn    | 123456   |

Dữ liệu mẫu: 24 sản phẩm thuộc 6 danh mục (Laptop, Điện thoại, Tai nghe, Đồng hồ, Bàn phím, Chuột)
và vài đánh giá sẵn — tự sinh lần chạy đầu tiên vào `server/data.db`.
Muốn reset dữ liệu: xóa file `server/data.db` rồi chạy lại server.

## 4. Cấu trúc thư mục

```
├── server/                  # REST API
│   └── src/
│       ├── index.ts         # Khởi động Express, gắn router
│       ├── db.ts            # Schema SQLite + dữ liệu mẫu
│       ├── auth.ts          # JWT, middleware requireAuth / requireAdmin
│       ├── recommend.ts     # Thuật toán gợi ý sản phẩm
│       └── routes/
│           ├── auth.ts      # /api/auth: register, login, me
│           ├── products.ts  # /api/products: list, detail, review, CRUD admin, recommendations
│           ├── orders.ts    # /api/orders: đặt hàng, đơn của tôi
│           └── admin.ts     # /api/admin: stats, orders, users
└── client/                  # Giao diện React + TypeScript
    └── src/
        ├── api.ts           # Hàm gọi API kèm token
        ├── types.ts         # Kiểu dữ liệu dùng chung
        ├── context/         # AuthContext, CartContext
        ├── components/      # Layout, ProductCard, Stars
        └── pages/           # Home, Products, ProductDetail, Cart, Checkout,
                             # Login, Register, MyOrders, Admin
```

## 5. API chính

| Method | Đường dẫn                        | Mô tả                                   | Quyền     |
| ------ | -------------------------------- | --------------------------------------- | --------- |
| POST   | /api/auth/register               | Đăng ký                                  | Công khai |
| POST   | /api/auth/login                  | Đăng nhập, nhận JWT                      | Công khai |
| GET    | /api/auth/me                     | Thông tin người dùng hiện tại            | Đăng nhập |
| GET    | /api/products                    | Tìm kiếm, lọc, sắp xếp, phân trang       | Công khai |
| GET    | /api/products/categories         | Danh sách danh mục                       | Công khai |
| GET    | /api/products/recommendations    | Gợi ý sản phẩm                           | Tùy chọn  |
| GET    | /api/products/:id                | Chi tiết + đánh giá + liên quan (ghi lịch sử xem) | Công khai |
| POST   | /api/products/:id/reviews        | Thêm/cập nhật đánh giá                   | Đăng nhập |
| POST   | /api/products, PUT/DELETE :id    | Thêm/sửa/xóa sản phẩm                    | Admin     |
| POST   | /api/orders                      | Đặt hàng (transaction, trừ kho)          | Đăng nhập |
| POST   | /api/chat                        | Chatbot trợ lý (trả intent + reply + sản phẩm) | Tùy chọn  |
| GET    | /api/orders/mine                 | Đơn hàng của tôi                         | Đăng nhập |
| GET    | /api/admin/stats                 | Thống kê                                 | Admin     |
| GET    | /api/admin/orders                | Danh sách đơn hàng                       | Admin     |
| PATCH  | /api/admin/orders/:id/status     | Đổi trạng thái (hủy → hoàn kho)          | Admin     |
| GET    | /api/admin/users                 | Danh sách người dùng                     | Admin     |
| PATCH  | /api/admin/users/:id             | Đổi quyền / khóa tài khoản               | Admin     |

## 6. Thiết kế cơ sở dữ liệu

- **users**(id, name, email UNIQUE, password_hash, role, locked, created_at)
- **products**(id, name, description, price, image, category, stock, created_at)
- **orders**(id, user_id → users, full_name, phone, address, note, total, status, created_at)
- **order_items**(id, order_id → orders, product_id → products, name, price, quantity)
- **reviews**(id, product_id → products, user_id → users, rating 1–5, comment, created_at, UNIQUE(product_id, user_id))
- **product_views**(id, user_id → users, product_id → products, viewed_at) — phục vụ gợi ý

Ràng buộc: khóa ngoại, CHECK giá/tồn kho/điểm/số lượng, trạng thái đơn hàng nằm trong tập
(pending, confirmed, shipping, completed, cancelled). Đặt hàng và hủy đơn chạy trong transaction
để bảo đảm toàn vẹn tồn kho.

## 7. Kịch bản kiểm thử gợi ý

1. Đăng nhập `user@shop.vn`, xem vài sản phẩm cùng danh mục (ví dụ Tai nghe).
2. Về trang chủ: mục "Dành riêng cho bạn" sẽ ưu tiên sản phẩm danh mục Tai nghe.
3. Đặt hàng một Laptop, quay lại trang chủ: danh sách gợi ý tăng tỷ trọng Laptop.

## 8. Triển khai lên cloud

Bản chính thức của hệ thống **đang chạy công khai** tại <https://shopvn-production.up.railway.app> trên
Railway, nuôi một service duy nhất tên ShopVN. Mã nguồn trong repo này chính là bản đang chạy đó; kiểm tra
nhanh bằng `curl https://shopvn-production.up.railway.app/api/health` sẽ nhận được `{"ok":true}`.

### 8.1. Cách service đang chạy được dựng

- Backend Express phục vụ cả API lẫn bản build tĩnh của frontend: `server/src/index.ts` gắn
  `express.static` vào `client/dist` và trả `index.html` cho mọi đường dẫn không bắt đầu bằng `/api`.
  Nhờ vậy frontend và API nằm cùng một domain, không phát sinh yêu cầu CORS và chỉ phải quản lý một service.
- Lệnh build/start khai báo trong `railway.toml` và trùng với script `build` / `start` của `package.json` gốc:
  - Build: `cd client && npm ci && npm run build && cd ../server && npm ci && npm run build`
  - Start: `cd server && npm run serve`
- Mã nguồn được đẩy lên Railway bằng Railway CLI (`railway up`) từ máy phát triển. Nếu muốn dựng bản riêng
  từ repo này: tạo service mới trên Railway, trỏ vào repo, giữ nguyên hai lệnh build/start ở trên rồi đặt
  biến môi trường theo mục 8.2.

### 8.2. Biến môi trường đang đặt trên service

| Biến | Giá trị trên service | Vai trò |
|---|---|---|
| `PORT` | do Railway cấp tự động | Cổng server lắng nghe |
| `JWT_SECRET` | chuỗi ngẫu nhiên 64 ký tự, khai báo ở mục Variables | Khóa ký token đăng nhập |
| `CORS_ORIGIN` | để trống | Frontend và API cùng domain nên không cần gọi chéo |

Khi tự deploy bản riêng: bắt buộc đặt `JWT_SECRET` (chuỗi ngẫu nhiên từ 32 ký tự trở lên); `PORT` nên để nền
tảng tự cấp; `CORS_ORIGIN` chỉ cần điền khi tách frontend sang một domain khác (điền domain frontend, phân
cách bằng dấu phẩy nếu có nhiều).

### 8.3. Giới hạn của bản deploy hiện tại

File `data.db` nằm trên ổ tạm của service nên mỗi lần service khởi động lại, dữ liệu trở về trạng thái mẫu
ban đầu (phần seed nằm trong `server/src/db.ts`). Muốn dữ liệu bền vững: gắn persistent disk cho service,
hoặc chuyển sang PostgreSQL/Supabase bằng cách đặt `DATABASE_URL` và thay lớp `node:sqlite` trong
`server/src/db.ts` bằng driver `pg` — schema giữ nguyên vì chỉ dùng kiểu dữ liệu phổ thông.

### 8.4. Kiểm tra sau deploy

1. `GET /api/health` trả về `{"ok":true}`.
2. Đăng nhập tài khoản demo nhận được token.
3. Thêm giỏ và đặt hàng tạo được đơn mới (chứng tỏ cơ sở dữ liệu ghi được).
4. Tải lại trang ở đường dẫn con như `/products` không báo 404 (fallback SPA hoạt động).

Cả bốn bước đều đã đạt trên bản đang chạy tại địa chỉ nêu ở đầu mục 8. Nếu tự deploy bản riêng mà lỗi, ba
chỗ thường gặp là: thiếu `JWT_SECRET`, `CORS_ORIGIN` sai domain khi tách frontend, hoặc dữ liệu nằm trên ổ
tạm nên bị xóa khi restart.

## 9. Hướng dẫn sử dụng nhanh (cho người chấm)

1. Chạy 2 lệnh ở mục 3, mở http://localhost:5180.
2. Đăng nhập `user@shop.vn/123456` → duyệt sản phẩm, thêm giỏ hàng, đặt hàng, đánh giá sản phẩm.
3. Xem "Đơn hàng của tôi" để theo dõi trạng thái đơn.
4. Đăng xuất, đăng nhập `admin@shop.vn/123456` → menu "Quản trị": xem thống kê, thêm/sửa/xóa sản
   phẩm, đổi trạng thái đơn hàng, khóa/mở khóa và phân quyền người dùng.
5. Giao diện responsive: thu hẹp cửa sổ trình duyệt để xem bản di động (menu ☰).
