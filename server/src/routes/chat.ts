import { Router } from "express";
import { z } from "zod";
import { db } from "../db.js";
import { optionalAuth } from "../auth.js";
import { recommendProducts } from "../recommend.js";
import { withRating } from "./products.js";

export const chatRouter = Router();

interface ProductRow {
  id: number;
  name: string;
  price: number;
  image: string;
  category: string;
}

const STATUS_LABELS: Record<string, string> = {
  pending: "Chờ xác nhận",
  confirmed: "Đã xác nhận",
  shipping: "Đang giao",
  completed: "Hoàn thành",
  cancelled: "Đã hủy"
};

// bo dau tieng Viet + chu hoa + ky tu dac biet de khop y dinh on dinh
function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function vnd(v: number): string {
  return v.toLocaleString("vi-VN") + "₫";
}

function searchProducts(q: string, limit = 4): ProductRow[] {
  const like = `%${q}%`;
  return db
    .prepare(
      `SELECT id, name, price, image, category FROM products
        WHERE name LIKE ? OR description LIKE ? ORDER BY id LIMIT ?`
    )
    .all(like, like, limit) as unknown as ProductRow[];
}

function byCategory(category: string, limit = 4): ProductRow[] {
  return db
    .prepare(
      `SELECT id, name, price, image, category FROM products WHERE category = ? ORDER BY id LIMIT ?`
    )
    .all(category, limit) as unknown as ProductRow[];
}

function listNames(products: ProductRow[]): string {
  return products.map((p) => `${p.name} (${vnd(p.price)})`).join(", ");
}

const chatSchema = z.object({ message: z.string().trim().min(1).max(500) });

