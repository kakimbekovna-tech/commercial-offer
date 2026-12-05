import { SignJWT, jwtVerify, type JWTPayload } from "jose";

/** Current signed session cookie (JWT). */
export const SESSION_COOKIE = "kp_session";

/** Legacy unsigned email cookie — cleared on login/logout/invalid session. */
export const LEGACY_SESSION_COOKIE = "kp_session_email";

export const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 30; // 30 days

export type SessionClaims = {
  sub: string;
  email: string;
};

type SessionJwtPayload = JWTPayload & SessionClaims;

function getSessionSecretKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET?.trim();
  if (!secret || secret.length < 32) {
    throw new Error(
      "SESSION_SECRET must be set to a random string of at least 32 characters"
    );
  }
  return new TextEncoder().encode(secret);
}

export async function createSessionToken(
  user: SessionClaims
): Promise<string> {
  return new SignJWT({ email: user.email })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(user.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SEC}s`)
    .sign(getSessionSecretKey());
}

export async function verifySessionToken(
  token: string
): Promise<SessionClaims | null> {
  try {
    const { payload } = await jwtVerify(token, getSessionSecretKey(), {
      algorithms: ["HS256"],
    });
    const data = payload as SessionJwtPayload;
    const sub = typeof data.sub === "string" ? data.sub.trim() : "";
    const email = typeof data.email === "string" ? data.email.trim() : "";
    if (!sub || !email) return null;
    return { sub, email };
  } catch {
    return null;
  }
}

export function sessionCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
    maxAge,
  };
}
