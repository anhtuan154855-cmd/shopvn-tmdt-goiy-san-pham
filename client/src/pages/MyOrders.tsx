import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { Order, STATUS_LABELS, formatVND } from "../types";

export default function MyOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [params] = useSearchParams();
  const placedId = params.get("placed");

  useEffect(() => {
    api<{ orders: Order[] }>("/orders/mine")
      .then((d) => setOrders(d.orders))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="container page-loading">Đang tải...</div>;

  return (
    <div className="container">
      <h1 className="page-title">Đơn hàng của tôi</h1>
      {placedId && (
        <div className="alert alert--success">
          🎉 Đặt hàng thành công! Đơn hàng #{placedId} đang chờ xác nhận.
        </div>
      )}
      {orders.length === 0 ? (
        <div className="empty">
          <p className="muted">Bạn chưa có đơn hàng nào.</p>
          <Link to="/products" className="btn">Bắt đầu mua sắm</Link>
        </div>
      ) : (
        <div className="order-list">
          {orders.map((o) => (
            <div key={o.id} className="card order-card">
              <div className="order-card__head">
                <div>
                  <strong>Đơn #{o.id}</strong>
                  <span className="muted"> · {o.created_at}</span>
                </div>
                <span className={`status status--${o.status}`}>{STATUS_LABELS[o.status]}</span>
              </div>
              <div className="order-card__items">
                {o.items.map((it) => (
                  <div key={it.id} className="order-item">
                    <Link to={`/products/${it.product_id}`}>{it.name}</Link>
                    <span className="muted">
                      {formatVND(it.price)} × {it.quantity}
                    </span>
                  </div>
                ))}
              </div>
              <div className="order-card__foot">
                <span className="muted">Giao tới: {o.full_name} · {o.phone} · {o.address}</span>
                <strong>Tổng: {formatVND(o.total)}</strong>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
