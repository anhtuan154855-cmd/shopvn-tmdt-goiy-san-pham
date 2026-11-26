import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const db = new DatabaseSync(path.join(__dirname, "..", "data.db"));

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin')),
    locked INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    price REAL NOT NULL CHECK (price >= 0),
    image TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL,
    stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    full_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    address TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    total REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending'
      CHECK (status IN ('pending','confirmed','shipping','completed','cancelled')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id),
    name TEXT NOT NULL,
    price REAL NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0)
  );

  CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id),
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (product_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS product_views (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    viewed_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

const img = (seed: string) => `https://picsum.photos/seed/${seed}/600/600`;

const SEED_PRODUCTS: Array<[string, string, number, string, string, number]> = [
  ["Laptop Dell Inspiron 15 3520", "Màn hình 15.6\" FHD 120Hz, Intel Core i5-1235U, RAM 16GB, SSD 512GB. Phù hợp học tập và văn phòng.", 14990000, img("dell15"), "Laptop", 15],
  ["Laptop ASUS Vivobook 14 OLED", "Màn hình OLED 14\" 2.8K, Ryzen 7 7730U, RAM 16GB, SSD 512GB, mỏng nhẹ 1.4kg.", 17490000, img("asus14"), "Laptop", 10],
  ["Laptop Apple MacBook Air M2", "Chip Apple M2, RAM 8GB, SSD 256GB, màn Liquid Retina 13.6\", pin tới 18 giờ.", 24990000, img("mba m2"), "Laptop", 8],
  ["Laptop Lenovo IdeaPad Slim 3", "Intel Core i3-1215U, RAM 8GB, SSD 256GB, màn 15.6\" FHD, lựa chọn tiết kiệm cho sinh viên.", 9290000, img("lenovo3"), "Laptop", 20],
  ["Laptop HP Pavilion 14", "Intel Core i5-1335U, RAM 16GB, SSD 512GB, màn 14\" FHD cảm ứng, viền mỏng.", 16290000, img("hp pav14"), "Laptop", 12],
  ["Laptop Acer Aspire 5 Gaming", "Intel Core i5-12450H, RTX 2050, RAM 16GB, SSD 512GB, màn 15.6\" 144Hz.", 15990000, img("acer5g"), "Laptop", 9],

  ["iPhone 15 128GB", "Màn Super Retina XDR 6.1\", chip A16 Bionic, camera 48MP, Dynamic Island.", 18990000, img("iphone15"), "Điện thoại", 25],
  ["Samsung Galaxy S24 256GB", "Màn Dynamic AMOLED 2X 6.2\" 120Hz, Exynos 2400, Galaxy AI, camera 50MP.", 19490000, img("s24"), "Điện thoại", 18],
  ["Xiaomi Redmi Note 13 Pro", "Màn AMOLED 6.67\" 120Hz, Snapdragon 7s Gen 2, camera 200MP, sạc nhanh 67W.", 6490000, img("redmi13p"), "Điện thoại", 40],
  ["OPPO Reno 11 5G", "Màn AMOLED 6.7\" cong 120Hz, Dimensity 8200, camera chân dung chuyên nghiệp.", 9990000, img("reno11"), "Điện thoại", 22],
  ["iPhone 14 Pro Max 256GB", "Chip A16 Bionic, màn 6.7\" ProMotion, camera 48MP, Always-On Display.", 25990000, img("i14pm"), "Điện thoại", 6],

  ["Tai nghe Sony WH-1000XM5", "Chống ồn chủ động hàng đầu, pin 30 giờ, âm thanh Hi-Res, đàm thoại AI.", 7990000, img("xm5"), "Tai nghe", 30],
  ["Tai nghe Apple AirPods Pro 2", "Chip H2, chống ồn thích ứng, âm thanh không gian cá nhân hóa, sạc USB-C.", 5990000, img("airpods pro2"), "Tai nghe", 35],
  ["Tai nghe JBL Tune 720BT", "Tai nghe chụp tai không dây, âm bass JBL Pure Bass, pin tới 76 giờ.", 1290000, img("jbl720"), "Tai nghe", 50],
  ["Tai nghe Soundpeats Air4 Pro", "True wireless giá rẻ, chống ồn hybrid, LDAC, độ trễ thấp chơi game.", 990000, img("soundpeats4"), "Tai nghe", 60],

  ["Đồng hồ Apple Watch SE 2023", "Màn Retina 44mm, chip S8, theo dõi sức khỏe, phát hiện va chạm.", 6290000, img("awse"), "Đồng hồ", 16],
  ["Đồng hồ Samsung Galaxy Watch 6", "Màn Super AMOLED 1.5\", phân tích giấc ngủ, đo huyết áp, viền siêu mỏng.", 6990000, img("gw6"), "Đồng hồ", 14],
  ["Đồng hồ Casio G-Shock GA-2100", "Thiết kế 'Casioak' bát giác, chống nước 200m, siêu bền, pin 3 năm.", 2490000, img("ga2100"), "Đồng hồ", 28],

  ["Bàn phím Keychron K8 Pro", "Mechanical không dây hot-swap, LED RGB, kết nối 3 chế độ, gõ êm.", 2390000, img("k8pro"), "Bàn phím", 24],
  ["Bàn phím Logitech MX Keys S", "Bàn phím không dây low-profile, đèn thông minh, gõ cực êm cho dân văn phòng.", 2790000, img("mxkeys s"), "Bàn phím", 18],
  ["Bàn phím AKKO 3087 v3 Pro", "TKL không dây, switch AKKO Jelly Pink, keycap PBT, LED RGB.", 1590000, img("akko87"), "Bàn phím", 30],

  ["Chuột Logitech MX Master 3S", "Chuột không dây cao cấp, cuộn từ tính MagSpeed, click siêu êm 8K DPI.", 2490000, img("mxm3s"), "Chuột", 20],
  ["Chuột Razer DeathAdder V3", "Chuột gaming có dây 59g, cảm biến Focus Pro 30K, form ergonomic.", 1690000, img("dav3"), "Chuột", 26],
  ["Chuột không dây Xiaomi Silent", "Chuột văn phòng click chống ồn, pin 12 tháng, nhỏ gọn tiện mang theo.", 290000, img("moused"), "Chuột", 80]
];

const productCount = db.prepare("SELECT COUNT(*) AS c FROM products").get() as { c: number };
if (productCount.c === 0) {
  const insert = db.prepare(
    "INSERT INTO products (name, description, price, image, category, stock) VALUES (?, ?, ?, ?, ?, ?)"
  );
  for (const p of SEED_PRODUCTS) insert.run(...p);

  const adminHash = bcrypt.hashSync("123456", 10);
  const userHash = bcrypt.hashSync("123456", 10);
  db.prepare("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'admin')")
    .run("Quản Trị Viên", "admin@shop.vn", adminHash);
  db.prepare("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'user')")
    .run("Nguyễn Văn A", "user@shop.vn", userHash);

  const seedReviews: Array<[number, number, number, string]> = [
    [1, 2, 5, "Máy chạy mượt, màn hình đẹp, rất đáng tiền!"],
    [2, 2, 4, "Màn OLED xuất sắc, quạt hơi ồn khi chạy nặng."],
    [7, 2, 5, "iPhone thì khỏi bàn, chụp ảnh rất đẹp."],
    [12, 2, 5, "Chống ồn cực đỉnh, đeo lâu không mỏi tai."],
    [13, 2, 4, "Nhỏ gọn, âm thanh tốt so với giá."]
  ];
  const insertReview = db.prepare(
    "INSERT INTO reviews (product_id, user_id, rating, comment) VALUES (?, ?, ?, ?)"
  );
  for (const r of seedReviews) insertReview.run(...r);
}
