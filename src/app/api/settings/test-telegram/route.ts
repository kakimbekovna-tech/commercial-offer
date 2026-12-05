import { requireUser } from "@/lib/auth";
import {
  BadRequestError,
  handleRouteError,
  jsonOk,
  parseJsonBody,
} from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { sendTestNotification } from "@/lib/telegram";
import { z } from "zod";

const testTelegramSchema = z.object({
  telegramChatId: z.string().trim().min(1).optional(),
});

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await parseJsonBody(request, testTelegramSchema);

    const chatId = (body.telegramChatId || user.telegramChatId || "").trim();
    if (!chatId) {
      throw new BadRequestError(
        "Укажите Telegram Chat ID в настройках или в теле запроса"
      );
    }

    // Persist chat id if provided and different (convenient for settings UI)
    if (body.telegramChatId && body.telegramChatId !== user.telegramChatId) {
      await prisma.user.update({
        where: { id: user.id },
        data: { telegramChatId: chatId },
      });
    }

    const result = await sendTestNotification(chatId);

    if (!result.ok && result.skipped) {
      return jsonOk({
        sent: false,
        skipped: true,
        reason: result.reason,
        message:
          result.reason === "missing_bot_token"
            ? "TELEGRAM_BOT_TOKEN не задан в .env — сообщение записано в консоль сервера"
            : "Уведомление пропущено",
      });
    }

    if (!result.ok) {
      throw new BadRequestError(
        `Telegram API ошибка: ${result.error}`
      );
    }

    return jsonOk({
      sent: true,
      skipped: false,
      messageId: result.messageId,
      message: "Тестовое уведомление отправлено",
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
