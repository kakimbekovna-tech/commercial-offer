import { requireUser } from "@/lib/auth";
import {
  handleRouteError,
  jsonCreated,
  NotFoundError,
} from "@/lib/api";
import { duplicateProposal } from "@/lib/proposals";

type RouteContext = { params: { id: string } };

export async function POST(_request: Request, context: RouteContext) {
  try {
    const user = await requireUser();
    const cloned = await duplicateProposal(context.params.id, user.id);
    if (!cloned) {
      throw new NotFoundError("КП не найдено");
    }
    return jsonCreated(cloned);
  } catch (err) {
    return handleRouteError(err);
  }
}
