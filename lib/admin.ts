import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const adminCookie = "sky_admin";

function password() {
  return process.env.ADMIN_PASSWORD?.trim() ?? "";
}

function token(value: string) {
  return createHmac("sha256", value).update("sky-admin").digest("hex");
}

function same(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function passwordMatches(input: unknown) {
  return typeof input === "string" && Boolean(input && password()) && same(token(input), token(password()));
}

export async function startAdminSession() {
  (await cookies()).set(adminCookie, token(password()), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
    secure: process.env.NODE_ENV === "production",
  });
}

export async function isAdmin() {
  const value = (await cookies()).get(adminCookie)?.value ?? "";
  return Boolean(value && password()) && same(value, token(password()));
}
