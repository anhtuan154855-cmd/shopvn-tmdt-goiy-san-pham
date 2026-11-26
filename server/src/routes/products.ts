import { Router } from "express";
import { z } from "zod";
import { db } from "../db.js";
import { optionalAuth, requireAuth, requireAdmin } from "../auth.js";
import { recommendProducts } from "../recommend.js";

export const productRouter = Router();

const productSchema = z.object({
  name: z.string().trim().min(2, "Tên sản phẩm tối thiểu 2 ký tự").max(200),
  description: z.string().trim().max(5000).default(""),
  price: z.coerce.number().nonnegative("Giá không hợp lệ"),
  image: z.string().trim().max(500).default(""),
  category: z.string().trim().min(1, "Danh mục không được để trống").max(100),
  stock: z.coerce.number().int().nonnegative("Số lượng không hợp lệ").default(0)
});

export function withRating(ids: number[]) {
  if (ids.length === 0) return new Map<number, { avg: number; count: number }>();
  const rows = db
    .prepare(
      `SELECT product_id, AVG(rating) AS avg, COUNT(*) AS count
         FROM reviews WHERE product_id IN (${ids.map(() => "?").join(",")})
        GROUP BY product_id`
    )
    .all(...ids) as Array<{ product_id: number; avg: number; count: number }>;
  return new Map(rows.map((r) => [r.product_id, { avg: r.avg, count: r.count }]));
}

// GET /api/products — danh sách, tìm kiếm, lọc, sắp xếp, phân trang
productRouter.get("/", (req, res) => {
  const search = String(req.query.search || "").trim();
  const category = String(req.query.category || "").trim();
  const sort = String(req.query.sort || "newest");
  const minPrice = req.query.minPrice ? Number(req.query.minPrice) : undefined;
  const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : undefined;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(48, Math.max(1, Number(req.query.limit) || 12));

  const where: string[] = [];
  const params: (string | number)[] = [];
  if (search) {
    where.push("(p.name LIKE ? OR p.description LIKE ?)");
    params.push(`%${search}%`, `%${search}%`);
  }
  if (category) {
    where.push("p.category = ?");
    params.push(category);
  }
  if (minPrice !== undefined && !Number.isNaN(minPrice)) {
    where.push("p.price >= ?");
    params.push(minPrice);
  }
  if (maxPrice !== undefined && !Number.isNaN(maxPrice)) {
    where.push("p.price <= ?");
    params.push(maxPrice);
  }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const orderBy =
    sort === "price_asc" ? "p.price ASC"
    : sort === "price_desc" ? "p.price DESC"
    : sort === "popular" ? "COALESCE(v.views,0) + COALESCE(s.sold,0)*2 DESC"
    : sort === "rating" ? "COALESCE(r.avg_rating,0) DESC"
    : "p.id DESC";

  const total = (db.prepare(`SELECT COUNT(*) AS c FROM products p ${whereSql}`).get(...params) as { c: number }).c;

  const rows = db
    .prepare(
      `SELECT p.*,
              COALESCE(r.avg_rating, 0) AS avg_rating,
              COALESCE(r.review_count, 0) AS review_count,
              COALESCE(v.views, 0) + COALESCE(s.sold, 0) * 2 AS popularity
         FROM products p
         LEFT JOIN (SELECT product_id, AVG(rating) AS avg_rating, COUNT(*) AS review_count FROM reviews GROUP BY product_id) r ON r.product_id = p.id
         LEFT JOIN (SELECT product_id, COUNT(*) AS views FROM product_views GROUP BY product_id) v ON v.product_id = p.id
         LEFT JOIN (
           SELECT oi.product_id, SUM(oi.quantity) AS sold
             FROM order_items oi JOIN orders o ON o.id = oi.order_id
            WHERE o.status != 'cancelled' GROUP BY oi.product_id
         ) s ON s.product_id = p.id
         ${whereSql}
        ORDER BY ${orderBy}
        LIMIT ? OFFSET ?`
    )
    .all(...params, limit, (page - 1) * limit);

  res.json({ products: rows, total, page, pages: Math.ceil(total / limit) || 1 });
});

productRouter.get("/categories", (_req, res) => {
  const rows = db
    .prepare("SELECT category, COUNT(*) AS count FROM products GROUP BY category ORDER BY category")
    .all();
  res.json({ categories: rows });
});

