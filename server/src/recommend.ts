import { db } from "./db.js";

interface Scored {
  id: number;
  score: number;
}

/**
 * Gợi ý sản phẩm: kết hợp 3 yếu tố
 *  1. Sở thích danh mục của người dùng (lịch sử xem + sản phẩm đã mua)
 *  2. Mức độ phổ biến (lượt xem + số lượng đã bán)
 *  3. Điểm đánh giá trung bình
 */
export function recommendProducts(userId: number | undefined, limit = 8): number[] {
  const popularity = db
    .prepare(
      `SELECT p.id,
              COALESCE(v.views, 0) AS views,
              COALESCE(s.sold, 0) AS sold
         FROM products p
         LEFT JOIN (SELECT product_id, COUNT(*) AS views FROM product_views GROUP BY product_id) v ON v.product_id = p.id
         LEFT JOIN (
           SELECT oi.product_id, SUM(oi.quantity) AS sold
             FROM order_items oi
             JOIN orders o ON o.id = oi.order_id
            WHERE o.status != 'cancelled'
            GROUP BY oi.product_id
         ) s ON s.product_id = p.id`
    )
    .all() as Array<{ id: number; views: number; sold: number }>;

  const ratings = db
    .prepare("SELECT product_id, AVG(rating) AS avg_rating FROM reviews GROUP BY product_id")
    .all() as Array<{ product_id: number; avg_rating: number }>;
  const ratingMap = new Map(ratings.map((r) => [r.product_id, r.avg_rating]));

  const categoryOf = new Map(
    (db.prepare("SELECT id, category FROM products").all() as Array<{ id: number; category: string }>)
      .map((p) => [p.id, p.category])
  );

  let affinity = new Map<string, number>();
  if (userId) {
    const viewed = db
      .prepare(
        `SELECT p.category, COUNT(*) AS c
           FROM product_views pv JOIN products p ON p.id = pv.product_id
          WHERE pv.user_id = ? GROUP BY p.category`
      )
      .all(userId) as Array<{ category: string; c: number }>;
    for (const v of viewed) {
      affinity.set(v.category, (affinity.get(v.category) || 0) + v.c);
    }
    const bought = db
      .prepare(
        `SELECT p.category, COUNT(*) AS c
           FROM order_items oi
           JOIN orders o ON o.id = oi.order_id
           JOIN products p ON p.id = oi.product_id
          WHERE o.user_id = ? AND o.status != 'cancelled'
          GROUP BY p.category`
      )
      .all(userId) as Array<{ category: string; c: number }>;
    for (const b of bought) {
      affinity.set(b.category, (affinity.get(b.category) || 0) + b.c * 2);
    }
  }

  if (affinity.size === 0) {
    const defaults = db
      .prepare("SELECT category, COUNT(*) AS c FROM products GROUP BY category")
      .all() as Array<{ category: string; c: number }>;
    affinity = new Map(defaults.map((d) => [d.category, 1]));
  }

  const maxAffinity = Math.max(1, ...affinity.values());
  const maxPop = Math.max(1, ...popularity.map((p) => p.views + p.sold * 2));

  const scored: Scored[] = popularity.map((p) => {
    const cat = categoryOf.get(p.id) || "";
    const aff = (affinity.get(cat) || 0) / maxAffinity;
    const pop = (p.views + p.sold * 2) / maxPop;
    const rating = (ratingMap.get(p.id) || 3.5) / 5;
    return { id: p.id, score: aff * 3 + pop * 2 + rating };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.id);
}
