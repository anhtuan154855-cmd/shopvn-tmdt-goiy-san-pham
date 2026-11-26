import { Router } from "express";
import { z } from "zod";
import { db } from "../db.js";
import { requireAuth } from "../auth.js";

export const orderRouter = Router();

const orderSchema = z.object({
  fullName: z.string().trim().min(2, "Họ tên tối thiểu 2 ký tự").max(100),
  phone: z.string().trim().regex(/^[0-9+\-\s]{8,15}$/, "Số điện thoại không hợp lệ"),
  address: z.string().trim().min(5, "Địa chỉ quá ngắn").max(500),
  note: z.string().trim().max(1000).default(""),
  items: z
    .array(
      z.object({
        productId: z.coerce.number().int().positive(),
        quantity: z.coerce.number().int().positive("Số lượng phải > 0").max(999)
      })
    )
    .min(1, "Giỏ hàng trống")
});

// POST /api/orders — đặt hàng (kiểm tra tồn kho, trừ kho trong transaction)
orderRouter.post("/", requireAuth, (req, res) => {
  const parsed = orderSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
  const { fullName, phone, address, note, items } = parsed.data;

  try {
    let orderId = 0;
    let total = 0;

    db.exec("BEGIN");
    try {
      const getProduct = db.prepare("SELECT id, name, price, stock FROM products WHERE id = ?");
      const resolved: Array<{ id: number; name: string; price: number; quantity: number }> = [];

      const merged = new Map<number, number>();
      for (const it of items) merged.set(it.productId, (merged.get(it.productId) || 0) + it.quantity);

      for (const [productId, quantity] of merged) {
        const p = getProduct.get(productId) as
          | { id: number; name: string; price: number; stock: number }
          | undefined;
        if (!p) throw new Error(`Sản phẩm #${productId} không tồn tại`);
        if (p.stock < quantity) throw new Error(`Sản phẩm "${p.name}" chỉ còn ${p.stock} trong kho`);
        resolved.push({ id: p.id, name: p.name, price: p.price, quantity });
        total += p.price * quantity;
      }

      const insertOrder = db.prepare(
        "INSERT INTO orders (user_id, full_name, phone, address, note, total) VALUES (?, ?, ?, ?, ?, ?)"
      );
      orderId = Number(insertOrder.run(req.user!.id, fullName, phone, address, note, total).lastInsertRowid);

      const insertItem = db.prepare(
        "INSERT INTO order_items (order_id, product_id, name, price, quantity) VALUES (?, ?, ?, ?, ?)"
      );
      const reduceStock = db.prepare("UPDATE products SET stock = stock - ? WHERE id = ?");
      for (const r of resolved) {
        insertItem.run(orderId, r.id, r.name, r.price, r.quantity);
        reduceStock.run(r.quantity, r.id);
      }
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }

    const order = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId);
    res.status(201).json({ order });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Không thể đặt hàng";
    res.status(400).json({ error: message });
  }
});

// GET /api/orders/mine — đơn hàng của tôi
orderRouter.get("/mine", requireAuth, (req, res) => {
  const orders = db
    .prepare("SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC")
    .all(req.user!.id) as Array<Record<string, unknown> & { id: number }>;
  const itemsStmt = db.prepare("SELECT * FROM order_items WHERE order_id = ?");
  res.json({
    orders: orders.map((o) => ({ ...o, items: itemsStmt.all(o.id) }))
  });
});
