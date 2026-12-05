import {
  handleRouteError,
  jsonOk,
  parseJsonBody,
  TooManyRequestsError,
} from "@/lib/api";
import { AuthError, setSessionCookie } from "@/lib/auth";
import { verifyPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { getRequestMeta } from "@/lib/request-meta";
import { loginSchema } from "@/lib/validators/auth";

const AUTH_LIMIT = 10;
const AUTH_WINDOW_MS = 60_000;

export async function POST(request: Request) {
  try {
    const meta = getRequestMeta(request);
    const limited = checkRateLimit({
      key: `auth:login:${meta.ipHash}`,
      limit: AUTH_LIMIT,
      windowMs: AUTH_WINDOW_MS,
    });
    if (!limited.ok) {
      throw new TooManyRequestsError(
        "Слишком много попыток входа. Подождите минуту и попробуйте снова.",
        limited.retryAfterSec
      );
    }

    const body = await parseJsonBody(request, loginSchema);
    const email = body.email.toLowerCase();

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user?.passwordHash) {
      throw new AuthError("Неверный email или пароль");
    }

    const ok = await verifyPassword(body.password, user.passwordHash);
    if (!ok) {
      throw new AuthError("Неверный email или пароль");
    }

    await setSessionCookie({ id: user.id, email: user.email });

    return jsonOk({
      id: user.id,
      email: user.email,
      companyName: user.companyName,
      redirectTo: "/dashboard",
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
