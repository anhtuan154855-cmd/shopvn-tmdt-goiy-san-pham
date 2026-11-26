import { Router } from "express";
import { z } from "zod";
import { db } from "../db.js";
import { requireAdmin } from "../auth.js";

export const adminRouter = Router();
adminRouter.use(requireAdmin);

const ORDER_STATUSES = ["pending", "confirmed", "shipping", "completed", "cancelled"] as const;

// GET /api/admin/stats — thống kê tổng quan
adminRouter.get("/stats", (_req, res) => {
  const users = (db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'user'").get() as { c: number }).c;
  const products = (db.prepare("SELECT COUNT(*) AS c FROM products").get() as { c: number }).c;
  const orders = (db.prepare("SELECT COUNT(*) AS c FROM orders").get() as { c: number }).c;
  const revenue = (
    db.prepare("SELECT COALESCE(SUM(total), 0) AS s FROM orders WHERE status != 'cancelled'").get() as { s: number }
  ).s;
  const lowStock = db
    .prepare("SELECT id, name, stock FROM products WHERE stock <= 5 ORDER BY stock ASC LIMIT 10")
    .all();
  const recentOrders = db.prepare("SELECT * FROM orders ORDER BY id DESC LIMIT 5").all();
  res.json({ users, products, orders, revenue, lowStock, recentOrders });
});

// GET /api/admin/orders — tất cả đơn hàng (kèm thông tin người đặt)
adminRouter.get("/orders", (req, res) => {
  const status = String(req.query.status || "");
  const where = ORDER_STATUSES.includes(status as (typeof ORDER_STATUSES)[number])
    ? "WHERE o.status = ?"
    : "";
  const params = where ? [status] : [];
  const orders = db
    .prepare(
      `SELECT o.*, u.email AS user_email
         FROM orders o JOIN users u ON u.id = o.user_id
         ${where}
        ORDER BY o.id DESC`
    )
    .all(...params) as Array<Record<string, unknown> & { id: number }>;
  const itemsStmt = db.prepare("SELECT * FROM order_items WHERE order_id = ?");
  res.json({ orders: orders.map((o) => ({ ...o, items: itemsStmt.all(o.id) })) });
});

// PATCH /api/admin/orders/:id/status — cập nhật trạng thái (hoàn kho khi hủy)
const statusSchema = z.object({ status: z.enum(ORDER_STATUSES) });

adminRouter.patch("/orders/:id(\\d+)/status", (req, res) => {
  const id = Number(req.params.id);
  const parsed = statusSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Trạng thái không hợp lệ" });

  const order = db.prepare("SELECT * FROM orders WHERE id = ?").get(id) as
    | { id: number; status: string }
    | undefined;
  if (!order) return res.status(404).json({ error: "Không tìm thấy đơn hàng" });
  if (order.status === "cancelled") {
    return res.status(400).json({ error: "Đơn đã hủy không thể thay đổi" });
  }

  const newStatus = parsed.data.status;
  if (newStatus === "cancelled") {
    db.exec("BEGIN");
    try {
      const items = db.prepare("SELECT product_id, quantity FROM order_items WHERE order_id = ?").all(id) as Array<{
        product_id: number;
        quantity: number;
      }>;
      const restore = db.prepare("UPDATE products SET stock = stock + ? WHERE id = ?");
      for (const it of items) restore.run(it.quantity, it.product_id);
      db.prepare("UPDATE orders SET status = ? WHERE id = ?").run(newStatus, id);
      db.exec("COMMIT");
    } catch {
      db.exec("ROLLBACK");
      return res.status(500).json({ error: "Lỗi máy chủ" });
    }
  } else {
    db.prepare("UPDATE orders SET status = ? WHERE id = ?").run(newStatus, id);
  }
  res.json({ order: db.prepare("SELECT * FROM orders WHERE id = ?").get(id) });
});

// GET /api/admin/users — danh sách người dùng
adminRouter.get("/users", (_req, res) => {
  const users = db
    .prepare("SELECT id, name, email, role, locked, created_at FROM users ORDER BY id")
    .all();
  res.json({ users });
});

// PATCH /api/admin/users/:id — đổi quyền / khóa tài khoản
const userPatchSchema = z
  .object({
    role: z.enum(["user", "admin"]).optional(),
    locked: z.union([z.literal(0), z.literal(1)]).optional()
  })
  .refine((v) => v.role !== undefined || v.locked !== undefined, "Không có thay đổi");

adminRouter.patch("/users/:id(\\d+)", (req, res) => {
  const id = Number(req.params.id);
  if (id === req.user!.id) return res.status(400).json({ error: "Không thể tự sửa tài khoản của mình" });
  const parsed = userPatchSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Dữ liệu không hợp lệ" });

  const user = db.prepare("SELECT id FROM users WHERE id = ?").get(id);
  if (!user) return res.status(404).json({ error: "Không tìm thấy người dùng" });

  if (parsed.data.role !== undefined) {
    db.prepare("UPDATE users SET role = ? WHERE id = ?").run(parsed.data.role, id);
  }
  if (parsed.data.locked !== undefined) {
    db.prepare("UPDATE users SET locked = ? WHERE id = ?").run(parsed.data.locked, id);
  }
  res.json({ user: db.prepare("SELECT id, name, email, role, locked, created_at FROM users WHERE id = ?").get(id) });
});
