import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../api";
import { Product } from "../types";
import ProductCard from "../components/ProductCard";

const SORTS = [
  { value: "newest", label: "Mới nhất" },
  { value: "popular", label: "Phổ biến" },
  { value: "price_asc", label: "Giá thấp → cao" },
  { value: "price_desc", label: "Giá cao → thấp" },
  { value: "rating", label: "Đánh giá cao" }
];

export default function Products() {
  const [params, setParams] = useSearchParams();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Array<{ category: string; count: number }>>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const search = params.get("search") || "";
  const category = params.get("category") || "";
  const sort = params.get("sort") || "newest";
  const page = Number(params.get("page")) || 1;
  const minPrice = params.get("minPrice") || "";
  const maxPrice = params.get("maxPrice") || "";

  const [priceForm, setPriceForm] = useState({ min: minPrice, max: maxPrice });

  useEffect(() => {
    setPriceForm({ min: minPrice, max: maxPrice });
  }, [minPrice, maxPrice]);

  useEffect(() => {
    api<{ categories: Array<{ category: string; count: number }> }>("/products/categories").then((d) =>
      setCategories(d.categories)
    );
  }, []);

  useEffect(() => {
    setLoading(true);
    const qs = new URLSearchParams();
    if (search) qs.set("search", search);
    if (category) qs.set("category", category);
    if (sort) qs.set("sort", sort);
    if (minPrice) qs.set("minPrice", minPrice);
    if (maxPrice) qs.set("maxPrice", maxPrice);
    qs.set("page", String(page));
    qs.set("limit", "12");
    api<{ products: Product[]; total: number; pages: number }>(`/products?${qs.toString()}`)
      .then((d) => {
        setProducts(d.products);
        setTotal(d.total);
        setPages(d.pages);
      })
      .finally(() => setLoading(false));
  }, [search, category, sort, page, minPrice, maxPrice]);

  const update = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    if (!("page" in patch)) next.delete("page");
    setParams(next);
  };

  return (
    <div className="container products-page">
      <aside className="filters">
        <h3>Bộ lọc</h3>
        <div className="filter-group">
          <h4>Danh mục</h4>
          <button className={category === "" ? "filter-item active" : "filter-item"} onClick={() => update({ category: "" })}>
            Tất cả
          </button>
          {categories.map((c) => (
            <button
              key={c.category}
              className={category === c.category ? "filter-item active" : "filter-item"}
              onClick={() => update({ category: c.category })}
            >
              {c.category} ({c.count})
            </button>
          ))}
        </div>
        <div className="filter-group">
          <h4>Khoảng giá (₫)</h4>
          <div className="price-inputs">
            <input
              type="number"
              placeholder="Từ"
              value={priceForm.min}
              onChange={(e) => setPriceForm({ ...priceForm, min: e.target.value })}
            />
            <input
              type="number"
              placeholder="Đến"
              value={priceForm.max}
              onChange={(e) => setPriceForm({ ...priceForm, max: e.target.value })}
            />
          </div>
          <button
            className="btn btn--sm btn--block"
            onClick={() => update({ minPrice: priceForm.min, maxPrice: priceForm.max })}
          >
            Áp dụng
          </button>
        </div>
      </aside>

      <div className="products-main">
        <div className="products-toolbar">
          <span className="muted">
            {loading ? "Đang tải..." : `${total} sản phẩm${search ? ` cho "${search}"` : ""}`}
          </span>
          <select value={sort} onChange={(e) => update({ sort: e.target.value })}>
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </div>

        {products.length === 0 && !loading ? (
          <div className="empty">Không tìm thấy sản phẩm phù hợp.</div>
        ) : (
          <div className="product-grid product-grid--fill">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}

        {pages > 1 && (
          <div className="pagination">
            {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                className={n === page ? "page-btn active" : "page-btn"}
                onClick={() => update({ page: String(n) })}
              >
                {n}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
