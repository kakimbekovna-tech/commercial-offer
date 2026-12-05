export const ProposalStatus = {
  DRAFT: "DRAFT",
  SENT: "SENT",
  VIEWED: "VIEWED",
  APPROVED: "APPROVED",
  EXPIRED: "EXPIRED",
} as const;

export type ProposalStatus =
  (typeof ProposalStatus)[keyof typeof ProposalStatus];

/** Canonical discount kinds used by calculations / API. */
export const DiscountType = {
  FIXED: "FIXED",
  PERCENT: "PERCENT",
} as const;

export type DiscountType = (typeof DiscountType)[keyof typeof DiscountType];

/** Accept legacy lowercase DB values from seed / early drafts. */
export function normalizeDiscountType(
  value: string | null | undefined
): DiscountType {
  const raw = String(value ?? "FIXED").toUpperCase();
  return raw === "PERCENT" ? DiscountType.PERCENT : DiscountType.FIXED;
}

export const DeviceType = {
  Mobile: "Mobile",
  Desktop: "Desktop",
} as const;

export type DeviceType = (typeof DeviceType)[keyof typeof DeviceType];

export const PROPOSAL_STATUS_LABELS: Record<ProposalStatus, string> = {
  DRAFT: "Черновик",
  SENT: "Отправлено",
  VIEWED: "Просмотрено",
  APPROVED: "Согласовано",
  EXPIRED: "Истекло",
};
