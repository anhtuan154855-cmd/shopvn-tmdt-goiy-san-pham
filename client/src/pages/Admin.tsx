import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import { AdminUser, Order, OrderStatus, Product, STATUS_LABELS, Stats, formatVND } from "../types";

type Tab = "dashboard" | "products" | "orders" | "users";

const EMPTY_FORM = { name: "", description: "", price: "", image: "", category: "", stock: "0" };

export default function Admin() {
  const [tab, setTab] = useState<Tab>("dashboard");

  return (
    <div className="container">
      <h1 className="page-title">Trang quản trị</h1>
      <div className="admin-tabs">
        {(
          [
            ["dashboard", "📊 Thống kê"],
            ["products", "📦 Sản phẩm"],
            ["orders", "🧾 Đơn hàng"],
            ["users", "👥 Người dùng"]
          ] as Array<[Tab, string]>
        ).map(([t, label]) => (
          <button key={t} className={tab === t ? "admin-tab active" : "admin-tab"} onClick={() => setTab(t)}>
            {label}
          </button>
        ))}
      </div>
      {tab === "dashboard" && <Dashboard />}
      {tab === "products" && <ProductAdmin />}
      {tab === "orders" && <OrderAdmin />}
      {tab === "users" && <UserAdmin />}
    </div>
  );
}

function Dashboard() {
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    api<Stats>("/admin/stats").then(setStats);
  }, []);

  if (!stats) return <div className="page-loading">Đang tải...</div>;

  return (
    <div>
      <div className="stat-grid">
        <div className="card stat-card">
          <span className="muted">Doanh thu (không gồm đơn hủy)</span>
          <strong>{formatVND(stats.revenue)}</strong>
        </div>
        <div className="card stat-card">
          <span className="muted">Đơn hàng</span>
          <strong>{stats.orders}</strong>
        </div>
        <div className="card stat-card">
          <span className="muted">Sản phẩm</span>
          <strong>{stats.products}</strong>
        </div>
        <div className="card stat-card">
          <span className="muted">Người dùng</span>
          <strong>{stats.users}</strong>
        </div>
      </div>

      <div className="card admin-section">
        <h3>Sản phẩm sắp hết hàng (≤ 5)</h3>
        {stats.lowStock.length === 0 ? (
          <p className="muted">Không có.</p>
        ) : (
          <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>#</th><th>Tên</th><th>Tồn kho</th></tr>
            </thead>
            <tbody>
              {stats.lowStock.map((p) => (
                <tr key={p.id}>
                  <td>{p.id}</td>
                  <td>{p.name}</td>
                  <td><span className="text-danger">{p.stock}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        )}
      </div>
    </div>
  );
}

function ProductAdmin() {
  const [products, setProducts] = useState<Product[]>([]);
  const [editing, setEditing] = useState<Product | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    api<{ products: Product[] }>("/products?limit=48").then((d) => setProducts(d.products));
  }, []);
  useEffect(load, [load]);

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setEditing(null);
    setCreating(true);
    setError("");
  };
  const openEdit = (p: Product) => {
    setForm({
      name: p.name,
      description: p.description,
      price: String(p.price),
      image: p.image,
      category: p.category,
      stock: String(p.stock)
    });
    setEditing(p);
    setCreating(true);
    setError("");
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const body = JSON.stringify({
      name: form.name,
      description: form.description,
      price: Number(form.price),
      image: form.image,
      category: form.category,
      stock: Number(form.stock)
    });
    try {
      if (editing) {
        await api(`/products/${editing.id}`, { method: "PUT", body });
      } else {
        await api("/products", { method: "POST", body });
      }
      setCreating(false);
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const remove = async (p: Product) => {
    if (!confirm(`Xóa sản phẩm "${p.name}"?`)) return;
    try {
      await api(`/products/${p.id}`, { method: "DELETE" });
      load();
    } catch (err) {
      alert((err as Error).message);
    }
  };

  return (
    <div>
      <div className="admin-toolbar">
        <button className="btn" onClick={openCreate}>+ Thêm sản phẩm</button>
      </div>

      {creating && (
        <form className="card admin-form" onSubmit={save}>
          <h3>{editing ? `Sửa sản phẩm #${editing.id}` : "Thêm sản phẩm mới"}</h3>
          <div className="form-row">
            <label>
              Tên sản phẩm *
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </label>
            <label>
              Danh mục *
              <input required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
            </label>
          </div>
          <div className="form-row">
            <label>
              Giá (₫) *
              <input
                required
                type="number"
                min="0"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
              />
            </label>
            <label>
              Tồn kho *
              <input
                required
                type="number"
                min="0"
                value={form.stock}
                onChange={(e) => setForm({ ...form, stock: e.target.value })}
              />
            </label>
          </div>
          <label>
            URL hình ảnh
            <input value={form.image} onChange={(e) => setForm({ ...form, image: e.target.value })} />
          </label>
          <label>
            Mô tả
            <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </label>
          {error && <div className="alert alert--error">{error}</div>}
          <div className="form-actions">
            <button type="submit" className="btn">{editing ? "Lưu thay đổi" : "Thêm mới"}</button>
            <button type="button" className="btn btn--outline" onClick={() => setCreating(false)}>Hủy</button>
          </div>
        </form>
      )}

      <div className="card">
        <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>#</th><th>Sản phẩm</th><th>Danh mục</th><th>Giá</th><th>Tồn</th><th></th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id}>
                <td>{p.id}</td>
                <td className="table-product">
                  <img src={p.image} alt="" />
                  <span>{p.name}</span>
                </td>
                <td>{p.category}</td>
                <td>{formatVND(p.price)}</td>
                <td className={p.stock <= 5 ? "text-danger" : ""}>{p.stock}</td>
                <td className="table-actions">
                  <button className="btn btn--sm btn--outline" onClick={() => openEdit(p)}>Sửa</button>
                  <button className="btn btn--sm btn--danger" onClick={() => remove(p)}>Xóa</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </div>
    </div>
  );
}

const STATUSES: OrderStatus[] = ["pending", "confirmed", "shipping", "completed", "cancelled"];

function OrderAdmin() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [filter, setFilter] = useState("");

  const load = useCallback(() => {
    const qs = filter ? `?status=${filter}` : "";
    api<{ orders: Order[] }>(`/admin/orders${qs}`).then((d) => setOrders(d.orders));
  }, [filter]);
  useEffect(load, [load]);

  const changeStatus = async (o: Order, status: OrderStatus) => {
    try {
      await api(`/admin/orders/${o.id}/status`, { method: "PATCH", body: JSON.stringify({ status }) });
      load();
    } catch (err) {
      alert((err as Error).message);
    }
  };

  return (
    <div className="card">
      <div className="admin-toolbar">
        <select value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">Tất cả trạng thái</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{STATUS_LABELS[s]}</option>
          ))}
        </select>
      </div>
      {orders.length === 0 ? (
        <p className="muted">Chưa có đơn hàng.</p>
      ) : (
        orders.map((o) => (
          <div key={o.id} className="admin-order">
            <div className="order-card__head">
              <div>
                <strong>#{o.id}</strong> · {o.full_name} · {o.phone}
                <div className="muted">{o.address} · {o.created_at} · {o.user_email}</div>
              </div>
              <span className={`status status--${o.status}`}>{STATUS_LABELS[o.status]}</span>
            </div>
            <div className="order-card__items">
              {o.items.map((it) => (
                <div key={it.id} className="order-item">
                  <span>{it.name}</span>
                  <span className="muted">{formatVND(it.price)} × {it.quantity}</span>
                </div>
              ))}
            </div>
            <div className="order-card__foot">
              <strong>{formatVND(o.total)}</strong>
              <select
                value={o.status}
                disabled={o.status === "cancelled"}
                onChange={(e) => changeStatus(o, e.target.value as OrderStatus)}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{STATUS_LABELS[s]}</option>
                ))}
              </select>
            </div>
          </div>
        ))
      )}
    </div>
  );
}

