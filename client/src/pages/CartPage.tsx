import { Link, useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import { formatVND } from "../types";

export default function CartPage() {
  const { items, updateQuantity, removeFromCart, total, count } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();

  if (items.length === 0) {
    return (
      <div className="container empty">
        <h2>Giỏ hàng trống</h2>
        <p className="muted">Hãy thêm sản phẩm bạn yêu thích vào giỏ nhé!</p>
        <Link to="/products" className="btn">Tiếp tục mua sắm</Link>
      </div>
    );
  }

  return (
    <div className="container">
      <h1 className="page-title">Giỏ hàng ({count} sản phẩm)</h1>
      <div className="cart-layout">
        <div className="cart-items">
          {items.map(({ product, quantity }) => (
            <div key={product.id} className="cart-item">
              <Link to={`/products/${product.id}`}>
                <img src={product.image} alt={product.name} />
              </Link>
              <div className="cart-item__info">
                <Link to={`/products/${product.id}`} className="cart-item__name">{product.name}</Link>
                <span className="muted">{formatVND(product.price)}</span>
              </div>
              <div className="qty-picker">
                <button onClick={() => updateQuantity(product.id, quantity - 1)}>−</button>
                <span>{quantity}</span>
                <button onClick={() => updateQuantity(product.id, quantity + 1)}>+</button>
              </div>
              <strong className="cart-item__total">{formatVND(product.price * quantity)}</strong>
              <button className="btn-icon" onClick={() => removeFromCart(product.id)} aria-label="Xóa">
                🗑
              </button>
            </div>
          ))}
        </div>
        <div className="cart-summary">
          <h3>Tóm tắt đơn hàng</h3>
          <div className="cart-summary__row">
            <span>Tạm tính</span>
            <strong>{formatVND(total)}</strong>
          </div>
          <div className="cart-summary__row">
            <span>Phí vận chuyển</span>
            <strong className="text-success">Miễn phí</strong>
          </div>
          <hr />
          <div className="cart-summary__row cart-summary__row--total">
            <span>Tổng cộng</span>
            <strong>{formatVND(total)}</strong>
          </div>
          <button
            className="btn btn--lg btn--block"
            onClick={() => navigate(user ? "/checkout" : "/login")}
          >
            {user ? "Tiến hành đặt hàng" : "Đăng nhập để đặt hàng"}
          </button>
        </div>
      </div>
    </div>
  );
}
