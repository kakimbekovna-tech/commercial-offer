import { requireUser } from "@/lib/auth";
import {
  BadRequestError,
  handleRouteError,
  jsonOk,
  NotFoundError,
  parseJsonBody,
} from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { computeTotalFromInput, isProposalImmutable } from "@/lib/proposals";
import { normalizeDiscountType, ProposalStatus } from "@/lib/types";
import { updateProposalSchema } from "@/lib/validators/proposal";

type RouteContext = { params: { id: string } };

async function getOwnedProposal(id: string, userId: string) {
  const proposal = await prisma.proposal.findFirst({
    where: { id, userId },
    include: {
      items: { orderBy: { sortOrder: "asc" } },
      _count: { select: { views: true } },
    },
  });
  if (!proposal) {
    throw new NotFoundError("КП не найдено");
  }
  return proposal;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const user = await requireUser();
    const proposal = await getOwnedProposal(context.params.id, user.id);
    return jsonOk(proposal);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const user = await requireUser();
    const existing = await getOwnedProposal(context.params.id, user.id);

    if (isProposalImmutable(existing.status)) {
      throw new BadRequestError(
        "Это КП закрыто. Создайте копию через «Дублировать», если условия изменились."
      );
    }

    const body = await parseJsonBody(request, updateProposalSchema);

    if (Object.keys(body).length === 0) {
      throw new BadRequestError("Нет данных для обновления");
    }

    const nextItems = body.items
      ? body.items
      : existing.items.map((item) => ({
          title: item.title,
          description: item.description,
          quantity: item.quantity,
          unit: item.unit,
          price: item.price,
          isOptional: item.isOptional,
          isSelected: item.isSelected,
          sortOrder: item.sortOrder,
        }));

    const discountType = normalizeDiscountType(
      body.discountType ?? existing.discountType
    );
    const discountAmount = body.discountAmount ?? existing.discountAmount;
    const prepaymentPercent =
      body.prepaymentPercent ?? existing.prepaymentPercent;

    const calc = computeTotalFromInput({
      items: nextItems,
      discountType,
      discountAmount,
      prepaymentPercent,
    });

    // Form only offers DRAFT/SENT — keep VIEWED when user leaves "Отправлено".
    let nextStatus: string | undefined = body.status;
    if (
      nextStatus === ProposalStatus.SENT &&
      existing.status === ProposalStatus.VIEWED
    ) {
      nextStatus = ProposalStatus.VIEWED;
    }

    const editableStatuses = [
      ProposalStatus.DRAFT,
      ProposalStatus.SENT,
      ProposalStatus.VIEWED,
    ] as const;

    const updated = await prisma.$transaction(async (tx) => {
      const data: {
        clientName?: string;
        title?: string;
        status?: string;
        validUntil?: Date | null;
        discountAmount?: number;
        discountType?: string;
        prepaymentPercent?: number;
        termsText?: string | null;
        totalAmount: number;
      } = { totalAmount: calc.total };

      if (body.clientName !== undefined) data.clientName = body.clientName;
      if (body.title !== undefined) data.title = body.title;
      if (nextStatus !== undefined) data.status = nextStatus;
      if (body.validUntil !== undefined) data.validUntil = body.validUntil;
      if (body.discountAmount !== undefined) {
        data.discountAmount = body.discountAmount;
      }
      if (body.discountType !== undefined) {
        data.discountType = normalizeDiscountType(body.discountType);
      }
      if (body.prepaymentPercent !== undefined) {
        data.prepaymentPercent = body.prepaymentPercent;
      }
      if (body.termsText !== undefined) data.termsText = body.termsText;

      // Atomic guard: refuse if approve/expire won the race after our read.
      const claimed = await tx.proposal.updateMany({
        where: {
          id: existing.id,
          userId: user.id,
          status: { in: [...editableStatuses] },
        },
        data,
      });

      if (claimed.count !== 1) {
        throw new BadRequestError(
          "Это КП закрыто. Создайте копию через «Дублировать», если условия изменились."
        );
      }

      if (body.items) {
        await tx.proposalItem.deleteMany({
          where: { proposalId: existing.id },
        });
        await tx.proposalItem.createMany({
          data: body.items.map((item, index) => ({
            proposalId: existing.id,
            title: item.title,
            description: item.description ?? null,
            quantity: item.quantity,
            unit: item.unit,
            price: item.price,
            isOptional: item.isOptional,
            isSelected: item.isOptional ? item.isSelected : true,
            sortOrder: item.sortOrder ?? index,
          })),
        });
      }

      return tx.proposal.findFirstOrThrow({
        where: { id: existing.id, userId: user.id },
        include: {
          items: { orderBy: { sortOrder: "asc" } },
          _count: { select: { views: true } },
        },
      });
    });

    return jsonOk(updated);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const user = await requireUser();
    const existing = await getOwnedProposal(context.params.id, user.id);
    if (isProposalImmutable(existing.status)) {
      throw new BadRequestError(
        "Закрытое КП нельзя удалить. Создайте копию через «Дублировать»."
      );
    }

    const deleted = await prisma.proposal.deleteMany({
      where: {
        id: existing.id,
        userId: user.id,
        status: {
          in: [
            ProposalStatus.DRAFT,
            ProposalStatus.SENT,
            ProposalStatus.VIEWED,
          ],
        },
      },
    });

    if (deleted.count !== 1) {
      throw new BadRequestError(
        "Закрытое КП нельзя удалить. Создайте копию через «Дублировать»."
      );
    }

    return jsonOk({ id: existing.id, deleted: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
