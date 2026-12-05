import {
  notifyProposalApproved,
  notifyProposalViewed,
  notifyQuizLead,
  sendTestNotification,
  type TelegramSendResult,
} from "@/lib/telegram";

export type NotificationChannelResult =
  | { channel: "telegram" | "email"; ok: true }
  | {
      channel: "telegram" | "email";
      ok: false;
      skipped: boolean;
      reason?: string;
      error?: string;
    };

export type ClientNotifyEvent =
  | {
      type: "VIEWED";
      chatId?: string | null;
      clientName: string;
      title: string;
      totalAmount: number;
      deviceType: string;
      slug: string;
    }
  | {
      type: "APPROVED";
      chatId?: string | null;
      clientName: string;
      title: string;
      totalAmount: number;
      selectedOptions: string[];
      slug: string;
      contactName?: string | null;
      contactPhone?: string | null;
      urgencyLabel?: string | null;
    }
  | {
      type: "QUIZ_LEAD";
      chatId?: string | null;
      clientName: string;
      title: string;
      contactName: string;
      contactPhone: string;
      serviceTitle: string;
      volumeLabel: string;
      optionTitles: string[];
      totalAmount: number;
      slug: string;
    };

/**
 * Prefer the owner's saved chat id.
 * Env TELEGRAM_CHAT_ID is only a last-resort MVP fallback when the caller
 * did not pass a chat id at all (not when the user explicitly left it empty).
 */
function resolveChatId(chatId?: string | null): string | null {
  if (typeof chatId === "string") {
    const trimmed = chatId.trim();
    return trimmed || null;
  }
  if (chatId === null) return null;
  const fromEnv = process.env.TELEGRAM_CHAT_ID?.trim();
  return fromEnv || null;
}

function mapTelegram(
  result: TelegramSendResult
): NotificationChannelResult {
  if (result.ok) {
    return { channel: "telegram", ok: true };
  }
  if (result.skipped) {
    return {
      channel: "telegram",
      ok: false,
      skipped: true,
      reason: result.reason,
    };
  }
  return {
    channel: "telegram",
    ok: false,
    skipped: false,
    error: result.error,
  };
}

/** Email channel stub — ready for a future provider. */
async function notifyEmailStub(event: ClientNotifyEvent): Promise<NotificationChannelResult> {
  console.info(
    `[notifications/email] skipped stub type=${event.type} slug=${event.slug}`
  );
  return {
    channel: "email",
    ok: false,
    skipped: true,
    reason: "email_not_configured",
  };
}

/**
 * Unified client-action notifications (Telegram now, Email later).
 * Never throws — callers may fire-and-forget safely.
 */
export async function notifyClientEvent(
  event: ClientNotifyEvent
): Promise<{ results: NotificationChannelResult[] }> {
  const results: NotificationChannelResult[] = [];
  const chatId = resolveChatId(event.chatId);

  try {
    if (event.type === "VIEWED") {
      results.push(
        mapTelegram(
          await notifyProposalViewed({
            chatId,
            clientName: event.clientName,
            title: event.title,
            totalAmount: event.totalAmount,
            deviceType: event.deviceType,
            slug: event.slug,
          })
        )
      );
    } else if (event.type === "QUIZ_LEAD") {
      results.push(
        mapTelegram(
          await notifyQuizLead({
            chatId,
            clientName: event.clientName,
            title: event.title,
            contactName: event.contactName,
            contactPhone: event.contactPhone,
            serviceTitle: event.serviceTitle,
            volumeLabel: event.volumeLabel,
            optionTitles: event.optionTitles,
            totalAmount: event.totalAmount,
            slug: event.slug,
          })
        )
      );
    } else {
      results.push(
        mapTelegram(
          await notifyProposalApproved({
            chatId,
            clientName: event.clientName,
            title: event.title,
            totalAmount: event.totalAmount,
            selectedOptions: event.selectedOptions,
            slug: event.slug,
            contactName: event.contactName,
            contactPhone: event.contactPhone,
            urgencyLabel: event.urgencyLabel,
          })
        )
      );
    }
  } catch (err) {
    const error = err instanceof Error ? err.message : "unknown_error";
    console.error(`[notifications] telegram failed: ${error}`);
    results.push({
      channel: "telegram",
      ok: false,
      skipped: false,
      error,
    });
  }

  try {
    results.push(await notifyEmailStub(event));
  } catch (err) {
    const error = err instanceof Error ? err.message : "unknown_error";
    results.push({
      channel: "email",
      ok: false,
      skipped: false,
      error,
    });
  }

  return { results };
}

/** Fire-and-forget wrapper — never rejects to the caller. */
export function enqueueClientNotification(event: ClientNotifyEvent): void {
  void notifyClientEvent(event).catch((err) => {
    console.error("[notifications] unexpected failure", err);
  });
}

/** Test ping for settings — uses the same Telegram transport. */
export async function sendTestUserNotification(
  chatId: string
): Promise<TelegramSendResult> {
  try {
    return await sendTestNotification(chatId);
  } catch (err) {
    const error = err instanceof Error ? err.message : "unknown_error";
    console.error(`[notifications] test failed: ${error}`);
    return { ok: false, skipped: false, error };
  }
}