function UserAdmin() {
  const [users, setUsers] = useState<AdminUser[]>([]);

  const load = useCallback(() => {
    api<{ users: AdminUser[] }>("/admin/users").then((d) => setUsers(d.users));
  }, []);
  useEffect(load, [load]);

  const patch = async (u: AdminUser, body: Record<string, unknown>) => {
    try {
      await api(`/admin/users/${u.id}`, { method: "PATCH", body: JSON.stringify(body) });
      load();
    } catch (err) {
      alert((err as Error).message);
    }
  };

  return (
    <div className="card">
      <div className="table-wrap">
      <table className="table">
        <thead>
          <tr><th>#</th><th>Tên</th><th>Email</th><th>Vai trò</th><th>Trạng thái</th><th></th></tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id}>
              <td>{u.id}</td>
              <td>{u.name}</td>
              <td>{u.email}</td>
              <td>
                <span className={`role role--${u.role}`}>{u.role === "admin" ? "Quản trị" : "Người dùng"}</span>
              </td>
              <td>{u.locked ? <span className="text-danger">Bị khóa</span> : <span className="text-success">Hoạt động</span>}</td>
              <td className="table-actions">
                <button
                  className="btn btn--sm btn--outline"
                  onClick={() => patch(u, { role: u.role === "admin" ? "user" : "admin" })}
                >
                  {u.role === "admin" ? "Hạ xuống user" : "Lên admin"}
                </button>
                <button
                  className={u.locked ? "btn btn--sm" : "btn btn--sm btn--danger"}
                  onClick={() => patch(u, { locked: u.locked ? 0 : 1 })}
                >
                  {u.locked ? "Mở khóa" : "Khóa"}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}
