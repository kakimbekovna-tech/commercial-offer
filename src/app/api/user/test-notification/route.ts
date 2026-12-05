import { requireUser } from "@/lib/auth";
import {
  BadRequestError,
  handleRouteError,
  jsonOk,
} from "@/lib/api";
import { sendTestUserNotification } from "@/lib/notifications";

export async function POST() {
  try {
    const user = await requireUser();
    const chatId = user.telegramChatId?.trim();
    if (!chatId) {
      throw new BadRequestError(
        "Сначала укажите и сохраните Telegram Chat ID в настройках"
      );
    }

    const result = await sendTestUserNotification(chatId);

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
      throw new BadRequestError(`Telegram API ошибка: ${result.error}`);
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