// POST /api/chat — chatbot tro ly mua hang, tra loi dua tren du lieu that cua shop
chatRouter.post("/", optionalAuth, (req, res) => {
  const parsed = chatSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Tin nhắn không hợp lệ" });
  const raw = parsed.data.message;
  const m = norm(raw);

  // 1. chao hoi
  if (/^(chao|xin chao|hello|hi|hey|alo)\b/.test(m) || m === "chao ban") {
    const name = req.user ? `, ${req.user.name}` : "";
    return res.json({
      intent: "greeting",
      reply:
        `Chào bạn${name}! Mình là trợ lý mua hàng của ShopVN. Mình có thể gợi ý sản phẩm phù hợp, ` +
        `tìm hàng theo tên hoặc danh mục, tra trạng thái đơn hàng và giải đáp chính sách mua hàng. Bạn cần gì nào?`,
      products: []
    });
  }

  // 2. tra don hang (can dang nhap)
  if (/(don hang|don cua toi|trang thai don|giao hang chua|don #|kiem tra don)/.test(m)) {
    if (!req.user) {
      return res.json({
        intent: "order",
        reply: "Để tra trạng thái đơn hàng, bạn vui lòng đăng nhập trước nhé. Sau khi đăng nhập, hỏi lại mình là mình tra ngay.",
        products: []
      });
    }
    const order = db
      .prepare("SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC")
      .get(req.user.id) as
      | { id: number; status: string; total: number }
      | undefined;
    if (!order) {
      return res.json({
        intent: "order",
        reply: "Bạn chưa có đơn hàng nào trong hệ thống. Khi đặt đơn đầu tiên, mình sẽ giúp bạn theo dõi trạng thái tại đây.",
        products: []
      });
    }
    const count = db
      .prepare("SELECT COUNT(*) AS c FROM order_items WHERE order_id = ?")
      .get(order.id) as { c: number };
    return res.json({
      intent: "order",
      reply:
        `Đơn gần nhất của bạn là #${order.id} gồm ${count.c} sản phẩm, tổng tiền ${vnd(order.total)}, ` +
        `hiện ở trạng thái “${STATUS_LABELS[order.status] || order.status}”. Bạn xem chi tiết đầy đủ ở mục “Đơn của tôi” nhé.`,
      products: []
    });
  }

  // 3. goi y / tu van (dung thang diem goi y cua he thong)
  if (/(goi y|de xuat|tu van|nen mua|mon nao hay|hang nao ngon)/.test(m)) {
    const ids = recommendProducts(req.user?.id, 4);
    if (ids.length === 0) {
      return res.json({ intent: "recommend", reply: "Hiện mình chưa có dữ liệu để gợi ý. Bạn thử hỏi tên sản phẩm cụ thể nhé.", products: [] });
    }
    const ratings = withRating(ids);
    const products = db
      .prepare(`SELECT id, name, price, image, category FROM products WHERE id IN (${ids.map(() => "?").join(",")})`)
      .all(...ids) as unknown as ProductRow[];
    products.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
    const decorated = products.map((p) => {
      const r = ratings.get(p.id);
      return { ...p, avg_rating: r?.avg || 0, review_count: r?.count || 0 };
    });
    const personalized = req.user
      ? "dựa trên lịch sử xem và mua của bạn"
      : "theo mức độ phổ biến và đánh giá (đăng nhập để được gợi ý sát ý hơn)";
    return res.json({
      intent: "recommend",
      reply: `Mình gợi ý cho bạn ${decorated.length} sản phẩm ${personalized}: ${listNames(decorated)}. Bấm vào từng món bên dưới để xem chi tiết nhé.`,
      products: decorated
    });
  }

  // 4. chinh sach / FAQ
  if (/(van chuyen|ship|giao hang|phi ship|thanh toan|doi tra|bao hanh|khuyen mai|giam gia|mo cua)/.test(m)) {
    return res.json({
      intent: "policy",
      reply:
        "ShopVN miễn phí vận chuyển cho mọi đơn hàng. Thanh toán khi nhận hàng (COD). " +
        "Đổi trả trong 7 ngày nếu sản phẩm lỗi, bảo hành theo hãng. " +
        "Thông tin chi tiết từng đơn nằm ở trang thanh toán và mục “Đơn của tôi”.",
      products: []
    });
  }

  // 5. hoi kha nang / gioi thieu
  if (/(ban la ai|giup gi|lam duoc gi|ho tro gi|chatbot la gi)/.test(m)) {
    return res.json({
      intent: "help",
      reply:
        "Mình là chatbot trợ lý của ShopVN. Mình làm được 4 việc: (1) gợi ý sản phẩm hợp ý bạn, " +
        "(2) tìm sản phẩm theo tên hoặc danh mục, (3) tra trạng thái đơn hàng khi bạn đã đăng nhập, " +
        "(4) giải đáp chính sách vận chuyển, thanh toán, đổi trả. Bạn cứ hỏi tự nhiên bằng tiếng Việt nhé.",
      products: []
    });
  }

  // 6. tim theo danh muc hoac tu khoa
  const categories = (db.prepare("SELECT DISTINCT category FROM products").all() as Array<{ category: string }>)
    .map((c) => c.category);
  const matchedCat = categories.find((c) => m.includes(norm(c)));
  if (matchedCat) {
    const products = byCategory(matchedCat);
    if (products.length > 0) {
      return res.json({
        intent: "search",
        reply: `Đây là một số sản phẩm thuộc danh mục ${matchedCat}: ${listNames(products)}. Bạn bấm vào món quan tâm để xem chi tiết và thêm vào giỏ nhé.`,
        products
      });
    }
  }
  const stopwords =
    /(tim|kiem|tim kiem|co ban|ban co|muon mua|mua|gia|bao nhieu|cho toi|toi muon|san pham|hang|mon|cai|xin|hay|cho|minh muon|tu van ve|ve)/g;
  const q = m.replace(stopwords, " ").replace(/\s+/g, " ").trim();
  if (q.length >= 2) {
    const products = searchProducts(q);
    if (products.length > 0) {
      return res.json({
        intent: "search",
        reply: `Mình tìm thấy ${products.length} sản phẩm khớp “${raw}”: ${listNames(products)}.`,
        products
      });
    }
  }

  // 7. fallback
  return res.json({
    intent: "fallback",
    reply:
      "Mình chưa hiểu ý này lắm. Bạn có thể hỏi mình gợi ý sản phẩm, tìm hàng theo tên hoặc danh mục " +
      "(ví dụ “tai nghe”, “laptop”), tra đơn hàng, hoặc hỏi về vận chuyển, thanh toán, đổi trả nhé.",
    products: []
  });
});
