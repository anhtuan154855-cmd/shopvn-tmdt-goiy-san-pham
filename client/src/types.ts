export interface User {
  id: number;
  name: string;
  email: string;
  role: "user" | "admin";
}

export interface Product {
  id: number;
  name: string;
  description: string;
  price: number;
  image: string;
  category: string;
  stock: number;
  created_at: string;
  avg_rating?: number;
  review_count?: number;
}

export interface Review {
  id: number;
  rating: number;
  comment: string;
  created_at: string;
  user_name: string;
}

export interface OrderItem {
  id: number;
  order_id: number;
  product_id: number;
  name: string;
  price: number;
  quantity: number;
}

export type OrderStatus = "pending" | "confirmed" | "shipping" | "completed" | "cancelled";

export interface Order {
  id: number;
  user_id: number;
  full_name: string;
  phone: string;
  address: string;
  note: string;
  total: number;
  status: OrderStatus;
  created_at: string;
  items: OrderItem[];
  user_email?: string;
}

export interface AdminUser extends User {
  locked: number;
  created_at: string;
}

export interface Stats {
  users: number;
  products: number;
  orders: number;
  revenue: number;
  lowStock: Array<{ id: number; name: string; stock: number }>;
  recentOrders: Order[];
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export const STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "Chờ xác nhận",
  confirmed: "Đã xác nhận",
  shipping: "Đang giao",
  completed: "Hoàn thành",
  cancelled: "Đã hủy"
};

export function formatVND(v: number): string {
  return new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(v);
}