// GET /api/products/recommendations — gợi ý sản phẩm cho người dùng
productRouter.get("/recommendations", optionalAuth, (req, res) => {
  const limit = Math.min(24, Number(req.query.limit) || 8);
  const ids = recommendProducts(req.user?.id, limit);
  if (ids.length === 0) return res.json({ products: [] });
  const ratings = withRating(ids);
  const products = db
    .prepare(`SELECT * FROM products WHERE id IN (${ids.map(() => "?").join(",")})`)
    .all(...ids)
    .map((p) => {
      const row = p as Record<string, unknown> & { id: number };
      const r = ratings.get(row.id);
      return { ...row, avg_rating: r?.avg || 0, review_count: r?.count || 0 };
    });
  products.sort((a, b) => ids.indexOf(a.id as number) - ids.indexOf(b.id as number));
  res.json({ products });
});

// GET /api/products/:id — chi tiết + đánh giá + sản phẩm liên quan
productRouter.get("/:id(\\d+)", optionalAuth, (req, res) => {
  const id = Number(req.params.id);
  const product = db.prepare("SELECT * FROM products WHERE id = ?").get(id) as
    | (Record<string, unknown> & { id: number; category: string })
    | undefined;
  if (!product) return res.status(404).json({ error: "Không tìm thấy sản phẩm" });

  if (req.user) {
    db.prepare("INSERT INTO product_views (user_id, product_id) VALUES (?, ?)").run(req.user.id, id);
  }

  const reviews = db
    .prepare(
      `SELECT rv.id, rv.rating, rv.comment, rv.created_at, u.name AS user_name
         FROM reviews rv JOIN users u ON u.id = rv.user_id
        WHERE rv.product_id = ? ORDER BY rv.id DESC`
    )
    .all(id);

  const ratingRow = db
    .prepare("SELECT AVG(rating) AS avg, COUNT(*) AS count FROM reviews WHERE product_id = ?")
    .get(id) as { avg: number | null; count: number };

  const related = db
    .prepare("SELECT * FROM products WHERE category = ? AND id != ? ORDER BY RANDOM() LIMIT 4")
    .all(product.category, id);

  res.json({
    product: { ...product, avg_rating: ratingRow.avg || 0, review_count: ratingRow.count },
    reviews,
    related
  });
});

// POST /api/products/:id/reviews — đánh giá sản phẩm (mỗi người 1 lần, có thể sửa)
const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5, "Điểm từ 1 đến 5"),
  comment: z.string().trim().max(2000).default("")
});

productRouter.post("/:id(\\d+)/reviews", requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const product = db.prepare("SELECT id FROM products WHERE id = ?").get(id);
  if (!product) return res.status(404).json({ error: "Không tìm thấy sản phẩm" });

  const parsed = reviewSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });

  db.prepare(
    `INSERT INTO reviews (product_id, user_id, rating, comment) VALUES (?, ?, ?, ?)
     ON CONFLICT (product_id, user_id) DO UPDATE SET rating = excluded.rating, comment = excluded.comment, created_at = datetime('now')`
  ).run(id, req.user!.id, parsed.data.rating, parsed.data.comment);

  res.status(201).json({ ok: true });
});

// ===== Admin =====
productRouter.post("/", requireAdmin, (req, res) => {
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
  const { name, description, price, image, category, stock } = parsed.data;
  const result = db
    .prepare(
      "INSERT INTO products (name, description, price, image, category, stock) VALUES (?, ?, ?, ?, ?, ?)"
    )
    .run(name, description, price, image, category, stock);
  const product = db.prepare("SELECT * FROM products WHERE id = ?").get(Number(result.lastInsertRowid));
  res.status(201).json({ product });
});

productRouter.put("/:id(\\d+)", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const exists = db.prepare("SELECT id FROM products WHERE id = ?").get(id);
  if (!exists) return res.status(404).json({ error: "Không tìm thấy sản phẩm" });
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
  const { name, description, price, image, category, stock } = parsed.data;
  db.prepare(
    "UPDATE products SET name = ?, description = ?, price = ?, image = ?, category = ?, stock = ? WHERE id = ?"
  ).run(name, description, price, image, category, stock, id);
  res.json({ product: db.prepare("SELECT * FROM products WHERE id = ?").get(id) });
});

productRouter.delete("/:id(\\d+)", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const exists = db.prepare("SELECT id FROM products WHERE id = ?").get(id);
  if (!exists) return res.status(404).json({ error: "Không tìm thấy sản phẩm" });
  db.prepare("DELETE FROM products WHERE id = ?").run(id);
  res.json({ ok: true });
});
