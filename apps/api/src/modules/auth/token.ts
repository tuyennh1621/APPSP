import jwt, { type SignOptions } from "jsonwebtoken";
import type { UserRole } from "@booking-sport/shared";
import { env } from "../../config/env";

export interface AccessPayload {
  sub: string;
  role: UserRole;
  type: "access";
}

export interface RefreshPayload {
  sub: string;
  tv: number; // tokenVersion tại thời điểm cấp
  type: "refresh";
}

export function signAccessToken(userId: string, role: UserRole) {
  const payload: AccessPayload = { sub: userId, role, type: "access" };
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.ACCESS_TOKEN_TTL as SignOptions["expiresIn"],
  });
}

export function signRefreshToken(userId: string, tokenVersion: number) {
  const payload: RefreshPayload = { sub: userId, tv: tokenVersion, type: "refresh" };
  return jwt.sign(payload, env.JWT_REFRESH_SECRET, {
    expiresIn: env.REFRESH_TOKEN_TTL as SignOptions["expiresIn"],
  });
}

export function verifyAccessToken(token: string): AccessPayload {
  const p = jwt.verify(token, env.JWT_SECRET) as AccessPayload;
  if (p.type !== "access") throw new Error("Wrong token type");
  return p;
}

export function verifyRefreshToken(token: string): RefreshPayload {
  const p = jwt.verify(token, env.JWT_REFRESH_SECRET) as RefreshPayload;
  if (p.type !== "refresh") throw new Error("Wrong token type");
  return p;
}
