import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import Chatbot from "./Chatbot";
import { api } from "../api";
import { Product, formatVND } from "../types";

export default function Layout() {
  const { user, logout } = useAuth();
  const { count } = useCart();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [sugOpen, setSugOpen] = useState(false);
  const [sugMode, setSugMode] = useState<"rec" | "search">("rec");
  const [sugs, setSugs] = useState<Product[]>([]);
  const recIds = useRef<number[]>([]);
  const boxRef = useRef<HTMLDivElement>(null);
  const seq = useRef(0);

  const loadRecs = async () => {
    const my = ++seq.current;
    try {
      const d = await api<{ products: Product[] }>("/products/recommendations?limit=6");
      if (my !== seq.current) return;
      recIds.current = d.products.map((p) => p.id);
      setSugs(d.products);
      setSugMode("rec");
      setSugOpen(true);
    } catch {
      setSugOpen(false);
    }
  };

  const loadMatches = async (q: string) => {
    const my = ++seq.current;
    try {
      const d = await api<{ products: Product[] }>(
        `/products?search=${encodeURIComponent(q)}&limit=8`
      );
      if (my !== seq.current) return;
      const rec = recIds.current;
      const products = [...d.products].sort(
        (a, b) => Number(rec.includes(b.id)) - Number(rec.includes(a.id))
      );
      setSugs(products);
      setSugMode("search");
      setSugOpen(true);
    } catch {
      setSugOpen(false);
    }
  };

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setSugOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const debRef = useRef(0);
  const onSearchChange = (v: string) => {
    setSearch(v);
    window.clearTimeout(debRef.current);
    const q = v.trim();
    if (!q) {
      loadRecs();
      return;
    }
    debRef.current = window.setTimeout(() => loadMatches(q), 250);
  };

  const pick = (p: Product) => {
    setSugOpen(false);
    setSearch("");
    setMenuOpen(false);
    navigate(`/products/${p.id}`);
  };

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSugOpen(false);
    navigate(`/products?search=${encodeURIComponent(search)}`);
    setMenuOpen(false);
  };

  return (
    <div className="layout">
      <header className="header">
        <div className="container header__inner">
          <button className="hamburger" onClick={() => setMenuOpen(!menuOpen)} aria-label="Menu">
            ☰
          </button>
          <Link to="/" className="logo">
            Shop<span>VN</span>
          </Link>
          <div className="header__search" ref={boxRef}>
            <form onSubmit={submitSearch}>
              <input
                type="search"
                placeholder="Tìm kiếm sản phẩm..."
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                onFocus={() => (search.trim() ? loadMatches(search.trim()) : loadRecs())}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setSugOpen(false);
                }}
              />
              <button type="submit" aria-label="Tìm kiếm">
                🔍
              </button>
            </form>
            {sugOpen && (
              <div className="search-sug">
                {sugs.length === 0 ? (
                  <p className="search-sug__title">Không có sản phẩm khớp từ khóa</p>
                ) : (
                  <>
                    <p className="search-sug__title">
                      {sugMode === "rec" ? "Gợi ý cho bạn" : "Khớp từ khóa của bạn"}
                    </p>
                    {sugs.map((p) => (
                      <button type="button" key={p.id} className="search-sug__item" onClick={() => pick(p)}>
                        <img src={p.image} alt="" />
                        <span className="search-sug__name">{p.name}</span>
                        {recIds.current.includes(p.id) && (
                          <span className="search-sug__badge">gợi ý</span>
                        )}
                        <span className="search-sug__price">{formatVND(p.price)}</span>
                      </button>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>
          <nav className={`header__nav ${menuOpen ? "open" : ""}`}>
            <NavLink to="/products" onClick={() => setMenuOpen(false)}>Sản phẩm</NavLink>
            {user && (
              <NavLink to="/orders" onClick={() => setMenuOpen(false)}>Đơn của tôi</NavLink>
            )}
            {user?.role === "admin" && (
              <NavLink to="/admin" onClick={() => setMenuOpen(false)}>Quản trị</NavLink>
            )}
            <Link to="/cart" className="cart-link" onClick={() => setMenuOpen(false)}>
              🛒 Giỏ hàng{count > 0 && <span className="cart-badge">{count}</span>}
            </Link>
            {user ? (
              <span className="user-menu">
                <span className="user-menu__name">Xin chào, {user.name}</span>
                <button
                  className="btn btn--outline btn--sm"
                  onClick={() => {
                    logout();
                    navigate("/");
                  }}
                >
                  Đăng xuất
                </button>
              </span>
            ) : (
              <Link to="/login" className="btn btn--sm" onClick={() => setMenuOpen(false)}>
                Đăng nhập
              </Link>
            )}
          </nav>
        </div>
      </header>

      <main className="main">
        <Outlet />
      </main>

      <footer className="footer">
        <div className="container">
          <p>
            <strong>ShopVN</strong> — Website thương mại điện tử tích hợp gợi ý sản phẩm.
          </p>
          <p className="muted">
            Đề tài thực tập · React + TypeScript · Node.js + Express · SQLite/PostgreSQL
          </p>
        </div>
      </footer>
      <Chatbot />
    </div>
  );
}
