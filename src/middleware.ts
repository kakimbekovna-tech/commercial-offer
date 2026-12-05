import { NextResponse, type NextRequest } from "next/server";
import {
  LEGACY_SESSION_COOKIE,
  SESSION_COOKIE,
  sessionCookieOptions,
  verifySessionToken,
} from "@/lib/session";

function clearSessionCookies(response: NextResponse) {
  const cleared = sessionCookieOptions(0);
  response.cookies.set(SESSION_COOKIE, "", cleared);
  response.cookies.set(LEGACY_SESSION_COOKIE, "", cleared);
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE)?.value?.trim();
  const claims = token ? await verifySessionToken(token) : null;

  if (pathname.startsWith("/dashboard")) {
    if (!claims) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      const response = NextResponse.redirect(loginUrl);
      clearSessionCookies(response);
      return response;
    }
    return NextResponse.next();
  }

  // Outside dashboard: drop invalid/expired JWT and legacy email cookie.
  if (token && !claims) {
    const response = NextResponse.next();
    clearSessionCookies(response);
    return response;
  }

  if (request.cookies.has(LEGACY_SESSION_COOKIE) && claims) {
    const response = NextResponse.next();
    response.cookies.set(LEGACY_SESSION_COOKIE, "", sessionCookieOptions(0));
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Protect cabinet + scrub invalid/legacy cookies on public pages.
     * API routes use requireUser() and return 401 JSON (no redirect).
     */
    "/dashboard/:path*",
    "/",
    "/login",
    "/p/:path*",
  ],
};
