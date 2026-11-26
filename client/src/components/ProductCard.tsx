import { Link } from "react-router-dom";
import { Product, formatVND } from "../types";
import Stars from "./Stars";
import { useCart } from "../context/CartContext";

export default function ProductCard({ product }: { product: Product }) {
  const { addToCart } = useCart();

  return (
    <div className="product-card">
      <Link to={`/products/${product.id}`} className="product-card__img-link">
        <img src={product.image} alt={product.name} loading="lazy" />
        {product.stock === 0 && <span className="badge-out">Hết hàng</span>}
      </Link>
      <div className="product-card__body">
        <span className="product-card__category">{product.category}</span>
        <Link to={`/products/${product.id}`} className="product-card__name">
          {product.name}
        </Link>
        <div className="product-card__rating">
          <Stars value={product.avg_rating || 0} />
          <span className="muted">({product.review_count || 0})</span>
        </div>
        <div className="product-card__footer">
          <strong className="price">{formatVND(product.price)}</strong>
          <button
            className="btn btn--sm"
            disabled={product.stock === 0}
            onClick={(e) => {
              e.preventDefault();
              addToCart(product);
            }}
          >
            + Giỏ
          </button>
        </div>
      </div>
    </div>
  );
}
