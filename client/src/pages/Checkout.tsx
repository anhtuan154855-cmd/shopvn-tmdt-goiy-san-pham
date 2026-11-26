import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import { Order, formatVND } from "../types";

export default function Checkout() {
  const { items, total, clearCart } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ fullName: user?.name || "", phone: "", address: "", note: "" });
  const [error, setError] = useState("");
  const [placing, setPlacing] = useState(false);

  const placeOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setPlacing(true);
    try {
      const { order } = await api<{ order: Order }>("/orders", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          items: items.map((i) => ({ productId: i.product.id, quantity: i.quantity }))
        })
      });
      clearCart();
      navigate(`/orders?placed=${order.id}`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setPlacing(false);
    }
  };

  if (items.length === 0) {
    return <div className="container empty">Giỏ hàng trống — không có gì để thanh toán.</div>;
  }

  return (
    <div className="container">
      <h1 className="page-title">Thanh toán</h1>
      <div className="checkout-layout">
        <form className="checkout-form card" onSubmit={placeOrder}>
          <h3>Thông tin giao hàng</h3>
          <label>
            Họ và tên *
            <input
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            />
          </label>
          <label>
            Số điện thoại *
            <input
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="0912 345 678"
            />
          </label>
          <label>
            Địa chỉ nhận hàng *
            <textarea
              required
              rows={2}
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành"
            />
          </label>
          <label>
            Ghi chú
            <input
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              placeholder="Ví dụ: Giao giờ hành chính"
            />
          </label>
          {error && <div className="alert alert--error">{error}</div>}
          <button type="submit" className="btn btn--lg btn--block" disabled={placing}>
            {placing ? "Đang đặt hàng..." : `Đặt hàng · ${formatVND(total)}`}
          </button>
        </form>

        <div className="card checkout-items">
          <h3>Sản phẩm ({items.length})</h3>
          {items.map(({ product, quantity }) => (
            <div key={product.id} className="checkout-item">
              <img src={product.image} alt={product.name} />
              <div>
                <div className="checkout-item__name">{product.name}</div>
                <span className="muted">x{quantity}</span>
              </div>
              <strong>{formatVND(product.price * quantity)}</strong>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
