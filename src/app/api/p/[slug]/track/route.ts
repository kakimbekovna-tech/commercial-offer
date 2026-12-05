import {
  BadRequestError,
  handleRouteError,
  jsonOk,
  NotFoundError,
  parseJsonBody,
  TooManyRequestsError,
} from "@/lib/api";
import { calculateProposal } from "@/lib/calculations";
import { enqueueClientNotification } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { markExpiredIfNeeded } from "@/lib/proposals";
import { checkRateLimit } from "@/lib/rate-limit";
import { getRequestMeta } from "@/lib/request-meta";
import { normalizeDiscountType, ProposalStatus } from "@/lib/types";
import { trackEventSchema } from "@/lib/validators/proposal";

type RouteContext = { params: { slug: string } };

const HEARTBEAT_STEP_SEC = 15;
const MAX_DURATION_SEC = 3600;
const VIEW_REUSE_MS = 15 * 60 * 1000;
const TRACK_LIMIT = 60;
const TRACK_WINDOW_MS = 60_000;

export async function POST(request: Request, context: RouteContext) {
  try {
    const meta = getRequestMeta(request);
    const limited = checkRateLimit({
      key: `track:${meta.ipHash}`,
      limit: TRACK_LIMIT,
      windowMs: TRACK_WINDOW_MS,
    });
    if (!limited.ok) {
      throw new TooManyRequestsError(
        "Слишком много запросов отслеживания. Попробуйте позже.",
        limited.retryAfterSec
      );
    }

    const slug = context.params.slug;
    const body = await parseJsonBody(request, trackEventSchema);

    const proposal = await prisma.proposal.findUnique({
      where: { slug },
      include: {
        user: true,
        items: true,
      },
    });

    if (!proposal) {
      throw new NotFoundError("КП не найдено");
    }

    if (await markExpiredIfNeeded(proposal)) {
      throw new BadRequestError("Срок действия КП истёк");
    }

    if (
      proposal.status === ProposalStatus.APPROVED ||
      proposal.status === ProposalStatus.EXPIRED
    ) {
      throw new BadRequestError("Это КП закрыто для отслеживания");
    }

    if (body.event === "HEARTBEAT") {
      if (!body.viewId) {
        throw new BadRequestError("viewId обязателен для HEARTBEAT");
      }

      const view = await prisma.proposalView.findFirst({
        where: { id: body.viewId, proposalId: proposal.id },
      });
      if (!view) {
        throw new NotFoundError("Сессия просмотра не найдена");
      }

      if (view.durationSec >= MAX_DURATION_SEC) {
        return jsonOk({
          viewId: view.id,
          durationSec: view.durationSec,
          capped: true,
        });
      }

      const updated = await prisma.proposalView.update({
        where: { id: view.id },
        data: {
          durationSec: {
            increment: Math.min(
              HEARTBEAT_STEP_SEC,
              MAX_DURATION_SEC - view.durationSec
            ),
          },
        },
      });

      return jsonOk({
        viewId: updated.id,
        durationSec: updated.durationSec,
        capped: updated.durationSec >= MAX_DURATION_SEC,
      });
    }

    // OPEN — reuse recent session for same visitor to avoid inflated metrics
    const recentSameVisitor = await prisma.proposalView.findFirst({
      where: {
        proposalId: proposal.id,
        ipHash: meta.ipHash,
        createdAt: {
          gte: new Date(Date.now() - VIEW_REUSE_MS),
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const reused = Boolean(recentSameVisitor);

    const view =
      recentSameVisitor ??
      (await prisma.proposalView.create({
        data: {
          proposalId: proposal.id,
          ipHash: meta.ipHash,
          userAgent: meta.userAgent,
          deviceType: meta.deviceType,
          durationSec: 0,
        },
      }));

    // Atomic DRAFT|SENT → VIEWED so only one concurrent OPEN can notify.
    const transition = await prisma.proposal.updateMany({
      where: {
        id: proposal.id,
        status: {
          in: [ProposalStatus.DRAFT, ProposalStatus.SENT],
        },
      },
      data: { status: ProposalStatus.VIEWED },
    });
    const didTransition = transition.count === 1;

    let nextStatus = proposal.status;
    if (didTransition || proposal.status === ProposalStatus.VIEWED) {
      nextStatus = ProposalStatus.VIEWED;
    }

    let notified = false;
    if (didTransition) {
      const calc = calculateProposal({
        items: proposal.items,
        discountType: normalizeDiscountType(proposal.discountType),
        discountAmount: proposal.discountAmount,
        prepaymentPercent: proposal.prepaymentPercent,
      });

      notified = true;
      enqueueClientNotification({
        type: "VIEWED",
        chatId: proposal.user.telegramChatId,
        clientName: proposal.clientName,
        title: proposal.title,
        totalAmount: calc.total,
        deviceType: meta.deviceType,
        slug: proposal.slug,
      });
    }

    return jsonOk({
      viewId: view.id,
      notified,
      deviceType: meta.deviceType,
      status: nextStatus,
      reused,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
