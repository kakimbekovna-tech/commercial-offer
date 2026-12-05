import { cookies } from "next/headers";
import type { User } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  createSessionToken,
  LEGACY_SESSION_COOKIE,
  SESSION_COOKIE,
  SESSION_MAX_AGE_SEC,
  sessionCookieOptions,
  verifySessionToken,
} from "@/lib/session";

export {
  LEGACY_SESSION_COOKIE,
  SESSION_COOKIE,
  SESSION_MAX_AGE_SEC,
} from "@/lib/session";

export function getDemoEmail(): string {
  return (
    process.env.DEMO_USER_EMAIL?.trim() || "demo@kp-za-minutu.local"
  );
}

/**
 * Current user from signed JWT session cookie.
 * Invalid / expired tokens are treated as logged out (cookie cleared in middleware).
 */
export async function getCurrentUser(): Promise<User | null> {
  const jar = cookies();
  const token = jar.get(SESSION_COOKIE)?.value?.trim();
  if (!token) return null;

  const claims = await verifySessionToken(token);
  if (!claims) return null;

  const user = await prisma.user.findUnique({ where: { id: claims.sub } });
  if (!user) return null;

  // Reject token if email no longer matches the account (stolen/stale claims).
  if (user.email !== claims.email) return null;

  return user;
}

export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) {
    throw new AuthError("Требуется вход. Откройте демо-кабинет с главной.");
  }
  return user;
}

/** Demo account only — no fallback to another user. */
export async function findDemoUser(): Promise<User | null> {
  return prisma.user.findUnique({ where: { email: getDemoEmail() } });
}

export async function setSessionCookie(user: {
  id: string;
  email: string;
}): Promise<void> {
  const token = await createSessionToken({ sub: user.id, email: user.email });
  const jar = cookies();
  const options = sessionCookieOptions(SESSION_MAX_AGE_SEC);
  jar.set(SESSION_COOKIE, token, options);
  // Drop legacy forgeable email cookie if present.
  jar.set(LEGACY_SESSION_COOKIE, "", sessionCookieOptions(0));
}

export function clearSessionCookie(): void {
  const jar = cookies();
  const cleared = sessionCookieOptions(0);
  jar.set(SESSION_COOKIE, "", cleared);
  jar.set(LEGACY_SESSION_COOKIE, "", cleared);
}

export class AuthError extends Error {
  status = 401;
  constructor(message: string) {
    super(message);
    this.name = "AuthError";
  }
}
