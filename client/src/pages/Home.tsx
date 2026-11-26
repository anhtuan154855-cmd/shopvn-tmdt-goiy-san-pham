import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { Product } from "../types";
import ProductCard from "../components/ProductCard";
import { useAuth } from "../context/AuthContext";

export default function Home() {
  const [recommended, setRecommended] = useState<Product[]>([]);
  const [popular, setPopular] = useState<Product[]>([]);
  const [newest, setNewest] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Array<{ category: string; count: number }>>([]);
  const { user } = useAuth();

  useEffect(() => {
    api<{ products: Product[] }>("/products/recommendations?limit=8").then((d) =>
      setRecommended(d.products)
    );
    api<{ products: Product[] }>("/products?sort=popular&limit=8").then((d) => setPopular(d.products));
    api<{ products: Product[] }>("/products?sort=newest&limit=8").then((d) => setNewest(d.products));
    api<{ categories: Array<{ category: string; count: number }> }>("/products/categories").then((d) =>
      setCategories(d.categories)
    );
  }, [user?.id]);

  return (
    <div className="container">
      <section className="hero">
        <div className="hero__text">
          <h1>Mua sắm công nghệ, nhận gợi ý thông minh</h1>
          <p>
            Laptop, điện thoại, phụ kiện chính hãng — hệ thống tự động gợi ý sản phẩm phù hợp với
            sở thích của bạn.
          </p>
          <Link to="/products" className="btn btn--lg">Xem tất cả sản phẩm</Link>
        </div>
      </section>

      <section className="category-strip">
        {categories.map((c) => (
          <Link key={c.category} to={`/products?category=${encodeURIComponent(c.category)}`} className="category-chip">
            {c.category} <span className="muted">({c.count})</span>
          </Link>
        ))}
      </section>

      <section className="section">
        <div className="section__head">
          <h2>Dành riêng cho bạn</h2>
          <span className="muted">Gợi ý dựa trên danh mục, độ phổ biến và lịch sử xem</span>
        </div>
        <div className="product-grid">
          {recommended.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section__head">
          <h2>Phổ biến nhất</h2>
          <Link to="/products?sort=popular">Xem thêm →</Link>
        </div>
        <div className="product-grid">
          {popular.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section__head">
          <h2>Sản phẩm mới</h2>
          <Link to="/products">Xem thêm →</Link>
        </div>
        <div className="product-grid">
          {newest.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>
    </div>
  );
}
