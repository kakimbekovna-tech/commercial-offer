import { requireUser } from "@/lib/auth";
import {
  handleRouteError,
  jsonOk,
  parseJsonBody,
} from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { updateSettingsSchema } from "@/lib/validators/proposal";

export async function GET() {
  try {
    const user = await requireUser();
    return jsonOk({
      id: user.id,
      email: user.email,
      companyName: user.companyName,
      phone: user.phone,
      telegramUsername: user.telegramUsername,
      telegramChatId: user.telegramChatId,
      brandColor: user.brandColor,
      logoUrl: user.logoUrl,
      whatsapp: user.whatsapp,
      requisites: user.requisites,
      createdAt: user.createdAt,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireUser();
    const body = await parseJsonBody(request, updateSettingsSchema);

    const logoUrl =
      body.logoUrl === ""
        ? null
        : body.logoUrl === undefined
          ? undefined
          : body.logoUrl;

    const telegramChatId =
      body.telegramChatId === undefined
        ? undefined
        : body.telegramChatId === null ||
            String(body.telegramChatId).trim() === ""
          ? null
          : String(body.telegramChatId).trim();

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        companyName:
          body.companyName === undefined ? undefined : body.companyName,
        phone: body.phone === undefined ? undefined : body.phone,
        telegramUsername:
          body.telegramUsername === undefined
            ? undefined
            : body.telegramUsername,
        telegramChatId,
        brandColor: body.brandColor,
        logoUrl,
        whatsapp: body.whatsapp === undefined ? undefined : body.whatsapp,
        requisites:
          body.requisites === undefined ? undefined : body.requisites,
      },
    });

    return jsonOk({
      id: updated.id,
      email: updated.email,
      companyName: updated.companyName,
      phone: updated.phone,
      telegramUsername: updated.telegramUsername,
      telegramChatId: updated.telegramChatId,
      brandColor: updated.brandColor,
      logoUrl: updated.logoUrl,
      whatsapp: updated.whatsapp,
      requisites: updated.requisites,
      createdAt: updated.createdAt,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
