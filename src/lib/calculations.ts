export type CalcItem = {
  quantity: number;
  price: number;
  isOptional?: boolean;
  isSelected?: boolean;
};

export type DiscountKind = "PERCENT" | "FIXED" | "percent" | "fixed";

/** Client-facing urgency choice in the public quiz calculator. */
export type UrgencyLevel = "standard" | "rush" | "flexible";

export const URGENCY_OPTIONS: {
  id: UrgencyLevel;
  label: string;
  hint: string;
  multiplier: number;
  badge: string;
}[] = [
  {
    id: "flexible",
    label: "Можно подождать",
    hint: "Старт через 3+ недели",
    multiplier: 0.95,
    badge: "−5%",
  },
  {
    id: "standard",
    label: "Обычные сроки",
    hint: "Стандартный график работ",
    multiplier: 1,
    badge: "0%",
  },
  {
    id: "rush",
    label: "Срочно",
    hint: "Приоритет в очереди",
    multiplier: 1.15,
    badge: "+15%",
  },
];

export function normalizeUrgency(
  value: string | null | undefined
): UrgencyLevel {
  if (value === "rush" || value === "flexible" || value === "standard") {
    return value;
  }
  return "standard";
}

export function urgencyMultiplier(urgency: UrgencyLevel): number {
  const found = URGENCY_OPTIONS.find((o) => o.id === urgency);
  return found?.multiplier ?? 1;
}

export type CalculationInput = {
  items: CalcItem[];
  discountType?: DiscountKind | null;
  discountAmount?: number | null;
  prepaymentPercent?: number | null;
  /** Applied to selected lines before discount. */
  urgency?: UrgencyLevel | null;
};

export type CalculationResult = {
  /** Sum of selected lines before urgency and discount. */
  linesSubtotal: number;
  /** After urgency multiplier, before discount. */
  subtotal: number;
  discountValue: number;
  total: number;
  prepaymentAmount: number;
  remainingAmount: number;
  urgency: UrgencyLevel;
  urgencyMultiplier: number;
};

/** Round money to whole currency units (тенге / рубли). */
export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value);
}

function toNonNegativeNumber(value: unknown, fallback = 0): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return n;
}

function normalizeDiscountType(type: DiscountKind | null | undefined): "PERCENT" | "FIXED" {
  const raw = String(type ?? "FIXED").toUpperCase();
  return raw === "PERCENT" ? "PERCENT" : "FIXED";
}

/**
 * Counts only selected lines. Optional rows with isSelected=false are excluded.
 * Non-optional rows always count (even if isSelected was accidentally flipped).
 */
export function lineTotal(item: CalcItem): number {
  const quantity = Math.max(0, toNonNegativeNumber(item.quantity));
  const price = Math.max(0, toNonNegativeNumber(item.price));
  return roundMoney(quantity * price);
}

export function isItemIncluded(item: CalcItem): boolean {
  if (item.isOptional) {
    return item.isSelected !== false;
  }
  return true;
}

export function calculateProposal(input: CalculationInput): CalculationResult {
  const items = Array.isArray(input.items) ? input.items : [];
  const urgency = normalizeUrgency(input.urgency);
  const mult = urgencyMultiplier(urgency);

  const linesSubtotal = roundMoney(
    items.reduce((sum, item) => {
      if (!isItemIncluded(item)) return sum;
      return sum + lineTotal(item);
    }, 0)
  );

  const subtotal = roundMoney(linesSubtotal * mult);

  const discountType = normalizeDiscountType(input.discountType);
  const rawDiscount = Math.max(0, toNonNegativeNumber(input.discountAmount));

  let discountValue = 0;
  if (discountType === "PERCENT") {
    const percent = Math.min(100, rawDiscount);
    discountValue = roundMoney((subtotal * percent) / 100);
  } else {
    discountValue = roundMoney(Math.min(rawDiscount, subtotal));
  }

  const total = Math.max(0, roundMoney(subtotal - discountValue));

  const prepaymentPercent = Math.min(
    100,
    Math.max(0, toNonNegativeNumber(input.prepaymentPercent, 50))
  );
  const prepaymentAmount = roundMoney((total * prepaymentPercent) / 100);
  const remainingAmount = Math.max(0, roundMoney(total - prepaymentAmount));

  return {
    linesSubtotal,
    subtotal,
    discountValue,
    total,
    prepaymentAmount,
    remainingAmount,
    urgency,
    urgencyMultiplier: mult,
  };
}

/** Format integer money for UI / Telegram (ru-RU grouping). */
export function formatMoney(amount: number, currency = "₸"): string {
  const value = roundMoney(amount);
  const formatted = new Intl.NumberFormat("ru-RU").format(value);
  return `${formatted} ${currency}`.trim();
}
