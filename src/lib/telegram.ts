import { formatMoney } from "@/lib/calculations";

export type TelegramSendResult =
  | { ok: true; messageId?: number }
  | { ok: false; skipped: true; reason: string }
  | { ok: false; skipped: false; error: string };

const TELEGRAM_API = "https://api.telegram.org";

/** Escape user-controlled text for Telegram HTML parse_mode. */
export function escapeHtml(text: string): string {
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function getBotToken(): string | null {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  return token ? token : null;
}

function warnSkip(reason: string, detail?: Record<string, unknown>): TelegramSendResult {
  const suffix = detail ? ` ${JSON.stringify(detail)}` : "";
  console.warn(`[telegram] skipped: ${reason}${suffix}`);
  return { ok: false, skipped: true, reason };
}

/**
 * Low-level Telegram Bot API sendMessage.
 * Never throws — failures become { ok: false }.
 */
export async function sendTelegramMessage(
  chatId: string | null | undefined,
  html: string,
  options?: { silent?: boolean }
): Promise<TelegramSendResult> {
  const token = getBotToken();
  if (!token) {
    console.warn("[telegram] TELEGRAM_BOT_TOKEN is not set — message dumped below:");
    console.warn(html);
    return warnSkip("missing_bot_token");
  }

  const trimmedChatId = chatId?.trim();
  if (!trimmedChatId) {
    console.warn("[telegram] chatId is empty — message dumped below:");
    console.warn(html);
    return warnSkip("missing_chat_id");
  }

  try {
    const res = await fetch(`${TELEGRAM_API}/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: trimmedChatId,
        text: html,
        parse_mode: "HTML",
        disable_web_page_preview: true,
        disable_notification: options?.silent ?? false,
      }),
    });

    const data = (await res.json()) as {
      ok?: boolean;
      description?: string;
      result?: { message_id?: number };
    };

    if (!res.ok || !data.ok) {
      const error = data.description ?? `HTTP ${res.status}`;
      console.error(`[telegram] send failed: ${error}`);
      return { ok: false, skipped: false, error };
    }

    return { ok: true, messageId: data.result?.message_id };
  } catch (err) {
    const error = err instanceof Error ? err.message : "unknown_error";
    console.error(`[telegram] network error: ${error}`);
    return { ok: false, skipped: false, error };
  }
}

function appBaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    "http://localhost:3000"
  );
}

export type ViewedNotifyPayload = {
  chatId: string | null | undefined;
  clientName: string;
  title: string;
  totalAmount: number;
  deviceType: string;
  slug: string;
};

export async function notifyProposalViewed(
  payload: ViewedNotifyPayload
): Promise<TelegramSendResult> {
  const link = `${appBaseUrl()}/p/${payload.slug}`;
  const html = [
    `👀 <b>Клиент ${escapeHtml(payload.clientName)} открыл ваше КП «${escapeHtml(payload.title)}»!</b>`,
    ``,
    `Сумма: <b>${escapeHtml(formatMoney(payload.totalAmount))}</b>`,
    `Устройство: ${escapeHtml(payload.deviceType)}`,
    `Ссылка: <a href="${escapeHtml(link)}">${escapeHtml(link)}</a>`,
  ].join("\n");

  return sendTelegramMessage(payload.chatId, html);
}

export type ApprovedNotifyPayload = {
  chatId: string | null | undefined;
  clientName: string;
  title: string;
  totalAmount: number;
  selectedOptions: string[];
  slug: string;
  contactName?: string | null;
  contactPhone?: string | null;
  urgencyLabel?: string | null;
};

export async function notifyProposalApproved(
  payload: ApprovedNotifyPayload
): Promise<TelegramSendResult> {
  const link = `${appBaseUrl()}/p/${payload.slug}`;
  const optionsBlock =
    payload.selectedOptions.length > 0
      ? [
          ``,
          `<b>Выбранные опции:</b>`,
          ...payload.selectedOptions.map(
            (name) => `• ${escapeHtml(name)}`
          ),
        ]
      : [``, `Опциональные позиции не выбраны.`];

  const contactBlock =
    payload.contactName || payload.contactPhone
      ? [
          ``,
          `<b>Контакт для сметы / скидки:</b>`,
          payload.contactName
            ? `Имя: ${escapeHtml(payload.contactName)}`
            : null,
          payload.contactPhone
            ? `Телефон: ${escapeHtml(payload.contactPhone)}`
            : null,
        ].filter(Boolean)
      : [];

  const urgencyLine = payload.urgencyLabel
    ? `Срочность: ${escapeHtml(payload.urgencyLabel)}`
    : null;

  const html = [
    `🔥 <b>Клиент ${escapeHtml(payload.clientName)} согласовал КП «${escapeHtml(payload.title)}»!</b>`,
    ``,
    `Итоговая сумма: <b>${escapeHtml(formatMoney(payload.totalAmount))}</b>`,
    urgencyLine,
    ...optionsBlock,
    ...contactBlock,
    ``,
    `Ссылка: <a href="${escapeHtml(link)}">${escapeHtml(link)}</a>`,
  ]
    .filter((line): line is string => line !== null)
    .join("\n");

  return sendTelegramMessage(payload.chatId, html);
}

export type QuizLeadNotifyPayload = {
  chatId: string | null | undefined;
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

export async function notifyQuizLead(
  payload: QuizLeadNotifyPayload
): Promise<TelegramSendResult> {
  const link = `${appBaseUrl()}/p/${payload.slug}`;
  const optionsBlock =
    payload.optionTitles.length > 0
      ? [
          ``,
          `<b>Опции:</b>`,
          ...payload.optionTitles.map((name) => `• ${escapeHtml(name)}`),
        ]
      : [``, `Доп. опции не выбраны.`];

  const html = [
    `📥 <b>Новый лид из квиз-калькулятора по КП «${escapeHtml(payload.title)}»</b>`,
    ``,
    `Клиент КП: ${escapeHtml(payload.clientName)}`,
    `Контакт: <b>${escapeHtml(payload.contactName)}</b>`,
    `Телефон / WhatsApp: <b>${escapeHtml(payload.contactPhone)}</b>`,
    ``,
    `Услуга: ${escapeHtml(payload.serviceTitle)}`,
    `Объём: ${escapeHtml(payload.volumeLabel)}`,
    `Ориентир: <b>${escapeHtml(formatMoney(payload.totalAmount))}</b>`,
    ...optionsBlock,
    ``,
    `Ссылка: <a href="${escapeHtml(link)}">${escapeHtml(link)}</a>`,
  ].join("\n");

  return sendTelegramMessage(payload.chatId, html);
}

export async function sendTestNotification(
  chatId: string | null | undefined
): Promise<TelegramSendResult> {
  const html = [
    `✅ <b>Тестовое уведомление</b>`,
    ``,
    `Бот «КП-за-Минуту» подключён успешно.`,
    `Когда клиент откроет или согласует КП, сообщение придёт сюда.`,
  ].join("\n");

  return sendTelegramMessage(chatId, html);
}
