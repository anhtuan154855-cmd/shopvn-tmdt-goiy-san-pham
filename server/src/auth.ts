import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { db } from "./db.js";

export const JWT_SECRET = process.env.JWT_SECRET || "ecommerce-demo-secret-change-me";

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: "user" | "admin";
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

function readToken(req: Request): AuthUser | undefined {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return undefined;
  try {
    const payload = jwt.verify(header.slice(7), JWT_SECRET) as jwt.JwtPayload & { sub: string };
    const row = db
      .prepare("SELECT id, name, email, role, locked FROM users WHERE id = ?")
      .get(Number(payload.sub)) as
      | { id: number; name: string; email: string; role: "user" | "admin"; locked: number }
      | undefined;
    if (!row || row.locked) return undefined;
    return { id: row.id, name: row.name, email: row.email, role: row.role };
  } catch {
    return undefined;
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const user = readToken(req);
  if (!user) return res.status(401).json({ error: "Vui lòng đăng nhập" });
  req.user = user;
  next();
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  req.user = readToken(req);
  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const user = readToken(req);
  if (!user) return res.status(401).json({ error: "Vui lòng đăng nhập" });
  if (user.role !== "admin") return res.status(403).json({ error: "Không có quyền truy cập" });
  req.user = user;
  next();
}

export function signToken(user: { id: number }) {
  return jwt.sign({ sub: String(user.id) }, JWT_SECRET, { expiresIn: "7d" });
}
