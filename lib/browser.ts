import "server-only";
import { cookies } from "next/headers";
import { isUuid } from "./wishes";

const visitorCookie = "wish_visitor";
const editCookie = "wish_edit";

const options = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  maxAge: 60 * 60 * 24 * 365,
  secure: process.env.NODE_ENV === "production",
};

export async function ensureVisitorCookie() {
  const store = await cookies();
  const current = store.get(visitorCookie)?.value;
  if (isUuid(current)) return current;
  const next = crypto.randomUUID();
  store.set(visitorCookie, next, options);
  return next;
}

export async function readEditCookie() {
  return (await cookies()).get(editCookie)?.value ?? "";
}

export async function setEditCookie(secret: string) {
  (await cookies()).set(editCookie, secret, options);
}
