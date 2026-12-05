import { findDemoUser, setSessionCookie } from "@/lib/auth";
import { handleRouteError, jsonOk, NotFoundError } from "@/lib/api";

/** Demo login is off in production unless ALLOW_DEMO_AUTH=true (local docker). */
function isDemoAuthAllowed(): boolean {
  if (process.env.ALLOW_DEMO_AUTH === "true") return true;
  if (process.env.ALLOW_DEMO_AUTH === "false") return false;
  return process.env.NODE_ENV !== "production";
}

export async function POST() {
  try {
    if (!isDemoAuthAllowed()) {
      throw new NotFoundError("Not found");
    }

    const user = await findDemoUser();
    if (!user) {
      throw new NotFoundError(
        "Демо-пользователь не найден. Запустите npm run db:seed."
      );
    }
    await setSessionCookie({ id: user.id, email: user.email });
    return jsonOk({
      email: user.email,
      companyName: user.companyName,
      redirectTo: "/dashboard",
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
