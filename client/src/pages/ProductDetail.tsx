import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { Product, Review, formatVND } from "../types";
import Stars from "../components/Stars";
import ProductCard from "../components/ProductCard";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addToCart } = useCart();

  const [data, setData] = useState<{ product: Product; reviews: Review[]; related: Product[] } | null>(null);
  const [error, setError] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [reviewMsg, setReviewMsg] = useState("");

  const load = () => {
    api<{ product: Product; reviews: Review[]; related: Product[] }>(`/products/${id}`)
      .then(setData)
      .catch((e: Error) => setError(e.message));
  };

  useEffect(load, [id]);

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate("/login");
      return;
    }
    try {
      await api(`/products/${id}/reviews`, {
        method: "POST",
        body: JSON.stringify({ rating, comment })
      });
      setReviewMsg("Cảm ơn bạn đã đánh giá!");
      setComment("");
      load();
    } catch (err) {
      setReviewMsg((err as Error).message);
    }
  };

  if (error) return <div className="container empty">{error}</div>;
  if (!data) return <div className="container page-loading">Đang tải...</div>;

  const { product, reviews, related } = data;

  return (
    <div className="container">
      <nav className="breadcrumb">
        <Link to="/">Trang chủ</Link> / <Link to="/products">Sản phẩm</Link> /{" "}
        <Link to={`/products?category=${encodeURIComponent(product.category)}`}>{product.category}</Link>{" "}
        / {product.name}
      </nav>

      <div className="detail">
        <div className="detail__image">
          <img src={product.image} alt={product.name} />
        </div>
        <div className="detail__info">
          <span className="product-card__category">{product.category}</span>
          <h1>{product.name}</h1>
          <div className="detail__rating">
            <Stars value={product.avg_rating || 0} size={18} />
            <span className="muted">
              {(product.avg_rating || 0).toFixed(1)} · {product.review_count || 0} đánh giá
            </span>
          </div>
          <div className="detail__price">{formatVND(product.price)}</div>
          <p className="detail__stock">
            {product.stock > 0 ? (
              <>Còn <strong>{product.stock}</strong> sản phẩm trong kho</>
            ) : (
              <span className="text-danger">Tạm hết hàng</span>
            )}
          </p>
          <div className="detail__actions">
            <div className="qty-picker">
              <button onClick={() => setQuantity(Math.max(1, quantity - 1))}>−</button>
              <span>{quantity}</span>
              <button onClick={() => setQuantity(Math.min(product.stock, quantity + 1))}>+</button>
            </div>
            <button
              className="btn btn--lg"
              disabled={product.stock === 0}
              onClick={() => {
                addToCart(product, quantity);
                setAdded(true);
                setTimeout(() => setAdded(false), 1500);
              }}
            >
              {added ? "✓ Đã thêm vào giỏ" : "Thêm vào giỏ hàng"}
            </button>
            <button
              className="btn btn--outline btn--lg"
              disabled={product.stock === 0}
              onClick={() => {
                addToCart(product, quantity);
                navigate("/cart");
              }}
            >
              Mua ngay
            </button>
          </div>
          <div className="detail__desc">
            <h3>Mô tả sản phẩm</h3>
            <p>{product.description}</p>
          </div>
        </div>
      </div>

      <section className="section">
        <h2>Đánh giá sản phẩm ({reviews.length})</h2>
        {user ? (
          <form className="review-form" onSubmit={submitReview}>
            <div className="review-form__stars">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  type="button"
                  key={n}
                  className={n <= rating ? "star-btn on" : "star-btn"}
                  onClick={() => setRating(n)}
                >
                  ★
                </button>
              ))}
            </div>
            <textarea
              placeholder="Chia sẻ trải nghiệm của bạn về sản phẩm (nếu đã đánh giá trước đó, hệ thống sẽ cập nhật)..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
            />
            <button type="submit" className="btn">Gửi đánh giá</button>
            {reviewMsg && <span className="muted">{reviewMsg}</span>}
          </form>
        ) : (
          <p className="muted">
            <Link to="/login">Đăng nhập</Link> để đánh giá sản phẩm.
          </p>
        )}
        <div className="review-list">
          {reviews.length === 0 && <p className="muted">Chưa có đánh giá nào.</p>}
          {reviews.map((r) => (
            <div key={r.id} className="review-item">
              <div className="review-item__head">
                <strong>{r.user_name}</strong>
                <Stars value={r.rating} />
                <span className="muted">{r.created_at}</span>
              </div>
              {r.comment && <p>{r.comment}</p>}
            </div>
          ))}
        </div>
      </section>

      {related.length > 0 && (
        <section className="section">
          <h2>Sản phẩm liên quan</h2>
          <div className="product-grid">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
