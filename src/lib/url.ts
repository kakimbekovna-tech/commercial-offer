export function getAppBaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    "http://localhost:3000"
  );
}

export function getProposalPublicUrl(slug: string): string {
  if (typeof window !== "undefined" && window.location?.origin) {
    return `${window.location.origin}/p/${slug}`;
  }
  return `${getAppBaseUrl()}/p/${slug}`;
}

export function buildShareMessage(input: {
  clientName: string;
  title: string;
  url: string;
}): string {
  return `Здравствуйте, ${input.clientName}! Подготовил для вас расчет по проекту «${input.title}». Посмотреть смету и выбрать опции можно по ссылке: ${input.url}`;
}

export function whatsappShareUrl(message: string, phone?: string | null): string {
  const text = encodeURIComponent(message);
  const digits = phone?.replace(/\D/g, "") || "";
  if (digits) {
    return `https://wa.me/${digits}?text=${text}`;
  }
  return `https://wa.me/?text=${text}`;
}

/** Prefill for the final quiz contact → WhatsApp handoff. */
export function buildDetailedEstimateWhatsAppMessage(input: {
  contactName: string;
  contactPhone: string;
  title: string;
  totalLabel: string;
  urgencyLabel: string;
  selectedOptions: string[];
}): string {
  const options =
    input.selectedOptions.length > 0
      ? `Выбранные опции: ${input.selectedOptions.join(", ")}.`
      : "Дополнительные опции не выбраны.";
  return [
    `Здравствуйте! Меня зовут ${input.contactName}.`,
    `Ориентировочная смета по «${input.title}»: ${input.totalLabel}.`,
    `Срочность: ${input.urgencyLabel}.`,
    options,
    `Прошу прислать детальную смету и условия скидки в WhatsApp.`,
    `Мой телефон: ${input.contactPhone}.`,
  ].join(" ");
}

export function telegramShareUrl(message: string): string {
  return `https://t.me/share/url?url=${encodeURIComponent("")}&text=${encodeURIComponent(message)}`;
}

export function formatDuration(totalSec: number): string {
  const sec = Math.max(0, Math.floor(totalSec));
  if (sec < 60) return `${sec} с`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (m < 60) return s > 0 ? `${m} мин ${s} с` : `${m} мин`;
  const h = Math.floor(m / 60);
  const rm = m % 60;
  return rm > 0 ? `${h} ч ${rm} мин` : `${h} ч`;
}
