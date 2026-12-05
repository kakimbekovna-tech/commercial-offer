import { requireUser } from "@/lib/auth";
import {
  handleRouteError,
  jsonOk,
  parseJsonBody,
} from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { updateProfileSchema } from "@/lib/validators/auth";

export async function PATCH(request: Request) {
  try {
    const user = await requireUser();
    const body = await parseJsonBody(request, updateProfileSchema);

    const data: {
      companyName?: string;
      telegramChatId?: string | null;
    } = {};

    if (body.name !== undefined) {
      data.companyName = body.name;
    }
    if (body.telegramChatId !== undefined) {
      const raw =
        typeof body.telegramChatId === "string"
          ? body.telegramChatId.trim()
          : "";
      data.telegramChatId = raw === "" ? null : raw;
    }

    if (Object.keys(data).length === 0) {
      return jsonOk({
        id: user.id,
        email: user.email,
        name: user.companyName,
        telegramChatId: user.telegramChatId,
      });
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data,
    });

    return jsonOk({
      id: updated.id,
      email: updated.email,
      name: updated.companyName,
      telegramChatId: updated.telegramChatId,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
