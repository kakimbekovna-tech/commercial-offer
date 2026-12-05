import {
  BadRequestError,
  handleRouteError,
  jsonCreated,
  parseJsonBody,
  TooManyRequestsError,
} from "@/lib/api";
import { setSessionCookie } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { getRequestMeta } from "@/lib/request-meta";
import { seedStarterProposals } from "@/lib/starter-proposals";
import { registerSchema } from "@/lib/validators/auth";

const AUTH_LIMIT = 10;
const AUTH_WINDOW_MS = 60_000;

export async function POST(request: Request) {
  try {
    const meta = getRequestMeta(request);
    const limited = checkRateLimit({
      key: `auth:register:${meta.ipHash}`,
      limit: AUTH_LIMIT,
      windowMs: AUTH_WINDOW_MS,
    });
    if (!limited.ok) {
      throw new TooManyRequestsError(
        "Слишком много попыток регистрации. Подождите минуту и попробуйте снова.",
        limited.retryAfterSec
      );
    }

    const body = await parseJsonBody(request, registerSchema);
    const email = body.email.toLowerCase();

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new BadRequestError("Пользователь с таким email уже зарегистрирован");
    }

    const passwordHash = await hashPassword(body.password);

    const user = await prisma.user.create({
      data: {
        email,
        companyName: body.name,
        passwordHash,
      },
    });

    try {
      await seedStarterProposals(user.id);
    } catch (err) {
      console.error("[register] starter proposals failed", err);
    }

    await setSessionCookie({ id: user.id, email: user.email });

    return jsonCreated({
      id: user.id,
      email: user.email,
      companyName: user.companyName,
      redirectTo: "/dashboard",
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
