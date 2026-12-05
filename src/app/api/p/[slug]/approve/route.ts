import {
  BadRequestError,
  handleRouteError,
  jsonOk,
  NotFoundError,
  parseJsonBody,
  TooManyRequestsError,
} from "@/lib/api";
import {
  calculateProposal,
  normalizeUrgency,
  URGENCY_OPTIONS,
} from "@/lib/calculations";
import { enqueueClientNotification } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { markExpiredIfNeeded } from "@/lib/proposals";
import { checkRateLimit } from "@/lib/rate-limit";
import { getRequestMeta } from "@/lib/request-meta";
import { normalizeDiscountType, ProposalStatus } from "@/lib/types";
import { approveProposalSchema } from "@/lib/validators/proposal";

type RouteContext = { params: { slug: string } };

const APPROVE_LIMIT = 10;
const APPROVE_WINDOW_MS = 60_000;

const APPROVABLE_STATUSES = [
  ProposalStatus.DRAFT,
  ProposalStatus.SENT,
  ProposalStatus.VIEWED,
] as const;

export async function POST(request: Request, context: RouteContext) {
  try {
    const meta = getRequestMeta(request);
    const limited = checkRateLimit({
      key: `approve:${meta.ipHash}`,
      limit: APPROVE_LIMIT,
      windowMs: APPROVE_WINDOW_MS,
    });
    if (!limited.ok) {
      throw new TooManyRequestsError(
        "Слишком много попыток согласования. Попробуйте позже.",
        limited.retryAfterSec
      );
    }

    const slug = context.params.slug;
    const body = await parseJsonBody(request, approveProposalSchema);

    const proposal = await prisma.proposal.findUnique({
      where: { slug },
      include: {
        user: true,
        items: { orderBy: { sortOrder: "asc" } },
      },
    });

    if (!proposal) {
      throw new NotFoundError("КП не найдено");
    }

    // Fast path for clear UX errors (authoritative check is updateMany below).
    if (
      proposal.status === ProposalStatus.APPROVED ||
      proposal.status === ProposalStatus.EXPIRED
    ) {
      throw new BadRequestError(
        "Это коммерческое предложение уже закрыто и не может быть согласовано повторно"
      );
    }

    if (await markExpiredIfNeeded(proposal)) {
      throw new BadRequestError(
        "Срок действия этого коммерческого предложения истёк"
      );
    }

    const selectedSet = new Set(body.selectedItemIds);
    const urgency = normalizeUrgency(body.urgency);
    const urgencyMeta = URGENCY_OPTIONS.find((o) => o.id === urgency);

    const nextItems = proposal.items.map((item) => {
      if (!item.isOptional) {
        return { ...item, isSelected: true };
      }
      return { ...item, isSelected: selectedSet.has(item.id) };
    });

    const calc = calculateProposal({
      items: nextItems,
      discountType: normalizeDiscountType(proposal.discountType),
      discountAmount: proposal.discountAmount,
      prepaymentPercent: proposal.prepaymentPercent,
      urgency,
    });

    const approvedAt = new Date();
    const now = approvedAt;

    const updated = await prisma.$transaction(async (tx) => {
      // Atomic claim: only one concurrent approve can win.
      // validUntil null = no expiry; otherwise must still be in the future.
      const claimed = await tx.proposal.updateMany({
        where: {
          id: proposal.id,
          status: { in: [...APPROVABLE_STATUSES] },
          OR: [{ validUntil: null }, { validUntil: { gte: now } }],
        },
        data: {
          status: ProposalStatus.APPROVED,
          totalAmount: calc.total,
          approvedAt,
          urgency,
          approverName: body.contactName,
          approverPhone: body.contactPhone,
        },
      });

      if (claimed.count !== 1) {
        const latest = await tx.proposal.findUnique({
          where: { id: proposal.id },
          select: { status: true, validUntil: true },
        });
        if (
          latest &&
          latest.validUntil &&
          latest.validUntil.getTime() < now.getTime() &&
          latest.status !== ProposalStatus.APPROVED
        ) {
          await tx.proposal.updateMany({
            where: {
              id: proposal.id,
              status: { in: [...APPROVABLE_STATUSES] },
              validUntil: { lt: now },
            },
            data: { status: ProposalStatus.EXPIRED },
          });
          throw new BadRequestError(
            "Срок действия этого коммерческого предложения истёк"
          );
        }
        throw new BadRequestError(
          "Это коммерческое предложение уже закрыто и не может быть согласовано повторно"
        );
      }

      for (const item of nextItems) {
        await tx.proposalItem.update({
          where: { id: item.id },
          data: { isSelected: item.isSelected },
        });
      }

      return tx.proposal.findUniqueOrThrow({
        where: { id: proposal.id },
        include: {
          items: { orderBy: { sortOrder: "asc" } },
          user: {
            select: {
              companyName: true,
              phone: true,
              whatsapp: true,
              telegramUsername: true,
              brandColor: true,
              logoUrl: true,
            },
          },
        },
      });
    });

    const selectedOptions = nextItems
      .filter((item) => item.isOptional && item.isSelected)
      .map((item) => item.title);

    enqueueClientNotification({
      type: "APPROVED",
      chatId: proposal.user.telegramChatId,
      clientName: proposal.clientName,
      title: proposal.title,
      totalAmount: calc.total,
      selectedOptions,
      slug: proposal.slug,
      contactName: body.contactName,
      contactPhone: body.contactPhone,
      urgencyLabel: urgencyMeta?.label ?? urgency,
    });

    return jsonOk({
      proposal: updated,
      totals: calc,
      selectedOptions,
      contact: {
        name: body.contactName,
        phone: body.contactPhone,
      },
      urgency,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
