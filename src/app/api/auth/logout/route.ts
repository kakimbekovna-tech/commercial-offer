import { clearSessionCookie } from "@/lib/auth";
import { handleRouteError, jsonOk } from "@/lib/api";

export async function POST() {
  try {
    clearSessionCookie();
    return jsonOk({ loggedOut: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
