import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { Product, formatVND } from "../types";

interface ChatMsg {
  role: "user" | "bot";
  text: string;
  products?: Product[];
}

interface ChatReply {
  intent: string;
  reply: string;
  products: Product[];
}

const GREETING: ChatMsg = {
  role: "bot",
  text:
    "Xin chào! Mình là trợ lý mua hàng của ShopVN. Bạn có thể hỏi mình gợi ý sản phẩm, tìm hàng theo tên hoặc danh mục, tra đơn hàng, hoặc hỏi về vận chuyển, thanh toán, đổi trả."
};

export default function Chatbot() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([GREETING]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, loading, open]);

  const send = async () => {
    const text = input.trim();
    if (!text || loading) return;
    setInput("");
    setMessages((m) => [...m, { role: "user", text }]);
    setLoading(true);
    try {
      const d = await api<ChatReply>("/chat", {
        method: "POST",
        body: JSON.stringify({ message: text })
      });
      setMessages((m) => [...m, { role: "bot", text: d.reply, products: d.products }]);
    } catch {
      setMessages((m) => [
        ...m,
        { role: "bot", text: "Mình đang gặp sự cố kết nối. Bạn thử lại sau chút nhé." }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const pick = (id: number) => {
    setOpen(false);
    navigate(`/products/${id}`);
  };

  return (
    <>
      <button className="chat-fab" onClick={() => setOpen(!open)} aria-label="Trợ lý mua hàng">
        {open ? "✕" : "💬"}
      </button>
      {open && (
        <div className="chat-panel">
          <div className="chat-panel__head">
            <strong>Trợ lý mua hàng ShopVN</strong>
            <span className="muted">trả lời dựa trên dữ liệu shop</span>
          </div>
          <div className="chat-panel__body" ref={listRef}>
            {messages.map((msg, i) => (
              <div key={i} className={`chat-msg chat-msg--${msg.role}`}>
                <div className="chat-msg__bubble">{msg.text}</div>
                {msg.products && msg.products.length > 0 && (
                  <div className="chat-sug">
                    {msg.products.map((p) => (
                      <button key={p.id} className="chat-sug__item" onClick={() => pick(p.id)}>
                        <img src={p.image} alt={p.name} />
                        <span className="chat-sug__name">{p.name}</span>
                        <span className="chat-sug__price">{formatVND(p.price)}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {loading && <div className="chat-msg chat-msg--bot"><div className="chat-msg__bubble">…</div></div>}
          </div>
          <div className="chat-panel__foot">
            <input
              value={input}
              placeholder="Nhắn tin cho trợ lý..."
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && send()}
            />
            <button className="btn btn--sm" onClick={send} disabled={loading}>Gửi</button>
          </div>
        </div>
      )}
    </>
  );
}
