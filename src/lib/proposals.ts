import { prisma } from "@/lib/prisma";
import { createProposalSlug } from "@/lib/slug";
import { calculateProposal } from "@/lib/calculations";
import { normalizeDiscountType, ProposalStatus } from "@/lib/types";
import type { CreateProposalInput } from "@/lib/validators/proposal";

const MAX_SLUG_ATTEMPTS = 8;

/** True when validUntil is set and already in the past. */
export function isProposalPastValidUntil(
  validUntil: Date | string | null | undefined,
  now = new Date()
): boolean {
  if (!validUntil) return false;
  const end = validUntil instanceof Date ? validUntil : new Date(validUntil);
  return !Number.isNaN(end.getTime()) && end.getTime() < now.getTime();
}

/** Persist EXPIRED when the calendar date passed (no-op if already closed). */
export async function markExpiredIfNeeded(proposal: {
  id: string;
  status: string;
  validUntil: Date | null;
}): Promise<boolean> {
  if (
    proposal.status === ProposalStatus.APPROVED ||
    proposal.status === ProposalStatus.EXPIRED
  ) {
    return false;
  }
  if (!isProposalPastValidUntil(proposal.validUntil)) {
    return false;
  }
  const now = new Date();
  // Conditional write so we never overwrite APPROVED that won a race.
  const result = await prisma.proposal.updateMany({
    where: {
      id: proposal.id,
      status: {
        in: [
          ProposalStatus.DRAFT,
          ProposalStatus.SENT,
          ProposalStatus.VIEWED,
        ],
      },
      validUntil: { lt: now },
    },
    data: { status: ProposalStatus.EXPIRED },
  });
  return result.count === 1;
}

export async function generateUniqueSlug(): Promise<string> {
  for (let i = 0; i < MAX_SLUG_ATTEMPTS; i++) {
    const slug = createProposalSlug();
    const existing = await prisma.proposal.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (!existing) return slug;
  }
  // Extremely unlikely fallback
  return `${createProposalSlug()}${Date.now().toString(36).slice(-2)}`.slice(
    0,
    8
  );
}

export function mapItemsForCalc(
  items: Array<{
    quantity: number;
    price: number;
    isOptional?: boolean;
    isSelected?: boolean;
  }>
) {
  return items.map((item) => ({
    quantity: item.quantity,
    price: item.price,
    isOptional: item.isOptional ?? false,
    isSelected: item.isSelected ?? true,
  }));
}

export function computeTotalFromInput(input: {
  items: CreateProposalInput["items"];
  discountType?: string | null;
  discountAmount?: number | null;
  prepaymentPercent?: number | null;
}) {
  return calculateProposal({
    items: mapItemsForCalc(input.items),
    discountType: normalizeDiscountType(input.discountType),
    discountAmount: input.discountAmount ?? 0,
    prepaymentPercent: input.prepaymentPercent ?? 50,
  });
}

/** APPROVED / EXPIRED cannot be edited or deleted — only duplicated. */
export function isProposalImmutable(status: string): boolean {
  return (
    status === ProposalStatus.APPROVED || status === ProposalStatus.EXPIRED
  );
}

function copyTitle(title: string): string {
  const trimmed = title.trim();
  if (trimmed.endsWith("(Копия)")) return trimmed;
  return `${trimmed} (Копия)`;
}

/**
 * Clone an owned proposal into a fresh DRAFT with a new slug.
 * Resets validUntil / approvedAt; does not copy views.
 */
export async function duplicateProposal(sourceId: string, userId: string) {
  const source = await prisma.proposal.findFirst({
    where: { id: sourceId, userId },
    include: { items: { orderBy: { sortOrder: "asc" } } },
  });
  if (!source) return null;

  const slug = await generateUniqueSlug();

  return prisma.proposal.create({
    data: {
      slug,
      userId,
      clientName: source.clientName,
      title: copyTitle(source.title),
      status: ProposalStatus.DRAFT,
      validUntil: null,
      approvedAt: null,
      discountAmount: source.discountAmount,
      discountType: normalizeDiscountType(source.discountType),
      prepaymentPercent: source.prepaymentPercent,
      termsText: source.termsText,
      totalAmount: source.totalAmount,
      items: {
        create: source.items.map((item, index) => ({
          title: item.title,
          description: item.description,
          quantity: item.quantity,
          unit: item.unit,
          price: item.price,
          isOptional: item.isOptional,
          isSelected: item.isOptional ? item.isSelected : true,
          sortOrder: item.sortOrder ?? index,
        })),
      },
    },
    include: {
      items: { orderBy: { sortOrder: "asc" } },
      _count: { select: { views: true } },
    },
  });
}
